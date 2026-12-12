#!/usr/bin/env node
// Scrapes standings + full schedule from volleyball.dk and writes data/*.json.
// Run: node scraper.js  (requires Node 18+)

import * as cheerio from 'cheerio';
import { existsSync, readFileSync, writeFileSync } from 'fs';

const PULJE_IDS = [4128, 4125, 4133, 4139, 4118, 4130, 4132, 4136, 4137];
const BASE = 'https://resultater.volleyball.dk/tms/Turneringer-og-resultater';
const SHEET_URL = 'https://api.volleyball.dk/api/pdf/scorecard/?matchID=';

// Scoresheets (Kampskema) are only fetched once per match and then cached in coach/data/sheets-*.json.
// Matches that have no usable sheet yet are retried for this many days after they were played;
// pass --all-sheets to retry everything (e.g. after improving the parser).
const SHEET_RETRY_DAYS = 14;
const SHEET_DELAY_MS = 300;
const ALL_SHEETS = process.argv.includes('--all-sheets');
// The scoresheet step feeds the private coaching tool (coach/, a separate private repo) and only runs when asked for:
// `npm run scrape:sheets`. The public site and its scheduled refresh never run it, and coach/ is
// not published, so that code is loaded on demand.
const SHEETS = ALL_SHEETS || process.argv.includes('--sheets');

const VENUE_ADDRESSES = {
  'Idrætshuset':      'Gunnar Nu Hansens Plads 7, 2100 København Ø',
  'Sundbyhal 1':      'Englandsvej 61, 2300 København S',
  'Sundbyhal 2':      'Englandsvej 61, 2300 København S',
  'Ny Holtehal':      'Kongevejen 464, 2840 Holte',
  'Kildeskovshal 1':  'Adolphsvej 25, 2820 Gentofte',
  'Lyngehallen':      'Idrætsvej 14, 3540 Lynge',
  'Engelsborghallen': 'Engelsborgvej 93, 2800 Kgs. Lyngby',
  'Kedelhallen':      'Nyelandsvej 75, 2000 Frederiksberg',
  'Bülowsvejhallen':  'Bülowsvej 34, 1870 Frederiksberg C',
  'Buddingehallen':   'Kildebakkegårds Alle 155, 2860 Søborg',
};

function mapsUrl(venue) {
  const addr = VENUE_ADDRESSES[venue];
  return addr ? `https://maps.google.com/maps?q=${encodeURIComponent(addr)}` : null;
}

// "27-09-26" → "2026-09-27"
function parseDate(raw) {
  const [d, m, y] = raw.trim().split('-');
  return `20${y}-${m}-${d}`;
}

async function fetchHtml(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
  return cheerio.load(await res.text());
}

async function scrapeStandings(puljeId) {
  const $ = await fetchHtml(`${BASE}/Pulje-Stilling.aspx?PuljeId=${puljeId}`);
  const teams = [];

  $('table.srPoolPosition tr.srOdd, table.srPoolPosition tr.srEven').each((_, row) => {
    const cell = cls => $(row).find(`td.${cls}`).text().trim();
    const name = $(row).find('td.c02 a').text().trim();
    if (!name) return;

    const setsWon  = parseInt(cell('c08')) || 0;
    const setsLost = parseInt(cell('c10')) || 0;

    teams.push({
      pos:  parseInt(cell('c01')) || teams.length + 1,
      name,
      k:    parseInt(cell('c04')) || 0,
      v:    parseInt(cell('c05')) || 0,
      t:    parseInt(cell('c07')) || 0,
      sets: (setsWon || setsLost) ? `${setsWon}-${setsLost}` : '—',
      pts:  parseInt(cell('c12')) || 0,
    });
  });

  return teams;
}

function normalizeScore(raw) {
  if (!raw) return null;

  const cleaned = raw
    .replace(/\u2013|\u2014/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return null;

  const match = cleaned.match(/^(\d{1,2})\s*[-:]\s*(\d{1,2})(?:\s*\(.+\))?$/);
  if (!match) return null;

  return `${match[1]}-${match[2]}`;
}

async function scrapeFixtures(puljeId) {
  const $ = await fetchHtml(`${BASE}/Pulje-Komplet-Kampprogram.aspx?PuljeId=${puljeId}`);
  const fixtures = [];

  $('tr.srOdd, tr.srEven').each((_, row) => {
    const $row = $(row);
    const cell = cls => $row.find(`td.${cls}`);

    // Date cell contains "DD-MM-YY\nkl. HH:MM"
    const dateText = cell('c02').text().replace(/kl\.\s*/g, '').trim();
    const parts    = dateText.split(/\s+/).filter(Boolean);
    if (parts.length < 2) return;

    const home  = cell('c03').find('a').text().trim();
    const away  = cell('c04').find('a').text().trim();
    if (!home || !away) return;

    const venue   = cell('c05').find('a').text().trim();
    const resultRaw = cell('c06').text().trim();
    const score   = normalizeScore(resultRaw);
    const matchHref = cell('c01').find('a').attr('href');
    const matchId = matchHref
      ? new URL(matchHref, BASE).searchParams.get('KampId')
      : null;

    fixtures.push({
      matchId: matchId ? parseInt(matchId, 10) : null,
      date:    parseDate(parts[0]),
      time:    parts[1],
      home,
      away,
      venue,
      mapsUrl: mapsUrl(venue),
      score,
    });
  });

  return fixtures;
}


const sleep = ms => new Promise(r => setTimeout(r, ms));
const squash = s => (s || '').replace(/\s+/g, '').toLowerCase();

/**
 * Cross-checks a parsed sheet against the fixture it was fetched for. Throws if it is the wrong
 * match. Returns a note when the sheet is right but disagrees with the official result
 * (e.g. a result that was awarded after the match).
 */
function assertSheetMatchesFixture(stored, fixture) {
  const sameOrder = squash(stored.teams.A) === squash(fixture.home) && squash(stored.teams.B) === squash(fixture.away);
  if (!sameOrder) throw new Error(`teams differ: sheet "${stored.teams.A}" v "${stored.teams.B}", fixture "${fixture.home}" v "${fixture.away}"`);
  if (!stored.sets.length) throw new Error('no set passed validation');

  const [hs, as] = fixture.score.split('-').map(Number);
  if (stored.sets.length + stored.skipped.length !== hs + as) {
    return `${stored.sets.length + stored.skipped.length} sets were played, official result is ${fixture.score}`;
  }
  if (stored.skipped.length) return null; // partial: winners cannot be compared
  const wonA = stored.sets.filter(x => x.final[0] > x.final[1]).length;
  return wonA === hs ? null : `sheet says ${wonA}-${stored.sets.length - wonA}, official result is ${fixture.score}`;
}

// One match per line keeps git diffs readable.
function writeSheetStore(file, store) {
  const lines = Object.entries(store.matches).map(([id, m]) => `  ${JSON.stringify(id)}: ${JSON.stringify(m)}`);
  writeFileSync(file,
    `{\n "updatedAt": ${JSON.stringify(store.updatedAt)},\n "backfilled": ${store.backfilled},\n "matches": {\n${lines.join(',\n')}\n }\n}\n`,
    'utf8');
}

// The API occasionally answers 500 (a file lock on their server); a retry normally succeeds.
async function fetchRetry(url, attempts = 3) {
  let last;
  for (let i = 0; i < attempts; i++) {
    try {
      last = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (last.status < 500) return last;
    } catch (err) {
      if (i === attempts - 1) { err.transient = true; throw err; }
    }
    await sleep(1000 * (i + 1));
  }
  return last;
}

async function fetchOk(url) {
  const res = await fetchRetry(url);
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.transient = res.status >= 500;
    throw err;
  }
  return res;
}

async function scrapeSheets(puljeId, fixtures) {
  const { parseScoresheet, toStored } = await import('./coach/lib/scoresheet.js');
  const { extractEventRows, parseEventLog, mergeEventLog } = await import('./coach/lib/eventlog.js');
  const file = `coach/data/sheets-${puljeId}.json`;
  const store = existsSync(file)
    ? JSON.parse(readFileSync(file, 'utf8'))
    : { updatedAt: null, backfilled: false, matches: {} };

  const cutoff = new Date(Date.now() - SHEET_RETRY_DAYS * 864e5).toISOString().slice(0, 10);
  const todo = fixtures.filter(f =>
    f.matchId && f.score &&
    (!store.matches[f.matchId]?.log || (ALL_SHEETS && store.matches[f.matchId].skipped.length)) &&
    (ALL_SHEETS || !store.backfilled || f.date >= cutoff));

  console.log(`[${puljeId}] Scoresheets: ${Object.keys(store.matches).length} cached, ${todo.length} to fetch`);
  let added = 0;
  let transientFailures = 0;
  for (const f of todo) {
    try {
      // 1) the Kampskema PDF (line-ups, substitutions, service order) — skipped if already cached
      // reuse the parsed PDF only if it is complete and just lacks the event log; otherwise parse it again
      const cached = store.matches[f.matchId];
      let stored = cached && !cached.log && !cached.skipped.length ? structuredClone(cached) : null; // never mutate the cache until validated
      if (!stored) {
        const res = await fetchOk(SHEET_URL + f.matchId);
        stored = toStored(await parseScoresheet(await res.arrayBuffer()));
        await sleep(SHEET_DELAY_MS);
      }
      // 2) the event log on the match page (libero swaps + independent check of the rally order)
      const page = await (await fetchOk(`${BASE}/Kamp-Information.aspx?KampId=${f.matchId}`)).text();
      const rows = extractEventRows(cheerio.load(page));
      if (!rows.length) throw new Error('no event log on the match page');
      mergeEventLog(stored, parseEventLog(rows, stored.teams));
      const note = assertSheetMatchesFixture(stored, f);
      if (note) { stored.officialResult = f.score; console.warn(`  ! match ${f.matchId} (${f.home} v ${f.away}): ${note}`); }
      if (stored.skipped.length) console.warn(`  ! match ${f.matchId} (${f.home} v ${f.away}): ${stored.skipped.length} set(s) skipped: ${JSON.stringify(stored.skipped)}`);
      store.matches[f.matchId] = stored;
      added++;
    } catch (err) {
      if (err.transient) transientFailures++;
      console.warn(`  ✗ match ${f.matchId} (${f.home} v ${f.away}): ${err.message}`);
    }
    await sleep(SHEET_DELAY_MS);
  }

  // The backfill (all historic matches) counts as done only after a pass without transient errors.
  const backfilledNow = store.backfilled || transientFailures === 0;
  if (added || backfilledNow !== store.backfilled) {
    store.backfilled = backfilledNow;
    store.updatedAt = new Date().toISOString();
    writeSheetStore(file, store);
    console.log(`  ✓ ${file} written (+${added})`);
  }
}

async function scrapeLeague(puljeId) {
  console.log(`\n[${puljeId}] Fetching standings...`);
  const teams = await scrapeStandings(puljeId);
  console.log(`  → ${teams.length} teams`);

  console.log(`[${puljeId}] Fetching fixtures...`);
  const fixtures = await scrapeFixtures(puljeId);
  console.log(`  → ${fixtures.length} fixtures`);

  if (!teams.length || !fixtures.length) {
    console.error(`  ✗ Empty data for ${puljeId} — skipping to avoid overwriting good data.`);
    return;
  }

  const file = `data/data-${puljeId}.json`;
  // Set scores ("25-20 22-25 …", home team first) are the one thing the public page takes from the
  // scoresheets. They are carried over from the previous file, so the scheduled refresh keeps them.
  const before = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).fixtures || [] : [];
  const known = new Map(before.filter(f => f.matchId && f.sets).map(f => [f.matchId, f]));
  for (const f of fixtures) if (known.get(f.matchId)?.score === f.score) f.sets = known.get(f.matchId).sets;
  const write = () => {
    writeFileSync(file, JSON.stringify({ updatedAt: new Date().toISOString(), teams, fixtures }, null, 2), 'utf8');
    console.log(`  ✓ ${file} written`);
  };
  write();

  if (SHEETS) {
    try {
      await scrapeSheets(puljeId, fixtures);
    } catch (err) {
      console.warn(`  ✗ scoresheets for ${puljeId} skipped: ${err.message}`);
    }
  }
  if (addSetScores(puljeId, fixtures)) write();
}

/** Fills `sets` on played fixtures from the local scoresheet store, if there is one. Returns true if anything changed. */
function addSetScores(puljeId, fixtures) {
  const file = `coach/data/sheets-${puljeId}.json`;
  if (!existsSync(file)) return false;
  const { matches } = JSON.parse(readFileSync(file, 'utf8'));
  let changed = false;
  for (const f of fixtures) {
    const m = matches[f.matchId];
    if (!m || !f.score || m.officialResult || m.skipped?.length) continue; // only whole matches that agree with the official result
    const [hs, as] = f.score.split('-').map(Number);
    if (m.sets.length !== hs + as || m.sets.filter(x => x.final[0] > x.final[1]).length !== hs) continue;
    const sets = m.sets.map(x => x.final.join('-')).join(' ');
    if (f.sets !== sets) { f.sets = sets; changed = true; }
  }
  return changed;
}

async function main() {
  for (const id of PULJE_IDS) {
    await scrapeLeague(id);
  }
  console.log('\nDone.');
}

main().catch(err => { console.error(err.message); process.exit(1); });

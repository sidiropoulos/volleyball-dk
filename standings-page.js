// Page logic for index.html: league table, results and fixtures.
import { MY, SEASON, leagueById, L, state, esc, logoImg, mountChrome, leaguePicker, footer, longDate, shortDate, today, hasAnalysis, whenAnalysisKnown, ANALYSIS, S, tabbar } from './assets/common.js';

const PREVIEW = 6; // matches shown in each list before "show all"

const hash = new URLSearchParams(location.hash.slice(1));
let leagueId = parseInt(hash.get('l')) || parseInt(localStorage.getItem('leagueId')) || MY.league;
if (!leagueById(leagueId)) leagueId = MY.league;
let team = hash.get('t') || null;   // selected team (filters both lists and opens the team panel)
let data = null;                    // { updatedAt, teams, fixtures }
let showAll = { results: false, fixtures: false };

const num = (x, d = 0) => x.toFixed(d).replace('.', state.lang === 'da' ? ',' : '.');
const pct = x => num(x * 100) + '%';
const isMine = name => leagueId === MY.league && name === MY.team;

// ---- derived from the fixture list ------------------------------------------------------
/** [homeSets, awaySets] of a played fixture, or null. */
const setsOf = f => { const m = /^(\d+)\s*-\s*(\d+)$/.exec(f.score || ''); return m ? [+m[1], +m[2]] : null; };
const played = () => data.fixtures.filter(f => setsOf(f)).sort((a, b) => b.date.localeCompare(a.date) || (b.time || '').localeCompare(a.time || ''));
const upcoming = () => data.fixtures.filter(f => !setsOf(f)).sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
const involves = (f, t) => f.home === t || f.away === t;

/** A team's played matches, oldest first: [{ f, home, opp, us, them, won }] */
function record(name) {
  return played().filter(f => involves(f, name)).reverse().map(f => {
    const [h, a] = setsOf(f), home = f.home === name;
    return { f, home, opp: home ? f.away : f.home, us: home ? h : a, them: home ? a : h, won: (home ? h : a) > (home ? a : h) };
  });
}
function streak(rec) {
  if (!rec.length) return null;
  const last = rec[rec.length - 1].won; let n = 0;
  for (let i = rec.length - 1; i >= 0 && rec[i].won === last; i--) n++;
  return { won: last, n };
}

/** Set scores of a played fixture as [[home, away], …], when the data file has them. */
const setScores = f => (f.sets ? f.sets.split(' ').map(x => x.split('-').map(Number)) : null);

// ---- rendering -----------------------------------------------------------------------------
function applyStaticText() {
  const lg = leagueById(leagueId);
  document.title = `${lg.name[state.lang]} · ${L('Stilling', 'Standings')}`;
  document.getElementById('eyebrow').textContent = S('Volley DK', 'Volleyball Danmark');
  document.getElementById('h1').textContent = lg.name[state.lang];
  document.getElementById('lede').textContent = `${lg.region[state.lang]} · ${L('Sæson', 'Season')} ${SEASON}`;
  leaguePicker(document.getElementById('leagues'), leagueId, selectLeague);
}
function writeHash() {
  const h = new URLSearchParams();
  h.set('l', leagueId);
  if (team) h.set('t', team);
  history.replaceState(null, '', '#' + h.toString());
}
async function selectLeague(id) {
  leagueId = id; team = null; showAll = { results: false, fixtures: false };
  localStorage.setItem('leagueId', id);
  applyStaticText();
  await load();
}
function selectTeam(name, scroll) {
  team = team === name ? null : name;
  showAll = { results: false, fixtures: false };
  render();
  if (team && scroll) document.getElementById('sec-team')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function load() {
  const out = document.getElementById('out');
  out.innerHTML = `<p class="empty">${L('Henter data…', 'Loading data…')}</p>`;
  data = null;
  const id = leagueId;
  try {
    const res = await fetch(`./data/data-${id}.json`);
    if (!res.ok) throw new Error(res.status);
    data = await res.json();
  } catch {
    out.innerHTML = `<p class="empty">${L('Ingen data fundet. Kør <code>npm run scrape</code> og vis siden med <code>npm run serve</code>.', 'No data found. Run <code>npm run scrape</code>, then serve the page with <code>npm run serve</code>.')}</p>`;
    return;
  }
  if (team && !data.teams.some(t => t.name === team)) team = null;
  render();
}

function render() {
  if (!data) return;
  document.getElementById('out').innerHTML = nextHtml() + standingsHtml() + teamHtml() + listHtml('results') + listHtml('fixtures') + figuresHtml();
  wire();
  tabbar([
    { id: 'sec-table', label: L('Stilling', 'Table') },
    ...(played().length ? [{ id: 'sec-results', label: L('Resultater', 'Results') }] : []),
    { id: 'sec-fixtures', label: L('Kampe', 'Fixtures') },
    ...(hasAnalysis() ? [{ href: `${ANALYSIS}#l=${leagueId}${team ? '&t=' + encodeURIComponent(team) : ''}`, label: L('Analyse', 'Analysis') }] : []),
  ]);
  writeHash();
  footer(document.getElementById('footer'), leagueId, data.updatedAt);
}

// Section headings: plain in the clean skin, cabinet talk in the arcade skin.
const TITLES = {
  table: () => [L('High scores', 'High scores'), L('Stilling', 'Table')],
  team: () => [L('Vælg spiller', 'Player select'), L('Valgt hold', 'Selected team')],
  results: () => [L('Seneste kampe', 'Last games'), L('Resultater', 'Results')],
  fixtures: () => [L('Næste kampe', 'Next games'), L('Kommende kampe', 'Fixtures')],
  figs: () => [L('Bonusbane', 'Bonus stage'), L('Ligaen i tal', 'The league in numbers')],
};
function heading(kind) {
  return S(...TITLES[kind]());
}
const rank = n => S(state.lang === 'da' ? `${n}.` : `${n}${n % 10 === 1 && n !== 11 ? 'ST' : n % 10 === 2 && n !== 12 ? 'ND' : n % 10 === 3 && n !== 13 ? 'RD' : 'TH'}`, `${n}`);

/** The next match of the followed team (or of the league): a "VS" screen in the arcade skin, a plain card otherwise. */
function nextHtml() {
  const who = team || (data.teams.some(t => isMine(t.name)) ? MY.team : null);
  const n = upcoming().find(f => f.date >= today() && (!who || involves(f, who)));
  if (!n) return '';
  const maps = n.mapsUrl || `https://maps.google.com/maps?q=${encodeURIComponent(n.venue || '')}`;
  const live = n.matchId && n.date === today();
  const side = name => `<button data-team="${esc(name)}">${logoImg(name)}<span>${esc(name)}</span></button>`;
  return `<section id="sec-next"><div class="vs">
    <div class="k">${n.date === today() ? L('I dag', 'Today') : L('Næste kamp', 'Next match')} · ${longDate(n.date)}${S(' · ' + esc(n.time || ''), '')}</div>
    <div class="m">${side(n.home)}<i>${S('VS', esc(n.time || '–'))}</i>${side(n.away)}</div>
    ${n.venue ? `<div class="w"><a href="${esc(maps)}" target="_blank" rel="noopener">${esc(n.venue)}</a></div>` : ''}
    ${live ? `<a class="start" href="https://kampskema.volleyball.dk/Tablet?matchId=${encodeURIComponent(n.matchId)}&sideSwitch=False" target="_blank" rel="noopener">▶ ${L('Livescore', 'Live score')}</a>` : S(`<div class="start">▶ ${L('Gør klar', 'Get ready')}</div>`, '')}
  </div></section>`;
}

function formHtml(rec) {
  const last = rec.slice(-5), pad = Array(5 - last.length).fill(null);
  return `<span class="form">${[...pad, ...last].map(r => r
    ? `<i class="${r.won ? 'w' : 'l'}" data-tip="${esc(`${shortDate(r.f.date)} ${r.home ? L('hjemme mod', 'home v') : L('ude mod', 'away v')} ${r.opp}\n${r.us}–${r.them}`)}">${r.won ? L('V', 'W') : L('T', 'L')}</i>`
    : '<i class="n"></i>').join('')}</span>`;
}

function standingsHtml() {
  const started = data.teams.some(t => t.k > 0);
  const next = name => upcoming().find(f => involves(f, name));
  const rows = data.teams.map(t => {
    const rec = record(t.name), n = next(t.name);
    const [sw, sl] = String(t.sets).split('-').map(Number);
    const ratio = Number.isFinite(sw) && Number.isFinite(sl) ? (sl ? num(sw / sl, 2) : sw ? '∞' : '–') : '–';
    const opp = n ? (n.home === t.name ? n.away : n.home) : null;
    return `<tr data-team="${esc(t.name)}" class="${team === t.name ? 'sel' : isMine(t.name) ? 'me' : ''}" tabindex="0">
      <td class="pos">${rank(+t.pos)}</td>
      <td class="l"><div class="tm">${logoImg(t.name)}<span class="team-btn">${esc(t.name)}</span></div></td>
      <td>${t.k}</td><td>${t.v}</td><td>${t.t}</td>
      <td class="hide-xs">${esc(t.sets)}</td><td class="hide-sm">${ratio}</td>
      <td class="c">${formHtml(rec)}</td>
      <td class="l hide-sm">${n ? `<span class="nxt" title="${esc(opp)}">${logoImg(opp, 'sm')}${shortDate(n.date)} ${n.home === t.name ? L('H', 'H') : L('U', 'A')}</span>` : '<span class="muted">–</span>'}</td>
      <td class="pts">${S(String(t.pts).padStart(3, '0'), t.pts)}</td></tr>`;
  }).join('');
  const done = played().length, total = data.fixtures.length;
  return `<section id="sec-table">
    <header class="ghead"><h2>${heading('table')}</h2><p>${started ? `${done} ${L('af', 'of')} ${total} ${L('kampe spillet', 'matches played')}` : L('Sæsonen er ikke begyndt endnu', 'The season has not started yet')}</p></header>
    <div class="card"><div class="tbl-wrap"><table class="league"><thead><tr>
      <th class="l">#</th><th class="l">${L('Hold', 'Team')}</th>
      <th title="${L('Kampe', 'Played')}">${L('K', 'P')}</th><th title="${L('Vundet', 'Won')}">${L('V', 'W')}</th><th title="${L('Tabt', 'Lost')}">${L('T', 'L')}</th>
      <th class="hide-xs">${L('Sæt', 'Sets')}</th><th class="hide-sm" title="${L('Vundne sæt pr. tabt sæt', 'Sets won per set lost')}">${L('Kvot.', 'Ratio')}</th>
      <th class="c">${L('Form', 'Form')}</th><th class="l hide-sm">${L('Næste', 'Next')}</th><th>${L('Point', 'Pts')}</th>
    </tr></thead><tbody>${rows}</tbody></table></div>
    <div class="tablekey"><span><span class="form"><i class="w">${L('V', 'W')}</i><i class="l">${L('T', 'L')}</i></span>${L('seneste fem kampe, nyeste til højre', 'last five matches, newest on the right')}</span><span class="hide-sm">${L('H hjemme · U ude', 'H home · A away')}</span></div></div>
  </section>`;
}

function teamHtml() {
  if (!team) return '';
  const t = data.teams.find(x => x.name === team), rec = record(team);
  const wl = list => `${list.filter(r => r.won).length}–${list.filter(r => !r.won).length}`;
  const best = Math.max(0, ...rec.map(r => Math.max(r.us, r.them)));           // 3 in best-of-5, 2 in best-of-3
  const decider = rec.filter(r => r.us + r.them === 2 * best - 1);
  const clean = rec.filter(r => r.won && r.them === 0).length;
  const st = streak(rec);
  const split = (v, label) => `<div><b>${v}</b><span>${label}</span></div>`;
  return `<section id="sec-team">
    <header class="ghead"><h2>${heading('team')}</h2></header>
    <div class="team-panel">
      <div class="team-head">${logoImg(team, 'lg')}
        <div><h3>${esc(team)}</h3><p>${L('Nr.', 'No.')} ${t.pos} · ${t.pts} ${L('point', 'points')} · ${t.k} ${L('kampe', 'matches')}</p></div>
        <div class="acts">${hasAnalysis() ? `<a class="go" href="${ANALYSIS}#l=${leagueId}&t=${encodeURIComponent(team)}">${L('Analyse', 'Analysis')} →</a>` : ''}<button class="go ghost" id="clear-team">${L('Vis alle hold', 'Show all teams')}</button></div>
      </div>
      ${rec.length ? `<div class="splits">
        ${split(wl(rec.filter(r => r.home)), L('Hjemme V–T', 'Home W–L'))}
        ${split(wl(rec.filter(r => !r.home)), L('Ude V–T', 'Away W–L'))}
        ${split(esc(t.sets), L('Sæt', 'Sets'))}
        ${split(clean, L(`Sejre ${best}–0`, `${best}–0 wins`))}
        ${split(wl(decider), L('Afgørende sæt V–T', 'Deciding set W–L'))}
        ${split(`${st.n} ${st.won ? L(st.n === 1 ? 'sejr' : 'sejre', st.n === 1 ? 'win' : 'wins') : L('nederlag', st.n === 1 ? 'loss' : 'losses')}`, L('Aktuel stime', 'Current streak'))}
      </div>` : ''}
    </div>
  </section>`;
}

/** One match as a small scoreboard: two team lines, set points in columns, sets won at the end. */
function fixtureRow(f) {
  const s = setsOf(f), sets = s && setScores(f);
  const line = (name, i) => {
    const won = s && s[i] > s[1 - i];
    return `<div class="trow${s ? (won ? ' won' : ' lost') : ''}">${logoImg(name, 'sm')}<button data-team="${esc(name)}">${esc(name)}</button>
      ${sets ? `<span class="pp">${sets.map(x => `<i class="${x[i] > x[1 - i] ? 'w' : ''}">${x[i]}</i>`).join('')}</span>` : ''}
      ${s ? `<b class="tot">${s[i]}</b>` : ''}</div>`;
  };
  return `<div class="fx${s ? '' : ' next'}">
    ${s ? '' : `<span class="time">${esc(f.time || '')}</span>`}
    <div class="teams">${line(f.home, 0)}${line(f.away, 1)}</div>
    <div class="meta">${matchLinks(f, s)}</div>
  </div>`;
}

function matchLinks(f, s) {
  const maps = f.mapsUrl || `https://maps.google.com/maps?q=${encodeURIComponent(f.venue || '')}`;
  const links = [];
  if (f.venue) links.push(`<a href="${esc(maps)}" target="_blank" rel="noopener">${esc(f.venue)}</a>`);
  if (s && f.sets && hasAnalysis()) links.push(`<a href="${ANALYSIS}#l=${leagueId}&t=${encodeURIComponent(team && involves(f, team) ? team : f.home)}&m=${f.matchId}">${L('Sætforløb', 'Set flow')} →</a>`);
  else if (!s && f.matchId && f.date <= today()) links.push(`<a href="https://kampskema.volleyball.dk/Tablet?matchId=${encodeURIComponent(f.matchId)}&sideSwitch=False" target="_blank" rel="noopener">${L('Livescore', 'Live score')} ↗</a>`);
  return links.join('<span>·</span>');
}
function listHtml(kind) {
  let list = kind === 'results' ? played() : upcoming();
  if (team) list = list.filter(f => involves(f, team));
  const total = list.length;
  if (!total && kind === 'results' && !played().length) return '';
  const shown = showAll[kind] ? list : list.slice(0, PREVIEW);
  let html = '', day = null;
  for (const f of shown) {
    if (f.date !== day) {
      if (day) html += '</div>';
      day = f.date;
      html += `<div class="day${day === today() ? ' today' : ''}"><span>${longDate(day)}</span>${day === today() ? `<span>${L('i dag', 'today')}</span>` : ''}</div><div class="fxs">`;
    }
    html += fixtureRow(f);
  }
  if (day) html += '</div>';
  return `<section id="sec-${kind}">
    <header class="ghead"><h2>${heading(kind)}</h2><p>${team ? esc(team) + ' · ' : ''}${total} ${L('kampe', 'matches')}</p></header>
    ${total ? html : `<p class="empty">${L('Ingen kampe.', 'No matches.')}</p>`}
    ${total > PREVIEW ? `<button class="go ghost more-btn" data-more="${kind}">${showAll[kind] ? L('Vis færre', 'Show fewer') : L(`Vis alle ${total}`, `Show all ${total}`)}</button>` : ''}
  </section>`;
}

function figuresHtml() {
  const p = played();
  if (p.length < 4) return '';
  const best = Math.max(...p.map(f => Math.max(...setsOf(f))));
  const homeWins = p.filter(f => setsOf(f)[0] > setsOf(f)[1]).length;
  const deciders = p.filter(f => setsOf(f)[0] + setsOf(f)[1] === 2 * best - 1).length;
  const clean = p.filter(f => Math.min(...setsOf(f)) === 0).length;
  const fig = (v, label, note = '') => `<div class="fig"><b>${v}</b><span>${label}</span>${note ? `<small>${note}</small>` : ''}</div>`;
  return `<section id="sec-figs">
    <header class="ghead"><h2>${heading('figs')}</h2><p>${p.length} ${L('spillede kampe', 'matches played')}</p></header>
    <div class="figs">
      ${fig(pct(homeWins / p.length), L('Hjemmesejre', 'Home wins'), `${homeWins} ${L('af', 'of')} ${p.length}`)}
      ${fig(pct(clean / p.length), L(`Afgjort ${best}–0`, `Decided ${best}–0`), `${clean} ${L('kampe', 'matches')}`)}
      ${fig(pct(deciders / p.length), L('Gik til afgørende sæt', 'Went to a deciding set'), `${deciders} ${L('kampe', 'matches')}`)}
    </div>
  </section>`;
}

function wire() {
  const out = document.getElementById('out');
  for (const tr of out.querySelectorAll('tr[data-team]')) {
    tr.onclick = () => selectTeam(tr.dataset.team, true);
    tr.onkeydown = e => { if (e.key === 'Enter') selectTeam(tr.dataset.team, true); };
  }
  for (const b of out.querySelectorAll('button[data-team]')) b.onclick = () => { if (team !== b.dataset.team) selectTeam(b.dataset.team, true); };
  for (const b of out.querySelectorAll('[data-more]')) b.onclick = () => { showAll[b.dataset.more] = !showAll[b.dataset.more]; render(); };
  const c = document.getElementById('clear-team');
  if (c) c.onclick = () => selectTeam(team);
}

function wireTips() {
  const tip = document.getElementById('tip');
  const show = (el, x, y) => {
    tip.textContent = el.dataset.tip; tip.classList.add('on');
    const r = tip.getBoundingClientRect();
    tip.style.left = Math.max(6, Math.min(window.innerWidth - r.width - 6, x - r.width / 2)) + 'px';
    tip.style.top = (y - r.height - 14 < 6 ? y + 18 : y - r.height - 14) + 'px';
  };
  const on = e => { const el = e.target.closest?.('[data-tip]'); el ? show(el, e.clientX, e.clientY) : tip.classList.remove('on'); };
  document.addEventListener('pointermove', on);
  document.addEventListener('pointerdown', on);
  document.addEventListener('scroll', () => tip.classList.remove('on'), { passive: true });
}

mountChrome({ page: 'standings', onLang: () => { applyStaticText(); render(); } });
if (!hasAnalysis()) whenAnalysisKnown(ok => { if (ok) render(); });
applyStaticText();
wireTips();
load();

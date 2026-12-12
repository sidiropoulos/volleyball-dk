// Shared by both pages: league list, logos, language, theme, and the page chrome (top bar, league picker, footer).

export const SEASON = '2026/27';
export const MY = { league: 4128, team: 'KSV' }; // the coach's own team: default view, highlighted in tables

export const GROUPS = [
  { key: 'women', label: { da: 'Damer', en: 'Women' } },
  { key: 'men',   label: { da: 'Herrer', en: 'Men' } },
  { key: 'mix',   label: { da: 'Mix', en: 'Mix' } },
];
export const LEAGUES = [
  { id: 4128, group: 'women', tab: 'D1 & D2', name: { da: '1. Division Kvinder', en: '1st Division Women' }, region: { da: 'Øst', en: 'East' } },
  { id: 4125, group: 'women', tab: 'D3', name: { da: '2. Division Kvinder', en: '2nd Division Women' }, region: { da: 'Øst', en: 'East' } },
  { id: 4133, group: 'women', tab: 'D4', name: { da: 'Danmarksserie Damer', en: 'Danmarksserie Women' }, region: { da: 'Sjælland', en: 'Sjælland' } },
  { id: 4139, group: 'women', tab: 'D5', name: { da: 'Serie 3 Damer', en: 'Serie 3 Women' }, region: { da: 'Sjælland', en: 'Sjælland' } },
  { id: 4118, group: 'men',   tab: 'H1', name: { da: '1. Division Herrer', en: '1st Division Men' }, region: { da: 'Øst', en: 'East' } },
  { id: 4130, group: 'men',   tab: 'H2', name: { da: 'Danmarksserie Herrer', en: 'Danmarksserie Men' }, region: { da: 'Sjælland', en: 'Sjælland' } },
  { id: 4132, group: 'men',   tab: 'H3', name: { da: 'Serie 3 Herrer', en: 'Serie 3 Men' }, region: { da: 'Sjælland', en: 'Sjælland' } },
  { id: 4136, group: 'mix',   tab: 'Mix 1',  name: { da: 'Mix 1', en: 'Mix 1' }, region: { da: 'Sjælland', en: 'Sjælland' } },
  { id: 4137, group: 'mix',   tab: 'Mix 2',  name: { da: 'Mix 2', en: 'Mix 2' }, region: { da: 'Sjælland', en: 'Sjælland' } },
];
export const leagueById = id => LEAGUES.find(l => l.id === id);

const LOGOS = {
  'Aarby Volley': 'aarby.png', 'CBS Sport': 'cbs.png', 'Amager Volley': 'amagervolley.jpg', 'Amager VK': 'amagervolley.jpg',
  'B1960': 'b1960.webp', 'Brøndby VK': 'brondby-VK.jpg', 'Brøndby VK Wildcard': 'brondby-VK.jpg', 'DTU Volley': 'DTU.jpg',
  'Enghave VK': 'enghave.jpg', 'Farum-Holte': 'Farum-Holte_.jpg', 'Farum VK': 'farum.jpg', 'Frederiksberg Volley': 'frederiksberg.jpg',
  'Gentofte Volley': 'genrofte.jpg', 'Glostrup IC': 'glostrup.png', 'Grøndal EV': 'grondal.jpg', 'Helsingør VK': 'helsingor.jpg',
  'Hillerød G&I': 'hillerod.png', 'Hvidovre VK': 'hvidovre-vk.jpg', 'Ishøj Volley': 'ishoj.jpg', 'Kanalbyens IF': 'Kanalbyens_IF.png',
  'KSV': 'KSV.png', 'KV 61': 'kv61.jpg', 'Lyngby-Gladsaxe Volley': 'lyngby_gladsaxe.jpg', 'Lyngby-Gladsaxe WC': 'lyngby_gladsaxe.jpg',
  'Lynge Uggeløse': 'lynge.svg', 'Pan Volley': 'pan.png', 'Rosenlund Volley': 'roselund.png', 'Roskilde VK': 'roskilde.png',
  'RS Rødovre': 'rs_rodovre.png', 'Tårnfalkene': 'taarnfalkene.jpg', 'Taastrup IK': 'taastrup_ik.png', 'Team Køge': 'team_koge.jpg',
  'VK Holbæk': 'holbaek.jpg', 'VK Næstved': 'vk_naestved.png', 'VK Vestsjælland': 'vk_vestsjaelland.png', 'VLI': 'VLI.webp',
};
/** Logo path for a team; "KSV.3" and "Farum VK 2" reuse the club's logo. */
export function logoFor(name) {
  const hit = LOGOS[name] || LOGOS[name.replace(/\.\d+$/, '').trim()] || LOGOS[name.replace(/\s+\d+$/, '').trim()];
  return hit ? `logos/${hit}` : null;
}
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function logoImg(name, cls = '') {
  const src = logoFor(name);
  return src ? `<img class="logo ${cls}" src="${esc(src)}" alt="" loading="lazy">` : `<span class="logo none ${cls}"></span>`;
}

// ---- language and theme (shared across both pages through localStorage) --------------
const hash = new URLSearchParams(location.hash.slice(1));
export const state = {
  lang: hash.get('lang') || localStorage.getItem('lang') || 'da',
  theme: hash.get('theme') || localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
};
export const L = (da, en) => (state.lang === 'da' ? da : en);
const MONTHS = { da: ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'], en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] };
const DAYS = { da: ['søn', 'man', 'tir', 'ons', 'tor', 'fre', 'lør'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };
export const monthName = m => MONTHS[state.lang][m - 1];
/** "lør 12. dec" / "Sat 12 Dec" from an ISO date. */
export function longDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const wd = DAYS[state.lang][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return state.lang === 'da' ? `${wd} ${d}. ${monthName(m)}` : `${wd} ${d} ${monthName(m)}`;
}
export const shortDate = iso => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
export const today = () => new Date().toISOString().slice(0, 10);

const MOON = '<path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/>';
const SUN = '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8L6 18M18 6l1.8-1.8"/>';
function applyTheme() {
  document.documentElement.classList.toggle('dark', state.theme === 'dark');
  const icon = document.getElementById('theme-icon');
  if (icon) icon.innerHTML = state.theme === 'dark' ? SUN : MOON;
}
applyTheme(); // before first paint

/**
 * The analysis page is a private tool that is not published. Links to it only appear where it exists
 * (a local copy); the answer is remembered for the session so the link does not flicker in.
 */
let analysis = sessionStorage.getItem('analysis');
const analysisCheck = analysis != null ? Promise.resolve(analysis === '1')
  : fetch('rotations.html', { method: 'HEAD' }).then(r => r.ok, () => false).then(ok => { analysis = ok ? '1' : '0'; sessionStorage.setItem('analysis', analysis); return ok; });
export const hasAnalysis = () => analysis === '1';
export const whenAnalysisKnown = fn => analysisCheck.then(fn);

/**
 * Draws the top bar and footer shell. `page` is 'standings' or 'analysis'.
 * `extraTools` is HTML for page-specific round buttons; `onLang` re-renders the page after a language switch.
 */
export function mountChrome({ page, extraTools = '', onLang }) {
  const bar = document.getElementById('topbar');
  const draw = () => {
    document.documentElement.lang = state.lang;
    bar.innerHTML = `<nav aria-label="${L('Sider', 'Pages')}">
        <a href="index.html"${page === 'standings' ? ' aria-current="page"' : ''}>${L('Stilling', 'Standings')}</a>
        ${hasAnalysis() || page === 'analysis' ? `<a href="rotations.html"${page === 'analysis' ? ' aria-current="page"' : ''}>${L('Analyse', 'Analysis')}</a>` : ''}
      </nav>
      <div class="tools">${extraTools}
        <button class="tool" id="theme-toggle" title="${L('Lyst / mørkt', 'Light / dark')}"><svg id="theme-icon" viewBox="0 0 24 24"></svg></button>
        <button class="tool" id="lang-toggle" title="${L('Switch to English', 'Skift til dansk')}">${state.lang === 'da' ? 'EN' : 'DA'}</button>
      </div>`;
    applyTheme();
    document.getElementById('theme-toggle').onclick = () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('theme', state.theme); applyTheme(); };
    document.getElementById('lang-toggle').onclick = () => { state.lang = state.lang === 'da' ? 'en' : 'da'; localStorage.setItem('lang', state.lang); draw(); onLang?.(); };
    bar.dispatchEvent(new CustomEvent('drawn'));
  };
  draw();
  if (!hasAnalysis()) whenAnalysisKnown(ok => { if (ok) draw(); });
  return bar;
}

/** Two segmented rows: Women / Men / Mix, then the leagues of the chosen group. */
export function leaguePicker(el, leagueId, onPick) {
  const group = leagueById(leagueId).group;
  el.innerHTML = `<div class="seg" role="group" aria-label="${L('Kategori', 'Category')}">${GROUPS.map(g =>
      `<button type="button" data-g="${g.key}" aria-pressed="${g.key === group}">${g.label[state.lang]}</button>`).join('')}</div>
    <div class="seg" role="group" aria-label="${L('Række', 'League')}">${LEAGUES.filter(l => l.group === group).map(l =>
      `<button type="button" data-l="${l.id}" aria-pressed="${l.id === leagueId}" title="${esc(l.name[state.lang])}, ${esc(l.region[state.lang])}">${l.tab}</button>`).join('')}</div>`;
  for (const b of el.querySelectorAll('[data-g]')) b.onclick = () => onPick(LEAGUES.find(l => l.group === b.dataset.g).id);
  for (const b of el.querySelectorAll('[data-l]')) b.onclick = () => onPick(parseInt(b.dataset.l));
}

export function footer(el, leagueId, updatedAt, extra = '') {
  const when = updatedAt ? new Date(updatedAt).toLocaleString(state.lang === 'da' ? 'da-DK' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : null;
  el.innerHTML = `<span>${L('Data fra', 'Data from')} <a href="https://resultater.volleyball.dk/tms/Turneringer-og-resultater/Pulje-Stilling.aspx?PuljeId=${leagueId}" target="_blank" rel="noopener">resultater.volleyball.dk</a>${when ? ` · ${L('opdateret', 'updated')} ${when}` : ''}${extra}</span>
    <span class="strip" aria-hidden="true"><i class="c-sage"></i><i class="c-aegean"></i><i class="c-peach"></i><i class="c-straw"></i><i class="c-lilac"></i></span>`;
}

export function toast(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg; t.classList.add('on');
  setTimeout(() => t.classList.remove('on'), 2200);
}

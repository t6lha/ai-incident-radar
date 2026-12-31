import { unlock, tidy } from './unlock.js';
const $ = id => document.getElementById(id);
const TYPES = { 'ai-used': 'Attack using AI', 'ai-targeted': 'Attack on an AI system', outage: 'Outage or disruption' };
const DAY = 864e5, PAGE = 25;
// Everything from feeds goes in as text, never as HTML.
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null)); return n; };
const link = (href, text) => /^https?:\/\//i.test(href) ? el('a', { href, target: '_blank', rel: 'noopener noreferrer nofollow' }, text) : document.createTextNode(text);
const ago = d => { const m = Math.max(0, Math.round((Date.now() - new Date(d)) / 6e4)); const f = (n, u) => `${n} ${u}${n === 1 ? '' : 's'} ago`; return m < 60 ? f(m, 'minute') : m < 1440 ? f(Math.round(m / 60), 'hour') : f(Math.round(m / 1440), 'day'); };
const span = ms => { const m = Math.max(1, Math.round(ms / 6e4)); return m < 60 ? `${m} min` : m < 2880 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.round(m / 1440)} days`; };
const cap = s => s[0].toUpperCase() + s.slice(1);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
let data, shown = PAGE;

const RANK = { critical: 3, high: 2, medium: 1, low: 0 };
const PERIOD = { 1: ['in the last 24 hours', 24, 'hour'], 7: ['in the last 7 days', 7, 'day'], 30: ['in the last 30 days', 30, 'day'], 90: ['in the last 90 days', 30, '3 days'], 0: ['in the past year', 52, 'week'] };
const SELECTS = ['sector', 'severity', 'trust', 'source'];
const types = new Set(['ai-used', 'ai-targeted']); // outages start switched off: they outnumber attacks and would bury them
const val = id => $(id).value;
const filtered = () => SELECTS.some(id => val(id)) || val('q').trim() !== '' || val('period') !== '30' || types.size !== 2 || types.has('outage');

// Every part of the dashboard counts through this, so they can't disagree. `skip` leaves one filter out.
function matches(i, skip) {
  const p = +val('period') || 365, q = val('q').trim().toLowerCase(), sev = val('severity'), trust = val('trust'), src = val('source');
  return (skip === 'type' || types.has(i.type)) && (skip === 'sector' || !val('sector') || i.sector === val('sector'))
    && Date.now() - new Date(i.date) < p * DAY && (!sev || RANK[i.severity] >= RANK[sev])
    && (!trust || i.trust === 'confirmed' || (trust === 'reported' && i.trust === 'reported'))
    && (!src || i.sources.some(s => s.id === src))
    && (!q || [i.title, i.service, ...i.sources.flatMap(s => [s.title, s.name, s.url])].join(' ').toLowerCase().includes(q));
}
function header() {
  const list = data.incidents.filter(i => matches(i)), outages = list.filter(i => i.type === 'outage').length;
  const parts = [];
  if (types.has('ai-used') || types.has('ai-targeted')) parts.push(plural(list.length - outages, 'AI attack'));
  if (types.has('outage')) parts.push(plural(outages, 'outage'));
  const sector = data.sectors.find(s => s.id === val('sector'))?.name;
  $('summary').textContent = `${parts.join(' and ')} ${PERIOD[val('period')][0]}${sector ? `: ${sector}` : ''}`;
  const stale = Date.now() - new Date(data.updatedAt) > 3 * 36e5;
  $('updated').textContent = stale ? `Not updating: last checked ${ago(data.updatedAt)}` : `Checked ${ago(data.updatedAt)}`;
  $('updated').classList.toggle('stale', stale);
}
function typeButtons() {
  for (const b of $('types').children) {
    const t = b.dataset.type;
    b.setAttribute('aria-pressed', types.has(t));
    b.lastChild.textContent = data.incidents.filter(i => i.type === t && matches(i, 'type')).length;
  }
  $('clear').disabled = !filtered();
}
function sectors() {
  const [words, bars, unit] = PERIOD[val('period')], days = +val('period') || 365;
  const list = data.incidents.filter(i => matches(i, 'sector')), plain = !['severity', 'trust', 'source'].some(val) && !val('q').trim();
  for (const s of data.sectors) {
    const b = [...$('sectors').children].find(x => x.dataset.id === s.id), mine = list.filter(i => i.sector === s.id);
    const grid = Array.from({ length: bars }, () => ({}));
    for (const i of mine) { const g = grid[bars - 1 - Math.min(bars - 1, Math.max(0, Math.floor((Date.now() - new Date(i.date)) / (days * DAY / bars))))]; g[i.type] = (g[i.type] ?? 0) + 1; }
    // Each tile has its own scale, so a busy sector doesn't flatten the rest.
    const max = Math.max(4, ...grid.map(g => Object.values(g).reduce((x, y) => x + y, 0)));
    const above = plain && s.state === 'above';
    b.setAttribute('aria-pressed', s.id === val('sector'));
    b.children[1].textContent = mine.length;
    b.children[2].textContent = above ? 'Above normal this week' : words;
    b.children[2].classList.toggle('above', above);
    b.children[3].replaceChildren(...grid.map(d => el('span', {}, ...Object.keys(TYPES).filter(t => d[t]).map(t => { const x = el('i', { className: t }); x.style.height = `${d[t] / max * 100}%`; return x; }))));
  }
  const ready = new Date(+new Date(data.startedAt) + 14 * DAY);
  $('learning').textContent = `Each bar is one ${unit}, and each sector has its own scale. Select a sector to filter by it. `.replace('one 3 days', '3 days') + (Date.now() < ready ? `“Above normal” starts on ${ready.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}, once there are two weeks of history to compare with.` : '');
}
function services() {
  $('services').replaceChildren(...data.sources.filter(s => s.status).map(s => {
    const open = data.incidents.find(i => i.status && i.sources[0].id === s.id && !i.resolvedAt && Date.now() - new Date(i.date) < 7 * DAY);
    const st = !s.ok ? ['unknown', 'can’t check'] : open ? ['down', 'open incident'] : ['up', 'no open incident'];
    return el('li', {}, el('b', {}, s.name), ' ', el('span', { className: st[0] }, open && s.ok ? link(open.sources[0].url, st[1]) : st[1]));
  }));
}
function row(i) {
  const d = new Date(i.date), main = i.sources[0];
  const label = s => s.post ? s.name : s.kind === 'social' ? `${new URL(s.url).hostname.replace(/^www\./, '')} via ${s.name}` : s.name;
  const name = data.sectors.find(s => s.id === i.sector)?.name;
  const facts = [el('span', { className: `kind ${i.type}` }, TYPES[i.type]), el('span', {}, name), el('span', { className: `sev-${i.severity}` }, `${cap(i.severity)} severity`), el('span', { className: `trust-${i.trust}` }, cap(i.trust))];
  if (i.status) facts.push(el('span', {}, i.resolvedAt ? `Resolved after ${span(new Date(i.resolvedAt) - d)}` : 'Not marked resolved'));
  const from = i.sources.length > 3
    ? el('details', { className: 'from' }, el('summary', {}, `${i.sources.length} reports, including ${label(main)}`), el('ul', {}, ...i.sources.map(s => el('li', {}, link(s.url, s.title), ` (${label(s)})`))))
    : el('p', { className: 'from' }, ...i.sources.map(s => link(s.url, label(s))));
  const when = d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  return el('li', { className: 'inc' }, el('time', { className: 'when', dateTime: i.date, title: d.toLocaleString() }, i.logged ? `Logged ${when}` : when),
    el('div', {}, el('h3', {}, link(main.url, i.status ? `${i.service}: ${i.title}` : i.title)), el('p', { className: 'facts' }, ...facts), from));
}
function feed() {
  const list = data.incidents.filter(i => matches(i)), sort = val('sort');
  if (sort === 'sev') list.sort((a, b) => RANK[b.severity] - RANK[a.severity] || new Date(b.date) - new Date(a.date));
  if (sort === 'rep') list.sort((a, b) => b.sources.length - a.sources.length || new Date(b.date) - new Date(a.date));
  $('count').textContent = `${plural(list.length, 'incident')} found`;
  $('feed').replaceChildren(...(list.length ? list.slice(0, shown).map(row) : [el('li', { className: 'empty' }, 'No incidents match these filters. Try a longer period, or clear the filters.')]));
  $('more').hidden = list.length <= shown;
}
const draw = () => { header(); typeButtons(); sectors(); feed(); };
const change = () => { shown = PAGE; if (data) draw(); };
function build() {
  $('types').replaceChildren(...Object.entries(TYPES).map(([k, v]) => {
    const b = el('button', { type: 'button', className: k }, v, ' ', el('b'));
    b.dataset.type = k;
    b.onclick = () => { if (!types.has(k)) types.add(k); else if (types.size > 1) types.delete(k); change(); };
    return b;
  }));
  $('sectors').replaceChildren(...data.sectors.map(s => {
    const b = el('button', { type: 'button', className: 'tile' }, el('span', { className: 'name' }, s.name), el('span', { className: 'n' }), el('span', { className: 'state' }), el('div', { className: 'trace', ariaHidden: 'true' }));
    b.dataset.id = s.id;
    b.onclick = () => { $('sector').value = val('sector') === s.id ? '' : s.id; change(); };
    return b;
  }));
  $('sector').replaceChildren(el('option', { value: '' }, 'All sectors'), ...data.sectors.map(s => el('option', { value: s.id }, s.name)));
}
function sourceList() {
  const was = val('source'), used = new Set(data.incidents.flatMap(i => i.sources.map(s => s.id)));
  const group = (label, test) => { const g = el('optgroup', { label }, ...data.sources.filter(s => used.has(s.id) && test(s)).sort((a, b) => a.name.localeCompare(b.name)).map(s => el('option', { value: s.id }, s.name))); return g.children.length ? g : null; };
  $('source').replaceChildren(...[el('option', { value: '' }, 'All sources'), group('Government', s => s.kind === 'official' && !s.status), group('News and research', s => s.kind === 'news'), group('Social media', s => s.kind === 'social'), group('AI service status', s => s.status)].filter(Boolean));
  $('source').value = was; if ($('source').selectedIndex < 0) $('source').value = '';
}
function reset() {
  for (const id of [...SELECTS, 'q']) $(id).value = '';
  $('period').value = '30'; types.clear(); types.add('ai-used').add('ai-targeted');
}
function health() {
  const bad = data.sources.filter(s => !s.ok);
  $('health').textContent = bad.length ? `${data.sources.length - bad.length} of ${data.sources.length} sources answered at the last check.` : `All ${data.sources.length} sources answered at the last check.`;
  $('sources').replaceChildren(...[...bad, ...data.sources.filter(s => s.ok)].map(s => el('li', {}, s.name, ' ', s.ok ? (s.partial ? 'partly answered' : '') : el('span', { className: 'bad' }, `not answering${s.lastOk ? `, last worked ${ago(s.lastOk)}` : ''}`))));
  if (data.repoUrl) $('correct').replaceChildren('Spotted a mistake? ', link(`${data.repoUrl}/issues/new?title=Correction`, 'Report a correction'), '.');
}
let password = null, filled = false; // the password lives only in this page's memory

async function fetchSealed() {
  const res = await fetch('data.enc', { cache: 'no-cache' });
  if (!res.ok) throw new Error('offline');
  return res.json();
}
function show() {
  if (!filled) { build(); filled = true; }
  sourceList(); draw(); services(); health();
  $('lock').hidden = true; $('main').hidden = false;
}
function lock(message) {
  password = null; data = undefined; filled = false; reset();
  for (const id of ['summary', 'updated', 'types', 'source', 'sectors', 'learning', 'services', 'count', 'feed', 'sources', 'health', 'correct']) $(id).replaceChildren();
  $('main').hidden = true; $('lock').hidden = false; $('pw').value = ''; $('lockmsg').textContent = message;
}
$('lock').addEventListener('submit', async e => {
  e.preventDefault();
  const attempt = tidy($('pw').value);
  $('open').disabled = true; $('open').textContent = 'Checking…'; $('lockmsg').textContent = '';
  try {
    const sealed = await fetchSealed();
    try { data = await unlock(sealed, attempt); password = attempt; $('pw').value = ''; show(); $('summary').tabIndex = -1; $('summary').focus(); }
    catch (err) { if (err.name !== 'OperationError') throw err; $('lockmsg').textContent = 'That password doesn’t work. Check you’re using today’s email.'; $('pw').select(); }
  } catch { if (!data) $('lockmsg').textContent = 'Couldn’t load the site’s data. Check your connection and try again.'; }
  $('open').disabled = false; $('open').textContent = 'Unlock';
});
$('show').onchange = () => { $('pw').type = $('show').checked ? 'text' : 'password'; };
async function refresh() {
  if (!password) return;
  let sealed; try { sealed = await fetchSealed(); } catch { header(); return; } // offline: keep the page, let its age show
  try { data = await unlock(sealed, password); show(); } catch { lock('The password has changed. Enter the one from today’s email.'); }
}
for (const id of ['q', 'period', 'sort', ...SELECTS]) $(id).addEventListener('input', () => {
  if (id === 'source' && data.sources.find(s => s.id === val('source'))?.status) types.add('outage'); // status pages only report outages
  change();
});
$('filters').addEventListener('submit', e => e.preventDefault());
$('clear').onclick = () => { reset(); change(); $('q').focus(); };
$('more').onclick = () => { const at = shown; shown += PAGE; feed(); $('feed').children[at]?.querySelector('a')?.focus(); };
setInterval(refresh, 5 * 6e4);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

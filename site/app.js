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

function header() {
  const week = data.incidents.filter(i => Date.now() - new Date(i.date) < 7 * DAY);
  const outages = week.filter(i => i.type === 'outage').length;
  $('summary').textContent = `${plural(week.length - outages, 'AI attack')} and ${plural(outages, 'outage')} picked up in the last 7 days`;
  const stale = Date.now() - new Date(data.updatedAt) > 3 * 36e5;
  $('updated').textContent = stale ? `Not updating: last checked ${ago(data.updatedAt)}` : `Checked ${ago(data.updatedAt)}`;
  $('updated').classList.toggle('stale', stale);
}
function sectors() {
  $('legend').replaceChildren(...Object.entries(TYPES).map(([k, v]) => el('li', { className: k }, v)));
  const now = new Date(data.updatedAt);
  const grid = Object.fromEntries(data.sectors.map(s => [s.id, Array.from({ length: 30 }, () => ({}))]));
  for (const i of data.incidents) { const a = Math.floor((now - new Date(i.date)) / DAY); const g = grid[i.sector]?.[29 - Math.max(0, a)]; if (g) g[i.type] = (g[i.type] ?? 0) + 1; }
  $('sectors').replaceChildren(...data.sectors.map(s => {
    // Each tile has its own scale, so a busy sector doesn't flatten the rest.
    const max = Math.max(4, ...s.days);
    const trace = el('div', { className: 'trace', ariaHidden: 'true' }, ...grid[s.id].map(d => el('span', {}, ...Object.keys(TYPES).filter(t => d[t]).map(t => { const b = el('i', { className: t }); b.style.height = `${d[t] / max * 100}%`; return b; }))));
    const state = { above: 'Above normal this week', normal: 'Normal for this sector', learning: 'in the last 7 days' }[s.state];
    const b = el('button', { type: 'button', className: 'tile' }, el('span', { className: 'name' }, s.name), el('span', { className: 'n' }, String(s.last7)), el('span', { className: `state ${s.state}` }, state), trace);
    b.dataset.id = s.id;
    b.onclick = () => { $('sector').value = $('sector').value === s.id ? '' : s.id; if ($('sector').value) $('type').value = ''; shown = PAGE; feed(); $('h-feed').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
    return b;
  }));
  const ready = new Date(+new Date(data.startedAt) + 14 * DAY);
  $('learning').textContent = `Counts cover the last 7 days and bars the last 30, each sector on its own scale. ` + (Date.now() < ready ? `“Above normal” starts on ${ready.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}, once there are two weeks of history to compare with.` : '');
}
function services() {
  $('services').replaceChildren(...data.sources.filter(s => s.status).map(s => {
    const open = data.incidents.find(i => i.status && i.sources[0].id === s.id && !i.resolvedAt && Date.now() - new Date(i.date) < 7 * DAY);
    const st = !s.ok ? ['unknown', 'can’t check'] : open ? ['down', 'open incident'] : ['up', 'no open incident'];
    return el('li', {}, el('b', {}, s.name), ' ', el('span', { className: st[0] }, open && s.ok ? link(open.sources[0].url, st[1]) : st[1]));
  }));
}
function matches(i) {
  const t = $('type').value, p = +$('period').value, q = $('q').value.trim().toLowerCase();
  return (!t || (t === 'attacks' ? i.type !== 'outage' : i.type === t)) && (!$('sector').value || i.sector === $('sector').value)
    && (!p || Date.now() - new Date(i.date) < p * DAY) && (!$('hideUnverified').checked || i.trust !== 'unverified')
    && (!q || [i.title, ...i.sources.flatMap(s => [s.title, s.name, s.url])].join(' ').toLowerCase().includes(q));
}
function row(i) {
  const d = new Date(i.date), main = i.sources[0];
  const label = s => s.kind === 'social' ? `${new URL(s.url).hostname.replace(/^www\./, '')} via ${s.name}` : s.name;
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
  const list = data.incidents.filter(matches);
  $('count').textContent = `${plural(list.length, 'incident')} found`;
  $('feed').replaceChildren(...(list.length ? list.slice(0, shown).map(row) : [el('li', { className: 'empty' }, 'No incidents match these filters. Try a longer period or clear the search.')]));
  $('more').hidden = list.length <= shown;
  for (const b of $('sectors').children) b.setAttribute('aria-pressed', b.dataset.id === $('sector').value);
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
  if (!filled) {
    $('type').append(...Object.entries(TYPES).map(([value, t]) => el('option', { value }, t)));
    $('sector').append(...data.sectors.map(s => el('option', { value: s.id }, s.name)));
    filled = true;
  }
  header(); sectors(); services(); feed(); health();
  $('lock').hidden = true; $('main').hidden = false;
}
function lock(message) {
  password = null; data = undefined;
  for (const id of ['summary', 'updated', 'legend', 'sectors', 'learning', 'services', 'count', 'feed', 'sources', 'health', 'correct']) $(id).replaceChildren();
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
for (const id of ['q', 'type', 'sector', 'period', 'hideUnverified']) $(id).addEventListener('input', () => { shown = PAGE; if (data) feed(); });
$('more').onclick = () => { const at = shown; shown += PAGE; feed(); $('feed').children[at]?.querySelector('a')?.focus(); };
setInterval(refresh, 5 * 6e4);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

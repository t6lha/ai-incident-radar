import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { SOURCES } from './sources.mjs';
import { classify } from './classify.mjs';
import { mergeItems, sectorStats } from './merge.mjs';

const OUT = new URL('../data/data.json', import.meta.url), TMP = new URL('../data/data.json.tmp', import.meta.url);
const MAX_BYTES = 12e6, sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(url, gap = 1500) {
  try { return await getOnce(url); } catch { await sleep(gap); return getOnce(url); } // one retry
}
async function getOnce(url) {
  const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; AIIncidentRadar/1.0)', accept: '*/*' }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(res.status === 429 ? 'Rate limited' : `Answered with error ${res.status}`);
  const body = await res.text();
  if (body.length > MAX_BYTES) throw new Error('Response too large');
  return body;
}
async function read(source) {
  const items = [], errors = []; let ok = 0;
  for (const [n, url] of source.urls.entries()) {
    if (n && source.gapMs) await sleep(source.gapMs);
    try { const body = await get(url, source.gapMs); items.push(...source.parse(source.json ? JSON.parse(body) : body)); ok++; }
    catch (e) { if (process.env.DEBUG) console.error(source.name, e.cause ?? e.message); errors.push(e.name === 'TimeoutError' ? 'Timed out' : e instanceof SyntaxError ? 'Unexpected response' : e.message); }
  }
  if (ok && !items.length && !source.quietOk) errors.push('Returned no items');
  return { items, error: items.length || (ok && source.quietOk) ? null : errors[0], partial: errors.length > 0 && items.length > 0 };
}

const now = new Date();
let old = { incidents: [], sources: [], startedAt: now.toISOString() };
try { old = JSON.parse(await readFile(OUT, 'utf8')); }
catch (e) { if (e.code !== 'ENOENT') throw e; } // never overwrite history we failed to read

const results = await Promise.all(SOURCES.map(async s => ({ s, ...(await read(s)) })));
const found = [];
const sources = results.map(({ s, items, error, partial }) => {
  let kept = 0;
  for (const i of items) {
    const c = classify(i, s);
    if (!c) continue;
    kept++;
    found.push({ ...i, ...c, sourceId: s.id, sourceName: s.name, kind: s.kind, status: s.status, logged: s.logged, group: s.group?.(i) });
  }
  const prev = old.sources.find(x => x.id === s.id);
  return { id: s.id, name: s.name, kind: s.kind, status: !!s.status, ok: !error, partial, error, read: items.length, kept, lastOk: error ? prev?.lastOk ?? null : now.toISOString() };
});
const incidents = mergeItems(old.incidents, found, now);
const repo = process.env.GITHUB_REPOSITORY;
const data = { emailedDay: old.emailedDay, updatedAt: now.toISOString(), startedAt: old.startedAt, repoUrl: repo ? `https://github.com/${repo}` : null, sectors: sectorStats(incidents, old.startedAt, now), sources, incidents };
await mkdir(new URL('.', OUT), { recursive: true });
await writeFile(TMP, JSON.stringify(data, null, 1));
await rename(TMP, OUT);
for (const s of sources) console.log(`${s.ok ? 'ok  ' : 'FAIL'} ${s.name}: read ${s.read}, incidents ${s.kept}${s.error ? ` (${s.error})` : s.partial ? ' (partly)' : ''}`);
console.log(`${incidents.length} incidents in total`);
if (sources.every(s => !s.ok)) process.exitCode = 1;

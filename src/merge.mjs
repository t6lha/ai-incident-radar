import { createHash } from 'node:crypto';
import { canonical } from './parse.mjs';
import { SECTORS } from './classify.mjs';
const DAY = 864e5, INGEST_DAYS = 365, KEEP_DAYS = 400, LOGGED_DAYS = 45, SAME_EVENT_DAYS = 5;
const RANK = { low: 0, medium: 1, high: 2, critical: 3 };
// Words too common in this subject to show that two headlines are about the same event.
const STOP = new Set('the a an of to in on for and or with by from at as is are was were be its it that this after over into via new how who his her their not now says said first major us ai artificial intelligence attack attacker cyberattack hacker hack hacked use user using used security data cyber researcher say warn warning report find found flaw vulnerability let could can may million thousand critical deepfake scam fraud phish phishing prompt injection steal breach hit target exploit confirm powered driven assisted generated customer people website system company model tool'.split(' '));
const SAME = { stole: 'steal', stolen: 'steal', theft: 'steal', polish: 'poland', pole: 'poland', ukrainian: 'ukraine', chinese: 'china' };
const stem = w => { const s = SAME[w] ?? (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w); return STOP.has(w) || STOP.has(s) ? null : s; };
const tokens = s => new Set(s.toLowerCase().replace(/[’']s\b/g, '').split(/[^a-z0-9$]+/).filter(w => w.length > 1).map(stem).filter(Boolean));
export function sameEvent(a, b) {
  const x = tokens(a), y = tokens(b);
  const shared = [...x].filter(w => y.has(w)).length, ratio = shared / Math.min(x.size, y.size);
  return (shared >= 3 && ratio >= 0.4) || (shared >= 2 && ratio >= 0.6);
}
// Places and giants appear in too many unrelated stories to identify an event.
const COMMON = new Set('china chinese russia russian iran iranian korea korean north south america american us uk eu europe european india indian japan japanese canada canadian australia australian taiwan taiwanese ukraine ukrainian poland polish germany german france french spain spanish italy italian israel israeli singapore philippines nigeria nigerian africa african asia britain british microsoft google openai anthropic amazon meta apple nvidia windows linux github claude chatgpt gemini copilot artex nemesiis christmas thanksgiving january february march april may june july august september october november december monday tuesday wednesday thursday friday saturday sunday reuters bloomberg cnn bbc npr fbi cisa nsa crypto internet web'.split(' '));
const words = s => s.replace(/[’']s\b/g, '').split(/[^A-Za-z0-9]+/).filter(w => w.length > 3);
// Learns names (Ivanti, Wyoming) as words that sentence-case headlines capitalise and nobody writes in lower case.
export function learnNames(titles) {
  const lower = new Set(), upper = new Set();
  for (const t of titles) {
    const w = words(t);
    for (const x of w) if (/^[a-z]/.test(x)) lower.add(x);
    if (w.length > 3 && w.filter(x => /^[a-z]/.test(x)).length / w.length >= 0.5) for (const x of w.slice(1)) if (/^[A-Z]/.test(x)) upper.add(x.toLowerCase());
  }
  return new Set([...upper].filter(x => !lower.has(x) && !COMMON.has(x) && !STOP.has(x)));
}
const sharesName = (a, b, names) => { const y = new Set(words(b).map(w => w.toLowerCase())); return words(a).some(w => names.has(w.toLowerCase()) && y.has(w.toLowerCase())); };
export const trustOf = sources => sources.some(s => s.kind === 'official') ? 'confirmed' : sources.some(s => s.kind === 'news') ? 'reported' : 'unverified';

// Followed accounts are re-read each time. A post missing from the stretch we can see was deleted, so it goes here too.
export function dropDeleted(incidents, items, sourceId) {
  const urls = new Set(items.map(i => i.url)), oldest = {};
  for (const i of items) if (!oldest[i.by] || i.date < oldest[i.by]) oldest[i.by] = i.date;
  return incidents.flatMap(i => {
    const sources = i.sources.filter(s => !(s.id === sourceId && s.post && s.date > (oldest[s.by] ?? '9999') && !urls.has(s.url)));
    if (sources.length === i.sources.length) return [i];
    return sources.length ? [{ ...i, sources, title: sources.some(s => s.title === i.title) ? i.title : sources[0].title, trust: trustOf(sources) }] : [];
  });
}

export function mergeItems(existing, items, now = new Date(), names = new Set()) {
  const incidents = existing.map(i => ({ ...i, sources: [...i.sources] })).filter(i => now - new Date(i.date) < KEEP_DAYS * DAY);
  const byUrl = new Map(incidents.flatMap(i => i.sources.map(s => [canonical(s.url), i])));
  // News first, so a merged incident takes its headline from an outlet rather than a social card.
  const order = { official: 0, news: 1, social: 2 };
  for (const it of [...items].sort((a, b) => order[a.kind] - order[b.kind] || a.date.localeCompare(b.date))) {
    if (now - new Date(it.date) > INGEST_DAYS * DAY) continue;
    const key = canonical(it.url);
    const src = { id: it.sourceId, name: it.sourceName, kind: it.kind, title: it.title, url: it.url, date: it.date, ...(it.by && { by: it.by }), ...(it.post && { post: true }) };
    const known = byUrl.has(key);
    let inc = byUrl.get(key) ?? (it.group && incidents.find(i => i.group === it.group));
    if (known) {
      if (it.status) Object.assign(inc, { resolvedAt: it.resolvedAt ?? null, severity: it.severity, title: it.title });
      else if (!inc.sources.some(s => canonical(s.url) === key && s.kind === it.kind)) inc.sources.push(src);
    } else {
      if (!it.status && !inc) inc = incidents.find(i => !i.status && !i.solo && !it.solo && i.sources.some(s => Math.abs(new Date(s.date) - new Date(it.date)) < (i.logged || it.logged ? LOGGED_DAYS : SAME_EVENT_DAYS) * DAY && (sameEvent(s.title, it.title) || (i.type !== 'outage' && it.type !== 'outage' && sharesName(s.title, it.title, names)))));
      if (inc) {
        inc.sources.push(src);
        if (it.date < inc.date) inc.date = it.date;
        if (RANK[it.severity] > RANK[inc.severity]) inc.severity = it.severity;
        if (inc.type === 'outage' && it.type !== 'outage') inc.type = it.type;
        if (it.group) inc.group ??= it.group;
      } else {
        inc = { id: createHash('sha256').update(key).digest('hex').slice(0, 12), title: it.title, date: it.date, type: it.type, sector: it.sector, severity: it.severity, sources: [src] };
        if (it.status) Object.assign(inc, { status: true, service: it.sourceName, resolvedAt: it.resolvedAt ?? null });
        if (it.group) inc.group = it.group;
        if (it.solo) inc.solo = true;
        if (it.logged) inc.logged = true;
        incidents.push(inc);
      }
      byUrl.set(key, inc);
    }
    inc.trust = trustOf(inc.sources);
  }
  return incidents.sort((a, b) => b.date.localeCompare(a.date));
}

export function sectorStats(incidents, startedAt, now = new Date()) {
  const age = d => (now - new Date(d)) / DAY, tracked = age(startedAt);
  return SECTORS.map(([id, name]) => {
    const ages = incidents.filter(i => i.sector === id).map(i => age(i.date));
    const days = Array(30).fill(0);
    for (const a of ages) if (a >= 0 && a < 30) days[29 - Math.floor(a)]++;
    const last7 = ages.filter(a => a < 7).length;
    let state = 'learning';
    if (tracked >= 14) {
      const span = Math.min(tracked, 35) - 7;
      const weekly = ages.filter(a => a >= 7 && a < 7 + span).length / (span / 7);
      state = last7 >= 3 && last7 >= weekly * 1.5 ? 'above' : 'normal';
    }
    return { id, name, last7, days, state };
  });
}

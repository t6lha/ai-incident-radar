import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeItems, trustOf, sectorStats } from '../src/merge.mjs';
const now = new Date('2026-12-30T12:00:00Z');
const it = (title, url, o = {}) => ({ title, url, date: '2026-12-29T10:00:00.000Z', type: 'ai-used', sector: 'finance', severity: 'medium', sourceId: 'x', sourceName: 'X', kind: 'news', ...o });

test('same event from two outlets becomes one incident', () => {
  const r = mergeItems([], [it('Deepfake scam targeting Polish bank customers busted in Ukraine', 'https://a.com/1'), it('Ukraine busts deepfake scam ring targeting Polish bank customers', 'https://b.com/2')], now);
  assert.equal(r.length, 1); assert.equal(r[0].sources.length, 2);
});
test('different events stay apart', () => {
  assert.equal(mergeItems([], [it('Deepfake scam hits Polish bank', 'https://a.com/1'), it('Deepfake scam hits Singapore finance chief', 'https://b.com/2')], now).length, 2);
});
test('status incidents with the same title stay apart', () => {
  const o = { status: true, kind: 'official', type: 'outage' };
  assert.equal(mergeItems([], [it('Elevated errors on all models', 'https://s.com/1', o), it('Elevated errors on all models', 'https://s.com/2', o)], now).length, 2);
});
test('re-reading a source adds nothing, and picks up the resolution', () => {
  const o = { status: true, kind: 'official', type: 'outage' };
  const a = mergeItems([], [it('Errors', 'https://s.com/1', o)], now);
  const b = mergeItems(a, [it('Errors', 'https://s.com/1', { ...o, resolvedAt: '2026-12-29T12:00:00.000Z' })], now);
  assert.equal(b.length, 1); assert.equal(b[0].sources.length, 1); assert.equal(b[0].resolvedAt, '2026-12-29T12:00:00.000Z');
});
test('old items are not ingested', () => {
  assert.equal(mergeItems([], [it('x', 'https://a.com', { date: '2025-08-01T00:00:00.000Z' })], now).length, 0);
});
test('trust: social alone is unverified, news is reported, official is confirmed', () => {
  assert.equal(trustOf([{ kind: 'social' }, { kind: 'social' }]), 'unverified');
  assert.equal(trustOf([{ kind: 'social' }, { kind: 'news' }]), 'reported');
  assert.equal(trustOf([{ kind: 'news' }, { kind: 'official' }]), 'confirmed');
});
test('above normal needs 14 days of history', () => {
  const inc = Array.from({ length: 6 }, () => ({ sector: 'finance', date: '2026-12-29T00:00:00.000Z', type: 'ai-used' }));
  const f = s => sectorStats(inc, s, now).find(x => x.id === 'finance');
  assert.equal(f('2026-12-25T00:00:00Z').state, 'learning');
  assert.equal(f('2026-12-01T00:00:00Z').state, 'above');
  assert.equal(f('2026-12-01T00:00:00Z').last7, 6);
  assert.equal(f('2026-12-01T00:00:00Z').days.length, 30);
});
test('live: Google theft headlines merge', () => {
  const o = { type: 'ai-targeted' };
  assert.equal(mergeItems([], [it('Google confirms hackers stole Gemini 4 AI model code in breach', 'https://a.com/1', o), it('Google Working to Identify Hacker Who Stole Gemini AI Code', 'https://b.com/2', o), it('Hackers steal Gemini code in first reported AI theft at major US firm', 'https://c.com/3', o)], now).length, 1);
});
test('incident database reports with the same incident number merge, and an attack outranks an outage', () => {
  const r = mergeItems([], [it('Allstate suffers outage', 'https://a.com/1', { group: 'aiid-1921', type: 'outage' }), it('Company says systems back', 'https://b.com/2', { group: 'aiid-1921', type: 'ai-used' })], now);
  assert.equal(r.length, 1); assert.equal(r[0].type, 'ai-used');
});
test('unrelated scams sharing only generic words stay apart', () => {
  assert.equal(mergeItems([], [it('Hackers used AI to breach 80 US government websites', 'https://a.com/1'), it('Hackers used AI to steal millions from US bank customers', 'https://b.com/2')], now).length, 2);
});
test('live: ByteDance and Allstate duplicates merge; database log dates are treated as approximate', () => {
  assert.equal(mergeItems([], [it('Critical ByteDance AI Agent Vulnerability Exploited in Attacks', 'https://a.com/1'), it('Hackers exploit critical RCE flaw in ByteDance AI agent', 'https://b.com/2')], now).length, 1);
  assert.equal(mergeItems([], [it('Allstate finally admits massive tech outage was caused by AI-driven cyberattacks', 'https://a.com/1', { date: '2026-12-15T00:00:00.000Z' }), it('Allstate suffers multiday tech outage ahead of Thanksgiving', 'https://b.com/2', { logged: true })], now).length, 1);
});
test('same named victim within days merges, using names learned from all headlines', async () => {
  const { learnNames } = await import('../src/merge.mjs');
  const names = learnNames(['Hackers forced Ivanti to shut its cloud service', 'Some attackers hit Wyoming state systems this week', 'China blamed after hackers hit Microsoft systems', 'the escalation continues', 'NemesIIS Attacks Escalate Again']);
  assert.ok(names.has('ivanti') && names.has('wyoming')); assert.ok(!names.has('china') && !names.has('microsoft') && !names.has('escalate'));
  const go = (a, b, o) => mergeItems([], [it(a, 'https://a.com/1'), it(b, 'https://b.com/2', o)], now, names).length;
  assert.equal(go('Ivanti down and out after AI-powered attack', 'Ivanti suspends ITSM cloud services after AI-enabled attacker steals credentials'), 1);
  assert.equal(go('Ivanti down and out after AI-powered attack', 'Ivanti hit again by AI-driven attack', { date: '2026-11-01T00:00:00.000Z' }), 2);
});
test('a followed post that was deleted leaves the site; older or backed-up ones stay', async () => {
  const { dropDeleted } = await import('../src/merge.mjs');
  const s = (url, date, o) => ({ id: 'p', by: 'Kev', post: true, kind: 'social', title: 'post', url, date, ...o });
  const inc = (...sources) => ({ title: sources[0].title, sources });
  const seen = [{ by: 'Kev', post: true, url: 'https://b/2', date: '2026-12-20' }];
  const r = dropDeleted([inc(s('https://b/gone', '2026-12-25')), inc(s('https://b/2', '2026-12-20')), inc(s('https://b/old', '2026-01-01')),
    inc(s('https://b/gone2', '2026-12-25'), { id: 'n', kind: 'news', title: 'News', url: 'https://n', date: '2026-12-25' })], seen, 'p');
  assert.deepEqual(r.map(i => [i.sources[0].url, i.title]), [['https://b/2', 'post'], ['https://b/old', 'post'], ['https://n', 'News']]);
  assert.equal(r[2].trust, 'reported');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { passwordFor, dayOf, dayEnds, sealForSite, sealState, openState } from '../src/lock.mjs';
import { unlock, tidy } from '../site/unlock.js';
import { notify } from '../src/notify.mjs';
const SECRET = 'test-only-secret-0123456789-abcdefghijklmnop', FAST = 1000;
const data = { incidents: [{ title: 'Very Recognisable Headline' }] };

test('password is 20 characters from an unambiguous alphabet', () => {
  assert.match(passwordFor(SECRET, '2026-12-31'), /^([0-9A-HJKMNP-TV-Z]{5}-){3}[0-9A-HJKMNP-TV-Z]{5}$/);
});
test('password differs every day and for every secret', () => {
  const days = Array.from({ length: 400 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10));
  assert.equal(new Set(days.map(d => passwordFor(SECRET, d))).size, 400);
  assert.notEqual(passwordFor(SECRET, '2026-12-31'), passwordFor(SECRET + 'x', '2026-12-31'));
});
test('the day changes at 06:00 South African time', () => {
  assert.equal(dayOf(new Date('2026-12-31T03:59:59Z')), '2026-12-30');
  assert.equal(dayOf(new Date('2026-12-31T04:00:00Z')), '2026-12-31');
  assert.equal(dayEnds('2026-12-31').toISOString(), '2027-01-01T04:00:00.000Z');
});
test('missing or short secrets are refused', () => {
  for (const s of [undefined, '', 'short']) { assert.throws(() => passwordFor(s, '2026-12-31')); assert.throws(() => sealState(data, s)); }
});
test("today's password opens the site; spaces, dashes and case don't matter", async () => {
  const pw = passwordFor(SECRET, '2026-12-31'), sealed = sealForSite(data, pw, FAST);
  assert.deepEqual(await unlock(sealed, tidy(pw)), data);
  assert.deepEqual(await unlock(sealed, tidy(` ${pw.toLowerCase().replaceAll('-', ' ')} `)), data);
});
test('wrong, empty, near-miss and yesterday’s passwords fail', async () => {
  const pw = passwordFor(SECRET, '2026-12-31'), sealed = sealForSite(data, pw, FAST);
  const near = pw.slice(0, -1) + (pw.endsWith('0') ? '1' : '0');
  for (const bad of ['', 'password', near, passwordFor(SECRET, '2026-12-30'), SECRET]) await assert.rejects(unlock(sealed, tidy(bad)));
});
test('published file reveals no content or password, and tampering is detected', async () => {
  const pw = passwordFor(SECRET, '2026-12-31'), sealed = sealForSite(data, pw, FAST), raw = JSON.stringify(sealed);
  for (const s of ['Recognisable', pw, tidy(pw), SECRET]) assert.ok(!raw.includes(s) && !Buffer.from(sealed.data, 'base64').includes(s));
  const b = Buffer.from(sealed.data, 'base64'); b[3] ^= 1;
  await assert.rejects(unlock({ ...sealed, data: b.toString('base64') }, tidy(pw)));
  assert.notEqual(sealForSite(data, pw, FAST).salt, sealed.salt);
});
test('default key stretching is at least 600,000 rounds', () => assert.ok(sealForSite(data, 'x').rounds >= 600000));
test('saved history opens only with the secret, not with a daily password', () => {
  const s = sealState(data, SECRET);
  assert.deepEqual(openState(s, SECRET), data);
  assert.throws(() => openState(s, SECRET + 'x')); assert.throws(() => openState(s, passwordFor(SECRET, '2026-12-31').padEnd(40, 'x')));
});

const env = { SITE_SECRET: SECRET, RESEND_API_KEY: 'k', EMAIL_TO: 'me@example.test', SITE_URL: 'https://site.test/' }, now = new Date('2026-12-31T05:00:00Z');
test('email goes once a day, only to the set address, with the right password', async () => {
  const sent = [], f = async (u, o) => { sent.push([u, o, JSON.parse(o.body)]); return { ok: true }; };
  const state = {};
  assert.equal(await notify(state, env, now, f), true);
  assert.deepEqual(sent[0][2].to, ['me@example.test']);
  assert.ok(sent[0][2].text.includes(passwordFor(SECRET, '2026-12-31')) && sent[0][2].text.includes('https://site.test/'));
  assert.equal(await notify(state, env, now, f), false); assert.equal(sent.length, 1);
  assert.equal(await notify(state, env, new Date('2027-01-01T05:00:00Z'), f), true);
});
test('a failed email is retried next time and its error reveals nothing', async () => {
  const state = {};
  await assert.rejects(notify(state, env, now, async () => ({ ok: false, status: 403 })), e => !e.message.includes(passwordFor(SECRET, '2026-12-31')) && !e.message.includes('me@example.test'));
  assert.equal(state.emailedDay, undefined);
});

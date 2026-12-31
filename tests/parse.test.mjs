import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed, parseStatus, parseBluesky, parseMastodon, parseGdelt, safeUrl, canonical, toDate } from '../src/parse.mjs';

test('parses RSS with CDATA and entities, as plain text', () => {
  const [i] = parseFeed(`<rss><channel><item><title><![CDATA[<b>Bank</b> &amp; AI scam]]></title><link>https://a.com/x</link><pubDate>Wed, 30 Dec 2026 11:31:42 -0500</pubDate><description>Hi</description></item></channel></rss>`);
  assert.equal(i.title, 'Bank & AI scam');
  assert.equal(i.url, 'https://a.com/x');
  assert.equal(i.date, '2026-12-30T16:31:42.000Z');
});
test('parses Atom links and prefers the alternate link', () => {
  const [i] = parseFeed(`<feed><entry><title>T</title><link rel="self" href="https://a.com/self"/><link rel="alternate" href="https://a.com/p?a=1&amp;b=2"/><updated>2026-12-01T00:00:00Z</updated></entry></feed>`);
  assert.equal(i.url, 'https://a.com/p?a=1&b=2');
});
test('an HTML error page is an error, not an empty feed', () => {
  assert.throws(() => parseFeed('<html><body>Blocked</body></html>'));
});
test('unsafe links are dropped', () => {
  assert.equal(safeUrl('javascript:alert(1)'), null);
  assert.equal(parseFeed(`<rss><item><title>x</title><link>javascript:alert(1)</link><pubDate>Wed, 30 Dec 2026 11:31:42 GMT</pubDate></item></rss>`).length, 0);
});
test('dates: two-digit years parse, missing and far-future dates are dropped', () => {
  const now = new Date('2026-12-30T00:00:00Z');
  assert.equal(toDate('Tue, 29 Dec 26 12:00:00 +0000', now), '2026-12-29T12:00:00.000Z');
  assert.equal(toDate('', now), null);
  assert.equal(toDate('2031-01-01', now), null);
});
test('canonical ignores tracking and trailing slash', () => {
  assert.equal(canonical('https://www.A.com/x/?utm_source=q&id=3#z'), canonical('https://a.com/x?id=3'));
});
test('status page incidents keep impact and resolution; zero impact is dropped', () => {
  const r = parseStatus({ incidents: [
    { id: '1', name: 'Errors', impact: 'major', created_at: '2026-12-20T01:00:00Z', resolved_at: '2026-12-20T03:00:00Z' },
    { id: '2', name: 'Note', impact: 'none', created_at: '2026-12-20T01:00:00Z' }] }, { base: 'https://s.com' });
  assert.equal(r.length, 1);
  assert.deepEqual([r[0].url, r[0].impact, r[0].resolvedAt], ['https://s.com/incidents/1', 'major', '2026-12-20T03:00:00.000Z']);
});
test('social posts use only the linked article card, never the post text', () => {
  const b = parseBluesky({ posts: [
    { record: { createdAt: '2026-12-20T01:00:00Z', text: 'my rant', embed: { external: { title: 'Real story', uri: 'https://n.com/1' } } } },
    { record: { createdAt: '2026-12-20T01:00:00Z', text: 'no card' } }] });
  assert.deepEqual(b.map(x => x.title), ['Real story']);
  const m = parseMastodon([{ created_at: '2026-12-20T01:00:00Z', content: 'rant', card: { title: 'Story', url: 'https://n.com/2' } }, { created_at: '2026-12-20T01:00:00Z', card: null }]);
  assert.deepEqual(m.map(x => x.title), ['Story']);
});
test('GDELT dates parse', () => {
  assert.equal(parseGdelt({ articles: [{ title: 'T', url: 'https://n.com', seendate: '20261220T101500Z' }] })[0].date, '2026-12-20T10:15:00.000Z');
});
test('CISA exploited list keeps only AI products', async () => {
  const { parseKev } = await import('../src/parse.mjs');
  const r = parseKev({ vulnerabilities: [{ cveID: 'CVE-1', vendorProject: 'BerriAI', product: 'LiteLLM', vulnerabilityName: 'BerriAI LiteLLM SQL Injection Vulnerability', dateAdded: '2026-05-08' }, { cveID: 'CVE-2', vendorProject: 'Cisco', product: 'IOS', vulnerabilityName: 'Cisco IOS Flaw', dateAdded: '2026-05-08' }] });
  assert.equal(r.length, 1); assert.match(r[0].title, /LiteLLM.*CVE-1/); assert.match(r[0].url, /CVE-1/);
});
test('followed Bluesky accounts: link cards, own words, no replies, reposts or opted-out text', async () => {
  const { parseBlueskyFeed } = await import('../src/parse.mjs');
  const post = (text, o = {}, author = {}) => ({ post: { uri: 'at://did:plc:abc/app.bsky.feed.post/xyz', author: { handle: 'k.com', displayName: 'Kev 🎄', ...author }, record: { text, createdAt: '2026-12-30T10:00:00Z', ...o.record } }, ...o.outer });
  const r = parseBlueskyFeed({ feed: [
    post('Attackers used AI to hit a bank. More soon https://t.co/x #infosec'),
    post('look', { record: { embed: { external: { uri: 'https://news.com/a', title: 'Bank hacked with AI' } } } }),
    post('repost', { outer: { reason: { $type: 'app.bsky.feed.defs#reasonRepost' } } }),
    post('reply', { record: { reply: {} } }),
    post('private words', {}, { labels: [{ val: '!no-unauthenticated' }] }),
  ] });
  assert.equal(r.length, 2);
  assert.deepEqual([r[0].title, r[0].url, r[0].by, r[0].post], ['Attackers used AI to hit a bank. More soon', 'https://bsky.app/profile/k.com/post/xyz', 'Kev', true]);
  assert.deepEqual([r[1].title, r[1].url, !!r[1].post], ['Bank hacked with AI', 'https://news.com/a', false]);
});
test('followed Mastodon accounts: own words only if not opted out or behind a warning', async () => {
  const { parseMastodonFeed } = await import('../src/parse.mjs');
  const p = (o, a) => ({ url: 'https://m.s/@k/1', created_at: '2026-12-30T10:00:00Z', visibility: 'public', content: '<p>AI worm hits hospitals <a href="https://x.y">https://x.y/z</a></p>', account: { display_name: 'Kev :verified:', acct: 'k', ...a }, ...o });
  const r = parseMastodonFeed([p(), p({}, { noindex: true }), p({ spoiler_text: 'cw' }), p({ visibility: 'unlisted' }), p({ reblog: {} })]);
  assert.equal(r.length, 1); assert.deepEqual([r[0].title, r[0].by], ['AI worm hits hospitals', 'Kev']);
});

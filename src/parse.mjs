// Turns each source's raw response into [{ title, url, date, text }].
// Everything here comes from strangers: titles become plain text, links must be http(s).
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…' };
const codePoint = n => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '');
const decode = s => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => codePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => codePoint(+d))
  .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
const uncdata = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, x) => x);
export const plain = (s = '') => decode(decode(uncdata(String(s))).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

export function safeUrl(u) {
  try { const x = new URL(String(u).trim()); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; }
}
export function canonical(u) {
  const x = new URL(u);
  for (const k of [...x.searchParams.keys()]) if (/^(utm_|fbclid|gclid|ref$|mc_)/i.test(k)) x.searchParams.delete(k);
  return x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/+$/, '') + x.search;
}
export function toDate(s, now = new Date()) {
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d) || d - now > 864e5 ? null : d.toISOString();
}
const item = (title, url, date, text = '', extra = {}) => ({ title: plain(title).slice(0, 220), url: safeUrl(url), date: toDate(date), text: plain(text).slice(0, 600), ...extra });
const valid = list => list.filter(i => i.title && i.url && i.date);

export function parseFeed(xml) {
  if (!/<(rss|feed|rdf:RDF)[\s>]/i.test(xml)) throw new Error('Response was not a feed');
  const tag = (b, n) => b.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, 'i'))?.[1] ?? '';
  const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) ?? [];
  return valid(blocks.map(b => {
    let link = decode(uncdata(tag(b, 'link'))).trim();
    if (!link) {
      const links = b.match(/<link\s[^>]*>/gi) ?? [];
      const pick = links.find(l => /rel=["']alternate/i.test(l)) ?? links.find(l => !/rel=/i.test(l)) ?? links[0] ?? '';
      link = decode(pick.match(/href=["']([^"']+)/i)?.[1] ?? '');
    }
    const date = tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated') || tag(b, 'dc:date');
    return item(tag(b, 'title'), link, plain(date), tag(b, 'description') || tag(b, 'summary') || tag(b, 'content'));
  }));
}
export function parseStatus(json, { base, only } = {}) {
  if (!Array.isArray(json?.incidents)) throw new Error('Status page format changed');
  return valid(json.incidents
    .filter(i => i.impact && !['none', 'maintenance'].includes(i.impact))
    .filter(i => !only || only.test(JSON.stringify([i.name, i.components, i.incident_updates])))
    .map(i => item(i.name, `${base}/incidents/${i.id}`, i.started_at || i.created_at, '', {
      impact: i.impact, resolvedAt: toDate(i.resolved_at) })));
}
const AI_PRODUCT = /\b(AI|LLM|MCP|LiteLLM|Langflow|LangChain|Ollama|Copilot|MLflow|Ray|ComfyUI|Gradio|Hugging ?Face|Dify|Flowise|n8n|vLLM|ChatGPT|Claude|Gemini|Cursor)\b/;
export function parseKev(json) {
  if (!Array.isArray(json?.vulnerabilities)) throw new Error('CISA list format changed');
  return valid(json.vulnerabilities.filter(v => AI_PRODUCT.test(`${v.vendorProject} ${v.product}`))
    .map(v => item(`${v.vulnerabilityName} is being exploited (${v.cveID})`, `https://nvd.nist.gov/vuln/detail/${v.cveID}`, v.dateAdded)));
}
export function parseHN(json) {
  if (!Array.isArray(json?.hits)) throw new Error('Hacker News format changed');
  return valid(json.hits.filter(h => h.url && h.points >= 3).map(h => item(h.title, h.url, h.created_at)));
}
export function parseBluesky(json) {
  if (!Array.isArray(json?.posts)) throw new Error('Bluesky format changed');
  return valid(json.posts.map(p => { const e = p.record?.embed?.external; return item(e?.title, e?.uri, p.record?.createdAt, e?.description); }));
}
export function parseMastodon(json) {
  if (!Array.isArray(json)) throw new Error('Mastodon format changed');
  return valid(json.map(p => item(p.card?.title, p.card?.url, p.created_at, p.card?.description)));
}
export function parseGdelt(json) {
  return valid((json?.articles ?? []).map(a => item(String(a.title).replace(/ ([?!.,:;%])/g, '$1').replace(/(\w) - (\w)/g, '$1-$2'), a.url, String(a.seendate).replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, '$1-$2-$3T$4:$5:$6Z'))));
}

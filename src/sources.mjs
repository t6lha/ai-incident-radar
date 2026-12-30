import { parseFeed, parseStatus, parseHN, parseBluesky, parseMastodon, parseGdelt } from './parse.mjs';
// kind decides trust: official = confirmed, news = reported, social = unverified.
// Google News and Bing are left out on purpose: their feed terms allow personal use only.
const rss = (id, name, url, kind = 'news', extra = {}) => ({ id, name, kind, urls: [url], parse: x => parseFeed(x), ...extra });
const status = (id, name, base, extra = {}) => ({ id, name, kind: 'official', status: true, urls: [`${base}/api/v2/incidents.json`], json: true, parse: j => parseStatus(j, { base, only: extra.only }), quietOk: true, ...extra });
const q = encodeURIComponent;
const daysAgo = n => new Date(Date.now() - n * 864e5);

export const SOURCES = [
  rss('bleeping', 'BleepingComputer', 'https://www.bleepingcomputer.com/feed/'),
  rss('thn', 'The Hacker News', 'https://thehackernews.com/feeds/posts/default?alt=rss'),
  rss('krebs', 'Krebs on Security', 'https://krebsonsecurity.com/feed/'),
  rss('darkreading', 'Dark Reading', 'https://www.darkreading.com/rss.xml'),
  rss('register', 'The Register', 'https://www.theregister.com/security/headlines.atom'),
  rss('securityweek', 'SecurityWeek', 'https://www.securityweek.com/feed/'),
  rss('record', 'The Record', 'https://therecord.media/feed'),
  rss('ars', 'Ars Technica', 'https://arstechnica.com/security/feed/'),
  rss('wired', 'Wired', 'https://www.wired.com/feed/category/security/latest/rss'),
  rss('techcrunch', 'TechCrunch', 'https://techcrunch.com/category/security/feed/'),
  rss('404', '404 Media', 'https://www.404media.co/rss/'),
  rss('finextra', 'Finextra', 'https://www.finextra.com/rss/headlines.aspx'),
  rss('hipaa', 'HIPAA Journal', 'https://www.hipaajournal.com/feed/'),
  rss('embrace', 'Embrace The Red', 'https://embracethered.com/blog/index.xml'),
  rss('aiid', 'AI Incident Database', 'https://incidentdatabase.ai/rss.xml', 'news', { aiImplied: true, logged: true, group: i => { const n = i.text.match(/cite\/(\d+)/)?.[1]; return n && `aiid-${n}`; } }),
  { id: 'gdelt', name: 'GDELT news index', kind: 'news', strict: true, json: true, gapMs: 6000, parse: parseGdelt,
    urls: ['(deepfake OR "voice cloning" OR "AI-generated") (scam OR fraud OR hackers) sourcelang:english', '("prompt injection" OR "AI chatbot" OR "AI agent") (breach OR hacked OR vulnerability OR outage) sourcelang:english']
      .map(x => `https://api.gdeltproject.org/api/v2/doc/doc?query=${q(x)}&mode=artlist&format=json&maxrecords=100&timespan=3d`) },
  rss('cisa', 'CISA (US)', 'https://www.cisa.gov/cybersecurity-advisories/all.xml', 'official'),
  rss('ncsc', 'NCSC (UK)', 'https://www.ncsc.gov.uk/api/1/services/v1/all-rss-feed.xml', 'official'),
  { id: 'hn', name: 'Hacker News', kind: 'social', json: true, parse: parseHN,
    urls: ['prompt injection', 'deepfake', 'AI hacked', 'AI vulnerability', 'ChatGPT outage', 'Claude outage']
      .map(x => `https://hn.algolia.com/api/v1/search_by_date?query=${q(x)}&tags=story&hitsPerPage=50&numericFilters=created_at_i>${Math.floor(daysAgo(30) / 1000)}`) },
  { id: 'bluesky', name: 'Bluesky', kind: 'social', json: true, parse: parseBluesky,
    urls: ['deepfake scam', 'deepfake fraud', 'AI hackers', 'prompt injection', 'AI data breach', 'AI phishing', 'ChatGPT outage']
      .map(x => `https://api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=${q(x)}&sort=latest&lang=en&limit=100`) },
  { id: 'mastodon', name: 'Mastodon', kind: 'social', json: true, parse: parseMastodon,
    urls: ['deepfake', 'promptinjection', 'aisecurity'].map(x => `https://mastodon.social/api/v1/timelines/tag/${x}?limit=40`) },
  status('openai', 'OpenAI', 'https://status.openai.com'),
  status('claude', 'Claude', 'https://status.claude.com'),
  status('perplexity', 'Perplexity', 'https://status.perplexity.com'),
  status('mistral', 'Mistral', 'https://status.mistral.ai'),
  status('cohere', 'Cohere', 'https://status.cohere.com'),
  status('copilot', 'GitHub Copilot', 'https://www.githubstatus.com', { only: /copilot/i }),
  status('cursor', 'Cursor', 'https://status.cursor.com'),
  status('elevenlabs', 'ElevenLabs', 'https://status.elevenlabs.io'),
  status('groq', 'Groq', 'https://groqstatus.com'),
  status('stability', 'Stability AI', 'https://status.stability.ai'),
];

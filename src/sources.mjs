import { parseFeed, parseStatus, parseHN, parseBluesky, parseMastodon, parseGdelt, parseKev, parseBlueskyFeed, parseMastodonFeed } from './parse.mjs';
// kind decides trust: official = confirmed, news = reported, social = unverified.
// Google News and Bing are left out on purpose: their feed terms allow personal use only.
const rss = (id, name, url, kind = 'news', extra = {}) => ({ id, name, kind, urls: [url], parse: x => parseFeed(x), ...extra });
const status = (id, name, base, extra = {}) => ({ id, name, kind: 'official', status: true, urls: [`${base}/api/v2/incidents.json`], json: true, parse: j => parseStatus(j, { base, only: extra.only }), quietOk: true, ...extra });
const q = encodeURIComponent;
const daysAgo = n => new Date(Date.now() - n * 864e5);

const AI_ATTACK = '("AI-powered" OR "AI-driven" OR "AI-assisted" OR "AI-generated" OR deepfake)';
const GDELT = [
  '(deepfake OR "voice cloning" OR "AI-generated") (scam OR fraud OR hackers)',
  '("prompt injection" OR "AI chatbot" OR "AI agent") (breach OR hacked OR vulnerability OR outage)',
  `${AI_ATTACK} (cyberattack OR hackers) (hospital OR university OR school)`,
  `${AI_ATTACK} (cyberattack OR hackers) (utility OR telecom OR energy OR retailer)`,
  `${AI_ATTACK} (cyberattack OR hackers) (bank OR government OR broadcaster)`,
];
const gdelt = (x, span, max) => `https://api.gdeltproject.org/api/v2/doc/doc?query=${q(`${x} sourcelang:english`)}&mode=artlist&format=json&sort=datedesc&maxrecords=${max}&timespan=${span}`;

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
  ...[
    // Security press and research
    ['infosec', 'Infosecurity Magazine', 'https://www.infosecurity-magazine.com/rss/news/'],
    ['helpnet', 'Help Net Security', 'https://www.helpnetsecurity.com/feed/'],
    ['cyberscoop', 'CyberScoop', 'https://cyberscoop.com/feed/'],
    ['databreaches', 'DataBreaches.net', 'https://databreaches.net/feed/'],
    ['cyberexpress', 'The Cyber Express', 'https://thecyberexpress.com/feed/'],
    ['secaffairs', 'Security Affairs', 'https://securityaffairs.com/feed'],
    ['cso', 'CSO Online', 'https://www.csoonline.com/feed/'],
    ['gbhackers', 'GBHackers', 'https://gbhackers.com/feed/'],
    ['cyberdive', 'Cybersecurity Dive', 'https://www.cybersecuritydive.com/feeds/news/'],
    ['computerweekly', 'Computer Weekly', 'https://www.computerweekly.com/rss/IT-security.xml'],
    ['itpro', 'ITPro', 'https://www.itpro.com/uk/feeds/tag/security'],
    ['siliconangle', 'SiliconANGLE', 'https://siliconangle.com/category/security/feed/'],
    ['unit42', 'Palo Alto Unit 42', 'https://unit42.paloaltonetworks.com/feed/'],
    ['talos', 'Cisco Talos', 'https://blog.talosintelligence.com/rss/'],
    ['mssec', 'Microsoft Security', 'https://www.microsoft.com/en-us/security/blog/feed/'],
    ['gtig', 'Google Threat Intelligence', 'https://cloudblog.withgoogle.com/topics/threat-intelligence/rss/'],
    ['checkpoint', 'Check Point Research', 'https://research.checkpoint.com/feed/'],
    ['malwarebytes', 'Malwarebytes', 'https://www.malwarebytes.com/blog/feed/index.xml'],
    ['eset', 'ESET', 'https://www.welivesecurity.com/en/rss/feed/'],
    ['securelist', 'Kaspersky Securelist', 'https://securelist.com/feed/'],
    ['sentinel', 'SentinelLabs', 'https://www.sentinelone.com/labs/feed/'],
    ['wiz', 'Wiz', 'https://www.wiz.io/feed/rss.xml'],
    ['trailofbits', 'Trail of Bits', 'https://blog.trailofbits.com/feed/'],
    ['willison', 'Simon Willison', 'https://simonwillison.net/tags/prompt-injection.atom'],
    // Government and public sector
    ['statescoop', 'StateScoop', 'https://statescoop.com/feed/'],
    ['fedscoop', 'FedScoop', 'https://fedscoop.com/feed/'],
    ['nextgov', 'Nextgov', 'https://www.nextgov.com/rss/cybersecurity/'],
    ['govtech', 'Government Technology', 'https://www.govtech.com/security.rss'],
    // Finance
    ['bankingdive', 'Banking Dive', 'https://www.bankingdive.com/feeds/news/'],
    ['paymentsdive', 'Payments Dive', 'https://www.paymentsdive.com/feeds/news/'],
    ['decrypt', 'Decrypt', 'https://decrypt.co/feed'],
    ['cointelegraph', 'Cointelegraph', 'https://cointelegraph.com/rss'],
    ['theblock', 'The Block', 'https://www.theblock.co/rss.xml'],
    // Health, education, energy, telecoms, retail, media
    ['healthdive', 'Healthcare Dive', 'https://www.healthcaredive.com/feeds/news/'],
    ['edscoop', 'EdScoop', 'https://edscoop.com/feed/'],
    ['k12dive', 'K-12 Dive', 'https://www.k12dive.com/feeds/news/'],
    ['highereddive', 'Higher Ed Dive', 'https://www.highereddive.com/feeds/news/'],
    ['utilitydive', 'Utility Dive', 'https://www.utilitydive.com/feeds/news/'],
    ['industrial', 'Industrial Cyber', 'https://industrialcyber.co/feed/'],
    ['lightreading', 'Light Reading', 'https://www.lightreading.com/rss.xml'],
    ['retaildive', 'Retail Dive', 'https://www.retaildive.com/feeds/news/'],
    ['pressgazette', 'Press Gazette', 'https://pressgazette.co.uk/feed/'],
    // General technology news
    ['regai', 'The Register (AI)', 'https://www.theregister.com/software/ai_ml/headlines.atom'],
    ['404ai', '404 Media (AI)', 'https://www.404media.co/tag/ai/rss/'],
    ['techradar', 'TechRadar', 'https://www.techradar.com/feeds/tag/cyber-security'],
    ['zdnet', 'ZDNet', 'https://www.zdnet.com/topic/security/rss.xml'],
    ['verge', 'The Verge', 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml'],
    ['engadget', 'Engadget', 'https://www.engadget.com/rss.xml'],
    ['futurism', 'Futurism', 'https://futurism.com/feed'],
    ['gizmodo', 'Gizmodo', 'https://gizmodo.com/feed'],
    // South Africa
    ['itweb', 'ITWeb', 'https://www.itweb.co.za/rss'],
    ['mybroadband', 'MyBroadband', 'https://mybroadband.co.za/news/feed'],
    ['techcentral', 'TechCentral', 'https://techcentral.co.za/feed/'],
  ].map(([id, name, url]) => rss(id, name, url, 'news', { strict: ['wiz', 'eset', 'securelist', 'unit42', 'mssec', 'malwarebytes', 'sentinel', 'checkpoint', 'trailofbits'].includes(id) })), // vendor blogs mix research with marketing
  rss('aiid', 'AI Incident Database', 'https://incidentdatabase.ai/rss.xml', 'news', { aiImplied: true, logged: true, group: i => { const n = i.text.match(/cite\/(\d+)/)?.[1]; return n && `aiid-${n}`; } }),
  { id: 'gdelt', name: 'GDELT news index', kind: 'news', strict: true, json: true, gapMs: 6000, parse: parseGdelt,
    urls: GDELT.map(x => gdelt(x, '3d', 100)), catchUp: GDELT.map(x => gdelt(x, '3months', 250)) },
  rss('cisa', 'CISA (US)', 'https://www.cisa.gov/cybersecurity-advisories/all.xml', 'official', { strict: true }),
  { id: 'kev', name: 'CISA exploited flaws', kind: 'official', exploited: true, json: true, parse: parseKev, urls: ['https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json'] },
  rss('acsc', 'ACSC (Australia)', 'https://www.cyber.gov.au/rss/alerts', 'official', { strict: true }),
  rss('cccs', 'Cyber Centre (Canada)', 'https://www.cyber.gc.ca/api/cccs/rss/v1/get?feed=alerts_advisories&lang=en', 'official', { strict: true }),
  rss('ftc', 'FTC (US)', 'https://www.ftc.gov/feeds/press-release.xml', 'official', { strict: true }),
  rss('ic3', 'FBI IC3', 'https://www.ic3.gov/PSA/RSS', 'official', { strict: true }),
  rss('ncsc', 'NCSC (UK)', 'https://www.ncsc.gov.uk/api/1/services/v1/all-rss-feed.xml', 'official', { strict: true }),
  { id: 'hn', name: 'Hacker News', kind: 'social', json: true, parse: parseHN,
    urls: ['prompt injection', 'deepfake', 'AI hacked', 'AI vulnerability', 'ChatGPT outage', 'Claude outage', 'AI hackers', 'AI cyberattack', 'LLM exploit', 'AI agent breach']
      .map(x => `https://hn.algolia.com/api/v1/search_by_date?query=${q(x)}&tags=story&hitsPerPage=200&numericFilters=created_at_i>${Math.floor(daysAgo(365) / 1000)}`) },
  { id: 'bluesky', name: 'Bluesky', kind: 'social', json: true, parse: parseBluesky,
    urls: ['deepfake scam', 'deepfake fraud', 'AI hackers', 'prompt injection', 'AI data breach', 'AI phishing', 'ChatGPT outage', 'AI cyberattack hospital', 'AI cyberattack university', 'AI cyberattack bank', 'AI cyberattack government', 'AI cyberattack energy', 'AI cyberattack telecom', 'AI cyberattack retailer', 'deepfake arrested', 'AI-assisted hackers']
      .map(x => `https://api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=${q(x)}&sort=latest&lang=en&limit=100`) },
  { id: 'mastodon', name: 'Mastodon', kind: 'social', json: true, parse: parseMastodon,
    urls: ['deepfake', 'promptinjection', 'aisecurity'].map(x => `https://mastodon.social/api/v1/timelines/tag/${x}?limit=40`) },
  // People and newsrooms worth following. Bluesky: verified by Bluesky, or their own website is the handle. Mastodon: long-standing accounts.
  { id: 'people-bsky', name: 'Followed on Bluesky', platform: 'Bluesky', kind: 'social', followed: true, json: true, parse: parseBlueskyFeed,
    urls: ['doublepulsar.com', 'bleepingcomputer.com', 'zackwhittaker.com', 'lorenzofb.bsky.social', 'campuscodi.risky.biz', 'agreenberg.bsky.social', 'simonwillison.net', 'troyhunt.com', 'alexmartin.bsky.social', 'ncsc.gov.uk', 'malwaretech.com', 'lhn.bsky.social', 'raphae.li', 'greynoise.io', 'netblocks.org', '404media.co', 'techcrunch.com', 'theregister.com', 'metacurity.com', 'caseynewton.bsky.social', 'radar.cloudflare.com']
      .map(x => `https://api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=${x}&filter=posts_no_replies&limit=100`) },
  { id: 'people-mastodon', name: 'Followed on Mastodon', platform: 'Mastodon', kind: 'social', followed: true, json: true, parse: parseMastodonFeed,
    urls: [ // server/account number, from /api/v1/accounts/lookup?acct=name
      'cyberplace.social/109387499752708037', // Kevin Beaumont
      'infosec.exchange/109309085032209441', // BleepingComputer
      'infosec.exchange/109292943884713975', // Brian Krebs
      'mastodon.social/109246358402616382', // Zack Whittaker
      'infosec.exchange/109322763164014554', // Joseph Cox
      'mastodon.social/198226', // Catalin Cimpanu
      'infosec.exchange/109390159086385467', // Dan Goodin
      'infosec.exchange/109358833367138068', // Shadowserver
      'infosec.exchange/109243347114375182', // Will Dormann
      'mastodon.social/109301561821223073', // NetBlocks
      'infosec.exchange/109304295394845752', // DataBreaches.net
      'infosec.exchange/109243688522761749', // Metacurity
      'infosec.exchange/109525075562824431', // Jake Williams
      'infosec.exchange/109287162176762744', // GreyNoise
    ].map(x => { const [host, n] = x.split('/'); return `https://${host}/api/v1/accounts/${n}/statuses?exclude_replies=true&exclude_reblogs=true&limit=40`; }) },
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
  status('runway', 'Runway', 'https://status.runwayml.com'),
  status('fireworks', 'Fireworks AI', 'https://status.fireworks.ai'),
  status('replit', 'Replit', 'https://status.replit.com'),
  status('lovable', 'Lovable', 'https://status.lovable.dev'),
  status('assemblyai', 'AssemblyAI', 'https://status.assemblyai.com'),
  status('deepgram', 'Deepgram', 'https://status.deepgram.com'),
  status('synthesia', 'Synthesia', 'https://status.synthesia.io'),
  status('grammarly', 'Grammarly', 'https://status.grammarly.com'),
  status('pinecone', 'Pinecone', 'https://status.pinecone.io'),
];

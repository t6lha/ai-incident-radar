// Rule-based sorting. Deliberately strict: missing a story beats inventing an incident.
export const RULES = 6; // raise after changing rules: news is then re-read from the sources under the new ones
export const SECTORS = [
  ['finance', 'Banking and finance', /\b(bank\w*|financ\w+|fintech|insur\w+|payments?|credit cards?|crypto\w*|bitcoin|wallets?|stock|trading|investors?|investment|loans?|mortgage|paypal|visa|mastercard|allstate|CFO|wire transfer|defi)\b/i],
  ['health', 'Healthcare', /\b(hospitals?|health\w*|medical|patients?|clinics?|pharma\w*|doctors?|NHS|HIPAA)\b/i],
  ['government', 'Government', /\b(government|federal|elections?|senat\w+|congress\w*|minist\w+|president\w*|politic\w+|military|police|embass\w+|agenc(?:y|ies)|governments|council|mayor|governor|parliament|pentagon|state-sponsored|white house|diplomat\w*|justice department|department of|unemployment|state of emergency|declares? (?:\w+ )?emergency|european commission|state (?:systems|websites|agencies|government)|pentagon|treasury|navy|DOJ|DWP|welfare|benefits system|EU commission|NASA|medicare|defen[cs]e department|cyber command|councils|traffic authority)\b/i],
  ['education', 'Education', /\b(schools?|universit\w+|students?|colleges?|teachers?|education\w*|campus|college board|carnegie mellon|CMU|duke)\b/i],
  ['utilities', 'Energy and telecoms', /\b(energy|power grid|electric\w*|utilit(?:y|ies)|oil|gas|pipeline|water|telecoms?|telecommunications|telco|carriers?|T-Mobile|Verizon|AT&T|Vodafone|satellite)\b/i],
  ['retail', 'Retail', /\b(retail\w*|shoppers?|e-?commerce|stores?|walmart|supermarkets?|merchants?|restaurants?|doordash|hellofresh|coles|ikea)\b/i],
  ['media', 'Media', /\b(newspapers?|broadcast\w*|journalis\w+|TV|television|streaming|music|film|hollywood|celebrit\w+|podcasters?|kyiv independent|news (?:site|outlet|agency)|publishers?|youtubers?|influencers?)\b/i],
  ['tech', 'Tech', /\b(software|developers?|github|npm|pypi|open.?source|cloud|microsoft|google|amazon|apple|meta|ivanti|ITSM|SaaS|mistral|perplexity|hugging ?face|openai|anthropic|chatgpt|claude|gemini|copilot|LLMs?|browsers?|android|windows|linux|plugins?|extensions?|MCP|code|coding|servers?)\b/i],
  ['other', 'Other', /$^/],
];
const AI = /\b(AI|A\.I\.|LLMs?|GPT-?\d?|MCP|Claude|Gemini|Copilot|Grok|Cursor|Anthropic|OpenAI|Mistral|Perplexity|DeepSeek|Ollama|LiteLLM|LangChain|Langflow|ARTEX)\b/;
const AI_ANY = /\b(artificial intelligence|large language models?|chatbots?|chatgpt|generative|deepfakes?|voice.?clon\w+|cloned voice|prompt.injections?|agentic|machine learning|hugging ?face|midjourney|langchain)\b/i;
const AI_STRONG = /\b(ARTEX|agentic attack\w*|deepfakes?|prompt.injections?|voice.?clon\w+|AI-(?:generated|powered|driven|enabled|assisted|aided|linked|led|written|built)|(?:using|used|with|via) (?:AI|artificial intelligence|ChatGPT|Claude|an? LLM))\b/i;
const ATTACK = /\b(hack(?:ed|ers?|s|ing)?|breach\w*|stole|steal\w*|stolen|theft|leak(?:s|ed|ing)?|expos(?:es|ed|ing)|malware|ransomware|phish\w*|scam\w*|fraud\w*|exploit\w*|vulnerabilit\w+|flaws?|(?:cyber-?)?attack(?:s|ed|ers?|ing)?|floods?|injections?|hijack\w*|backdoor\w*|poison\w*|impersonat\w*|infostealers?|compromis\w+|jailbr\w+|extort\w*|swindl\w*|CVE-\d+|zero-days?|trojan\w*|botnets?|espionage|spyware|hoax\w*|worm|cyber incident|intru(?:sion|ders?)|unauthori[sz]ed access)\b/i;
const OUTAGE = /\b(outages?|(?:is|are|goes|went|go|knocked) down|down for|offline|disrupt(?:ion|ions|ed|s)|unavailable|crash(?:es|ed)?)\b/i;
const NOISE = [
  /\?\s*$/, /^\s*(how|why|what|when|should|top \d+|\d+ (?:ways|tips|things|steps|reasons|best))\b/i, /\b\d+\s?(?:%|percent)/i,
  /\b(webinars?|guide|podcast|recap|roundup|round-up|newsletter|week in|(?:the|this) week|in other news|predictions?|trends?|survey|study|lessons|checklist|best practices|opinion|explained|playbook|whitepaper|sponsored|interview|awareness|training|conference|advice)\b/i,
  /\b(raises|funding|series [a-e]\b|acquires?|acquisition|launch(?:es|ed)?|unveils?|introduces?|announces?|partners? with|rolls out|startup|market|open-?sources|show hn|ask hn|tell hn)\b/i,
  /\b(bill|legislation|laws?|lawsuits?|sues?|regulat\w+|executive order|guidance|framework|policy)\b/i,
  /\b(more stories|threatsday|and more|& more|weekly attacks|episode \d+|week \d+|arms race|epidemic|economy|surges?|rising|losses hit|anatomy of|AI brief|challenges|debate|hiring|engineer|jobs?|by the numbers|behind the|what to (?:do|check|know)|op\s?[-–]\s?ed|floats a|experts? warn|hinder|thanks to|became a reality|grapple|urges?|(?:are|is) making|could (?:be used|cause)|what actually|really good at|receives|to buy|to add|rate|top of mind|are here|months away|in the wild|introducing|compounding|new agentic|the year|year in|years? of|says \w+ CEO|CEO says|chief says|leaked (?:comments|audio)|pace of|state of the|inside the|how to|tactical defense|strengthening|turning|countering|meeting the|outlines|four eras|velocity|lifecycle|wiz (?:red|research)|\d+ times|playbooks?|agree|overreliance|set to|huge theft|turn away|less time|researchers? says? AI|elliptic|the rise of|look like|GPUs?|the download|squeeze|within \w+ years|identifies|cites rise|delivers few|attack path|ASPM|answers at|vulnerability research|social network|trigger words|will be good|preparing for|simulate|liable|publishes|can be disrupted|false flag|walkthrough|AI era|daily|finger test|post-quantum|flood of AI|weekly update|hyperbole|all the times|gets? sued|investigation into|better at|postmortem|apologi[sz]es|criticism|hacking debacle|hey|I built|closing the gap|diagnosing|no one can|tests find|to blame|first real|nonconsensual)\b|^\[|\[video\]/i,
  /\b(detectors?|scanners?|classifiers?|honeypots?|red.?team\w*|evals?|benchmarks?|firewall|guardrails?|steering|runtime protection|vulnerability discovery|flaw finding|bug hunting)\b/i,
  /\bAI (?:\w+ )?(?:finds?|blocks?|stops?)\b|\bflaws found by\b|^\s*(blocking|block|building|catch|understanding|unravelling|designing|weaponizing|does|is|are|can)\b|\?.*\b(how|what|why)\b/i,
  /\b(heart|panic|asthma|shark) attacks?\b/i,
  /\b(defend(?:ing)?|protect(?:ing)?|prevent(?:ing)?|detect(?:s|ing|ion)?|fight(?:ing)?|stop(?:ping)?|secur(?:e|ing)|combat(?:ing)?)\b.*\b(against|deepfakes?|attacks?|fraud|scams?|threats?|phishing)\b/i,
];
const PRODUCT = /\b(ChatGPT|OpenAI|Claude|Anthropic|Gemini|Copilot|Grok|Cursor|DeepSeek|Perplexity|Mistral|Ollama|LiteLLM|LangChain|Hugging ?Face|LLMs?|MCP|chatbots?|AI (?:\w+ )?(?:agents?|assistants?|models?|tools?|platforms?|gateways?|browsers?|apps?|chatbots?))\b/;

const USED = /deepfake|voice.?clon|cloned voice|ARTEX|AI-(?:generated|powered|driven|enabled|assisted|aided|linked|led|run|written|built)|human-AI|agentic attack|jailbroken AI|\b(?:use[sd]?|using|abus\w+|weaponi\w+|with|via|fake|leverag\w+|blames?)\s+['‘“"]?(?:[\w’']+\s)?(?:army of )?(?:AI|artificial intelligence|ChatGPT|Claude|Gemini|LLMs?|OpenAI|Copilot|Grok)\b|\bAI agent use\b|\b(?:ChatGPT|Claude|Gemini|Grok|AI) helped\b|\bAI agents?\b.*\binvolved in\b|\bAI-agent (?:activity|cyber-?attacks?)|\bAI (?:cyber-?\s?attacks?|hacks?)\b|\b(?:OpenAI|Anthropic|AI (?:models?|agents?))(?: from \w+)?(?: also)? (?:hacked|hacks|breached|breaches) (?!by|in|over|after|again)\w|\bAI (?:agents?|tools?|hackers?|bots?) (?:breached|hacked|attacked|hit|stole|found|exploited|broke|compromised|target)\b/i;
// Social links and the broad news index are mostly tutorials and opinion, so they must describe something that happened.
const HAPPENED = /\b(stole|steals?|stolen|breach(?:ed|es)?|hacked|hits?|lost|loses|jailed|arrest\w*|charged|busts?|busted|uncovers?|dupe[ds]?|tricked|exposed|leaked|exploited|compromised|hijacked|down|outage|raided|attacked|br(?:eaks?|oke) into|exposes|accessed|declares?|confirms?|victim of|carried out|enabled using|blames?|detected|dealing with|targeted|hackers target|(?:cyber-?\s?)?attack on|used (?:an? )?AI(?: \w+)? to|made off|infect\w*)\b/i;
// People's own words: only a plain statement that something happened to someone, not chat, jokes or link lists.
const STATEMENT = /\b(confirm(?:s|ed)|disclos(?:es|ed)|(?:was|were|been|got) (?:hacked|breached|hit|attacked|compromised)|hacked|breached|stole|stolen|took .{0,40}offline|suffered|hit by)\b/i;
const CHAT = /\b(I|I['’]m|we|we['’]re|our|my|you|your|lol|hot take)\b|^\s*[-–•"“]|\?|\bthere(?:['’]s| is)\b/i;
const TOOL_SITES = /(^|\.)(github\.com|github\.io|arxiv\.org|youtube\.com|youtu\.be|medium\.com|dev\.to|reddit\.com|x\.com|linkedin\.com|hackernoon\.com|huggingface\.co|substack\.com)$/;
const ENGLISH = /\b(the|a|an|of|to|in|on|for|after|says?|by|with|is|was|from|as|at|and|its|over|outages?|hackers?|hacked|breach(?:es)?|scams?|suffers?|compromised|breached|agents?)\b/i;
const FLAW = /\b(flaws?|vulnerabilit\w+|CVE-\d+|zero-days?)\b/i;

function typeOf(t, aiInTitle) {
  if (/prompt.injection|jailbreak|model poison/i.test(t)) return 'ai-targeted';
  if (/\b(?:MCP|LiteLLM|Copilot|ChatGPT|Claude|Gemini|LLM)\b[\w\s-]{0,25}\b(?:flaws?|vulnerabilit\w+)\b/i.test(t)) return 'ai-targeted';
  if (USED.test(t)) return 'ai-used';
  if (OUTAGE.test(t) && !/\b(hack\w*|breach\w*|malware|ransomware|phish\w*|scam\w*|fraud\w*|(?:cyber-?)?attack\w*)\b/i.test(t)) return 'outage';
  if (!aiInTitle) return 'ai-used';
  if (/\b(stole|steal\w*|stolen|theft|raided)\b/i.test(t) && /\b(Google|Gemini|LiteLLM|OpenAI|Anthropic|Claude|Mistral|AI (?:code|models?|keys?|technology))\b/.test(t)) return 'ai-targeted';
  if (FLAW.test(t)) return 'ai-targeted';
  if ((PRODUCT.test(t) || /\bAI models?\b/i.test(t)) && /\b(breach\w*|leak\w*|expos\w+|hijack\w*|compromis\w+|exploit\w*|poison\w*|backdoor\w*)\b/i.test(t)) return 'ai-targeted';
  if (/\b(scam\w*|fraud\w*|phish\w*|malware|ransomware|impersonat\w*|espionage)\b/i.test(t)) return 'ai-used';
  return PRODUCT.test(t) ? 'ai-targeted' : 'ai-used';
}
function severityOf(t) {
  if (/\b(critical|actively exploited|exploited in (?:the wild|attacks)|zero-days?|nationwide|billions?)\b/i.test(t)) return 'critical';
  if (/\b(millions?|stole|steals?|stolen|breach\w*|ransomware|major|widespread|thousands|hijack\w*|exploited)\b/i.test(t)) return 'high';
  return 'medium';
}
// The first sector named wins, since headlines lead with the victim. Tech is the fallback: nearly every story mentions it.
const sectorOf = (title, text) => {
  for (const s of [title, text]) {
    let best = null, at = Infinity;
    for (const [id, , re] of SECTORS) if (id !== 'tech') { const n = (s ?? '').search(re); if (n >= 0 && n < at) { best = id; at = n; } }
    if (best) return best;
    if (SECTORS.find(x => x[0] === 'tech')[2].test(s ?? '')) return 'tech';
  }
  return null;
};
const IMPACT = { critical: 'critical', major: 'high', minor: 'low' };

export function classify(item, source) {
  const t = item.title, text = item.text ?? '';
  if (source.exploited) return { type: 'ai-targeted', sector: 'tech', severity: 'critical' };
  if (source.status) return { type: 'outage', sector: 'tech', severity: IMPACT[item.impact] ?? 'medium' };
  if (NOISE.some(re => re.test(t))) return null;
  if (!ATTACK.test(t) && !OUTAGE.test(t)) return null;
  if (item.post && (!STATEMENT.test(t) || CHAT.test(t))) return null;
  const strict = source.strict || (source.kind === 'social' && (!source.followed || item.post)); // links chosen by followed accounts are judged like news
  if ((source.aiImplied || strict) && !ENGLISH.test(t)) return null;
  if ((strict || source.followed) && item.url && TOOL_SITES.test(new URL(item.url).hostname)) return null;
  if (strict && !HAPPENED.test(t)) return null;
  const aiInTitle = AI.test(t) || AI_ANY.test(t);
  if (!aiInTitle && !source.aiImplied && (strict || FLAW.test(t) || !AI_STRONG.test(text.slice(0, 600)))) return null;
  const type = typeOf(t, aiInTitle);
  return { type, sector: sectorOf(t, text) ?? (type === 'ai-used' ? 'other' : 'tech'), severity: severityOf(t) };
}

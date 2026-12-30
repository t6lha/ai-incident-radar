import test from 'node:test';
import assert from 'node:assert/strict';
import { classify } from '../src/classify.mjs';
const c = (title, text = '', source = { kind: 'news' }) => classify({ title, text }, source);

for (const [title, type, sector] of [
  ['Fake bankers: Ukraine uncovers deepfake scam targeting Pole', 'ai-used', 'finance'],
  ['Hackers use AI-generated voice to steal $25 million from bank', 'ai-used', 'finance'],
  ['Prompt injection flaw in GitHub Copilot leaks private code', 'ai-targeted', 'tech'],
  ['Critical vulnerability in LLM gateway exploited in attacks', 'ai-targeted', 'tech'],
  ['AI-powered phishing campaign hits hospitals', 'ai-used', 'health'],
  ['ChatGPT is down for thousands of users in major outage', 'outage', 'tech'],
  ['Deepfake video of senator used in election fraud', 'ai-used', 'government'],
  ['AI chatbot breach exposes student records at university', 'ai-targeted', 'education'],
]) test(`incident: ${title}`, () => {
  const r = c(title); assert.ok(r, 'should be an incident');
  assert.equal(r.type, type); assert.equal(r.sector, sector);
});
for (const title of [
  'How to defend against AI attacks', 'Webinar: stopping AI-powered phishing', '62% of firms fear AI attacks, survey finds',
  'Startup raises $40M to fight deepfake fraud', 'Ransomware gang breaches hospital network', 'OpenAI launches new model',
  'Senate passes bill on deepfake scams', 'Is AI making hackers better?', 'Company said it paid attackers', 'Heart attack risk predicted by AI',
  'Weekly recap: AI malware, zero-days and more',
]) test(`not an incident: ${title}`, () => assert.equal(c(title), null));

test('incident database items count as AI-related without AI in the headline', () => {
  const r = c('Allstate insurance suffers multiday tech outage', '', { kind: 'news', aiImplied: true });
  assert.deepEqual([r.type, r.sector], ['outage', 'finance']);
});
test('status items are outages with severity from the provider', () => {
  const r = classify({ title: 'Elevated errors', impact: 'major' }, { kind: 'official', status: true });
  assert.deepEqual([r.type, r.sector, r.severity], ['outage', 'tech', 'high']);
});
test('severity rises with harm words', () => {
  assert.equal(c('Critical flaw in Claude Code actively exploited').severity, 'critical');
  assert.equal(c('Hackers use AI malware to steal millions of records').severity, 'high');
  assert.equal(c('Researchers find prompt injection flaw in Gemini').severity, 'medium');
});

// Real headlines from the first live run.
const social = { kind: 'social' };
for (const title of [
  'GitHub - anthod0/fast-prompt-guard: prompt injection detector for browsers', 'Blocking prompt injection in a LangChain agent in 90 seconds',
  'Senior AI Security Engineer, LLM Vulnerability | Remote', 'AI phishing: how AI-written emails look, and how to check one',
  'Check Point Reports 2332 Weekly Attacks as AI Speeds Up Hacks', '4B Prompt Injection Classifier beats Opus 5.5 on Browsersafe++',
  'AI Agent Runtime Protection with Intune: Block Prompt Injection', 'The AI Cybersecurity Arms Race: Why Humans Can’t Fight Automated Hackers',
]) test(`social noise: ${title}`, () => assert.equal(c(title, '', social), null));
for (const title of [
  'Anthropic Says Open-Source Maintainers Patched 21,337 Flaws Found by Its AI Scanner', 'As AI Finds More Flaws, Insurers Debate the Breach Risk',
  'ThreatsDay: Signal Tip Line Hijack, Malicious AI Model Repo, 83-Country Botnet and 17 More Stories',
  "Airbus's all-hands bug alarms go off 65 times as AI flaw finding goes into overdrive",
]) test(`news noise: ${title}`, () => assert.equal(c(title), null));
for (const [title, type, sector, src] of [
  ['Orlando Health confirms disruption caused by AI-powered ARTEX cyberattack', 'ai-used', 'health'],
  ['Ivanti takes ITSM cloud offline after automated attack using AI tools', 'ai-used', 'tech'],
  ['AI agents breached dozens of systems in Uzbekistan hacking campaign', 'ai-used', 'other'],
  ['Google confirms hackers stole Gemini 4 AI model code in breach', 'ai-targeted', 'tech'],
  ["Google's Secret AI Technology Was Stolen in Christmas Hack, and the FBI Is Now Involved", 'ai-targeted', 'tech', social],
  ['US Justice Department caught up in AI-powered NemesIIS hacking spree', 'ai-used', 'government'],
  ["North Korea's Hackers Used American AI to Steal Faces, Files and Crypto", 'ai-used', 'finance', social],
  ['Allstate finally admits massive tech outage was caused by AI-driven cyberattacks', 'ai-used', 'finance'],
]) test(`live: ${title}`, () => { const r = c(title, '', src); assert.ok(r); assert.deepEqual([r.type, r.sector], [type, sector]); });
test('a non-AI flaw is not pulled in by an AI mention in the summary', () => {
  assert.equal(c('Elevation of Privilege Vulnerability in Azure Arc SQL Server (CVE-2026-62895)', 'Found using AI'), null);
});
test('non-English database entries are skipped', () => {
  assert.equal(c('Attack drabbar Teknikmagasinet – uppgifter läckta', '', { kind: 'news', aiImplied: true }), null);
});
for (const title of ['Op – Ed : AI vs . business : Karma at work ? Australia hack may be the start', 'Coinbase AI Agent Blocks $4.7M in Deepfake Tesla Giveaway Scam', 'Behind the prompts: What agentic attackers’ own conversations reveal about hacks', 'Wrong number , right target ? How AI is changing scams'])
  test(`strict source noise: ${title}`, () => assert.equal(c(title, '', { kind: 'news', strict: true }), null));
for (const title of ["AI-Fueled Attacks, Critical Flaws, and Vendor Breaches Define the Week", 'Stolen Google AI could be used to develop bioweapons, experts warn', 'Hollywood-style cyberattacks became a reality in 2026, thanks to AI', 'Researchers found that video games like Tetris can hinder AI cyberattacks', 'Australian companies grapple with cyber breaches in 2026 amid AI', 'AI Attack Tools are Making Margin Calls on Tech Debt', 'Sneed, Adams Urge Allstate to Protect Policyholders Amid AI Outage'])
  test(`commentary: ${title}`, () => assert.equal(c(title), null));
test('a flaw in an AI agent is an attack on AI, not by it', () => assert.equal(c('Critical ByteDance AI Agent Vulnerability Exploited in Attacks').type, 'ai-targeted'));
for (const [title, type, src] of [
  ['Kinatico Cyber Incident: Personal Information of 320 Individuals Accessed After AI-Agent Activity', 'ai-used', { kind: 'news', aiImplied: true }],
  ['React2Shell Attacker Steals LiteLLM Master Key, Creates Virtual Key With $1 Million Budget', 'ai-targeted'],
  ['Taiwan MyData breach: 458,986 households, AI claim unproven', 'ai-used', { kind: 'social' }],
]) test(`missed before: ${title}`, () => assert.equal(c(title, '', src)?.type, type));
test('Swedish database entries are skipped', () => assert.equal(c('Företaget använde AI – för att stoppa AI-baserad cyberattack', '', { kind: 'news', aiImplied: true }), null));

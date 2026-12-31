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

// Stories the first version missed, and new kinds of noise from the wider source list.
for (const [title, type, sector, text] of [
  ['AI-Linked Attack on College Board Disrupts Financial Aid Applications', 'ai-used', 'education'],
  ['European Commission Confirms AI-Driven Cyber-Attack Took Systems Offline', 'ai-used', 'government'],
  ['AI Cyber Attacks Prompt Kansas, Too, to Declare Emergency', 'ai-used', 'government'],
  ['Jailbroken AI Agent Ran Two-Week Attack on European Telecom', 'ai-used', 'utilities'],
  ['3AM Ransomware Used Human-AI Hybrid Tactics in UK School Estate Compromise', 'ai-used', 'education'],
  ['Carnegie Mellon Hit By AI-Assisted Cyber Attack', 'ai-used', 'education'],
  ['More than 50 Chinese payment firms targeted by hackers using AI tools', 'ai-used', 'finance'],
  ['Kong MCP Flaw Let Attackers Steal Secrets via AI Coding Tools', 'ai-targeted', 'tech'],
  ['Three Zero-Click Vulnerabilities Discovered in Microsoft 365 Copilot', 'ai-targeted', 'tech'],
  ['Ivanti Takes ITSM Service Offline After ARTEX Attack', 'ai-used', 'tech'],
  ['Orlando Health Cyberattack Disrupts Epic Patient Records, Recovery Underway', 'ai-used', 'health', 'The hospital group said the AI-powered attack began on Sunday'],
]) test(`wider sources: ${title}`, () => { const r = c(title, text); assert.ok(r, 'should be an incident'); assert.deepEqual([r.type, r.sector], [type, sector]); });
for (const title of [
  'Palo Alto Networks to buy Terra Security to add AI-driven attack testing to Cortex', 'Security teams rate human threat hunters above LLMs for catching new attacks',
  'AI agent attacks are noisy, predictable and beatable, says Defused CEO', 'Meta AI chief says humans are so stupid in leaked comments',
  'Introducing the Wiz Red Agent- AI-Powered Attacker', 'Agentic Attacks: In The Wild', 'AI-aided scams are here. And ESET comes up with tools to stop them',
  'AI-enabled attacks top of mind for the Fed: Bowman', 'Fully Autonomous Agentic Attacks Are Three Months Away, Google Warns', 'The year AI hacked it all',
  'AI is compounding security debt and orgs will pay for it in breaches', 'Meeting the pace of AI-powered attacks: New agentic defenses against ARTEX',
]) test(`wider noise: ${title}`, () => assert.equal(c(title), null));
test('exploited AI products from the CISA list are confirmed, critical attacks on AI', () => {
  assert.deepEqual(classify({ title: 'BerriAI LiteLLM SQL Injection Vulnerability is being exploited' }, { kind: 'official', exploited: true }), { type: 'ai-targeted', sector: 'tech', severity: 'critical' });
});
for (const title of ['NemesIIS Attacks Escalate as Worm Hunts Vulnerable IIS Servers', '12 times attackers exploited critical AI-discovered bugs in 2026', 'CHAI releases playbooks to help healthcare tackle AI-enabled cyberattacks',
  'Three AI Models Agree on Just One of 121 Potential Code Flaws', "Hackers' Overreliance on AI Can Result in Weaker Cyber-Attacks, Proofpoint Researcher Says", 'AI Set to Revolutionize Ransomware Following “Stagnant” Few Years',
  'Meta Insiders Admitted That AI Is a Huge Theft From Human Creatives, Court Documents Show', 'Incident response firms turn away clients as AI-powered cyberattacks outstrip capacity', 'Artex and other AI hacking tools are giving government defenders less time to react',
  'Ethereum researcher says AI-assisted method beats standard attack on two elliptic curves, withholds details', 'The Rise of Agentic Attacks: What They Look Like, and Where They’re Headed'])
  test(`second-pass noise: ${title}`, () => assert.equal(c(title), null));
test('official speeches and guidance are not confirmed incidents', () => assert.equal(c('Artificial intelligence and cyber intrusion', '', { kind: 'official', strict: true }), null));
for (const [title, type, sector] of [
  ['OpenAI hacked Australian Medicare portal', 'ai-used', 'government'], ["Hackers Used Anthropic's Claude to Break into OpenAI", 'ai-used', 'tech'], ['Mistral Hacked', 'ai-targeted', 'tech'],
  ["Amazon's Health AI agent was able to be hijacked with simple prompts", 'ai-targeted', 'health'], ['Hackers Breach DOJ Alert System with AI Tools', 'ai-used', 'government'], ['Woori Bank hit by suspected AI-powered cyberattack, over 14,000 data records exposed', 'ai-used', 'finance'],
]) test(`second pass: ${title}`, () => { const r = c(title); assert.ok(r); assert.deepEqual([r.type, r.sector], [type, sector]); });
// Real social-link headlines the strict rules used to lose.
for (const [title, sector] of [
  ['HelloFresh says some customer information accessed in AI cyberattack', 'retail'],
  ['Kansas and Missouri Declare State of Emergency over AI Cyberattacks', 'government'],
  ['Carnegie Mellon University dealing with suspected AI-powered cyberattack', 'education'],
  ['The AI-driven Russian cyberattack on Kyiv Independent and other targets', 'media'],
  ["Cyberattack on UK welfare ministry was 'enabled using AI tools'", 'government'],
  ["Cyber attack on DWP likely carried out using 'AI tools'", 'government'],
  ['Switzerland Confirms First AI-Agent Cyberattacks on Local Organisations', 'other'],
  ['The EU Commission has been the victim of a cyberattack carried out using AI', 'government'],
  ['EU confirms AI-assisted cyberattack on European Commission', 'government'],
  ['A hacker broke into John Deere and SharkNinja with an army of AI agents', 'other'],
  ['College Board says hackers likely used AI to access student accounts', 'education'],
  ['UK ministers blame AI-assisted hackers for benefits system meltdown', 'government'],
  ['Kazakhstan-linked hackers used AI agent to spy on Central Asian governments', 'government'],
  ['AI Agents Compromised Payment Processors: 737,793 Cards Breached', 'finance'],
  ['Federal government says it has detected suspected AI-assisted cyberattack', 'government'],
  ['Video AI hackers target governments in Maryland, Kansas', 'government'],
  ['French PM Lecornu blames AI for wave of cyberattacks as parliament site goes offline', 'government'],
]) test(`social recall: ${title}`, () => { const r = c(title, '', social); assert.ok(r, 'should be an incident'); assert.deepEqual([r.type, r.sector], ['ai-used', sector]); });
test('AI firm breach is an attack on AI', () => assert.equal(c('Fireworks Cyberattack Exposes Customer Data and AI Models', '', social)?.type, 'ai-targeted'));
test('floods of fake AI skills count', () => assert.ok(c('LeaderboardCoup floods skills.sh with about 10,000 fake AI coding agent skills')));
for (const title of ['Coinbase blocks $4.7 million in transfers to Elon Musk deepfake scam', 'How my family is preparing for a global AI cyber attack', 'AI cyberattacks will be good for software engineers', 'Did Anthropic Stage a False Flag "Chinese AI Cyberattack"?',
  'AI-powered cyberattacks can be disrupted by Tetris, Breakout', 'FBI Publishes 102 IP Addresses Tied to AI-Automated Cyberattacks', 'India Asks Banks to Simulate Cyberattacks as AI-Powered Threats Mount: Reuters', 'AI Companies Are Not (Necessarily) Liable for Unintended AI Cyberattacks',
  'Deepfake Video Call Fraud: How to Spot a Fake Boss on Zoom or Teams', 'California sues OpenAI over AI models’ cyberattacks on Hugging Face', 'Safaricom warns of deepfake fraud surge', 'Italy and Switzerland warn of autonomous AI-driven cyberattacks',
  'Dutch intelligence services warn AI is making cyberattacks faster and easier', 'Hackers could poison AI models by tampering with core infrastructure'])
  test(`social noise: ${title}`, () => assert.equal(c(title, '', social), null));
for (const title of ['Another Microsoft team admits it’s struggling to handle flood of AI-generated code', 'Three-Finger Test Exposes Possible AI Deepfake During Video Call With Crypto Scammer', 'AI era exposes vulnerabilities in manufacturing sector',
  'National Cyber Security Centre dealing with one AI cyber attack daily', 'Walkthrough of a prompt injection attack on a modern office-work AI agent', 'Eight major tech firms endorse U.S. push for rapid post-quantum cryptography adoption after undisclosed AI breach'])
  test(`third-pass noise: ${title}`, () => assert.equal(c(title, '', { kind: 'news' }), null));
test('AI agents doing the attacking is an attack using AI', () => {
  assert.equal(c('James Cook University says student data accessed in Singapore cyberattack showing signs of AI agent use', '', social)?.type, 'ai-used');
  assert.equal(c('AI agents tested by OpenAI involved in cyber-attack on service, say researchers', '', social)?.type, 'ai-used');
});
const followed = { kind: 'social', followed: true };
const said = title => classify({ title, text: title, post: true, url: 'https://bsky.app/profile/x/post/1' }, followed);
for (const t of ['Retirement services giant Athene disclosed an AI-assisted security breach today', 'DoorDash has confirmed a data breach during November; said hackers used AI tools to gain access to information about its customers'])
  test(`followed post counts: ${t}`, () => assert.equal(said(t)?.type, 'ai-used'));
for (const t of ['Unfortunately our manhole has been penetrated by a high sophisticated threat actor using AI attack tools. Our systems are down', 'Shot: "We were hit by a sophisticated AI-accelerated cyberattack"', 'The cybersecurity industry needs to calm down. There is no cyber AI apocalypse. There is a lot of crying wolf about outages',
  'Do you use the Radar MCP server? It now exposes normalization parameters', '-Security flaw impacts 283 keyboard vendors -Dutch STD testing service taken offline after hack -Google releases Gemini 5', 'Hot take: ARTEX is only an issue if you have remotely exploitable vulnerabilities',
  "There's going to be a huge market for PR firms who help tech firms spin outages as credibly \"not due to AI.\""])
  test(`followed post is chatter: ${t.slice(0, 50)}`, () => assert.equal(said(t), null));
for (const t of ['Hackers exploit critical RCE flaw in ByteDance AI agent', 'AI-Powered ARTEX attacks target US chipmakers, federal agencies', 'Orlando Health confirms AI-powered ARTEX cyberattack', 'Anthropic caught Russia-linked spies using Claude in hacking operations'])
  test(`followed link counts: ${t}`, () => assert.ok(c(t, '', followed)));
for (const t of ['Weekly Update 525: AI Data Breach Hyperbole', "Hey, AI labs. We have something you need and this time you can't steal it", 'Here’s all the times AI has gone rogue and hacked other companies', 'OpenAI Gets Sued Over the Hugging Face Hack', 'Alabama launches investigation into OpenAI’s hack of Hugging Face', 'AI Scammers Are Better at Building Trust Than Humans', 'I Built an AI That Builds Zero Day Exploits', 'Irregular faces criticism over ‘spin’ in AI hacking postmortem', 'Meta AI boss apologises for using slur and calling humans stupid in leaked audio'])
  test(`followed link is commentary: ${t.slice(0, 50)}`, () => assert.equal(c(t, '', followed), null));
for (const t of ['The Machine-Speed Mismatch: Closing the Gap Between AI Attackers and Defenders', 'Open-weight models as good as frontier LLMs for diagnosing outages', '‘No One Can Hack Microfilm:’ Kodak Resurrects 500-Year Analog Archival Format Amid AI Threat', 'Chinese open-weight AI model matches Anthropic’s Mythos at hacking, UK tests find',
  "Who's legally to blame for Anthropic and OpenAI's autonomous AI hacks? It's complicated", 'NemesIIS — the first real and impactful AI assisted security vulnerability', 'Chinese AI Video Generators Unleash a Flood of New Nonconsensual Porn'])
  test(`followed link is not an incident: ${t.slice(0, 50)}`, () => assert.equal(c(t, '', followed), null));
test('a chatbot helping an attacker is an attack using AI', () => assert.equal(c('Claude Helped a Hacker Find a Way to Issue Tickets to Almost Every US Music Festival', '', followed)?.type, 'ai-used'));

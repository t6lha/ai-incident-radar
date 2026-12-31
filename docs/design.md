# AI Incident Radar: design

Status: approved 2026-12-30. The name is a placeholder.

## Intent
A public, Downdetector-style page showing the latest AI hacks and disruptions, by sector.

## Goals
- Three incident types: attack using AI, attack on an AI system, AI service outage.
- Sectors: banking and finance, healthcare, government, tech, retail, education, energy and telecoms, media, other.
- Sector tiles with recent counts; "above normal" only once 14 days of history exist.
- Newest-first feed with severity, date, source links, search and filters.
- Articles about one event merge into one incident.
- Trust labels: confirmed (official source or the provider's own status page), reported (news), unverified (social only).
- Per-source health, so a broken feed never looks like a quiet day.

## Non-goals
Reading every platform; paid APIs; AI-model sorting; accounts or alerts.

## Anti-goals
- Inventing or padding incidents, or hiding a source failure.
- Republishing articles: headline, a short factual line and a link only.
- Using sources whose terms bar public use (Google News, Bing).
- Using work accounts.

## Approaches
- **GitHub Actions + Pages (picked):** free, roughly 30-minute updates, public code.
- Vercel free plan: cron limited to once a day.
- PC collects, website displays: stops when the PC is off.

## Builder's calls
- Node 24, no runtime dependencies; static HTML/CSS/JS reading a JSON file.
- Feed text is untrusted: rendered as text only, links restricted to http(s).
- Build and test locally first. Publishing needs a separate yes.

## Password protection (approved 2026-12-31)
- GitHub Pages cannot check passwords, so the data is encrypted (AES-256-GCM, PBKDF2 with 600,000 rounds). A login server was the alternative.
- A new 20-character password daily at 06:00 South African time, derived from `SITE_SECRET`, emailed through Resend.
- If a secret is missing or encryption fails, nothing is published.
- Saved history is encrypted with a separate key on the `state` branch, one commit, replaced each time.

## Wider data and whole-page filters (requested 2026-12-31)

- 98 sources (was 31), covering sector press, government, South Africa, security research, CISA's exploited-flaws list and more AI status pages. Vendor blogs and general agency feeds use the strict rules.
- Up to a year of history, limited by how far back each source goes. GDELT does one three-month catch-up, repeated until it succeeds in full.
- `RULES` in `src/classify.mjs`: raise it after changing rules. Saved news is then dropped and re-read under the new rules, so anything that has since left its feed is lost.
- Stories naming the same victim within five days merge. Names are learned from how headlines are capitalised.
- All filters (type, search, period, sector, severity, trust, source) drive the headline, tiles, bars and list through one function. Service status always shows the present. Outages start switched off.

## Followed accounts (requested 2026-12-31)

- X is left out: its official access is paid, scraping breaks its rules, and the owner chose not to spend.
- Instead, 35 security reporters, researchers and newsrooms are followed on Bluesky and Mastodon. Bluesky accounts must be verified or use their own website as the handle; beware of parodies and "{bot}" mirrors.
- Links they share are judged like news headlines. Their own words count only as a plain statement that something happened. Everything stays Unverified until news or an official source has it.
- Posts deleted at the source are removed here, and people who opted out of public display are not quoted.

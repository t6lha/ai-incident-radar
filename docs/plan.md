# AI Incident Radar Implementation Plan

**Goal:** a static public page of AI attacks and outages by sector, refreshed by a scheduled collector.
**Architecture:** `collect` fetches feeds -> `parse` -> `classify` -> `merge` into `site/data.json`; a static page reads that file.
**Tech stack:** Node 24, `node:test`, no dependencies. **Spec:** `docs/design.md`. **Execution:** inline, in this session.

## Global constraints
- Headline, generated line and link only; never store article text.
- No Google News or Bing. Feed text is untrusted; http(s) links only.
- Social-only incidents are always `unverified`.
- "Above normal" needs 14 days of history.

## Review focus
- Feed returns an error page or zero items: source marked failing, old incidents kept.
- Headline containing HTML or a `javascript:` link: shown as text, link dropped.
- Opinion, product or survey story mentioning AI and "attack": not an incident.
- Two different outages with the same title: stay separate.
- Missing, two-digit-year or future dates: parsed or dropped, never "now".

## Tasks (test first for each)
1. `src/parse.mjs`: `parseFeed(xml)`, `parseStatus(json)`, `parseHN`, `parseBluesky`, `parseMastodon` -> `[{title, url, date, text, ...}]`
2. `src/classify.mjs`: `classify(item, source)` -> `{type, sector, severity, tags}` or `null`
3. `src/merge.mjs`: `mergeItems(incidents, items, now)`, `trustOf(sources)`, `sectorStats(incidents, startedAt, now)`
4. `src/sources.mjs`, `src/collect.mjs`: fetch, health, write `site/data.json`
5. `site/`: tiles, service board, feed, filters, source health
6. Real-data run, hand-check of accuracy, browser check
7. `.github/workflows/update.yml`, `README.md`

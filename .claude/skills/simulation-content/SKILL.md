---
name: simulation-content
description: Rules for writing data, characters and stories for simulations in the Simulations shell (e.g. Mankind 2040): labels, sources, futures, characters, story mode.
---

# Simulation content rules

Use these rules whenever you write or review content for any simulation in the Simulations shell. The project spec (docs/superpowers/specs/) wins if it is more specific.

## 1. Honesty first
- A simulation is a plausible picture, never a prediction. Never present a guess as a fact.
- Every number has `confidence`:
  - `projection`: taken or interpolated from a published forecast (cite it)
  - `estimate`: derived from real data with a simple, stated method
  - `speculative`: a reasoned assumption (link an assumption id)
- Every number has either a `source` id (in sources.json) or an `assumption` id (in assumptions.json). No exceptions.
- Starting-year values are real data with sources. If no data exists, use `estimate` and say how.

## 2. Sources, in order of preference
UN World Population Prospects · IMF WEO · World Bank · OECD · Eurostat · national statistics (e.g. INS Romania) · IEA WEO · IPCC / Copernicus · WHO / IHME GBD · World Happiness Report · ILO / IMF AI and jobs studies · V-Dem / EIU · UCDP / ACLED. City-level: national stats, Eurostat city statistics, official city plans.
sources.json entry: `{id, title, publisher, year, url}`.

## 3. Futures
- All futures share the same real starting year and split apart afterwards.
- Each future is driven by a few named drivers (e.g. AI speed, world stability), written in assumptions.json in plain English with reasoning.
- Keep cause and effect consistent inside a future: tech → jobs → income and wealth → housing and family → health → happiness; energy → prices → politics → conflict.
- Futures must be clearly different: for the key indicators at the top level in the final year, the relative spread (max−min)/|mean| should be ≥ 10% for most of them.
- Read the world bible (baseline + assumptions) before writing anything for a future, and never contradict it.

## 4. Headlines
- About 3 per year per level per future, each tied to one theme.
- Starting-year headlines are real events and are identical across futures.
- A short title (≤ 80 characters) plus a one-sentence blurb. Plain English, no hype.

## 5. Characters
- Specific, humane people, never stereotypes or walking statistics. Vary age, sex, job, income, family, region and outlook.
- The same character exists in every future; their starting year is identical, and they diverge afterwards.
- Yearly update: 1–2 sentences, ≤ 280 characters, consistent with that future's indicators and headlines at their level.
- Show how the big trends land on one life: work, money, home, relationships, health, mood.
- No real, identifiable private individuals. Public figures appear only in headlines, factually.

## 6. Story mode
- One script per future: 12–18 scenes, 150–210 seconds total.
- Arc: shared opening → turning point(s) → consequences → final-year epilogue across all levels.
- Each scene: year, level, camera, a caption ≤ 240 characters, 1–3 focus indicators, 1–2 focus characters.
- At least 3 characters recur across all futures, so viewers feel the difference.

## 7. Archetypes ("Your 2040"-style features)
- Cover age band × job family × place. Each has a per-future final-year snapshot (job, income band, home, family, health, happiness) and a 4–5 point path.

## 8. Style
- English, plain and concrete. Numbers with units. No moralising, no partisan framing; describe what happens and to whom.
- Treat politics, war and other sensitive topics evenhandedly and factually.

## 9. Before you report
- Run the project's data validator (e.g. `npm run validate:data`) and fix every error.
- List the most important assumptions you made and anything you were unsure of.

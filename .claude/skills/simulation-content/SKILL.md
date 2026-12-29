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
- Starting-year values are real data with sources. If no data exists, use `estimate` when the value is derived from related data (say how), or `speculative` with an `a-base-*` assumption when it is a reasoned guess.

## 1a. Data first, never fiction
- Build from evidence: real data for the starting year; published forecasts, expert studies and observed patterns (adoption curves, past shocks, life tables, migration flows) for the years after. Never borrow from films, novels, games or popular "future" imagery, and never use story tropes (comeback arcs, poetic justice, last-minute rescues) as a reason for anything.
- Every future has a written causal model in assumptions.json (one `<prefix>-ai-mechanism` entry plus the theme entries): how AI capability and adoption spread, which tasks and occupations change when and by how much, and how that flows into jobs, wages, GDP, inequality, housing, births, health, happiness, trust and politics. Each link carries a number range from a published source, found by search, not memory.
- Levels differ by their structure: AI and shocks hit a place through its own job mix, income, age profile and institutions (e.g. Romania's farm, factory and IT-outsourcing shares; Bucharest's office share). A lower level never just copies the world curve.

## 2. Sources, in order of preference
UN World Population Prospects · IMF WEO · World Bank · OECD · Eurostat · national statistics (e.g. INS Romania) · IEA WEO · IPCC / Copernicus · WHO / IHME GBD · World Happiness Report · ILO / IMF AI and jobs studies · V-Dem / EIU · UCDP / ACLED. City-level: national stats, Eurostat city statistics, official city plans.
sources.json entry: `{id, title, publisher, year, url}`.

## 3. Futures
- All futures share the same real starting year and split apart afterwards.
- Each future has a `shortTitle` (≤ 12 characters, for the split bar) and a `tagline` (≤ 60 characters, for its band). The tagline only restates the `summary`; it adds no new claim.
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
- **Plan the group before writing any life.** Before prose, build a life plan per future and level from the data:
  - Final-year outcome shares across a level's characters roughly match that level's statistics (unemployment, poverty, emigration, retirement, mood low/ok/good from population-mix), scaled to the number of characters (±1 per bucket). Judge the group, not one person at a time.
  - Each character's exposure to change follows their job family and place (e.g. AI exposure by occupation from ILO/IMF studies; car-plant or farm exposure to that future's shocks).
  - Life events not driven by the scenario (deaths, new chronic illness, divorce or separation, births) follow base rates for the person's age, sex and country (life tables, national statistics), so older characters may die and not every couple lasts.
  - Every turning point is tied to a headline, an indicator change or a base-rate event in that year and level; the plan records which.
- **No default arcs.** No recovery endings, redemptions or tidy resolutions unless the plan says so. A life that gets worse and stays worse is as valid as one that improves; protecting characters from vulnerable groups from bad outcomes is itself a distortion. Avoid stereotypes through specific detail, not through better luck.
- **Different futures, different endings.** For the same character, final-year situations should differ across futures wherever the data differs; check the other futures' endings before writing.
- **After a character dies,** later years are written from the family's point of view (one sentence on what their absence changed), still ≤ 280 characters.
- **Record the death in the data:** set `diedYear` on that character in that future's characters.json (it may differ between futures). The app then shows "died <year> aged <n>" and a faded map marker, and the validator stops a story scene from following them after that year.

## 6. Story mode
- One script per future: 12–18 scenes, 150–210 seconds total.
- Arc: shared opening → turning point(s) → consequences → final-year epilogue across all levels.
- Each scene: year, level, camera, a caption ≤ 240 characters, 1–3 focus indicators, 1–2 focus characters.
- At least 3 characters recur across all futures, so viewers feel the difference.

## 7. Archetypes ("Your 2040"-style features)
- Cover age band × job family × place. Each has a per-future final-year snapshot (job, income band, home, family, health, happiness) and a 4–5 point path.
- The age band is the person's age in the first year (2026), so the final-year snapshot describes someone 14 years older.
- Vocabulary (the validator enforces it): job families office, tech, trades, transport, care, education, services, public, farming, student, retired; income bands low, lower-middle, middle, upper-middle, high (relative to that place).
- Id = `<place>-<ageBand>-<jobFamily>`, unique. Every character's `archetype` must exist. Full data needs at least 2 archetypes per place and age band, and 1 per place and job family.
- Path: 4–5 points, years rising within 2027–2040, the last in 2040, each ≤ 200 characters; snapshot texts ≤ 100 characters.
- Written to the reader ("you"), with no names. Never kill the reader: illness is allowed, death is not.
- An archetype must fit most readers who pick that age band, job family and place, anywhere in the band (someone 45 in 2026 is 59 in 2040 and not yet retired; give retirement as "around" or "at pension age", not a fixed early year).
- An archetype that matches a named character follows that character's direction in the same future (job outcome, income, mood) and generalises it. Where the character's life rests on a rare drawn event (emigration, long unemployment, a rare illness, a death, a family detail), the archetype takes the common path instead: typical beats faithful.
- Written to the reader in every field, snapshots included ("You live alone", not "Lives alone"). Shared wording: healthy = "Good, no chronic illness"; homes "Your own flat" / "A rented flat"; working hours belong in the job, not health. Straight apostrophes.
- Happiness is plausible against that place's final-year happiness indicator in that future; the average across a place's archetypes stays within about ±0.5 of it.

## 7a. Calculated lives (Your 2040, the game)
- The reader's own life is calculated from `life.json`, the future's city numbers and luck; it is not written. The texts around it only say what the model did.
- **The outcome is neither positive nor negative.** It follows from data and the best stated assumptions. Good choices can end badly and bad ones well, as often as the data says. If a result looks too good, too bad or too tidy, check the number behind it; never adjust the result, and never add a number, rule or text to balance it.
- Every number in `life.json` has a low, middle and high value, a `confidence`, a `source` or an `assumption`, and a `note` with the arithmetic. `spread` in `src/life/numbers.ts` says whether the range is how people differ or how unsure the average is.
- Effects of actions come from studies of what happens to people who do it, not from what should happen. Prefer trials and register data over surveys of the willing; people who choose something often differ from those who don't, so say so and use the lower, corrected effect. An effect near zero stays near zero. No usable data: drop the action and give the reason.
- Decisions happen only when the reader makes them: a child, a move, a home, a job sought, a course. Chance happens unasked: job loss, illness, meeting a partner and moving in together, separation, deaths around you, prices. The reader never dies; the 100 lives can, and the app says how many did.
- Never state a fact about the reader's family that they did not give (such as living parents).
- Text: "you", one plain sentence per event, what happened and nothing more. No comfort, praise, blame, lesson, irony or drama; no "unfortunately", "luckily", "finally", "at last". The same tone for a job lost and a job found.
- A suggestion says why now (a number), what it costs, and its result out of 100 lives, hurt included. Never "you should", never advice on health, law or money.
- Objects on the map stand for a news item in the data, at an example spot, and say so. No real school, clinic or shop is shown closing.

## 8. Style
- English, plain and concrete. Numbers with units. No moralising, no partisan framing; describe what happens and to whom.
- Treat politics, war and other sensitive topics evenhandedly and factually.

## 9. Before you report
- Run the project's data validator (e.g. `npm run validate:data`) and fix every error.
- For characters: count final-year outcomes per future and level against the life plan, and check ages, relatives' names and first-name uniqueness across all futures.
- List the most important assumptions you made and anything you were unsure of.

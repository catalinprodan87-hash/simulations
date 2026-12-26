# Almanac Restyle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give Mankind 2040 the Almanac look (likelihood bands, a huge year, one colour per future, a tinted map, confidence chips) plus a lit-up sentence while read aloud is speaking.

**Architecture:** Restyle in place. Shared tokens change first, then each component's own CSS. New pieces are small components or small changes to existing ones. A `data-tone="1|2|3"` attribute carries a future's colour to everything inside it, and the map is recoloured at runtime from a palette with the same number.

**Tech Stack:** React 18, TypeScript, plain CSS files, MapLibre GL 6 with OpenFreeMap `positron`, zod 4, Vitest + Testing Library, Playwright. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-08-almanac-restyle-design.md`. Look reference: `docs/mockups/2-almanac.html` (use its CSS values where this plan gives none) and the `.words mark` rule in `docs/mockups/3-lamplight.html`.

## Global Constraints

- "Anything that works today stops working" is a failure: keyboard use, screen-reader labels and announcements, 44px tap targets, reduced motion, the phone bottom sheet, deep links, read aloud and its voice picker.
- Text contrast is at least WCAG AA: 4.5:1 for body text, 3:1 for text 24px and up, in light and dark mode, including white text on the future colours.
- Colour is never the only signal. Futures always carry their name; chips always carry their word.
- Plain CSS, one file per component plus `src/styles.css`. No CSS framework, no CSS-in-JS, no new packages.
- Fonts: Big Shoulders Display 700–900 (titles, big year, band titles and percentages, tile numerals, the chart's headline value) and Public Sans 400/600/700 (the rest), non-blocking from `index.html`.
- Future colours go by position in the manifest, never by id, and cycle after three.
- The map stays light in dark mode.
- No new routes or features; no change to numbers, sources, headlines, characters or stories.
- Tests may be updated where they assert on looks (class names, colours, wording this plan changes). Tests that guard behaviour are never weakened.
- Every task ends with the full check green, a commit and a push to `claude/funny-edison-xqhzj9`. Nothing goes to `main` without the user's OK.
- Full check, called **the check** below: `PW_CHROMIUM=/opt/pw-browsers/chromium npm run check` (about 5 minutes; expected: exit code 0, no failed tests). One browser run at a time (port 5180).
- Every visual step ends with a look at the screenshots in `test-results/` at both sizes, in light and dark, next to `docs/mockups/shots/`.

## Review Focus

1. **The map credit under the big year.** The licence credit must stay fully visible and tappable in story mode, not covered by the year. *Test in Task 9.*
2. **Fonts blocked or slow.** With no Google Fonts, no screen scrolls sideways and the story's controls stay on the first phone screen. *Test in Task 9.*
3. **Uneven likelihoods** (e.g. 90 / 7 / 3) or a 320px phone: the smallest band and split segment still show their name and percentage, at 44px or more. *Tests in Tasks 6 and 7.*
4. **A voice engine that never reports "start"**, or reports it late, after a pause or scene change: nothing lights up wrongly and the story carries on. *Tests in Task 10.*
5. **Missing or long values:** no 2026 value, no value this year, or a unit like "USD (2021 PPP)". The comparison line is left out, "no data" shows, and the tile doesn't overflow. *Tests in Task 8.*

## File Structure

| File | Responsibility |
|---|---|
| `src/styles.css` | tokens (light, dark), tones, base type, focus ring |
| `src/ui/tone.ts` (new) | future id → tone 1–3 |
| `src/ui/ConfidenceChip.tsx`, `.css` (new) | the one confidence chip |
| `src/ui/mapTint.ts` (new) | map palettes, dot colours, `tintMap` |
| `src/ui/FigureTile.tsx`, `.css` (new) | an indicator as a tile (Explore panel, story focus) |
| `src/ui/Narration.tsx` (new) | the caption, one element per sentence, lit or dimmed |
| `tests/ui/contrast.ts`, `tests/ui/tokens.test.ts` (new) | contrast helper and the AA checks |
| existing components and their CSS | restyled in place |

---

### Task 1: Short names and taglines in the data

**Files:**
- Modify: `src/data/schema.ts` (futures object in `ManifestSchema`), `public/simulations/mankind-2040/manifest.json`, `tests/data/fixtures/mini-sim/manifest.json`, `tests/ui/makeData.ts`, `.claude/skills/simulation-content/SKILL.md`
- Test: `tests/data/validate.test.ts`

**Interfaces:**
- Produces: `manifest.futures[].shortTitle: string` (1–12 characters) and `manifest.futures[].tagline: string` (1–60 characters), both required.

- [ ] **Step 1: Write the failing tests**, in the style of the likelihood tests around line 329 (`mutate`, `text`):
  - deleting `futures[1].tagline` gives an error containing `futures.1.tagline`;
  - `futures[0].shortTitle = 'x'.repeat(13)` gives an error containing `futures.0.shortTitle`; 12 characters gives none;
  - `futures[0].tagline = 'x'.repeat(61)` gives an error containing `futures.0.tagline`; 60 characters gives none.
- [ ] **Step 2: Run** `npx vitest run tests/data/validate.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Add the two fields to the schema** and to the data:

| id | `shortTitle` | `tagline` |
|---|---|---|
| ai-boom | AI Boom | Fast AI and strong growth, but jobs and wealth concentrate. |
| fractured | Fractured | Wars, energy shocks and rival blocs slow growth and AI. |
| managed | Managed | Steady AI, better-shared gains, fast-growing clean energy. |

  `summary` stays as it is. The mini-sim fixture uses the same three short titles and its own `summary` texts as taglines. `makeData.ts` uses short titles `Boom`, `Fractured`, `Managed` and taglines `Boom tagline`, `Fractured tagline`, `Managed tagline`, and its empty `summary` values become `Boom summary`, `Fractured summary`, `Managed summary`.
- [ ] **Step 4: Add the limits to the content skill**, in the part about futures: "Each future has a `shortTitle` (≤ 12 characters, for the split bar) and a `tagline` (≤ 60 characters, for its band). The tagline only restates the `summary`; it adds no new claim."
- [ ] **Step 5: Run** `npm test && npm run validate:data`. Expected: PASS.
- [ ] **Step 6: Run the check, commit** (`Data: a short name and a tagline for each future`) **and push.**

---

### Task 2: Tokens, tones and fonts

**Files:**
- Modify: `src/styles.css`, `index.html`, every CSS file under `src/` (token names and weights only)
- Create: `tests/ui/contrast.ts`, `tests/ui/tokens.test.ts`

**Interfaces:**
- Produces: CSS custom properties `--paper --surface --ink --mute --soft --accent --danger --font --display`; tones set by `[data-tone='1'|'2'|'3']`: `--tone` (text, lines), `--tone-fill` (areas under white text, same in both modes), `--tone-year` (the story's big year), `--tone-lit` (the lit sentence's underlay).
- Produces: `contrast(a: string, b: string): number` and `mix(a: string, b: string, share: number): string` in `tests/ui/contrast.ts` (6-digit hex in and out).

Values (all checked against AA while planning):

| Token | Light | Dark |
|---|---|---|
| `--paper` (page) | `#f7f7fb` | `#14132e` |
| `--surface` (cards, sheets) | `#ffffff` | `#1e1d40` |
| `--ink` | `#1a1844` | `#ecebf7` |
| `--mute` | `#57597f` | `#aeb0d2` |
| `--soft` (rules, unfilled progress) | `#dedfec` | `#34335c` |
| `--accent` | `var(--ink)` | `var(--ink)` |
| `--danger` | `#a3261b` | `#ff8a7d` |
| tone 1 / 2 / 3 `--tone-fill` | `#4246d8` / `#c7401f` / `#0d7f69` | the same |
| tone 1 / 2 / 3 `--tone` | same as the fill | `#a3a6ff` / `#ff9b7d` / `#5fd3b8` |
| tone 1 / 2 / 3 `--tone-year` | same as the fill | `#565ae8` / `#c7401f` / `#0d7f69` |
| `--tone-lit` | `color-mix(in srgb, var(--tone) 22%, var(--surface))` | the same with 28% |

`:root` also sets `--tone`, `--tone-year` to `var(--ink)` and `--tone-fill` to `#1a1844`, so shared components work outside a toned page. `--tone-lit` is declared in a plain `[data-tone]` rule, not on `:root`: a custom property is resolved where it is declared, so on `:root` it would ignore the tone.

- [ ] **Step 1: Write the failing test** `tests/ui/tokens.test.ts`. It reads `src/styles.css` as text, takes the light values from the first `:root` and `[data-tone]` blocks and the dark ones from the `prefers-color-scheme: dark` block, and asserts for both modes:
  - at least 4.5: `ink`, `mute`, `danger` and each `tone` on `paper` and on `surface`; white on each `tone-fill`; `ink` on each lit colour (built with `mix`);
  - at least 3: each `tone-year` on `paper`.
- [ ] **Step 2: Run** `npx vitest run tests/ui/tokens.test.ts`. Expected: FAIL (tokens missing).
- [ ] **Step 3: Put the tokens and tones in `styles.css`** and rename the old ones in all CSS files: `--fog` → `--paper`, old `--paper` → `--surface` (rename this one first), `--slate` → `--mute`, `--cobalt` → `--accent`, `--line` → `--soft`. Expected afterwards: `grep -rnE "\-\-(fog|slate|cobalt|line)\b" src` prints nothing.
- [ ] **Step 4: Fonts.** In `index.html` replace the Schibsted Grotesk URL, in both the link and the noscript, with `https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700..900&family=Public+Sans:wght@400..700&display=swap`. Set `--font: 'Public Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif` and `--display: 'Big Shoulders Display', 'Arial Narrow', 'Roboto Condensed', ui-sans-serif, sans-serif`. Page titles (`h1`) use `--display` at weight 900, line-height 0.9 and no negative letter-spacing. In all other rules, weights 750 and 800 become 700, 650 becomes 600, 500 becomes 400.
- [ ] **Step 5: Theme colour.** Replace the `theme-color` meta with two: `#f7f7fb` for `(prefers-color-scheme: light)` and `#14132e` for dark.
- [ ] **Step 6: Pressed and bordered controls.** `.btn`, `.story__ctl`, `.story__aloud`, `.story__link`, selects: border `2px solid var(--ink)`, radius 4px. Pressed (`aria-pressed='true'`): background `--ink`, text `--paper`. Text links: `--ink`, underlined with 3px offset. `--soft` is for rules only, never a control's border. The `.future` buttons keep their present border-and-tint marking (their small grey text would be unreadable on ink); Task 7 replaces them.
- [ ] **Step 7: Run** the token test. Expected: PASS. Then **the check**, look at the screenshots, **commit** (`Almanac: colours, fonts and tones`) **and push.**

---

### Task 3: One confidence chip

**Files:**
- Create: `src/ui/ConfidenceChip.tsx`, `src/ui/ConfidenceChip.css`, `tests/ui/ConfidenceChip.test.tsx`
- Modify: `LikelihoodOdds.tsx`, `IndicatorChart.tsx`, `StoryPlayer.tsx`, `RealityCheck.tsx`, `About.tsx` (all in `src/ui/`); remove `.badge` rules from `Chart.css`, `Timeline.css`, `Compare.css`, `SimEntry.css`
- Test: update `badge` class assertions in `tests/ui/{About,StoryPlayer,CompareView,Timeline}.test.tsx`, `e2e/about.spec.ts`, `e2e/reality.spec.ts`

**Interfaces:**
- Produces: `ConfidenceChip({ confidence }: { confidence: Confidence }): JSX.Element`, rendering `<span className="chip chip--<confidence>">` with the word from `CONFIDENCE_LABELS`.

- [ ] **Step 1: Write the failing test:** for each of the three confidences the chip's text is exactly the word and it has classes `chip` and `chip--<confidence>`.
- [ ] **Step 2: Run it.** Expected: FAIL (no module).
- [ ] **Step 3: Implement.** The dot is the chip's `::before`, so it adds no text: filled for projection, left half filled for estimate, empty ring for speculative. Sizes and rules come from `.chip` in the mock-up. The chip draws in `currentColor`, so it is white on a coloured band. In `@media (forced-colors: active)` set `forced-color-adjust: none` on the dot.
- [ ] **Step 4: Use it everywhere** `badge badge--` is used for a confidence. `.reality__badge` (Close / Off / Way off) is a different thing and stays. Expected: `grep -rnE "[\"' .\`]badge( |--|\"|')" src` prints nothing.
- [ ] **Step 5: Run the check, commit** (`One confidence chip, filled by how sure a number is`) **and push.**

---

### Task 4: Future colours by position; charts and Compare

**Files:**
- Create: `src/ui/tone.ts`, `tests/ui/tone.test.ts`
- Modify: `src/ui/IndicatorChart.tsx`, `src/ui/Chart.css`, `src/ui/CompareView.tsx`, `src/ui/Compare.css`, `src/ui/ExploreScreen.tsx`, `src/ui/StoryPlayer.tsx`
- Test: `tests/ui/IndicatorChart.test.tsx`, `tests/ui/CompareView.test.tsx`

**Interfaces:**
- Consumes: `[data-tone]` from Task 2.
- Produces: `type Tone = 1 | 2 | 3`; `futureTone(futures: readonly { id: string }[], id: string): Tone` (position modulo 3, plus 1; an unknown id gives 1). `<main className="explore…">` carries the selected future's `data-tone`, `<main className="story…">` the story's.

- [ ] **Step 1: Write the failing tests:**
  - `futureTone([{id:'a'},{id:'b'},{id:'c'},{id:'d'}], …)` gives a→1, b→2, c→3, d→1, 'zzz'→1;
  - with the manifest's futures reversed, the chart's `[data-series="managed"]` group has `data-tone="1"`; in the normal order it has `3`;
  - in the normal order the three series keep today's dash patterns (`''`, `8 5`, `2 4`) and marker shapes;
  - Compare's columns have `data-tone` 1, 2, 3.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** In `IndicatorChart` the dash and marker also go by tone (1 solid + circle, 2 `8 5` + square, 3 `2 4` + triangle). Lines and legend use `var(--tone)`; delete `--f-boom`, `--f-fractured`, `--f-managed` and their dark block. The chart's headline value (`.chart__value strong`) uses `--display` 800 at 40px. In Compare, each column gets a 6px top bar in `--tone-fill` and its title in `--display` 800, coloured `--tone`.
- [ ] **Step 4: Run the check, commit** (`Future colours by position, in charts and Compare`) **and push.**

---

### Task 5: The map tint and the mood dots

**Files:**
- Create: `src/ui/mapTint.ts`, `tests/ui/mapTint.test.ts`
- Modify: `src/ui/MapView.tsx`, `src/ui/MapView.css`, `tests/ui/MapView.test.tsx` (the fake map gains `getStyle` and `setPaintProperty`)
- Test: `e2e/map.spec.ts`

**Interfaces:**
- Consumes: `futureTone`, `Tone` (Task 4).
- Produces: `MOOD_COLOURS = { good: '#1a1844', ok: '#66688f', low: '#b0245e' }`; `MAP_PALETTES: Record<Tone, MapPalette>`; `tintMap(map: Pick<MapLibreMap, 'getStyle' | 'setPaintProperty'>, tone: Tone): void`.

Palettes:

| Role | 1 | 2 | 3 |
|---|---|---|---|
| land, halo | `#e9e9f8` | `#fbeae4` | `#e1f1ec` |
| water | `#c4c6f0` | `#f0c9bc` | `#b3dbd0` |
| waterLine | `#b3b6ec` | `#e9b8a8` | `#9fd0c3` |
| urban | `#dfe0f6` | `#f6dfd7` | `#d6ebe4` |
| park | `#dcdff3` | `#f3dcd2` | `#d0e8e0` |
| building | `#d4d5f0` | `#eed3c8` | `#c8e2da` |
| road | `#ffffff` | `#ffffff` | `#ffffff` |
| casing | `#cfd0ec` | `#efcfc3` | `#c2dfd6` |
| rail | `#c5c6e6` | `#e6c3b6` | `#b6d6cc` |
| boundary | `#8d8fc4` | `#b98573` | `#6fa597` |
| label | `#3f4170` | `#5a3226` | `#1f4a41` |

- [ ] **Step 1: Write the failing unit tests** for `mapTint`:
  - for every palette, against both land and water: each mood colour at least 3:1, the label at least 4.5:1, and that tone's `--tone-year` in light and dark at least 3:1 (read the values from `styles.css` as the token test does);
  - `tintMap` on a fake style with layers `background`, `water`, `highway_minor`, `label_city` and an unknown `raster` layer sets `background-color`, `fill-color`, `line-color`, `text-color` and `text-halo-color` from the palette and never touches the raster layer;
  - it never sets a paint property on the app's own `figures` or `character-names` layers, and doesn't throw when the style has none of the known layers.
- [ ] **Step 2: Write the failing MapView tests:** after `load` the fake map has `background-color` for the state's future; re-rendering with another future sets the new one; switching the future before `load` and then emitting `load` ends on the latest future's colour; a failed map (`throwOnCreate`) still renders without calling `setPaintProperty`.
- [ ] **Step 3: Run them.** Expected: FAIL.
- [ ] **Step 4: Implement `tintMap`** from `recolour` in `docs/mockups/shared/map.js` (same layer matching by id and type, fixed text halo width 1.4). In `MapView`, tint on `style.load` (so the grey map never shows) and in an effect on `[ready, tone]`.
- [ ] **Step 5: Restyle the app's own layers.** Crowd dots: `MOOD_COLOURS`, opacity 0.9, white stroke 0.75. People: `#1a1844` in place of `#16202b`. The story focus ring's stroke is the tone's fill colour, updated with the tint. The map key uses the same dot colours, each with a 1.5px white ring. On phones the key floats over the always-light map, so it keeps a light background (`#f7f7fb` at 92%) and `#1a1844` text in dark mode too.
- [ ] **Step 6: Add the browser test** "the map tint follows the future" in `e2e/map.spec.ts`: open Explore, wait for `mapReady`, read `__map.getPaintProperty('background', 'background-color')` → `#e9e9f8`; press the Fractured button (`openPanel` first) → `#fbeae4`.
- [ ] **Step 7: Run the check, commit** (`Map tinted in the selected future's colour, clearer mood dots`) **and push.**

---

### Task 6: Entry screen bands

**Files:**
- Modify: `src/ui/SimEntry.tsx`, `src/ui/SimEntry.css`
- Test: `tests/ui/SimEntry.test.tsx`, `tests/ui/SimEntryError.test.tsx`, `e2e/{entry,home,explore,reality,about,journey}.spec.ts`

**Interfaces:**
- Consumes: `shortTitle`, `tagline` (Task 1), `ConfidenceChip` (Task 3), `futureTone` (Task 4), `useIsPhone` (`src/ui/media.ts`).
- Produces: `ul.bands > li.band` each holding one `a.band__link[data-tone]`. "Watch a future" is now an `h2`, not a button.

Order on the page: back link, `h1`, manifest description (left out when empty), `h2` "Watch a future" with one `ConfidenceChip` beside it, the bands, the likelihood reasoning, a pair "Explore freely" / "Your 2040", then the links (Compare the futures, Reality check, How this works, with today's wording).

- [ ] **Step 1: Rewrite the entry unit tests** (failing first):
  - a level-2 heading "Watch a future"; no button of that name;
  - links in manifest order named `/Boom title.*Boom.*40% likely.*Speculative/` and so on, with hrefs `/sim/mankind-2040/story/ai-boom`, `…/fractured`, `…/managed`;
  - wide screen (the jsdom default) shows `Boom summary` and not `Boom tagline`; with `matchMedia` stubbed to a phone, the reverse;
  - exactly one visible `.chip` in the "Watch a future" heading row;
  - the shared and the distinct reasoning tests keep all their assertions, without the click on "Watch a future" and its `aria-expanded` checks (that disclosure is gone).
- [ ] **Step 2: Run** `npx vitest run tests/ui/SimEntry.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement the bands.** The whole band is the link. Inside: title (`--display` 800, 28px), description (14px), percentage (`--display` 900, 54px, `%` at 26px) with a small visible "likely" under it. A visually hidden ", Speculative" ends the name, so the confidence is also in each link. White on `--tone-fill`. Each link sets `--pct` inline to its percentage and has `min-height: max(100px, calc(var(--pct) * 4px))`: heights are 160, 140 and 100px, and text zoom can still grow them. Hover and focus: the shared focus ring, plus an underlined title.
- [ ] **Step 4: Reasoning under the bands.** Shared: today's one "Why these likelihoods?" button and `#why-shared`. Distinct: today's per-future buttons and `#why-<id>`, listed under the bands.
- [ ] **Step 5: Update the browser tests.** Checks that used the "Watch a future" button to know the entry screen is open use the heading. Journeys click a band directly. In `entry.spec.ts`:
  - "a band starts its future's story": click the second band → URL ends `/story/fractured` and "Scene 1 of" is visible;
  - on a phone the band heights are in the ratio 40 : 35 : 25 within 3%;
  - "uneven likelihoods": route `manifest.json` with percentages 90, 7, 3 at 320×700; every band is at least 100px high, its title and percentage lie inside its box, and the page doesn't scroll sideways.
- [ ] **Step 6: Run the check, compare with `docs/mockups/shots/`, commit** (`Entry: each future as big as it is likely`) **and push.**

---

### Task 7: Explore controls

**Files:**
- Modify: `src/ui/Timeline.tsx`, `src/ui/Timeline.css`, `src/ui/Explore.css`, `src/ui/BottomSheet.css`
- Test: `tests/ui/Timeline.test.tsx`, `tests/ui/ExploreScreen.test.tsx`, `e2e/phone.spec.ts`, `e2e/explore.spec.ts`

**Interfaces:**
- Consumes: `shortTitle`, `ConfidenceChip`, `futureTone`.
- Produces: `.split` (role `group`, label "Future") with `button.split__seg[data-tone][aria-pressed]`; `.scrub__year` stays the year's class. `Timeline`'s props don't change.

- [ ] **Step 1: Update the unit tests** (failing first):
  - segment buttons are named `/Boom.*40% likely.*Speculative/`, and tests that pick `/Managed title/` now pick `/Managed/`;
  - segments have inline `flex-grow` 40, 35, 25 in manifest order;
  - one `.chip` with "Speculative" sits in the row above the bar; the "Why these likelihoods?" tests are unchanged;
  - with `part="rest"` the groups come in the order Future, Level, Speed;
  - every dispatch and timer test stays as it is.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Split bar.** Render the manifest's futures in manifest order. `flex: <percent> 1 0`, `min-width: 64px`, `min-height: 56px`, 3px gaps, white on `--tone-fill`; short title in `--display` 800 at 22px, "40% likely" at 13px, visually hidden ", Speculative". The selected segment has a 5px bar in `--ink` just below it, on the page background, plus `aria-pressed`. Under 360px wide the title is 18px and the word "likely" is visually hidden. Label row above: "How likely is each future?" and the chip.
- [ ] **Step 4: Big year box.** `.scrub__year`: `--display` 900, 64px, line-height 1, white on `--tone-fill`, padding 0 8px, radius 4px (48px type under 360px wide). Play and the slider sit on the same row; the range input is unchanged apart from `accent-color: var(--tone)`. `PEEK_PX` stays 144: the row must fit. Desktop: 88px type, same row.
- [ ] **Step 5: Browser tests.** `phone.spec.ts`: at peek the year box, Play and slider lie fully inside the sheet and the sheet is 140–170px high (existing limits). Add "the split bar switches the future": press Fractured → pressed, year kept, and the year box's background becomes `rgb(199, 64, 31)`. Add "uneven likelihoods" at 320×700 with 90 / 7 / 3: each segment is at least 44px wide and high, its name isn't cut (`scrollWidth <= clientWidth`), and the page doesn't scroll sideways.
- [ ] **Step 6: Run the check, compare with the shots, commit** (`Explore: big year and a future bar split by likelihood`) **and push.**

---

### Task 8: Figure tiles

**Files:**
- Create: `src/ui/FigureTile.tsx`, `src/ui/FigureTile.css`, `tests/ui/FigureTile.test.tsx`
- Modify: `src/ui/Panel.tsx`, `src/ui/Panel.css`, `src/ui/StoryPlayer.tsx`, `src/ui/Story.css`, `src/ui/labels.ts`
- Test: `tests/ui/Panel.test.tsx`, `tests/ui/labels.test.ts`, `e2e/explore.spec.ts`

**Interfaces:**
- Consumes: `ConfidenceChip`.
- Produces: `withUnit(value: number, unit: string): string` in `labels.ts`; `FigureTile(props: { data: SimulationData; future: FutureId; level: Level; year: Year; def: IndicatorDef; onOpen: (indicatorId: string) => void; showStart?: boolean; className?: string })`, a `<button class="tile">`. Lists of tiles are `ul.tiles`. `IndicatorDef` is already exported from `schema.ts`. `ARROW_WORDS` moves here from Panel and StoryPlayer.

DOM order inside the button, so names read as today: label, value + unit + arrow with its hidden word, chip, comparison line, hidden ", open chart". The numeral comes first visually through CSS `order`. Compare keeps its own `.indicator` rows.

- [ ] **Step 1: Write the failing tests:**
  - `withUnit(6.5, '%')` → `6.5%`; `withUnit(22370, 'USD (2021 PPP)')` → `22,370 USD (2021 PPP)`; `withUnit(3, '')` → `3`;
  - a tile for `happiness`, `ai-boom`, 2030 with `showStart` has the name `/^Happiness.*5\.4.*\/10.*rising.*Projection.*2026: 5 \/10.*open chart$/`;
  - no text "2026:" when the year is 2026, when `showStart` is absent, or when the 2026 value is missing;
  - no value this year: "—" and "no data", and no chip;
  - clicking calls `onOpen('happiness')`.

  In `Panel.test.tsx` only the label's class (`.tile__label`) changes; the names and "no data" assertions stay. One new Panel assertion: every tile with a value has a chip.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement** with the mock-up's `.tile` values: 2px `--ink` top rule, numeral `--display` 800 at 38px, unit in Public Sans that may wrap, label 14px, comparison 13px `--mute`. Grid: `repeat(auto-fill, minmax(132px, 1fr))`, gap 10px 14px. `overflow-wrap: anywhere` on the unit only. The panel passes `showStart`; the story doesn't. The story's tiles keep the class `story__indicator`.
- [ ] **Step 4: Browser test:** at 320×700, with the sheet fully open, no tile is wider than its cell (`scrollWidth <= clientWidth`), and tapping one opens its chart.
- [ ] **Step 5: Run the check, commit** (`Indicators as tiles, each with its confidence chip`) **and push.**

---

### Task 9: Story mode look

**Files:**
- Modify: `src/ui/StoryPlayer.tsx`, `src/ui/Story.css`, `src/ui/MapView.css`
- Test: `tests/ui/StoryPlayer.test.tsx`, `e2e/story.spec.ts`

**Interfaces:**
- Consumes: the story's `data-tone` (Task 4), `ConfidenceChip`, `FigureTile`.
- Produces: `h2.story__when` as a direct child of `.story__stage`, between the map and `.story__side`, holding `.story__year`, a visually hidden " · " and `.story__place`; `.story__seg` elements inside the existing progress bar.

- [ ] **Step 1: Write the failing unit tests:**
  - the heading's text is still `2026 · World`, it follows the map in the DOM, and it is gone on the end screen;
  - the progress bar holds one `.story__seg` per scene; in scene 2 the first segment's fill is `width: 100%`, the third's `0%`; role, name and `aria-valuenow` tests are unchanged;
  - on the end screen each "Watch …" link carries its own future's `data-tone`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: The big year.** `--display` 900, line-height 0.8, colour `--tone-year`, `pointer-events: none`, above the map. Phone: `clamp(88px, min(38vw, 18dvh), 150px)`, pulled up 60px over the map; the place sits at the right of the same row, 20px bold, and wraps below when there is no room. Phone map height: `max(280px, 40dvh)`. Desktop: the stage is a grid with the map and the year in the left column (`clamp(150px, 15vw, 200px)`, half over the map) and `.story__side` in the right column across both rows.
- [ ] **Step 4: The map credit.** In story mode raise MapLibre's bottom-right controls by 64px on phones and by half the year's height on desktop, so the credit stays clear of the year.
- [ ] **Step 5: The rest.** Segments: 5px high, 3px gaps, `--tone-fill` on `--soft`. Caption 18px on desktop, today's size on phones. Read aloud stays the same toggle button; its pressed state is Task 2's. Previous / Play / Next keep their words and names. The end screen's "Watch …" links are white on their `--tone-fill`, with a white chip.
- [ ] **Step 6: Browser tests** in `story.spec.ts`, both sizes:
  - the year's box starts above the map's lower edge and ends below it; the credit's box doesn't intersect the year's (existing credit limits stay);
  - the desktop "side by side" check measures `.story__narration` in place of the heading, which now sits under the map;
  - "without Google Fonts": abort `fonts.googleapis.com` and `fonts.gstatic.com`; the existing first-screen loop over caption and controls still holds and the page doesn't scroll sideways.
- [ ] **Step 7: Run the check** (`stories.spec.ts` covers the real captions on the first screen), look at both modes, **commit** (`Story: the big year over the map`) **and push.**

---

### Task 10: The lit-up sentence

**Files:**
- Create: `src/ui/Narration.tsx`, `tests/ui/NarrationText.test.tsx`
- Modify: `src/ui/StoryPlayer.tsx` (speech effect and caption), `src/ui/Story.css`
- Test: `tests/ui/StoryPlayer.test.tsx`, `e2e/story.spec.ts`

**Interfaces:**
- Consumes: `splitSentences` and `sceneSpeech` (`src/ui/narration.ts`). Chunk 0 is the intro, chunk `n` is sentence `n - 1`. `--tone-lit` (Task 2).
- Produces: `Narration({ text, speaking }: { text: string; speaking?: number })`, where `speaking` is the sentence index. One `span.sentence` per sentence, separated by single spaces; `sentence--lit` for the speaking one, `sentence--past` for earlier ones.

- [ ] **Step 1: Write the failing `Narration` tests:** for `'One. Two. Three.'` the text content is unchanged; `speaking` undefined gives no lit or past class; `speaking={1}` gives past, lit, none.
- [ ] **Step 2: Write the failing player tests.** `FakeUtterance` gains `onstart`; a helper starts utterance `i`. The scene's narration is `'First one. Second one. Third one.'`:
  - before any start, and while the intro (0) speaks: nothing lit;
  - start 2 → "Second one." is lit, "First one." is past, "Third one." is plain; the end of an utterance that isn't the last keeps it lit until the next start;
  - lit and past classes are gone after each of: the last `onend`; Pause; Next; read aloud off; an error; a hidden tab;
  - an engine that never fires `start`: nothing is ever lit and the last `onend` still marks the speech done;
  - a late `start` from a cancelled utterance (after Pause, and after Next) lights nothing;
  - after the local-voice retry, only the retry's starts count;
  - the live region's text and `aria-live` are the same with and without a lit sentence.
- [ ] **Step 3: Run them.** Expected: FAIL.
- [ ] **Step 4: Implement.** `const [speakingChunk, setSpeakingChunk] = useState<number>()` in the player. In the speech effect, `u.onstart = () => { if (alive()) setSpeakingChunk(i); }`. Clear it in `done`, before the retry, and in the effect's cleanup. The caption is `<Narration text={scene.narration} speaking={speakingChunk ? speakingChunk - 1 : undefined} />`, inside the same live-region paragraph after the hidden year and place. No change to the reducer.
- [ ] **Step 5: Style.** Lit: `box-shadow: inset 0 -0.42em 0 var(--tone-lit)` with `box-decoration-break: clone` (and `-webkit-`), and an underline under `forced-colors: active`. Past: colour `--mute`, never opacity. A 150ms transition only with `prefers-reduced-motion: no-preference`. The year doesn't pulse.
- [ ] **Step 6: Browser test** "the lit sentence follows the voice" in `story.spec.ts`: a mocked `speechSynthesis` that keeps its queue on `window` lets the test fire `onstart` for chunk 1, then 2. Assert that the `.sentence--lit` text equals the first, then the second sentence of the caption; press Pause → no `.sentence--lit`. Take a screenshot at both sizes.
- [ ] **Step 7: Run the check, commit** (`Read aloud lights up the sentence being spoken`) **and push.**

---

### Task 11: The remaining screens and the final pass

**Files:**
- Modify: `src/shell/HomePage.css`, `src/ui/{Compare,Reality,Your2040,About,Panel,Chart,Explore}.css`; markup only where a class is missing
- Create: `e2e/look.spec.ts`

**Interfaces:**
- Consumes: everything above. Produces nothing new.

- [ ] **Step 1: Write `e2e/look.spec.ts`** (failing where a screen isn't ready). For home, entry, story, Explore, Compare, Reality check, Your 2040, How this works, the not-found screen and the load-error screen, in light and dark (`page.emulateMedia({ colorScheme })`):
  - no sideways scroll, at the project's size and also at 320×700 in the phone project;
  - `expectTouchTargets`;
  - `getComputedStyle(h1).fontFamily` starts with `"Big Shoulders Display"`, and the body's background is `rgb(247, 247, 251)` in light and `rgb(20, 19, 46)` in dark;
  - a screenshot named `<screen>-<mode>`.
- [ ] **Step 2: Restyle each screen** with the new tokens, type and chips, without changing its layout. Home: the ruler's "now" tick and card borders in `--ink`, card titles in `--display`. Reality check: `.reality__future` columns take their future's `data-tone` as a 4px top bar, and the Close / Off colours reach 4.5:1 on `--surface` in both modes (add them to `tokens.test.ts`). Your 2040: selected choices as in Task 2's pressed state, result columns with their `data-tone`. Section titles drop `text-transform: uppercase` and letter-spacing. Sheets: `--surface`, 2px `--ink` edge, titles in `--display` 800.
- [ ] **Step 3: Look at every screenshot** and fix what is off: cut text, uneven spacing, a chip that is hard to find, anything unreadable in dark. Compare the three mocked screens with `docs/mockups/shots/` once more.
- [ ] **Step 4: Clean up.** Remove CSS classes no component uses any more (`entry__big*`, `entry__future*`, `future*`, `story__progress-fill` and others found by grep). Expected: `grep -rnE "Schibsted|#2b3fd1|#16202b|#c2553f|#7d8b99" src index.html` prints nothing.
- [ ] **Step 5: Run the check, commit** (`Almanac look on every screen, light and dark`) **and push.**
- [ ] **Step 6: Review the whole branch** against the spec's "Done when" list and fix every finding (CLAUDE.md). Then ask the user before merging to `main`.

# Two lives Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a four-minute life game in which you live the same life twice, in an invented connected village and in Bucharest, with every number sourced or stated as an assumption.

**Architecture:** its own module: data in `public/simulations/two-lives/`, rules in `src/twoLives/`, screens in `src/ui/twoLives/`, loaded only when opened. One JSON file holds the 11 moments; a pure function turns answers and a luck seed into two lives, so the replay, the chart and the evidence report all use the same rules. The numbers are fixed before any code can add them up.

**Tech Stack:** what the app already uses: React 18, react-router-dom 7, zod 4, Vite 8, Vitest 5, Playwright. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-30-two-lives-design.md`. Prototype: `docs/superpowers/prototypes/two-lives/page.html`.

**Status:** waiting for the user's approval. Checked against `main` at 6062945 on 30 Dec 2026; `two-lives` is one commit ahead of it and none behind.

## Global Constraints

- Work on the branch `two-lives` only. Commit, then `git push`, after every task.
- Do not change anything in `src/life/`, `src/scene/` or `src/ui/life/`. Importing `luck` and `newSeed` from `src/life/luck.ts` is allowed. Do not edit `src/ui/About*.tsx` or `public/simulations/mankind-2040/` either: version 3 of Your 2040 is changing them.
- "Never tilt an outcome, a text, a number or a suggestion towards hope or towards gloom." If a result looks wrong, check the source and the arithmetic. Never adjust the result.
- No number and no hand-set strength comes from the prototype.
- Each outcome has a chance, three effects, a confidence label (`projection`, `estimate` or `speculative`) and at least one source id or assumption id.
- Studies that only show a link are not written up as causes. The step from "linked" to "leads to" is a stated assumption.
- The village has about 1,000 people within reach of a city. It uses money and is not cut off. The screen and "How this works" both say it is invented.
- The moment at 16 is ordinary sadness: no self-harm, no suicide.
- Texts: second person, short, concrete, one small detail, no moral, no comfort, no praise, no blame. Not a personality test, not therapy.
- Every outcome must leave the later moments possible: you have a partner by 33 and still at 68, your father is alive at 47, you live to 80.
- Nothing is stored or sent. No account, no typing.
- The repository is public: nothing private about the user in texts, commits or documents.
- Every screen works at 390×844 and 1280×800, by touch and by keyboard, in light and dark, with reduced motion. Touch targets are at least 44×44 px.
- Colours: village `data-tone="3"` (`#0d7f69`), Bucharest `data-tone="1"` (`#4246d8`), the player `#ffb21a`.
- Never weaken a test to pass.

## Calls made in this plan, for the user to check

1. **What the numbers mean.** 50 is the average adult in Romania and 10 points is one standard deviation, the usual distance between one person and the average. Study results convert directly, so nothing is scaled for drama. Real effects are often 1 to 5 points, so changes will look smaller than in the prototype.
2. **Effects fade.** Each outcome also says how much of it stays (`stays`, 0 to 1). Without this, a bad month at 16 would weigh as much at 80 as at 17.
3. **Same evidence, same numbers.** Where nothing shows that the two places differ, both get the same numbers. Only the texts differ.
4. **"People or space" holds until you are asked again.** The answer at birth counts until 40, the answer at 40 from then on. It does not change the chances of other moments.
5. **The friend's lie at 51** offers "Tell them you know" and "Say nothing", not the prototype's "Forgive them" and "Cut them off", because the design lists it among the unsaid moments.
6. **"Live the life you wished for" shows only the moments you changed,** what happened then beside what happens now. The other moments would repeat word for word.
7. **"What would you keep"** loses shared meals, equal shares and nature (not picked) and "films, music and internet" (the village has them now). "Copy my result" goes too: the design does not list it.
8. **The people around you** are counted the same way in both scenes. The prototype drew more of them in the village for the same score.
9. **The home page loses its 2026 to 2040 ruler,** which is true only of Mankind 2040.

One gap in the design stays open: it asks whether the place changes how far you are from what you wish, but you answer once for both places, so version 1 cannot tell. Answering per place would double the taps. Leave it for version 2.

## Review Focus

Most likely to bite first. Each has its test in the task named.

1. A double tap on an answer: it records one answer and does not also press whatever appears under the finger. → Task 6
2. "Go back one step" after an unsaid moment: the old wish is forgotten and never counted in the gap. → Task 3
3. No wish differs, or some are "not sure": the sentence is still right and there is no button to a replay that would change nothing. → Tasks 3 and 8
4. Opening "How this works" in mid-life and coming back: the same life at the same moment. A reload starts a new life without an error. → Tasks 6 and 9
5. Twice the text size, or a small phone (375×667): the fixed row of buttons never hides the outcome text. → Task 10

## Files

| File | Holds |
|---|---|
| `docs/two-lives/evidence.md` | what each source says, how each number was made, what was not found, every later correction |
| `docs/two-lives/report.md` | written by the report script |
| `public/simulations/two-lives/life.json`, `sources.json`, `assumptions.json` | the data |
| `src/twoLives/schema.ts` | shapes and vocabulary |
| `src/twoLives/load.ts` | loading, once, with retry after a failure |
| `src/twoLives/life.ts` | answers + luck → two lives; the line of a life |
| `src/twoLives/play.ts` | where the player is; wishes; the replay |
| `scripts/validate-two-lives.ts`, `scripts/two-lives-report.ts` | the data check, the evidence report |
| `src/ui/twoLives/TwoLives.tsx`, `Moment.tsx`, `Scenes.tsx`, `Bars.tsx`, `End.tsx`, `LifeChart.tsx`, `Gap.tsx`, `Again.tsx`, `HowItWorks.tsx`, `TwoLives.css` | the screens |
| `tests/twoLives/`, `tests/ui/twoLives/`, `e2e/two-lives.spec.ts` | tests |

Changed: `scripts/validate-data.ts`, `src/App.tsx`, `src/shell/HomePage.tsx`, `src/shell/HomePage.css`, `public/simulations/registry.json`, `package.json`, `CLAUDE.md`, `tests/shell/*`, `tests/data/validate.test.ts`, `e2e/home.spec.ts`.

---

### Task 1: The evidence, then the numbers

No code and no screens. A fresh reviewer following `.claude/agents/content-reviewer.md` checks it before Task 2.

**Files:**
- Create: `docs/two-lives/evidence.md`, `docs/two-lives/life.json`, `docs/two-lives/sources.json`, `docs/two-lives/assumptions.json` (Task 2 moves the JSON files to `public/`; before that the data check would reject them)

**Interfaces:**
- Produces: the three JSON files, in the shapes of Task 2's Interfaces block. `text` holds a plain draft of what happens; Task 5 writes the real texts.

**The method, fixed before any number is looked up**

- **M1 Scale.** 50 = the average adult in Romania, 10 points = one standard deviation. Values are rounded to 0.5.
- **M2 Conversion.** Standardised difference or coefficient × 10. An odds ratio becomes ln(OR) × √3 / π × 10. The arithmetic goes in `note`.
- **M3 Links.** Trials and studies that follow the same people and control for how they started count in full. A study that only shows a link counts at half, under the assumption `a-link-half`.
- **M4 Places.** A difference between village and Bucharest needs evidence: rural against urban Romania first, then cohousing, intentional communities, close and distant neighbours. Without it, both places get the same numbers.
- **M5 Average first.** For each answer in each place, set the average effect from the evidence, then two or three outcomes around it. Chance × effect over the outcomes must give the average back, within 0.5 on each measure. A third outcome needs evidence of its own.
- **M6 Spread.** Where a study does not say how results vary, the outcomes lie 5 points to each side of the average (assumption `a-spread`). Half a standard deviation is about the smallest change people notice; check `norman-half-sd-2003`, already in Mankind's `sources.json`.
- **M7 Fading.** `stays` comes from studies that follow people for years after the event. Where none exists, one shared assumption, `a-fade`, for all such outcomes. On the moments at 0 and 40, `stays` is 1.
- **M8 Nothing found.** Average effect 0, spread by M6, `speculative`, with an assumption that says nothing was found. An effect near zero stays near zero.
- **M9 No totals.** Nobody adds up a life before Task 4. After that a number changes only because a source or the arithmetic was wrong, and `evidence.md` records the old value, the new one and why.

**What to find**

The leads come from memory and are unchecked. They are starting points for a search, not sources. The spec's table (section 5) gives the rest.

| Id, age | Answers | Chances and effects to find | Leads |
|---|---|---|---|
| start | | life satisfaction, loneliness, anxiety or stress, feeling safe: rural Romania against Bucharest | EU Loneliness Survey (Romanian sample size first), Eurostat EU-SILC by degree of urbanisation, European Quality of Life Survey |
| `born` 0, `now` 40 | people / space | does a match between person and place matter; how the need for company changes with age | Jokela 2015 on personality and place in London; socioemotional selectivity |
| `afternoon` 7 | Go out and play / Stay in with a book | free play and reading against later wellbeing; other children nearby | reviews of unstructured outdoor play |
| `sad` 16 | Tell someone / Keep it to yourself | how others respond to disclosure; gossip and privacy in small places | the two studies of hidden emotions in the spec |
| `work` 26 | Work more / Keep your evenings | hours and wellbeing; what extra pay adds | Lepinteur on shorter weeks in France and Portugal |
| `love` 29 | Say it / Wait | how often feelings are returned; effect of rejection; what waiting leads to | Ackerman 2011 on saying "I love you"; studies of unrequited love |
| `child` 33 | Ask for help / Manage alone | help after a birth and depression; how often help arrives; unwanted advice | reviews of support after birth |
| `chest` 42 | See a doctor today / Wait a while | how often chest pain is the heart; what delay costs; emergency times in rural Romania and Bucharest | chest pain in primary care; Romanian ambulance statistics |
| `father` 47 | Tell him / Leave it unsaid | how such words are received; regret after a parent's death | Kumar and Epley on gratitude letters; the regret studies in the spec |
| `friend` 51 | Tell them you know / Say nothing | does raising it repair or end the friendship; what silence does | studies of confronting, forgiving and avoiding |
| `partner` 68 | Let people in / Be alone for a while | wellbeing before and years after; close neighbours or not | Lucas on adaptation to widowhood; `buecker-life-events-2021`, already in Mankind's sources |

- [ ] **Step 1: Get access to the sources.** The current cloud environment blocks every research site. Move the session to the existing environment "simulations" (it already allows `www.ncbi.nlm.nih.gov`, `pubmed.ncbi.nlm.nih.gov`, `ec.europa.eu` and `insse.ro`), then ask the user to allow the missing hosts of the spec's list: `pmc.ncbi.nlm.nih.gov`, `data.jrc.ec.europa.eu`, `jeodpp.jrc.ec.europa.eu`, `ideas.repec.org`, `who.int`, `www.who.int`, `forrt.org`. Open one page on each. A blocked page is written down as "not opened". Hosts that turn up in Step 3 are asked for together, once per round of searching, not one by one.
- [ ] **Step 2: Open and check the spec's seven sources.** For each, one row in `evidence.md`: id, exact finding with its figure, sample, design (trial / follows people / link only), date opened, limits. A source read only as a search summary may not be used.
- [ ] **Step 3: Search for the rest,** moment by moment, in the table's order, with the same row for each source. List what was searched for and not found.
- [ ] **Step 4: Write `sources.json` and `assumptions.json`.** Only sources that were opened. Assumptions include at least `a-scale`, `a-link-half`, `a-spread`, `a-fade`, `a-village` (what the invented village is), `a-same-luck` (the same luck in both places and in the replay) and `a-place-same` (no evidence of a difference means no difference).
- [ ] **Step 5: Set the numbers** in `life.json` by M1 to M9: first `start`, then each moment. Each `note` shows the arithmetic in plain words and names no ids.
- [ ] **Step 6: Independent review.** The reviewer opens at least ten sources again, redoes the arithmetic of at least fifteen cells, and looks for links written as causes and for place differences without evidence. Fix every finding.
- [ ] **Step 7: Commit** `content: evidence and numbers for Two lives`, and push.

---

### Task 2: Data shapes and the data check

**Files:**
- Create: `src/twoLives/schema.ts`, `scripts/validate-two-lives.ts`, `tests/twoLives/makeTwoLives.ts`, `tests/twoLives/validate.test.ts`
- Modify: `scripts/validate-data.ts` (`main` only, plus one new function), `tests/data/validate.test.ts`
- Move: `docs/two-lives/*.json` → `public/simulations/two-lives/`

**Interfaces:**
- Consumes: `SourceSchema`, `CONFIDENCE`, `describeIssues` from `src/data/schema.ts`; `Inspection`, `ValidateOptions` types from `scripts/validate-data.ts`.
- Produces, in `src/twoLives/schema.ts` (each type also as a zod schema named `<Type>Schema`):

```ts
export const PLACES = ['village', 'bucharest'] as const;
export const MEASURES = ['happiness', 'calm', 'belonging'] as const;
export const MOMENTS = [ // id, age, kind
  ['born', 0, 'setting'], ['afternoon', 7, 'choice'], ['sad', 16, 'unsaid'], ['work', 26, 'choice'],
  ['love', 29, 'unsaid'], ['child', 33, 'choice'], ['now', 40, 'setting'], ['chest', 42, 'choice'],
  ['father', 47, 'unsaid'], ['friend', 51, 'unsaid'], ['partner', 68, 'choice'],
] as const;
export const LAST_AGE = 80;
export const SCALE = { min: 20, max: 80 } as const; // three standard deviations each way
export const MAX_TEXT_CHARS = 160;

export type PlaceKey = (typeof PLACES)[number];
export type MomentId = (typeof MOMENTS)[number][0];
export type Levels = [number, number, number]; // in the order of MEASURES
export type Refs = { confidence: Confidence; sources: string[]; assumptions: string[] };
export type Outcome = Refs & { chance: number; effects: Levels; stays: number; text: string }; // chance: whole %
export type Cell = { average: Levels; note: string; outcomes: Outcome[] }; // 2 or 3 outcomes
export type Option = { label: string } & Record<PlaceKey, Cell>;
export type Moment = { id: MomentId; age: number; kind: 'setting' | 'choice' | 'unsaid'; title: string; situation: string;
  says?: 0 | 1;  // unsaid moments only: which answer says it
  options: [Option, Option] };
export type TwoLivesAssumption = { id: string; text: string; reasoning: string };
export type TwoLivesData = { start: Record<PlaceKey, Refs & { levels: Levels; note: string }>; moments: Moment[];
  sources: Source[]; assumptions: TwoLivesAssumption[] };
export const TWO_LIVES_FILES = { life: 'life.json', sources: 'sources.json', assumptions: 'assumptions.json' } as const;
```

- `inspectTwoLives(dir: string, options?: ValidateOptions): Inspection` in `scripts/validate-two-lives.ts`.
- `inspectFolder(dir: string, options?: ValidateOptions): Inspection` in `scripts/validate-data.ts`: `inspectTwoLives` for a folder named `two-lives`, `inspectSimulation` for any other. `main` calls it for both ways of naming folders.
- `makeTwoLives(change?: (d: TwoLivesData) => void): TwoLivesData` in `tests/twoLives/makeTwoLives.ts`: valid data. `start` is 50 everywhere. Every cell has two outcomes, chance 50 each, effects `[-4,-4,-4]` and `[6,6,6]`, average `[1,1,1]`, `stays` 0.5 (1 on settings), texts `"<id> <option> <place> low"` and `"… high"`.

- [ ] **Step 1: Write the failing tests** in `tests/twoLives/validate.test.ts`. `check(change)` writes `makeTwoLives(change)` to a temporary folder as the three files and returns the errors joined by newlines. `cell(d)` is `d.moments[2].options[0].village`.

```ts
it('accepts valid data', () => expect(check()).toBe(''));
it.each([
  ['an outcome with no source and no assumption', (d) => { Object.assign(cell(d).outcomes[0], { sources: [], assumptions: [] }); }, 'sad / option 1 / village / outcome 1: no source and no assumption'],
  ['an unknown source', (d) => { cell(d).outcomes[0].sources = ['nope']; }, "unknown source 'nope'"],
  ['chances that do not add up', (d) => { cell(d).outcomes[0].chance = 40; }, 'chances add up to 90, not 100'],
  ['outcomes that miss the average', (d) => { cell(d).average = [3, 1, 1]; }, 'happiness: outcomes average 1, evidence says 3'],
  ['outcomes not from worst to best', (d) => { cell(d).outcomes.reverse(); }, 'outcomes must go from worst to best'],
  ['a setting that fades', (d) => { d.moments[0].options[0].village.outcomes[0].stays = 0.5; }, 'born / option 1 / village / outcome 1: stays must be 1'],
  ['a missing moment', (d) => { d.moments.splice(3, 1); }, "moment 4 must be 'work' at 26"],
  ['an unsaid moment without says', (d) => { delete d.moments[2].says; }, 'sad: says which answer?'],
  ['a text that is too long', (d) => { cell(d).outcomes[0].text = 'x'.repeat(161); }, '161 characters, at most 160'],
  ['a source nobody cites', (d) => { d.sources.push({ ...d.sources[0], id: 'unused' }); }, "source 'unused' is not cited"],
  ['an id inside a note', (d) => { cell(d).note = `see ${d.sources[0].id}`; }, 'names an id'],
])('rejects %s', (_, change, message) => expect(check(change)).toContain(message));
it('a missing file is pending in partial mode and an error in full mode', …)  // life.json removed: pending ['life.json'], then 'life.json missing'
```

  In `tests/data/validate.test.ts`: `inspectFolder` on a folder named `two-lives` never mentions `manifest.json`; on the mini-sim fixture it equals `inspectSimulation`; the real `public/simulations/two-lives` has no errors.

- [ ] **Step 2: Run** `npx vitest run tests/twoLives tests/data`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement** the schema, the fixture and `inspectTwoLives`. "Worst to best" compares the sum of the three effects, ascending; equal sums pass. The average may differ by up to 0.5.
- [ ] **Step 4: Move the JSON files** with `git mv` and add `inspectFolder`.
- [ ] **Step 5: Run** `npx vitest run tests/twoLives tests/data && npm run validate:data`. Expected: PASS, and both folders listed with "no errors". An error in the data goes back to Task 1's method: fix the arithmetic or the source, never the check.
- [ ] **Step 6: Commit** `feat: data shapes and data check for Two lives`, and push.

---

### Task 3: The rules of a life

**Files:**
- Create: `src/twoLives/life.ts`, `src/twoLives/play.ts`, `src/twoLives/load.ts`
- Test: `tests/twoLives/life.test.ts`, `tests/twoLives/play.test.ts`, `tests/twoLives/load.test.ts`

**Interfaces:**
- Consumes: Task 2's types; `luck(seed, key, year)` from `src/life/luck.ts`, called as `luck(seed, 'two-lives:' + moment.id, moment.age)`.
- Produces:

```ts
// life.ts
export type Answer = 0 | 1;
export type Step = { id: MomentId; age: number; outcome: Outcome; before: Levels; after: Levels };
export type Life = Record<PlaceKey, Step[]>;
export type LinePoint = { age: number; value: number };            // value: mean of the three measures
export function drawOutcome(outcomes: Outcome[], u: number): Outcome;
export function playLife(data: TwoLivesData, answers: Answer[], seed: string): Life; // answers may stop early
export function levelsNow(data: TwoLivesData, life: Life, place: PlaceKey): Levels;   // after the fade: the next moment's `before`, or age 80
export function lifeLine(data: TwoLivesData, life: Life, place: PlaceKey): LinePoint[]; // before and after at each age, then 80
export function lifeAverage(line: LinePoint[]): number;            // area under the line / 80
// play.ts
export type Wish = 'same' | 'other' | 'unsure';
export type Chosen = 'village' | 'bucharest' | 'between';
export type Play = { seed: string; answers: Answer[]; wishes: Partial<Record<MomentId, Wish>>; shown: boolean;
  stage: 'life' | 'end' | 'again' | 'endAgain'; at: number; chosen?: Chosen; keep: string[] };
export type Action = { do: 'answer'; answer: Answer } | { do: 'wish'; wish: Wish } | { do: 'next' } | { do: 'back' }
  | { do: 'choose'; chosen: Chosen } | { do: 'keep'; id: string } | { do: 'liveWished' } | { do: 'restart'; seed: string };
export function newPlay(seed: string): Play;
export function reducePlay(data: TwoLivesData, play: Play, action: Action): Play;
export function wishedAnswers(data: TwoLivesData, play: Play): Answer[]; // 'other' flips; 'same', 'unsure' and no wish keep
export function changedMoments(data: TwoLivesData, play: Play): number[]; // indexes into data.moments
export function countWishes(play: Play): { other: number; unsure: number };
// load.ts
export function loadTwoLives(): Promise<TwoLivesData>; // cached; a failed load can be tried again
export function clearTwoLivesCache(): void;            // tests
```

**The rule of a level.** At moment *n*: `before` = start + the effects of the current setting + Σ (effect × stays) over the earlier moments that are not settings. `after` = `before` + this outcome's effects. A setting's effects replace those of the setting before it; at moment `now`, `before` still holds the old one. Every level shown is kept within `SCALE`; the sums behind it are not.

**The rule of the stages.** `back` and `answer` work only in stage `life`. The last moment's Next (or wish) leads to `end`. `liveWished` sets `at` to 0 and clears `chosen`, so the second end asks again; it leaves `answers` and `wishes` as they were, because the first life is shown beside the second. `keep` survives until `restart`.

- [ ] **Step 1: Write the failing tests.**

```ts
// life.test.ts; `all(a)` is eleven answers of a; seeds s0…s199
it('draws by chance, from worst to best', () => {
  const o = [{ chance: 30 }, { chance: 50 }, { chance: 20 }] as Outcome[];
  expect([0, 0.2999, 0.3, 0.7999, 0.8, 0.9999].map((u) => o.indexOf(drawOutcome(o, u)))).toEqual([0, 0, 1, 1, 2, 2]);
});
it('the same answers and seed give the same life; every outcome turns up over many seeds', …);
it('an effect is whole at its moment and fades to its share by the next', …);
  // makeTwoLives with outcomes 100% certain (+6, stays 0.5): afternoon.after - afternoon.before = 6; sad.before = afternoon.before + 3
it('the answer at 40 replaces the answer at birth', …);
  // born +6, now −4, all else 0: after born 56, up to now.before 56, now.after 46, at 80 46
it('levels stay between 20 and 80, and a hidden sum beyond the edge is not lost', …);
it('the same luck: changing one answer changes no other outcome, in either place', () => {
  for (const seed of seeds) for (let i = 0; i < 11; i++) {
    const a = playLife(data, all(0), seed);
    const b = playLife(data, all(0).map((x, j) => (j === i ? 1 : x)) as Answer[], seed);
    for (const place of PLACES) a[place].forEach((s, j) => j !== i && expect(b[place][j].outcome).toBe(s.outcome));
  }
});
it('the line runs from birth to 80 and its average is the area under it', …); // flat 50 → 50; 11 × 2 points + the last
// play.test.ts
it('answer, next, and on an unsaid moment a wish instead of next', …); // 'next' without a wish changes nothing
it('an answer while the outcome is on show changes nothing', …);
it('back forgets the last answer and its wish', () => { …; expect(play.wishes.sad).toBeUndefined(); expect(countWishes(play)).toEqual({ other: 0, unsure: 0 }); });
it('wished answers flip only "other"', …);
it('the wished life has the seed of the first life', () => expect(again.seed).toBe(first.seed));
it('liveWished does nothing when no wish differs; otherwise it clears the choice and keeps answers and wishes', …);
it('back does nothing at the end and in the replay', …);
it('the replay goes through the changed moments only, then to the second end', …);
it('restart takes a new seed and forgets everything', …);
// load.test.ts: loads and parses the three files; a 500 rejects and the next call tries again; a file of the wrong shape rejects
```

- [ ] **Step 2: Run** `npx vitest run tests/twoLives`. Expected: FAIL.
- [ ] **Step 3: Implement** the three files.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat: the rules of Two lives, with the same luck in the replay`, and push.

---

### Task 4: The evidence report

**Files:**
- Create: `scripts/two-lives-report.ts`, `docs/two-lives/report.md` (written by the script)
- Modify: `package.json` (script `"two-lives:report": "tsx scripts/two-lives-report.ts"`), `docs/two-lives/evidence.md`
- Test: `tests/twoLives/report.test.ts`

**Interfaces:**
- Consumes: `playLife`, `lifeLine`, `lifeAverage` (Task 3).
- Produces:

```ts
export const LIVES_PER_COMBINATION = 500; // all 2,048 combinations of answers, seeds 'report-0'…'report-499'
export const LOOK_AGAIN = 70;             // % of lives from which one side "wins far more often"
export type AnswerRow = { id: MomentId; place: PlaceKey; option: Answer; meanEffect: number; badly: number; well: number; betterThanOther: number }; // the last three in %
export type TwoLivesReport = { villageBetter: number; meanAverage: Record<PlaceKey, number>; bySetting: { born: Answer; now: Answer; villageBetter: number }[];
  answers: AnswerRow[]; lookAgain: string[] };
export function measureLives(data: TwoLivesData, livesPerCombination?: number): TwoLivesReport;
export function writeReport(r: TwoLivesReport, data: TwoLivesData): string; // markdown
```

`badly` / `well`: the three effects add up to less / more than 0. `betterThanOther`: with the same luck, this answer's sum is higher than the other's; ties count for neither.

- [ ] **Step 1: Write the failing tests:** on `makeTwoLives()` every answer row has `badly` and `well` near 50 (±5), `villageBetter` is 0 (every life is a tie) and `lookAgain` is empty; with Bucharest's `start` lowered by 10, `villageBetter` is 100 and `lookAgain` names it; the markdown shows both percentages for all four unsaid moments, for saying it and for staying silent.
- [ ] **Step 2: Run** `npx vitest run tests/twoLives/report.test.ts`. Expected: FAIL. Implement, run again: PASS.
- [ ] **Step 3: Run** `npm run two-lives:report` on the real data.
- [ ] **Step 4: Look again.** For each line in `lookAgain`, open the sources and redo the arithmetic behind it. Write in `evidence.md` what was checked and what came out. Correct errors only (M9), then run the report again. A result that survives stays as it is, however one-sided.
- [ ] **Step 5: Check the spec's condition** that saying it sometimes goes badly and silence sometimes goes well. If a row shows 0, that is a question about its sources. Report it to the user; do not change a chance to pass.
- [ ] **Step 6: Commit** `feat: evidence report over every combination of answers`, and push.

---

### Task 5: The texts, then the user looks

**Files:**
- Modify: `public/simulations/two-lives/life.json` (only `title`, `situation`, `label`, `text`)
- Test: `tests/twoLives/texts.test.ts`

Start from the prototype's texts wherever the outcome still matches. Titles are stored as they read after "At 16, " ("you've been sad for weeks"); only the one for `born` stands alone ("You are born"). `now` and `father` are new. Labels are those of Task 1's table; for `born` "I love having people around" / "I need my own space", for `now` "More people" / "More space".

- [ ] **Step 1: Write the failing test** on the real file: the longest path (titles, situations, both labels, the longest outcome in each place) is at most 850 words, so it can be read in about four minutes; no text contains "unfortunately", "luckily", "finally", "at last", "should", "lesson" or an exclamation mark; no two outcomes of one cell share a text.
- [ ] **Step 2: Write the texts.** Each says what happens in that outcome, no more than its numbers support. The low and the high outcome are written with the same care and in the same tone.
- [ ] **Step 3: Run** `npx vitest run tests/twoLives && npm run validate:data`. Expected: PASS.
- [ ] **Step 4: Independent review** by a fresh reviewer following `content-reviewer.md`, with the Global Constraints. Extra question: reading only the texts, can you tell which answer the writer prefers? Fix every finding.
- [ ] **Step 5: Commit** `content: the texts of the eleven moments`, and push.
- [ ] **Step 6: STOP. Show the user:** all texts on one page (moment, answers, outcomes with their chances), the report's main table, and what no evidence was found for. Screens start after they agree.

---

### Task 6: The route and the moments

**Files:**
- Create: `src/ui/twoLives/TwoLives.tsx`, `Moment.tsx`, `Scenes.tsx`, `Bars.tsx`, `TwoLives.css`
- Modify: `src/App.tsx`
- Test: `tests/ui/twoLives/moment.test.tsx`, `tests/ui/twoLives/scenes.test.tsx`, `tests/shell/App.test.tsx`

**Interfaces:**
- Consumes: Task 3; `newSeed` from `src/life/luck.ts`; `BackToSim`'s style (`explore__back`), `LoadError`.
- Produces: `TwoLives()` (loads the data, holds the `Play` with `useReducer`, renders the nested route through an outlet, so the life survives a visit to another page of Two lives); `TwoLivesContext` with `{ data, play, act }`; `Moment()`; `Scenes({ age, belonging }: { age: number; belonging: Record<PlaceKey, number> })`; `peopleAround(belonging: number): number`; `Bars({ levels, change }: { levels: Record<PlaceKey, Levels>; change?: Record<PlaceKey, Levels> })`.

**Decisions**
- In `App.tsx`: `/sim/two-lives` with children index, `about` and `*`, placed ahead of `/sim/:id` and loaded with `lazy` as `LifeRoute` is. `titleFor` knows only `about` under `two-lives`; anything else is "Page not found – Two lives".
- The first moment carries the opening line: "Live one life twice: in a small village and in Bucharest. The village is invented." Below it, links to "How this works" and "Back to all simulations". No separate start screen.
- A question shows the title as `h1` ("At 16, you've been sad for weeks"), the situation, "What would you really do?" and two buttons. `born` has only its title and situation.
- After an answer: "You chose: …", the two texts under "The village" and "Bucharest", the bars with this moment's change. On unsaid moments the bottom row asks "And what do you wish you would do?" with "The same", "The other one", "Not sure", in place of Next. On the last moment Next says "See both lives".
- The bottom row is sticky, as in the prototype. "Go back one step" shows after the first answer.
- Bars run from 20 to 80 for both places. Changes are shown to the half point with "+" or "−", and "0" for none.
- `peopleAround(b)` = `Math.round(((b − 20) / 60) * 7)`, the same for both places. The sky moves with age from dawn at 0 to night from 68. Both scenes are `aria-hidden`; animation stops with reduced motion.
- After an answer focus goes to the outcome, after Next to the `h1`. A click with `event.detail > 1` is ignored.

- [ ] **Step 1: Write the failing tests.**
  - `App.test.tsx`: `#/sim/two-lives` shows the first moment, titled "Two lives", and requests no Mankind file; `#/sim/two-lives/explore` shows "Page not found" with the title "Page not found – Two lives"; `#/sim/mankind-2040/about` still opens Mankind's page.
  - `moment.test.tsx`: an answer shows both texts and the bars; an ordinary moment has Next and no wish; an unsaid one has three wish buttons and no Next, and one tap goes on; going back returns to the same question; focus lands as decided; a second click of a double click does nothing; both opening-line sentences are on the first moment; a failed load shows the alert.
  - `scenes.test.tsx`: `[20, 50, 80].map(peopleAround)` is `[0, 4, 7]`; the same belonging draws the same number of people in both scenes.
- [ ] **Step 2: Run** `npx vitest run tests/ui/twoLives tests/shell`. Expected: FAIL.
- [ ] **Step 3: Implement,** with the frontend-design skill. Take the scene drawings from the prototype as JSX, without `innerHTML`.
- [ ] **Step 4: Run** the same command and `npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Look at it** at 390×844 and 1280×800, light and dark.
- [ ] **Step 6: Commit** `feat: Two lives, the moments side by side`, and push.

---

### Task 7: The end

**Files:**
- Create: `src/ui/twoLives/End.tsx`, `src/ui/twoLives/LifeChart.tsx`
- Modify: `src/ui/twoLives/TwoLives.tsx`, `TwoLives.css`
- Test: `tests/ui/twoLives/end.test.tsx`

**Interfaces:**
- Consumes: `lifeLine`, `Play.chosen`, `Play.keep`.
- Produces: `End()`; `LifeChart({ lines, first }: { lines: Record<PlaceKey, LinePoint[]>; first?: Record<PlaceKey, LinePoint[]> })`, where `first` is drawn thin and dashed (Task 8); `KEEP: { id: string; place: PlaceKey; label: string }[]`.

**Decisions**
- Order: "You lived to 80. Twice." → chart → "Which life would you choose?" (The village / Bucharest / Something in between) → after the choice: the gap (Task 8) → "What would you keep from each?" → "Live again" and "How this works".
- The chart's caption: "How good life felt at each age. Happiness, calm, and safety and belonging together." The vertical range is the same for both lines and at least 10 points wide, so that a small difference looks small. Lines are named at their ends, and the names never overlap.
- `KEEP`, village: "Neighbours who notice", "Shorter workdays", "Children growing up together". Bucharest: "Privacy", "A modern hospital", "Freedom to be different", "More people to meet", "Earning more if I want".

- [ ] **Step 1: Write the failing tests:** eleven answers lead to the end with focus on its `h1`; the chart's accessible name gives both values at 80; two flat lines 1 point apart are drawn on a range of at least 10; nothing below the choice shows before it is made; keep buttons toggle `aria-pressed`; "Live again" starts at birth with another seed.
- [ ] **Step 2: Run** `npx vitest run tests/ui/twoLives`: FAIL. Implement with the dataviz skill for the chart. Run again: PASS.
- [ ] **Step 3: Commit** `feat: Two lives, the end`, and push.

---

### Task 8: The gap and the life you wished for

**Files:**
- Create: `src/ui/twoLives/Gap.tsx`, `src/ui/twoLives/Again.tsx`
- Modify: `src/ui/twoLives/End.tsx`, `TwoLives.tsx`, `TwoLives.css`
- Test: `tests/ui/twoLives/gap.test.tsx`

**Interfaces:**
- Consumes: `countWishes`, `changedMoments`, `wishedAnswers`, `playLife`, `LifeChart`'s `first`.
- Produces: `gapText(other: number, unsure: number): string`, `Gap()`, `Again()`.

**Decisions**
- `Again` shows one changed moment per page: title, "What you did" with both outcomes, "What you wished" with both outcomes, Next. Then the end again with the first life dashed, headed "The life you wished for", with "The luck is the same. Only your answers changed." It asks the choice question again, has no second gap, and then goes to the keep list.
- It never says better or worse. The lines show it.

- [ ] **Step 1: Write the failing tests.**

```ts
expect(gapText(2, 0)).toBe('In 2 of 4 moments, you wished for something else.');
expect(gapText(1, 1)).toBe('In 1 of 4 moments, you wished for something else. In 1, you were not sure.');
expect(gapText(0, 0)).toBe('In all 4 moments, you would do what you wish you would do.');
expect(gapText(0, 3)).toBe('In 3 of 4 moments, you were not sure what you wished.');
```
  And: "Live the life you wished for" shows only when `other > 0`; the replay visits exactly the changed moments; every outcome shown under "What you did" is the one of the first life; for an unchanged moment both lives hold the same outcome.
- [ ] **Step 2: Run:** FAIL. Implement. Run again: PASS.
- [ ] **Step 3: Commit** `feat: Two lives, the gap and the life you wished for`, and push.

---

### Task 9: How this works

**Files:**
- Create: `src/ui/twoLives/HowItWorks.tsx`
- Modify: `src/App.tsx` (the `about` child), `TwoLives.css`
- Test: `tests/ui/twoLives/howItWorks.test.tsx`

**Interfaces:**
- Consumes: `TwoLivesContext`; `ConfidenceChip`; `NewTabNote` from `src/ui/SourceLink.tsx`.

**Decisions**
- Sections: "What is invented" (the village, the texts, `a-village`), "What is sourced" (all sources as links), "What is assumed" (every assumption with its reasoning), "How a life is counted" (scale, fading, luck, "people or space", the bars from 20 to 80), "Every outcome" (one closed `details` per moment: chance, effects, label, sources and note of each outcome).
- It says plainly that these are averages of groups and that no line is a forecast of the reader's life.
- The link back says "Back to your two lives".

- [ ] **Step 1: Write the failing tests:** every source and every assumption of the data is on the page; the words "The village is invented" are there; each of the 11 moments has its `details` with all its outcomes; opened from the outcome at 16 and left again, the page shows the same outcome.
- [ ] **Step 2: Run:** FAIL. Implement. Run again: PASS.
- [ ] **Step 3: Commit** `feat: Two lives, how this works`, and push.

---

### Task 10: The home page and the browser checks

**Files:**
- Modify: `public/simulations/registry.json`, `src/shell/HomePage.tsx`, `src/shell/HomePage.css`, `tests/shell/HomePage.test.tsx`, `e2e/home.spec.ts`, `CLAUDE.md` (one line under Project: design and plan of Two lives)
- Create: `e2e/two-lives.spec.ts`

**Decisions**
- The registry's second entry becomes `{ "id": "two-lives", "title": "Two lives", "tagline": "One life, lived twice: in a village and in Bucharest", "status": "live" }`.
- The introduction: "Questions you can play, watch and compare. Each simulation is a plausible picture built from published data and labelled assumptions, not a prediction." The ruler and its styles go.

- [ ] **Step 1: Write the failing checks.** `home.spec.ts`: two live tiles, the second opens `#/sim/two-lives`. `HomePage.test.tsx` keeps its "Coming soon" case with its own test data. `two-lives.spec.ts`, at both sizes, with `crypto.getRandomValues` fixed by an init script so the luck is known, and `watchErrors` empty in every test:
  - a whole life by touch on the phone and by mouse on the desktop, wishes included, through the gap and the replay to "Live again";
  - a whole life with the keyboard only;
  - light and dark: `expectContrast`, `expectNoHorizontalScroll`, `expectTouchTargets`, `expectHeadingsInOrder` on a question, an unsaid outcome, the end, the replay and "How this works";
  - after every answer Next, or the wish buttons, are in view without scrolling;
  - reduced motion: no transition longer than 0.01 ms on the scenes and bars;
  - twice the text size (`doubleText`) and a 375×667 screen: `expectNoTextCutOff`, `expectNothingCovered`, and the last line of the outcome can be scrolled clear of the bottom row;
  - a double tap on an answer at 16 records one answer and no wish;
  - a reload in mid-life starts at birth without an error;
  - "The village is invented" is visible on the first screen.
- [ ] **Step 2: Run** `PW_CHROMIUM=/opt/pw-browsers/chromium npm run test:e2e -- --trace off e2e/two-lives.spec.ts e2e/home.spec.ts`. Fix what fails in the code, not in the checks. Expected at the end: PASS.
- [ ] **Step 3: Commit** `feat: Two lives on the home page, with browser checks`, and push.

---

### Task 11: Review, latest main, the user plays, merge

- [ ] **Step 1: Independent review of the whole branch** by a fresh reviewer following `code-reviewer.md`, against the spec, this plan and Review Focus. Fix every finding, Minor ones included.
- [ ] **Step 2: Check the fence:** `git diff --stat origin/main...HEAD -- src/life src/scene src/ui/life` prints nothing.
- [ ] **Step 3: Bring in the latest main:** `git fetch origin && git merge origin/main` on `two-lives`. If version 3 has arrived, read what it changed in `src/App.tsx`, `src/life/luck.ts` and `scripts/validate-data.ts` even where git reports no conflict.
- [ ] **Step 4: Run** `PW_CHROMIUM=/opt/pw-browsers/chromium npm run check`. Expected: all green. Run `npm run two-lives:report` again: `docs/two-lives/report.md` does not change. Commit and push `two-lives`.
- [ ] **Step 5: STOP. The user plays it on their phone** before it is public: on their computer `git switch two-lives && git pull && npm install && npm run dev -- --host`, then the "Network" address on a phone on the same Wi-Fi. The question to answer is the spec's: do you still feel something?
- [ ] **Step 6: Merge only on their word.** Pushing `main` publishes the site. If `main` has moved since Step 3, repeat Steps 3 and 4 first. Then `git switch main && git pull && git merge --no-ff two-lives && git push`, wait for the Pages deployment, and open the live page once.

---

## Where each part of the design is built

| Design | Task |
|---|---|
| 4 How it plays, 1 to 4 | 5, 6 |
| 4 How it plays, 5 to 7 | 7, 8 |
| 4 Luck | 1, 3 |
| 5 Data and honesty, evidence | 1, 2, 4 |
| 7 Routes, data, data check, home page, look | 2, 6, 10 |
| 8 Done when | 2 (sources), 3 (same luck), 4 (evidence report), 9 (how this works), 10 (sizes, input, colours), 11 (`npm run check`, the user's phone) |
| 9 Care | Global Constraints, 5 |

/*
 * The evidence report of Two lives: docs/two-lives/report.md.
 *   npm run two-lives:report
 * It plays every combination of answers with the same 500 seeds of luck and writes down which place and which answers do better.
 * No result has a target. A line under "Look again" sends a person back to the sources and the arithmetic, never to the result.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { lifeAverage, lifeLine, outcomeOf, playLife, type Answer } from '../src/twoLives/life';
import { MOMENTS, PLACES, TWO_LIVES_FILES, type Levels, type MomentId, type PlaceKey, type TwoLivesData } from '../src/twoLives/schema';

export const LIVES_PER_COMBINATION = 500;
export const DRAWS_PER_ANSWER = 20_000;
/** % of lives from which one side "wins far more often". */
export const LOOK_AGAIN = 70;

/** The smallest difference people usually notice: half a standard deviation (`a-spread`). */
export const CLEAR = 5;
/** Other starting levels, to show how much of the result rests on that choice (see the start in evidence.md). */
const OTHER_STARTS: { name: string; start?: Record<PlaceKey, Levels> }[] = [
  { name: 'As in the game' },
  { name: 'As measured, without equal income', start: { village: [49.5, 50.5, 50], bucharest: [50.5, 50, 50] } },
  { name: 'Without closer neighbours in the village', start: { village: [50, 50, 50], bucharest: [50, 50, 50] } },
];

/** `badly` / `well`: % of lives in which the three effects add up to less / more than 0. `betterThanOther`: % in which this answer beats
 * the other in the same life; ties count for neither. `clearlyBetter`: the same,
 * by at least CLEAR points in the mean of the three measures. `meanEffect`: the mean of the three measures. */
export type AnswerRow = { id: MomentId; place: PlaceKey; option: Answer; meanEffect: number; badly: number; well: number; betterThanOther: number; clearlyBetter: number };
export type TwoLivesReport = {
  lives: number;
  villageBetter: number;
  bucharestBetter: number;
  /** % of lives in which the two places end up less than one point apart on average. */
  underOnePoint: number;
  meanAverage: Record<PlaceKey, number>;
  bySetting: { born: Answer; now: Answer; villageBetter: number; bucharestBetter: number; meanAverage: Record<PlaceKey, number> }[];
  answers: AnswerRow[];
  /** The same comparison of the places from other starting levels. */
  otherStarts: (Pick<TwoLivesReport, 'villageBetter' | 'bucharestBetter' | 'meanAverage'> & { name: string })[];
  lookAgain: string[];
};

const PLACE_NAMES: Record<PlaceKey, string> = { village: 'the village', bucharest: 'Bucharest' };
const ANSWERS = [0, 1] as const;
const total = (levels: Levels) => levels[0] + levels[1] + levels[2];
const percent = (count: number, of: number) => Math.round((1000 * count) / of) / 10;

const seedsOf = (count: number) => Array.from({ length: count }, (_, i) => `report-${i}`);

/** An answer's outcome depends on nothing but its own luck, so the seeds are enough: no need to play whole lives. */
export function measureAnswers(data: TwoLivesData, seeds = seedsOf(DRAWS_PER_ANSWER)): AnswerRow[] {
  return data.moments.flatMap((moment) =>
    PLACES.flatMap((place) =>
      ANSWERS.map((option) => {
        const sums = (answer: Answer) => seeds.map((seed): number => total(outcomeOf(moment, answer, place, seed).effects));
        const mine = sums(option);
        const other = sums(option === 0 ? 1 : 0);
        const share = (test: (sum: number, i: number) => boolean) => percent(mine.filter(test).length, seeds.length);
        return {
          id: moment.id, place, option,
          meanEffect: mine.reduce((a, b) => a + b, 0) / seeds.length / 3,
          badly: share((s) => s < 0), well: share((s) => s > 0), betterThanOther: share((s, i) => s > other[i]), clearlyBetter: share((s, i) => s - other[i] >= CLEAR * 3),
        };
      }),
    ),
  );
}

function playAll(data: TwoLivesData, livesPerCombination: number) {
  const seeds = seedsOf(livesPerCombination);
  const settings = MOMENTS.flatMap(([, , kind], i) => (kind === 'setting' ? [i] : []));
  const empty = () => ({ lives: 0, village: 0, bucharest: 0, close: 0, sum: { village: 0, bucharest: 0 } });
  const groups = new Map<string, ReturnType<typeof empty>>();
  for (let combination = 0; combination < 2 ** MOMENTS.length; combination++) {
    const answers = MOMENTS.map((_, i) => ((combination >> i) & 1) as Answer);
    const key = settings.map((i) => answers[i]).join('');
    const group = groups.get(key) ?? empty();
    groups.set(key, group);
    for (const seed of seeds) {
      const life = playLife(data, answers, seed);
      const [village, bucharest] = PLACES.map((place) => lifeAverage(lifeLine(data, life, place)));
      const gap = village - bucharest;
      group.lives++;
      if (gap > 1e-9) group.village++;
      if (gap < -1e-9) group.bucharest++;
      if (Math.abs(gap) < 1) group.close++;
      group.sum.village += village;
      group.sum.bucharest += bucharest;
    }
  }
  const all = [...groups.values()].reduce((a, g) => ({
    lives: a.lives + g.lives, village: a.village + g.village, bucharest: a.bucharest + g.bucharest, close: a.close + g.close,
    sum: { village: a.sum.village + g.sum.village, bucharest: a.sum.bucharest + g.sum.bucharest },
  }), empty());
  const averages = (g: ReturnType<typeof empty>) => ({ village: g.sum.village / g.lives, bucharest: g.sum.bucharest / g.lives });

  return {
    lives: all.lives,
    villageBetter: percent(all.village, all.lives),
    bucharestBetter: percent(all.bucharest, all.lives),
    underOnePoint: percent(all.close, all.lives),
    meanAverage: averages(all),
    bySetting: [...groups].map(([key, g]) => ({
      born: Number(key[0]) as Answer, now: Number(key[1]) as Answer,
      villageBetter: percent(g.village, g.lives), bucharestBetter: percent(g.bucharest, g.lives), meanAverage: averages(g),
    })),
  };
}

export function measureLives(data: TwoLivesData, livesPerCombination = LIVES_PER_COMBINATION): TwoLivesReport {
  const answers = measureAnswers(data);
  const main = playAll(data, livesPerCombination);
  const otherStarts = OTHER_STARTS.map(({ name, start }) => {
    if (!start) return { name, ...main };
    const moved = { ...data, start: { village: { ...data.start.village, levels: start.village }, bucharest: { ...data.start.bucharest, levels: start.bucharest } } };
    return { name, ...playAll(moved, Math.min(livesPerCombination, 100)) };
  }).map(({ name, villageBetter, bucharestBetter, meanAverage }) => ({ name, villageBetter, bucharestBetter, meanAverage }));
  const report = { ...main, answers, otherStarts };
  const lookAgain = [
    ...PLACES.filter((place) => report[`${place}Better`] > LOOK_AGAIN).map(
      (place) => `${PLACE_NAMES[place]} does better in ${report[`${place}Better`]}% of lives`),
    ...answers.filter((a) => a.betterThanOther > LOOK_AGAIN).map(
      (a) => `${a.id} answer ${a.option + 1} does better than the other in ${a.betterThanOther}% of lives in ${PLACE_NAMES[a.place]}`),
  ];
  return { ...report, lookAgain };
}

const points = (n: number) => n.toFixed(2).replace(/^-(?=0\.00$)/, '').replace('-', '−');

export function writeReport(r: TwoLivesReport, data: TwoLivesData): string {
  const row = (id: MomentId, option: Answer, place: PlaceKey) => r.answers.find((a) => a.id === id && a.option === option && a.place === place)!;
  const unsaid = PLACES.flatMap((place) => [
    `### In ${PLACE_NAMES[place]}`, '',
    '| Age | Answer | | Goes badly | Goes well |', '|---|---|---|---|---|',
    ...data.moments.filter((m) => m.kind === 'unsaid').flatMap((m) =>
      ANSWERS.map((i) => {
        const a = row(m.id, i, place);
        return `| ${m.age} | ${m.options[i].label} | ${m.says === i ? 'says it' : 'stays silent'} | ${a.badly}% | ${a.well}% |`;
      })), '',
  ]);
  const everyAnswer = data.moments.flatMap((m) =>
    ANSWERS.map((i) => {
      const [v, b] = PLACES.map((place) => row(m.id, i, place));
      return `| ${m.age} | ${m.options[i].label} | ${points(v.meanEffect)} | ${v.betterThanOther}% | ${v.clearlyBetter}% | ${points(b.meanEffect)} | ${b.betterThanOther}% | ${b.clearlyBetter}% |`;
    }));
  const label = (id: MomentId, option: Answer) => data.moments.find((m) => m.id === id)!.options[option].label;
  return [
    '# Two lives: the evidence report', '',
    `Written by \`npm run two-lives:report\`. It plays all ${2 ** MOMENTS.length} combinations of answers with the same ${r.lives / 2 ** MOMENTS.length} seeds of luck: ${r.lives.toLocaleString('en-GB')} pairs of lives.`,
    'Nothing here has a target. 50 is the average adult in Romania and 10 points is the usual distance between one person and that average.', '',
    '## Which place does better', '',
    '| | Village | Bucharest |', '|---|---|---|',
    `| Average level over a life | ${points(r.meanAverage.village)} | ${points(r.meanAverage.bucharest)} |`,
    `| Does better, share of lives | ${r.villageBetter}% | ${r.bucharestBetter}% |`, '',
    `In ${r.underOnePoint}% of lives the two places end up less than one point apart.`, '',
    '| At birth | At 40 | Village better | Bucharest better | Village average | Bucharest average |', '|---|---|---|---|---|---|',
    ...r.bySetting.map((s) => `| ${label('born', s.born)} | ${label('now', s.now)} | ${s.villageBetter}% | ${s.bucharestBetter}% | ${points(s.meanAverage.village)} | ${points(s.meanAverage.bucharest)} |`), '',
    '### What the result rests on', '',
    'The same lives from other starting levels.', '',
    '| Start | Village better | Bucharest better | Village average | Bucharest average |', '|---|---|---|---|---|',
    ...r.otherStarts.map((s) => `| ${s.name} | ${s.villageBetter}% | ${s.bucharestBetter}% | ${points(s.meanAverage.village)} | ${points(s.meanAverage.bucharest)} |`), '',
    '## The unsaid moments', '',
    '"Badly" and "well": the three effects of the outcome add up to less, or more, than 0.', '',
    ...unsaid,
    '## Every answer', '',
    `Over ${DRAWS_PER_ANSWER.toLocaleString('en-GB')} draws. Effect: the mean of the three measures at that moment, before it fades. "Better": how often this answer beats the other in the same life; ties count for neither. "Clearly": by at least ${CLEAR} points, about the least people notice.`, '',
    '| Age | Answer | Village: effect | Better | Clearly | Bucharest: effect | Better | Clearly |', '|---|---|---|---|---|---|---|---|', ...everyAnswer, '',
    '## Look again', '',
    `Where one side does better in more than ${LOOK_AGAIN}% of lives. What was checked is in \`evidence.md\`.`, '',
    ...(r.lookAgain.length > 0 ? r.lookAgain.map((l) => `- ${l}`) : ['Nothing.']), '',
  ].join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const read = <T,>({ path: file, schema }: { path: string; schema: { parse: (raw: unknown) => T } }): T =>
    schema.parse(JSON.parse(readFileSync(path.join('public/simulations/two-lives', file), 'utf8')));
  const data: TwoLivesData = { ...read(TWO_LIVES_FILES.life), sources: read(TWO_LIVES_FILES.sources), assumptions: read(TWO_LIVES_FILES.assumptions) };
  const report = measureLives(data);
  writeFileSync('docs/two-lives/report.md', writeReport(report, data));
  console.log(report.lookAgain.length > 0 ? `Look again:\n${report.lookAgain.join('\n')}` : 'Nothing to look at again.');
}

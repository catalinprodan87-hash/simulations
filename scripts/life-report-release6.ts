/*
 * The part of the balance report about release 6: what happens between people, what answers change, large decisions seen each way,
 * recessions and homes, how often a life is asked something, and how long it all takes. It only counts and writes down.
 */
import { LAST_YEAR, YEARS, type Year } from '../src/data/schema';
import { EDUCATIONS, type Education } from '../src/life/factors';
import { eachWay, hundred, isLarge } from '../src/life/engine';
import { optionsIn } from '../src/life/actions';
import { usualPrice } from '../src/life/homes';
import { momentOf } from '../src/life/moments';
import type { ActionId } from '../src/life/numbers';
import { shareIn } from '../src/life/odds';
import { suggest } from '../src/life/suggest';
import type { EachWay, LifeContext } from '../src/life/types';
import { pathOf, worldOf, type WorldPath } from '../src/life/worlds';
import { ASKED_KINDS, type AskedAll, type Answered } from './life-answers';
import { illRatio, type Cell, type Rate } from './life-measure';
import { ADULT_AGES, COUPLES, COUPLE_AGES, FIRST_YEARS, MOOD_AGES, PUPIL_AGES, type Memory } from './life-memory';
import { TYPICAL } from './life-people';
import { ACTIONS, EDUCATION_NAMES, at, euros, mean, middle, n0, n1, pct, pct1, table } from './life-report-words';

/* ---------- large decisions, each way ---------- */

export const EACH: readonly [family: string, action: ActionId][] = [
  ['Nurse of 38, two children, home loan', 'separate'],
  ['IT couple of 33, rents', 'child'],
  ['Driver of 41, one child, owns', 'abroad'],
];
/** Rows that differ by fewer lives are counted and not shown. */
const ROW_GAP = 5;
export const eachWays = (ctx: LifeContext): EachWay[] => EACH.map(([name, action]) => eachWay({ character: TYPICAL.find((t) => t.name === name)!.character, seed: 'each way' }, ctx, {}, 2026, action));

/* ---------- recessions ---------- */

export type Recessions = {
  /** Against the same world without the recession, k years after the year in which it began, in %: average of the worlds with one recession. */
  alone: { rents: number[]; homes: number[] };
  /** Against the year before it began, over every recession, whatever else comes. */
  before: { rents: number[]; homes: number[] };
  /** In each world the largest fall from any year to a later one: one in ten worlds, the middle one, nine in ten. */
  deepest: { rents: number[]; homes: number[] };
  single: number; all: number;
};
/** Years that are followed after a recession begins. */
const AFTER = 8;
export function recessionsOf(ctx: LifeContext, count: number): Recessions {
  const sums = () => Array.from({ length: AFTER }, () => ({ sum: 0, cases: 0 }));
  const [alone, before] = [{ rents: sums(), homes: sums() }, { rents: sums(), homes: sums() }];
  const deepest: Recessions['deepest'] = { rents: [], homes: [] };
  let [single, all] = [0, 0];
  const series = (path: WorldPath) => {
    const world = worldOf(ctx, path);
    return { rents: world.rent, homes: YEARS.map((y) => usualPrice({ ...ctx, world }, 'titan', y)) };
  };
  for (let k = 0; k < count; k++) {
    const path = pathOf(ctx, `world${k}`);
    const now = series(path);
    const began = path.recession.begins.flatMap((b, i) => (b ? [i] : []));
    const none = { ...path, recession: { begins: path.recession.begins.map(() => false), left: path.recession.left.map(() => 0) } };
    const without = began.length === 1 ? series(none) : undefined;
    all += began.length;
    single += +(without !== undefined);
    for (const what of ['rents', 'homes'] as const) {
      for (const j of began) for (let y = 0; y < AFTER && j + y < YEARS.length; y++) {
        const add = (to: { sum: number; cases: number }[], v: number) => void ((to[y].sum += v), to[y].cases++);
        add(before[what], 100 * (now[what][j + y] / now[what][j - 1] - 1));
        if (without) add(alone[what], 100 * (now[what][j + y] / without[what][j + y] - 1));
      }
      let [top, fall] = [0, 0];
      for (const v of now[what]) [top, fall] = [Math.max(top, v), Math.min(fall, 100 * (v / Math.max(top, v) - 1))];
      deepest[what].push(fall);
    }
  }
  const averages = (x: { sum: number; cases: number }[]) => x.map((s) => s.sum / s.cases);
  const ends = (list: number[]) => [0.9, 0.5, 0.1].map((p) => at(list, p));
  return { alone: { rents: averages(alone.rents), homes: averages(alone.homes) }, before: { rents: averages(before.rents), homes: averages(before.homes) }, deepest: { rents: ends(deepest.rents), homes: ends(deepest.homes) }, single, all };
}

/* ---------- time ---------- */

export type Speed = { name: string; hundred: number; suggest: number; actions: number; eachWay: number; large: ActionId | undefined };
const TIMED = ['Student of 20, with parents', 'IT couple of 33, rents', 'Nurse of 38, two children, home loan', 'Lone mother of 36, shop work, rents', 'Retired couple of 69, own'];
/** Milliseconds of work of the processor, the middle of three tries after a first one that does not count. Each try has luck of its own, so nothing is kept from the one before. */
export function speedOf(ctx: LifeContext): Speed[] {
  const time = (of: (k: number) => unknown) => {
    const took = Array.from({ length: 4 }, (_, k) => {
      const from = process.cpuUsage();
      of(k);
      return process.cpuUsage(from).user / 1000;
    });
    return middle(took.slice(1));
  };
  return TIMED.map((name) => {
    const { character } = TYPICAL.find((t) => t.name === name)!;
    const life = (k: number) => ({ character, seed: `speed${k}` });
    const possible = optionsIn(life(1), ctx, {}, 2026 as Year).filter((o) => o.possible).map((o) => o.id);
    const large = possible.find((id) => isLarge(id));
    // Another savings amount each time: the lives go by the same luck for the same person.
    return {
      name, large, actions: possible.length, hundred: time((k) => hundred({ ...character, savings: character.savings + k }, ctx)),
      suggest: time((k) => suggest(life(k), ctx, {}, 2026)), eachWay: large ? time((k) => eachWay(life(k + 50), ctx, {}, 2026, large)) : NaN,
    };
  });
}

/* ---------- the text ---------- */

/** What each set of worlds gives. */
export type Of6 = { name: string; memory: Memory };
export type Only6 = { each: EachWay[]; recessions: Recessions; answers: Answered[]; asked: AskedAll; speed: Speed[] };

const plus = (rates: readonly Rate[]): Rate => rates.reduce((a, b) => ({ cases: a.cases + b.cases, expected: a.expected + b.expected, hits: a.hits + b.hits }), { cases: 0, expected: 0, hits: 0 });
const got = (r: Rate) => (r.cases === 0 ? NaN : (100 * r.hits) / r.cases);
const meant = (r: Rate) => (r.cases === 0 ? NaN : (100 * r.expected) / r.cases);
const pct2 = (v: number) => (Number.isFinite(v) ? `${v.toFixed(2)}%` : '–');
/** How many times the published value. */
const against = (game: number, known: number) => (known > 0 && Number.isFinite(game) ? `${(game / known).toFixed(2)} times` : '–');
const byHome = (by: Record<Education, Rate>, shares: readonly number[]) => EDUCATIONS.reduce((sum, e, k) => sum + shares[k] * got(by[e]), 0);

const COUPLE_NAMES: Record<(typeof COUPLES)[number], string> = {
  all: 'All couples', close: 'Get on well', tense: 'Often argue', break: 'Speak of separating', married: 'Married', unmarried: 'Not married', baby: 'With a child under three', noBaby: 'Without one',
};
/** Worked out from the 2,117 divorces of Bucharest in 2024 (`separation.under40`, `separation.over40`). */
const DIVORCES = ['0.94%', '0.48%'];
/** Weddings of 2024 that are taken to be of Bucharest-Ilfov, and its people of 18 and over on 1 January 2025 (life-people.ts). */
const MARRIED_2024 = (1000 * 2 * 11_600) / 1_880_000;
/** In % of the children of each schooling of the parents: Romania, people of 25 to 34 (`eurostat-parents-education-2021`). */
const ROMANIA = { left: { high: '1.3%', middle: '4.6%', low: '50%' }, degree: { high: '85%', middle: '26%', low: '4%' } } as const;
const HAPPY = { high: '10.2% in 2018, 4.2% in 2022', middle: '13.2%; 10.5%', low: '18.9%; 21.3%' } as const;
const DEPRIVED = { high: '4.6%', middle: '22.5%', low: '56.9%' } as const;

/** Rows with a figure for each set of worlds: the page "How this works" shows some of them (src/ui/lifeCompared.ts). */
const compared = (all: readonly Of6[], ctx: LifeContext) => {
  const each = (show: (m: Memory) => string) => all.map(({ memory }) => show(memory));
  return table(['', ...all.map((a) => a.name), 'Known'], [
    ['Couples under 40 who separate, a year', ...each((m) => pct1(got(m.apart.all['under 40']))), `${ctx.numbers['separation.under40'].mid}%, worked out from the divorces of Bucharest in 2024`],
    ['Unmarried couples under 35 who marry, a year', ...each((m) => pct(got(m.weddings['under 35']))), `about ${ctx.numbers['moment.wedUnder35'].mid}%, worked out from the weddings of 2024`],
    ['Children who leave school without finishing it', ...each((m) => pct1(got(plus(Object.values(m.left))))), '7.9% in 2025, 6.6% in 2024 in Bucharest-Ilfov, 4.6% in all cities in 2025 (people of 18 to 24)'],
    ['Children who leave school so, no parent with more than ten classes', ...each((m) => pct(got(m.left.low))), '50% in all Romania (people of 25 to 34)'],
    ['Young people of 15 to 19 who have a first child, per 1,000 a year', ...each((m) => n1(10 * got(m.births))), `${n1(10 * ctx.numbers['moment.teenParent'].mid)}, worked out from 8.3 births per 1,000 girls in Bucharest in 2024`],
    ['People of 30 to 64 who feel low on most days', ...each((m) => pct1(got(m.low30to64))), `${pct1(meant(all[0].memory.low30to64))} are rarely or never happy: Romania, 2018 and 2022, with the schooling of the city`],
    ['People of 25 to 59 with hardly any money beyond the basics', ...each((m) => pct(got(m.littleAll))), '21% cannot spend a little on themselves each week (all Romania, 2025)'],
  ]);
};

function couplesText(m: Memory, ctx: LifeContext): string {
  const ratio = (a: 'unmarried' | 'baby', b: 'married' | 'noBaby') => illRatio(COUPLE_AGES.map((age, k): Cell => ({ age: k, ill: m.apart[a][age], well: m.apart[b][age] })));
  const others = plus([m.within3.close, m.within3.break]);
  const perThousand = 10 * got(m.marry);
  const share = (name: string, r: Rate, from: string) => [name, pct1(got(r)), pct1(meant(r)), against(got(r), meant(r)), n0(r.cases), from];
  return `### Couples

**Separations,** of 100 couples a year, by the average age of the two. "Chance" is the game's own chance of these couples, which wavers less than what happened.

${table(['Couples', ...COUPLE_AGES.flatMap((a) => [`${a}: happened`, 'chance', 'published']), 'Years counted'], COUPLES.map((k) => [
    COUPLE_NAMES[k],
    ...COUPLE_AGES.flatMap((a, n) => [pct2(got(m.apart[k][a])), pct2(meant(m.apart[k][a])), k === 'all' ? `${ctx.numbers[n === 0 ? 'separation.under40' : 'separation.over40'].mid}% *` : k === 'married' ? `${DIVORCES[n]} divorce *` : 'not published']),
    n0(COUPLE_AGES.reduce((a, age) => a + m.apart[k][age].cases, 0)),
  ]))}

\\* Worked out from 2,117 divorces in Bucharest in 2024 (\`ins-divorce-bucharest-2024\`), set against its married couples in the census, and a judgement for the unmarried ones. The game's rates were set from them, so they are no separate check.

**One kind of couple against another,** how many times as often they part:

${table(['', 'Game', 'Known', 'The line between them'], [
    ['Often argue, against all others, within three years', `${(got(m.within3.tense) / got(others)).toFixed(1)} times`, '4.2 times as it stands, 2.4 net of schooling, work and strain: the most dissatisfied tenth of women, Norway (`rosand-dissolution-2014`)', 'The number put in is near the net one, because the game counts work, debts and illness apart. Arguing often is not the same as being dissatisfied.'],
    ['Speak of separating, against those who get on well, within three years', `${(got(m.within3.break) / got(m.within3.close)).toFixed(1)} times`, '9 times: high against low on a scale of thoughts and talk of divorce, United States 1980 to 1983 (`booth-instability-1985`)', 'The same measure only in part: in the game such talk ends within a year for nearly half of them.'],
    ['Not married, against married, of the same age, in a year', `${ratio('unmarried', 'married').toFixed(1)} times`, '6 times in 29 countries without the years together (`gonalons-pons-gangl-2021`); 2.0 to 5.1 times among parents in six (`musick-michelmore-2018`); 1.5 to 5 times in 16 (`liefbroer-unions-2006`)', 'In the range of the last two, under the first.'],
    ['With a child under three, against without, of the same age, in a year', `${ratio('baby', 'noBaby').toFixed(1)} times`, 'not found', 'A small child moves only how often a couple begins to argue, 1.3 times (`odds.argue.baby.yes`), and is not among what moves separating itself.'],
  ], true)}

**How couples are,** 2027 to ${LAST_YEAR}:

${table(['Of 100 couples', 'Game', 'Published or put in', 'Game against it', 'Years counted', 'Where it comes from'], [
    share('Often argue', m.couples.tense, 'judgement between 6% and 18% in the United Kingdom (`relate-argue-2017`, `relate-distress-2016`); no Romanian figure'),
    share('Speak of separating', m.couples.break, 'judgement from a US study (`hawkins-ideation-2017`); no Romanian figure'),
    share('One of them sees someone else', m.couples.outside, 'US surveys (`labrecque-whisman-2017`, `whisman-infidelity-2007`); no Romanian figure'),
    ...ADULT_AGES.map((a, k) => share(`Unmarried, ${a}`, m.unmarried[a], `census 2011, Bucharest: ${['21.4%', '7.3%', '3.5%'][k]}, raised as the separation rates are (\`eurostat-census-couples-bucharest-2011\`)`)),
  ])}

**Weddings:**

${table(['', 'Game', 'Published or put in', 'Game against it', 'Cases', 'Where it comes from'], [
    ...ADULT_AGES.map((a) => share(`Of 100 unmarried couples a year, ${a}`, m.weddings[a], 'weddings of 2024 by age, a quarter less for those who had not lived together (`eurostat-first-marriages-ro`)')),
    share('Of 100 new couples, marry as they move in', m.weddings.atOnce, 'worked out (`hoem-first-unions-2009`)'),
    [`People who marry, per 1,000 adults a year, 2027 to ${2026 + FIRST_YEARS}`, n1(perThousand), n1(MARRIED_2024), against(perThousand, MARRIED_2024), n0(m.marry.cases), 'about 11,600 weddings of 101,442 in Romania in 2024 are taken to be here, 1.88 million adults'],
  ])}`;
}

function childrenText(m: Memory, ctx: LifeContext): string {
  const city = shareIn(ctx.numbers, 'education', { age: 45 });
  const by = (e: Education) => EDUCATION_NAMES[e].toLowerCase();
  const kids = (r: Record<Education, Rate>) => plus(EDUCATIONS.map((e) => r[e]));
  const school = (e: Education, l: 'badly' | 'middling') => m.school[e][l];
  const all = EDUCATIONS.map((e) => school(e, 'badly').cases);
  const bullied = plus(Object.values(m.bullied));
  const row = (name: string, r: Rate, known: number, text: string, from: string) => [name, pct1(got(r)), text, against(got(r), known), n0(r.cases), from];
  const put = (name: string, r: Rate, from: string) => row(name, r, meant(r), pct1(meant(r)), from);
  const homes = (shares: readonly number[]) => shares.map((v) => pct(100 * v)).join(' / ');
  return `### Children

Schooling of the parents is the higher of two. Of the years of the children played, ${homes(all.map((v) => v / mean(all) / 3))} have a parent with a degree / with high school or a trade / with at most ten classes; of single people of 35 to 54 in the city it is ${homes(city)}. A couple counts with the higher of the two, so fewer homes than people have little schooling.

${table(['', 'Game', 'Published or put in', 'Game against it', 'Cases', 'Where it comes from'], [
    ...EDUCATIONS.map((e) => put(`Does badly at school, parents with ${by(e)}`, school(e, 'badly'), 'results of the exam after eight classes, 2026, spread over schooling by a judgement (`en8-bucharest-2026`, `salvati-exam-2026`)')),
    ...EDUCATIONS.map((e) => put(`Does so-so, parents with ${by(e)}`, school(e, 'middling'), 'the same')),
    row('Leaves school without finishing it, all', kids(m.left), 7.25, '7.9% in 2025, 6.6% in 2024', 'people of 18 to 24, Bucharest-Ilfov (`eurostat-early-leavers-bucharest-2025`); 4.6% in all cities of Romania in 2025 (`eurostat-early-leavers-cities-2025`)'),
    ['the same, if the parents had the schooling of single people of 35 to 54 in the city', pct1(byHome(m.left, city)), 'the same', against(byHome(m.left, city), 7.25), '', 'the three rows below, weighted'],
    ...EDUCATIONS.map((e) => row(`the same, parents with ${by(e)}`, m.left[e], parseFloat(ROMANIA.left[e]), ROMANIA.left[e], 'people of 25 to 34 in all Romania with at most ten classes, villages too (`eurostat-parents-education-2021`)')),
    put('Goes on to study at 19, all', kids(m.studies), 'own estimate for Bucharest (`grown.study`)'),
    ...EDUCATIONS.map((e) => [`the same, parents with ${by(e)}`, pct1(got(m.studies[e])), `${ROMANIA.degree[e]} have a degree`, 'another measure', n0(m.studies[e].cases), 'people of 25 to 34 in all Romania (`eurostat-parents-education-2021`); in the game other studies count too']),
    [`Has a first child at 15 to 19, per 1,000 a year, 2027 to ${2026 + FIRST_YEARS}, girls and boys`, n1(10 * got(m.births)), n1(10 * meant(m.births)), against(got(m.births), meant(m.births)), n0(m.births.cases), '8.3 births per 1,000 girls in Bucharest in 2024, 9.7 in 2023; 74.5% are first children; boys a quarter as often, a judgement (`eurostat-births-bucharest-2024`)'],
    ...EDUCATIONS.map((e) => [`the same, parents with ${by(e)}`, n1(10 * got(m.birthsBy[e])), 'not found', '–', n0(m.birthsBy[e].cases), '']),
    ...PUPIL_AGES.map((a) => put(`Is bullied, ${a}`, m.bullied[a], a === '11 to 15' ? '12% at 11, 13 and 15, two or three times a month or more, Romania 2022 (`hbsc-bullying-romania-2022`); 21% by a wider question at 15 in 2025 (`pisa-2025-romania`)' : 'the share at 11 to 15, used at all ages')),
    put('Is bullied, all', bullied, 'the same'),
    put('Often skips school, 12 to 18', m.skips, 'judgement; 33% of pupils of 15 skipped a whole day in two weeks (`pisa-2025-romania`)'),
  ])}`;
}

function moodText(m: Memory): string {
  const by = (e: Education) => EDUCATION_NAMES[e];
  return `### Low mood and money for more than the basics

**Feel low on most days,** of 100, 2027 to ${LAST_YEAR}. Game / put in, by age and schooling. Known for Romania, the closest question: rarely or never happy in the last four weeks, 30 to 64 (\`eurostat-happy-ro-2022\`).

${table(['Schooling', ...ADULT_AGES, 'Known, 30 to 64'], EDUCATIONS.map((e) => [by(e), ...ADULT_AGES.map((a) => `${n1(got(m.low[a][e]))} / ${n1(meant(m.low[a][e]))}`), HAPPY[e]]))}

By finer ages, beside the same table for people of the same schooling (the average of 2018 and 2022):

${table(['Age', 'Game', 'Known, same schooling', 'Game against it', 'Years counted'], [
    ...MOOD_AGES.map((a) => [a, m.lowByAge[a]] as const), ['30 to 64', m.low30to64] as const,
  ].map(([a, r]) => [a, pct1(got(r)), pct1(meant(r)), against(got(r), meant(r)), n0(r.cases)]))}

${table(['Schooling', 'Hardly any money beyond the basics: feel low', 'More than that: feel low', 'Times', 'Years counted'], EDUCATIONS.map((e) => {
    const [little, enough] = [m.lowBySpare.little[e], m.lowBySpare.enough[e]];
    return [by(e), pct1(got(little)), pct1(got(enough)), `${(got(little) / got(enough)).toFixed(1)}`, `${n0(little.cases)} / ${n0(enough.cases)}`];
  }))}

Known: in Britain money trouble made a common mental disorder begin 1.57 times as often a year later, much else counted (\`weich-lewis-1998\`); how many more feel low among people without money was not found for Romania. In the game the same people are more often out of work, ill or in debt too, and a large plan for saving counts like little money.

**Hardly any money beyond the basics:** under \`spare.line\` a month for each adult, people of 25 to 59 who do not study.

${table(['Schooling', 'Game', 'Put in, Bucharest', 'Game against it', 'Years counted', 'Known, all Romania: lacked several things most people take for granted, 2023 to 2025'], [
    ...EDUCATIONS.map((e) => [by(e), pct1(got(m.little[e])), pct1(meant(m.little[e])), against(got(m.little[e]), meant(m.little[e])), n0(m.little[e].cases), `${DEPRIVED[e]} (\`eurostat-deprivation-education-ro\`)`]),
    ['All', pct1(got(m.littleAll)), pct1(meant(m.littleAll)), against(got(m.littleAll), meant(m.littleAll)), n0(m.littleAll.cases), '20.6% of everybody could not spend a little on themselves each week, 2025 (`eurostat-pocket-money-ro`)'],
  ])}`;
}

/** How far apart two counts of so many lives come to lie by luck alone, in 19 of 20 cases. */
export const byLuck = (count: number, lives: number) => 2 * Math.sqrt(2 * lives * (count / lives) * (1 - count / lives));
/** What can be said of the difference between an answer and "let it be". `differ`: the lives in which it came out otherwise, with the same luck. */
export function verdictOf(count: number, base: number, differ: number, lives: number): 'seen' | 'small' | 'none' {
  const gap = Math.abs(count - base);
  return gap > byLuck(base, lives) ? 'seen' : gap > 2 * Math.sqrt(differ) ? 'small' : 'none';
}

function answersText(answers: readonly Answered[]): string {
  const one = (a: Answered) => {
    const { asks } = momentOf(a.moment);
    const title = (arm: Answered['arms'][number]) => (arm === 'none' ? 'No answer' : asks!.answers.find((x) => x.id === arm)!.title);
    const base = a.arms.indexOf('letBe');
    const said = a.rows.map(({ text, counts, differ }) => {
      const words = a.arms.flatMap((arm, k) => {
        if (k === base || arm === 'none') return [];
        const v = verdictOf(counts[k], counts[base], differ[k], a.lives);
        return v === 'none' ? [] : [`${title(arm)}: ${counts[k] > counts[base] ? '+' : ''}${counts[k] - counts[base]}${v === 'small' ? ' (less than luck)' : ''}`];
      });
      return [text, ...counts.map((c) => n0(c)), `±${n0(byLuck(counts[base], a.lives))}`, words.join('; ') || 'no difference to be seen'];
    });
    const saved = ['Savings in 2040, the middle', ...a.saved.map(euros), '', ''];
    return `**${a.family}.** ${momentOf(a.moment).says.replaceAll('{child}', 'the child').replaceAll('{partner}', 'the partner').replace(/^./, (c) => c.toUpperCase())}

${table(['Of 1,000 lives', ...a.arms.map(title), 'Luck alone', `Against "${title('letBe')}"`], [...said, saved])}`;
  };
  return `### What answers change

The same ${n0(answers[0].lives)} lives with each answer and the same luck: ${answers[0].situations} lives of this family in which the question comes up by 2031, and from that year on ${n0(answers[0].lives / answers[0].situations)} ways each can go to ${LAST_YEAR}. "No answer" is what people do, as often as they do it. "Luck alone" is how far two sets of 1,000 lives with other luck lie apart in 19 of 20 cases, without any answer. Because the luck is the same here, a smaller difference shows too: it comes from the answer, but nobody would notice it among so many lives with luck of their own. Separating as an answer is counted below, each way.

${answers.map(one).join('\n\n')}`;
}

function eachText(all: readonly EachWay[]): string {
  const one = (e: EachWay, k: number) => {
    const rows = e.rows.filter((r) => Math.abs(r.with - r.without) >= ROW_GAP);
    return `**${EACH[k][0]}: ${ACTIONS[e.action].toLowerCase()}** in 2026, ${e.lives} lives that reach ${LAST_YEAR} both ways

${table(['', 'With it', 'Without it', 'Of'], [
      [`Left a month in ${LAST_YEAR}, the middle`, ...e.middle.left.map(euros), ''],
      [`Savings and home in ${LAST_YEAR}, the middle`, ...e.middle.owned.map(euros), ''],
      ...rows.map((r) => [r.text, n0(r.with), n0(r.without), n0(r.of)]),
    ])}

Another ${e.rows.length - rows.length} rows differ by fewer than ${ROW_GAP} lives.`;
  };
  return `### 100 lives each way

What the app shows before a large decision, for three typical families, as an example. The same 100 lives with it and without it, in drawn worlds. In 100 lives luck alone moves a count by up to 14 where the luck is not the same; here it is. Trying for a child works in part of the lives only, and both ways a child can come later.

${all.map(one).join('\n\n')}`;
}

function recessionsText(r: Recessions, ctx: LifeContext, worlds: number): string {
  const fall = (v: number) => pct1(Math.abs(v));
  const lowest = (list: readonly number[]) => {
    const least = Math.min(...list);
    if (least >= 0) return 'never lower on average';
    const k = list.indexOf(least);
    return `${fall(least)}, ${k === 0 ? 'in its first year' : `${k} years later`}`;
  };
  const range = (v: readonly number[]) => v.map(fall).join(' / ');
  return `### Recessions, rents and homes

${n0(worlds)} drawn worlds, ${n0(r.all)} recessions, ${n0(r.single)} worlds with exactly one. Prices are those of a two-room flat in Titan, without inflation.

${table(['How far down', 'Rents, game', 'Rents, real', 'Homes, game', 'Homes, real'], [
    ['At the lowest, against the same world without the recession', lowest(r.alone.rents), `${ctx.numbers['world.recessionRents'].mid}% put in; 6.1%, three years later (81 recessions, EU and United Kingdom)`, lowest(r.alone.homes), `${ctx.numbers['world.recessionHomes'].mid}% put in; 18.9%, four years later (77 recessions)`],
    ['At the lowest, against the year before it', lowest(r.before.rents), '3.4% at most', lowest(r.before.homes), '7.0% at most'],
    ['The largest fall from any year to a later one: nine in ten worlds have more than / half / one in ten', range(r.deepest.rents), 'Romania after 2009: about 10 to 15%', range(r.deepest.homes), 'Romania, 2008 to 2013: 53%'],
  ], true)}

Real: \`eurostat-rents-hicp-2025\`, \`eurostat-house-prices-deflated-2026\`. The game's numbers were set from them.`;
}

function askedText(a: AskedAll): string {
  const per = (v: number, y: number) => (y > 0 ? (v / y).toFixed(2) : '–');
  const ends = (list: readonly number[]) => [0.1, 0.5, 0.9].map((p) => n0(at(list, p))).join(' / ');
  return `### How often a life is asked something

${n0(a.lives)} lives of the reader's own kind, in drawn worlds, in which nothing is chosen or answered, 2027 to 2039: the last year asks nothing. Put in: two questions a year at most; the most in any year here is ${a.most}.

${table(['', 'Questions a year', 'Moments a year', 'Years with no question', 'with one', 'with two', 'Years with no moment', 'Years without any news', 'Years counted'], ASKED_KINDS.map(([name], k) => {
    const of = a.kinds[k];
    return [name, per(of.questions, of.years), per(of.moments, of.years), ...[...of.by, of.noMoment, of.quiet].map((v) => pct((100 * v) / of.years)), n0(of.years)];
  }))}

In the thirteen years one life in ten is asked ${ends(a.perLife)} questions or fewer / half / nine in ten; ${pct((100 * a.perLife.filter((v) => v === 0).length) / a.lives)} of lives are never asked anything. The longest stretch of years without a question: ${ends(a.longest)}. Another ${n0(a.kinds[0].dropped)} moments that could have asked something came in years that already had their questions, ${per(a.kinds[0].dropped, a.kinds[0].questions)} for each question asked.`;
}

const speedText = (all: readonly Speed[]) => `### Time

Milliseconds of work of the processor on the machine that made this report, other work going on, so these change from one report to the next. A phone is slower. All suggestions: every change that is possible, each over 100 lives.

${table(['', '100 lives', 'All suggestions', 'Changes tried', '100 lives each way', 'For'], all.map((s) => [s.name, n0(s.hundred), n0(s.suggest), n0(s.actions), n0(s.eachWay), s.large ? ACTIONS[s.large] : '–']))}`;

/** `all`: the drawn worlds first. `lives`: of each person, and of those with a child who grows up in them. */
export function release6Text(all: readonly Of6[], only: Only6, ctx: LifeContext, { people, lives, more, worlds }: { people: number; lives: number; more: number; worlds: number }): string {
  const [{ memory }] = all;
  return `## Release 6: you, your partner, your child

${n0(people)} people who resemble the city, ${lives} lives each, making ordinary decisions; those with a child of 5 to 14 in 2026 live ${more} lives, of which only the children are counted beyond the first ${lives}, because there are few. Drawn worlds where no other is named. "Game against it" is the game's figure divided by the published or put in one. Most figures of this part were put in from studies of other countries or are judgements, so a match says that the game keeps its own numbers and not that they are right for Bucharest.

${compared(all, ctx)}

${couplesText(memory, ctx)}

${childrenText(memory, ctx)}

${moodText(memory)}

${answersText(only.answers)}

${eachText(only.each)}

${recessionsText(only.recessions, ctx, worlds)}

${askedText(only.asked)}

${speedText(only.speed)}`;
}

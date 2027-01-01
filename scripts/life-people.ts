/*
 * The people the balance report plays: 300 who together resemble the adults of Bucharest and Ilfov, and 12 typical ones.
 *
 * Shares come from Eurostat where they were easy to find (named below); the rest is marked "own estimate". Nobody is picked by
 * hand: each trait is spread evenly over the 300 (one person for each 300th of the scale, in a fixed mixed order), so
 * the same people come out every time and small groups are neither missing nor doubled by chance.
 */
import { deathChance, illShare } from '../src/life/engine/chances';
import { drawStart, illChance } from '../src/ui/life/drawStart';
import { randomCharacter } from '../src/ui/life/randomCharacter';
import { newRun, type Run } from '../src/life/engine/state';
import { luck, quantile } from '../src/life/luck';
import { PLACE_IDS, SECTOR_PEOPLE, type PlaceId } from '../src/life/numbers';
import { MATTERS, WORK_KINDS, type Character, type Gender, type LifeContext, type LifeNumbers, type Matter, type Tenure, type WorkKind } from '../src/life/types';

type Sex = 'man' | 'woman';

/** People on 1 January 2025, Bucharest-Ilfov, by five-year age group from 15-19 to 85 and over (demo_r_pjangroup). */
const PEOPLE: Record<Sex, number[]> = {
  man: [61390, 51547, 62421, 75281, 104055, 95501, 98331, 74188, 74973, 45231, 54193, 46451, 27515, 14273, 12959],
  woman: [57687, 49575, 67518, 81217, 108748, 96783, 101758, 82264, 87802, 59142, 80679, 71936, 46716, 28913, 32592],
};
/** Living with a partner, % by the same groups, 2021 census, Bucharest-Ilfov (cens_21fe_r2). */
const PARTNER: Record<Sex, number[]> = {
  man: [2, 12, 35, 52, 60, 65, 67, 69, 72, 74, 74, 73, 68, 61, 45],
  woman: [3, 21, 46, 57, 61, 62, 62, 61, 59, 54, 47, 38, 27, 17, 8],
};
/** Living with at least one parent, %, same source. */
const WITH_PARENTS: Record<Sex, number[]> = {
  man: [82, 55, 27, 17, 12, 9, 7, 5, 3, 2, 1, 0, 0, 0, 0],
  woman: [80, 44, 17, 9, 6, 5, 5, 4, 3, 2, 1, 0, 0, 0, 0],
};
/** Living with a child but without a partner, %, same source. Their children can be grown up. */
const LONE_PARENTS: Record<Sex, number[]> = {
  man: [0.2, 1.0, 2.0, 3.6, 5.0, 6.0, 5.9, 4.8, 3.8, 3.0, 2.9, 2.8, 3.2, 3.8, 5.2],
  woman: [1.4, 3.7, 6.5, 11.5, 15.1, 17.2, 16.1, 12.6, 10.4, 9.5, 9.8, 10.7, 12.0, 12.9, 14.0],
};
/** With a job, % in 2025, Bucharest-Ilfov (lfst_r_lfe2emprt), 25-34, 35-44, 45-54, 55-64. Below 25: own split of the 21% at 15-24. */
const EMPLOYED: Record<Sex, number[]> = {
  man: [12, 42, 91.5, 91.5, 93.7, 93.7, 92.7, 92.7, 85, 55, 0, 0, 0, 0, 0],
  woman: [8, 30, 80.2, 80.2, 86, 86, 88.9, 88.9, 80, 33, 0, 0, 0, 0, 0],
};
/** Out of work and looking, for each 100 with a job: 3 in the app's data for 2026, and more under 25. */
const LOOKING = [10, 8, 3.1, 3.1, 3.1, 3.1, 3.1, 3.1, 3.1, 3.1, 0, 0, 0, 0, 0];
/** Share of jobs by kind of work, % (assumption a-life-pay-bucharest). */
export const JOBS: Record<WorkKind, number> = { office: 22, tech: 12, trades: 15, transport: 7, care: 6, education: 5, services: 26, public: 7 };
/**
 * Of people who do not live with their parents, % who rent: households in Bucharest are 85% owners in the 2021 census (cens_21hhct_r3),
 * spread by age as the share of people who do not own is spread in Romania (ilc_lvps05).
 */
const RENTS = [80, 70, 45, 40, 24, 18, 13, 10, 7, 6, 5, 5, 5, 5, 5];
/** Of owners, % who still pay a loan. Own estimate: about 550,000 loans in the country (bnr-mortgage-holders-2024), more in the capital. */
const LOANS = [0, 20, 35, 40, 35, 28, 18, 12, 6, 2, 0, 0, 0, 0, 0];
/** Net old-age pension in Bucharest: 3,582 lei before 4% deductions in the third quarter of 2026, at 5.22 lei per euro. The spread is an own estimate. */
const PENSION = { low: 390, mid: 640, high: 1050 };
/** Months the household could live on savings: a survey of 2026 has 25% without any, 23% under one, 22% one to three, one in seven over six. */
const SAVED: readonly [share: number, months: number][] = [[25, 0], [48, 1], [70, 3], [86, 6], [96, 24], [100, 120]];
/** Women's age at a birth: 29 on average today (eurostat-mother-age-ro), men about three years more. Children per person: own estimate, about 1.3. */
const CHILDREN: readonly [share: number, count: number][] = [[22, 0], [65, 1], [93, 2], [100, 3]];

/**
 * Own estimates, as standard deviations in years around the averages of the app's numbers. Couples: with 4.5 the woman is older in about
 * one in five, as in a Croatian study of marriages (hrcak.srce.hr/file/44065, read in a search extract). Mothers: births mostly from 18 to 36.
 */
const SPREAD = { couple: 4.5, mother: 5.5 };
/**
 * Own estimate: over the years in which today's parents have lived, people in Romania died about 1.3 times as often at each age as the
 * app's numbers say for the years to come. Check: of Americans of 45 to 49, 26% had lost their mother and 45% their father in 2014, and
 * of those of 60 to 64, 70% and 87% (Census Bureau, SIPP, read in a search extract). No figure for Romania was found.
 */
const PAST_DEATHS = 1.3;

/** Share of parents of this age today who are living, of those who lived when their child was born. */
export function livingShare(run: Run, who: 'mother' | 'father', childAge: number, age: number): number {
  let living = 1;
  for (let a = age - childAge; a < age; a++) living *= 1 - Math.min(1, PAST_DEATHS * deathChance(run, who === 'mother' ? 'woman' : 'man', a));
  return living;
}

const band = (age: number) => Math.min(14, Math.floor((age - 15) / 5));
const pick = <T,>(u: number, table: readonly (readonly [number, T])[]): T => table.find(([to]) => 100 * u < to)?.[1] ?? table[table.length - 1][1];

/** Pay at this age compared with the average of the kind of work, from the model's own numbers for starting pay and experience. */
export function payAtAge(numbers: LifeNumbers, age: number): number {
  const by = (id: 'pay.growthUnder30' | 'pay.growth30to44' | 'pay.growth45plus', years: number) => (1 + numbers[id].mid / 100) ** Math.max(0, years);
  return (
    (1 + numbers['pay.starter'].mid / 100) *
    by('pay.growthUnder30', Math.min(age, 30) - 23) * by('pay.growth30to44', Math.min(age, 45) - 30) * by('pay.growth45plus', age - 45)
  );
}

const roundTo = (v: number, step: number) => Math.round(v / step) * step;

/** Adults without a job who neither look for one, nor study, nor are retired: the questions of the app have no answer for them, so they are left out. */
export function cityPeople(numbers: LifeNumbers, count = 300): { people: Character[]; leftOut: number } {
  // Every trait gets its own mixed order of the same evenly spaced values.
  const spread = (key: string, n: number): number[] => {
    const order = Array.from({ length: n }, (_, k) => k).sort((a, b) => luck(`p${a}`, key, 0) - luck(`p${b}`, key, 0));
    const u: number[] = [];
    order.forEach((k, place) => (u[k] = (place + 0.5) / n));
    return u;
  };
  // One entry for each year of age and sex, 18 to 90; people over 90 are counted at 86 to 90.
  const cells = (['man', 'woman'] as const).flatMap((sex) =>
    Array.from({ length: 73 }, (_, k) => 18 + k).map((age) => {
      const b = band(age);
      const years = b === 14 ? 6 : 5;
      const job = EMPLOYED[sex][b] * (1 + LOOKING[b] / 100);
      // From 25 to 54 those who neither work nor look are left out; younger ones study, older ones are retired.
      const inGame = age >= 25 && age < 55 ? job / 100 : 1;
      return { sex, age, all: PEOPLE[sex][b] / years, weight: (PEOPLE[sex][b] / years) * inGame };
    }),
  );
  const total = cells.reduce((sum, c) => sum + c.weight, 0);
  const leftOut = 1 - total / cells.reduce((sum, c) => sum + c.all, 0);
  const keys = ['partner', 'work', 'kind', 'pay', 'partnerWork', 'partnerKind', 'partnerPay', 'home', 'loan', 'saved', 'children', 'parents', 'matters', 'place', 'partnerGap', 'mother', 'father', 'motherAge', 'fatherGap'] as const;
  const traits = Object.fromEntries(keys.map((k) => [k, spread(k, count)])) as Record<(typeof keys)[number], number[]>;
  const sectors = PLACE_IDS.reduce((sum, p) => sum + SECTOR_PEOPLE[p], 0);
  const placeAt = (u: number): PlaceId => {
    let sum = 0;
    return PLACE_IDS.find((p) => (sum += SECTOR_PEOPLE[p]) > u * sectors) ?? 'titan';
  };
  // Who is ill already, by age and sex, as the model itself reckons it for Romania's cities.
  const model = newRun(TYPICAL[0].character, { numbers } as LifeContext, 'shares', true);
  /** A value around an average, at place u among people. */
  const around = (u: number, middle: number, sd: number) => Math.round(quantile({ ...numbers['pay.office'], low: middle - 1.2816 * sd, mid: middle, high: middle + 1.2816 * sd }, u));
  const kindAt = (u: number): WorkKind => {
    let sum = 0;
    return WORK_KINDS.find((k) => (sum += JOBS[k]) > 100 * u) ?? 'services';
  };
  const gap = numbers['pay.womenGap'].mid / 100;
  const payOf = (kind: WorkKind, sex: Sex, age: number, u: number) =>
    Math.max(numbers['pay.minimum'].mid, quantile(numbers[`pay.${kind}`], u) * payAtAge(numbers, age) * (sex === 'woman' ? (2 * (1 - gap)) / (2 - gap) : 2 / (2 - gap)));
  const pension = (u: number, sex: Sex) => quantile({ ...numbers['pay.office'], ...PENSION }, u) * (sex === 'woman' ? 0.9 : 1.13);

  /** People without a partner so far, each counted as the share of lone parents at their age. */
  const singles: Record<Sex, number> = { man: 0, woman: 0 };
  /** The chances of being ill added up so far: one ill person each time the sum passes another whole one, so every age has its share. */
  const sick: Record<Sex, number> = { man: 0, woman: 0 };
  let cell = 0;
  let before = 0;
  const people = Array.from({ length: count }, (_, k): Character => {
    const at = ((k + 0.5) / count) * total;
    while (before + cells[cell].weight < at) before += cells[cell++].weight;
    const { sex, age } = cells[cell];
    const b = band(age);
    const u = (key: (typeof keys)[number]) => traits[key][k];
    const place = placeAt(u('place'));
    const job = EMPLOYED[sex][b];
    const jobAndLooking = job * (1 + LOOKING[b] / 100);
    const rank = 100 * u('work') * (age >= 25 && age < 55 ? jobAndLooking / 100 : 1);
    const status = rank < job ? 'working' : rank < jobAndLooking ? 'looking' : age < 25 ? 'student' : 'retired';
    const kind = kindAt(u('kind'));
    const pay =
      status === 'working' ? payOf(kind, sex, age, u('pay'))
      : status === 'retired' ? pension(u('pay'), sex)
      : status === 'looking' ? (u('pay') < 0.4 ? numbers['pay.benefit'].mid : 0)
      : 250 * 2 * u('pay');

    const partner = 100 * u('partner') < PARTNER[sex][b];
    const other: Sex = sex === 'man' ? 'woman' : 'man';
    const partnerAge = Math.max(18, Math.min(100, age + (sex === 'woman' ? 1 : -1) * around(u('partnerGap'), numbers['partner.olderMan'].mid, SPREAD.couple)));
    const theirs = 100 * u('partnerWork') < EMPLOYED[other][band(partnerAge)];
    const partnerPay = !partner ? 0 : theirs ? payOf(kindAt(u('partnerKind')), other, partnerAge, u('partnerPay')) : partnerAge >= 55 ? pension(u('partnerPay'), other) : 0;

    // Children were born around their parent's 26th to 34th birthday. The app asks about those who live at home, up to 25: from 19 on
    // as many are still there as the model's own yearly rate of leaving gives.
    // Lone parents: as many as in the census, spread evenly by age over the people without a partner, because they are too few to leave
    // to a mixed order. They have one child, or two for three in ten (own estimate).
    const sumBefore = singles[sex];
    if (!partner) singles[sex] += LONE_PARENTS[sex][b] / (100 - PARTNER[sex][b]);
    const lone = Math.round(singles[sex]) > Math.round(sumBefore);
    const wanted = partner ? pick(u('children'), CHILDREN) : lone ? 1 + +(u('children') > 0.7) : 0;
    const first = 27 + (sex === 'man' ? 3 : 0) + Math.round(8 * (luck(`p${k}`, 'firstChild', 0) - 0.5));
    // Someone counted as a lone parent has a child already.
    const eldest = lone ? Math.max(0, age - first) : age - first;
    const atHome = (a: number, c: number) => a < 19 || luck(`p${k}`, `child${c}Home`, 0) < (1 - numbers['grown.leave19to24'].mid / 100) ** (a - 19);
    const children = Array.from({ length: wanted }, (_, c) => eldest - 4 * c).filter((a, c) => a >= 0 && a <= 25 && atHome(a, c));

    const illBefore = sick[sex];
    sick[sex] += illShare(model, sex, age);
    const ill = Math.round(sick[sex]) > Math.round(illBefore);

    const parents = !partner && wanted === 0 && u('parents') < WITH_PARENTS[sex][b] / (100 - PARTNER[sex][b] - LONE_PARENTS[sex][b]);

    // The parents who are living, and how old they are. Whoever lives in their parents' home has at least one.
    const motherAge = Math.min(105, age + Math.max(16, around(u('motherAge'), numbers['parents.motherOlder'].mid, SPREAD.mother)));
    const fatherAge = Math.min(105, Math.max(age + 16, motherAge + around(u('fatherGap'), numbers['parents.fatherOlder'].mid - numbers['parents.motherOlder'].mid, SPREAD.couple)));
    const [motherLives, fatherLives] = [livingShare(model, 'mother', age, motherAge), livingShare(model, 'father', age, fatherAge)];
    const mother = u('mother') < motherLives;
    const father = u('father') < fatherLives;
    const oneMore = parents && !mother && !father;
    const living = {
      ...(mother || (oneMore && motherLives >= fatherLives) ? { mother: motherAge } : {}),
      ...(father || (oneMore && motherLives < fatherLives) ? { father: fatherAge } : {}),
    };

    // Nobody pays off a loan that takes more of the income than a bank allows.
    const canPay = (numbers['loan.maxShare'].mid / 100) * (pay + partnerPay) > 0.0033 * numbers[`price.${place}`].mid;
    const home: Tenure = parents ? 'parents' : 100 * u('home') < RENTS[b] ? 'rent' : canPay && 100 * u('loan') < LOANS[b] ? 'loan' : 'own';

    // Between two points of the survey, months of basic costs are spread evenly.
    const s = 100 * u('saved');
    const j = SAVED.findIndex(([to]) => s < to);
    const [from, low] = j > 0 ? SAVED[j - 1] : [0, 0];
    const months = j === 0 ? 0 : low + ((SAVED[j][1] - low) * (s - from)) / (SAVED[j][0] - from);
    const savings = months * (numbers['cost.adult'].mid * (partner ? 1 + numbers['cost.secondAdult'].mid / 100 : 1) + numbers['cost.energy'].mid + numbers['cost.ownHome'].mid);

    const m = Math.floor(u('matters') * 84);
    return {
      place: place, gender: sex, age, work: status === 'working' ? kind : status, ...(status === 'looking' || status === 'student' ? { lastWork: kind } : {}),
      pay: roundTo(pay, 10), partner, ...(partner ? { partnerAge } : {}), partnerPay: roundTo(partnerPay, 10), children, parents: living, home, savings: roundTo(savings, 100), ill, matters: threes[m],
    };
  });
  return { people, leftOut };
}

/** A source of random numbers that gives the same ones in every run. */
function fixed(seed: string): () => number {
  let k = 0;
  return () => luck(seed, `draw ${k++}`, 0);
}

/**
 * The answers beyond the first questions, drawn for each person the way "Surprise me" draws them: education by age, the rest from the
 * published shares. The first answers stay as they are, so these people still resemble the city; only who of them is ill goes by the
 * answers too, with as many ill as before: one each time the chances of those before add up to another whole one.
 */
export const answered = (people: readonly Character[], ctx: LifeContext): Character[] => {
  const sick: Record<Character['gender'], number> = { woman: 0, man: 0, other: 0 };
  return people.map((c, k) => {
    const start = drawStart(ctx, c, fixed(`answers${k}`));
    const before = sick[c.gender];
    sick[c.gender] += illChance(ctx, c, start);
    return { ...c, ill: Math.round(sick[c.gender]) > Math.round(before), start };
  });
};

/** People as "Surprise me" makes them: the same in every run. Their ages and work are only a spread to start from, not a picture of the city. */
export const surprisePeople = (ctx: LifeContext, count: number): Character[] => Array.from({ length: count }, (_, k) => randomCharacter(ctx, fixed(`surprise${k}`)));

/** All 84 ways to pick three of the nine things that can matter. */
const threes: Matter[][] = MATTERS.flatMap((a, i) => MATTERS.slice(i + 1).flatMap((b, j) => MATTERS.slice(i + j + 2).map((c) => [a, b, c])));

const one = (name: string, gender: Gender, age: number, work: Character['work'], pay: number, home: Tenure, savings: number, matters: Matter[], more: Partial<Character> = {}) => ({
  name,
  character: { place: 'titan', gender, age, work, pay, partner: false, partnerPay: 0, children: [], home, savings, matters, ...more } satisfies Character,
});

/** Lives a reader might enter. Pay is near the middle for the work and age; which parents live is an example. */
export const TYPICAL: { name: string; character: Character }[] = [
  one('Student of 20, with parents', 'woman', 20, 'student', 250, 'parents', 500, ['learning', 'friends', 'money'], { lastWork: 'office', parents: { mother: 46, father: 49 } }),
  one('Shop worker of 24, rents', 'man', 24, 'services', 750, 'rent', 500, ['money', 'home', 'friends'], { parents: { mother: 50, father: 53 } }),
  one('Office worker of 29, rents alone', 'woman', 29, 'office', 1100, 'rent', 4000, ['money', 'home', 'work'], { parents: { mother: 55, father: 58 } }),
  one('IT couple of 33, rents', 'man', 33, 'tech', 2000, 'rent', 20000, ['home', 'family', 'time'], { partner: true, partnerAge: 31, partnerPay: 1300, parents: { mother: 59, father: 62 } }),
  one('Nurse of 38, two children, home loan', 'woman', 38, 'care', 1100, 'loan', 3000, ['family', 'time', 'health'], { partner: true, partnerAge: 41, partnerPay: 1150, children: [4, 9], parents: { mother: 64, father: 67 } }),
  one('Driver of 41, one child, owns', 'man', 41, 'transport', 1200, 'own', 3000, ['money', 'family', 'work'], { partner: true, partnerAge: 38, partnerPay: 950, children: [11], parents: { mother: 67 } }),
  one('Lone mother of 36, shop work, rents', 'woman', 36, 'services', 930, 'rent', 500, ['money', 'family', 'safety'], { children: [7], parents: { mother: 62, father: 65 } }),
  one('Teacher of 47, owns', 'woman', 47, 'education', 1080, 'own', 6000, ['learning', 'time', 'health'], { partner: true, partnerAge: 50, partnerPay: 1200, children: [15], parents: { mother: 73, father: 76 } }),
  one('Out of work at 44, owns', 'man', 44, 'looking', 190, 'own', 2000, ['work', 'money', 'health'], { lastWork: 'trades', partner: true, partnerAge: 41, partnerPay: 900, children: [13], parents: { mother: 70 } }),
  one('Civil servant of 58, owns', 'man', 58, 'public', 1350, 'own', 10000, ['health', 'money', 'time'], { partner: true, partnerAge: 55, partnerPay: 640, parents: { mother: 84 } }),
  one('Retired couple of 69, own', 'man', 69, 'retired', 700, 'own', 4000, ['health', 'family', 'friends'], { partner: true, partnerAge: 66, partnerPay: 580, parents: {} }),
  one('Widow of 77, owns, one pension', 'woman', 77, 'retired', 580, 'own', 1000, ['health', 'money', 'safety'], { parents: {} }),
  one('Office worker of 52, a child of 20 at home, owns', 'woman', 52, 'office', 1200, 'own', 6000, ['family', 'money', 'time'], { partner: true, partnerAge: 55, partnerPay: 1200, children: [20], parents: { mother: 78, father: 81 } }),
  one('Lone mother of 45, a child of 17, rents', 'woman', 45, 'services', 1000, 'rent', 1000, ['money', 'family', 'home'], { children: [17], parents: { mother: 71 } }),
];

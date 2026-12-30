/* Random lives with the numbers of the app, for the tests that compare what is said with what is so. */
import { context } from '../../scripts/life-measure';
import { FUTURE_IDS } from '../../src/data/years';
import { optionsIn } from '../../src/life/actions';
import { luck } from '../../src/life/luck';
import { describe as inWords } from '../../src/life/meters';
import { ACTION_IDS, PLACE_IDS, type ActionId } from '../../src/life/numbers';
import { GENDERS, MATTERS, TENURES, WORK_KINDS, type Character, type Choices, type Life, type LifeContext, type LifeView, type YearRecord } from '../../src/life/types';
import { eur, isShort } from '../../src/life/words';
import { inShort, sinceStart, whoYouAre } from '../../src/ui/life/lifeWords';

export const contexts = Object.fromEntries(FUTURE_IDS.map((f) => [f, context(f)])) as Record<(typeof FUTURE_IDS)[number], LifeContext>;

/** Anyone the questions can describe, with odd corners more often than in the city. */
export function anyone(seed: string): Character {
  let n = 0;
  const u = () => luck(seed, `draw${n++}`, 2026);
  const pick = <T>(from: readonly T[]): T => from[Math.floor(u() * from.length)];
  const age = 18 + Math.floor(u() * (u() < 0.7 ? 48 : 73));
  const work = age >= 65 || (age >= 58 && u() < 0.3) ? 'retired' : age < 30 && u() < 0.4 ? 'student' : u() < 0.1 ? 'looking' : pick(WORK_KINDS);
  const withParents = u() < 0.25;
  const partner = !withParents && u() < 0.55;
  const children = age > 19 && u() < 0.5 ? Array.from({ length: 1 + Math.floor(u() * 4) }, () => Math.floor(u() * (Math.min(25, age - 16) + 1))) : [];
  if (children.length > 1 && u() < 0.2) children[1] = children[0];
  const parent = (older: number) => (age + older > 104 || u() < 0.3 ? undefined : u() < 0.3 ? ('unknown' as const) : age + older + Math.floor(u() * 10));
  const [mother, father] = [parent(18), parent(20)];
  const parents = { ...(mother === undefined ? {} : { mother }), ...(father === undefined ? {} : { father }) };
  return {
    gender: pick(GENDERS), age, work, ...(work === 'student' || work === 'looking' ? { lastWork: pick(WORK_KINDS) } : {}), pay: pick([0, 300, 650, 1000, 1500, 2300, 3650]),
    partner, partnerPay: partner ? pick([0, 400, 1000, 1500, 2300]) : 0, ...(partner && u() < 0.6 ? { partnerAge: Math.max(18, age - 8 + Math.floor(u() * 17)) } : {}),
    children, ...(u() < 0.85 ? { parents } : {}), place: pick(PLACE_IDS), home: withParents ? 'parents' : pick(TENURES.filter((t) => t !== 'parents')),
    savings: pick([0, 1000, 6000, 20_000, 55_000, 120_000]), ...(u() < 0.8 ? { ill: u() < 0.15 } : {}), matters: MATTERS.slice(0, 5),
  };
}

const partnerOf = (v: LifeView) => v.people.find((p) => p.role === 'partner');
const MONTH = /(?:have|are) (?:now )?about (€[\d,]+) (left|short) each month/;

/** What is wrong between one year and the next. `stopped`: partners whom an illness made stop working. */
export function wrongs(c: Character, before: YearRecord, year: YearRecord, stopped: Set<string>, why: (id: ActionId, v: LifeView) => string): string[] {
  const out: string[] = [];
  const [a, b] = [before.view, year.view];
  const texts = year.events.map((e) => e.text);
  const all = texts.join(' ');
  const must = (ok: boolean, what: string) => void (ok || out.push(what));
  const about = (id: string) => year.events.filter((e) => e.who?.includes(id as never)).map((e) => e.text).join(' ');
  const has = (...kinds: string[]) => year.events.some((e) => kinds.includes(e.kind));

  // The month.
  for (const t of texts) {
    const m = MONTH.exec(t);
    if (m) must(m[1] === eur(b.money.left) && (m[2] === 'short') === isShort(b.money.left), 'a month that the meter does not show');
    if (/about equal/.test(t)) must(eur(b.money.left) === '€0', 'about equal');
  }
  if (isShort(a.money.left) !== isShort(b.money.left)) must(texts.some((t) => MONTH.test(t) || /about equal/.test(t)), 'the month turns, untold');
  must(!/is not enough|savings are gone|is left for basic costs|you live on about/.test(all), 'the last year told as now');
  // A separation shares what they owe, and says so.
  if (!has('separated')) {
    const owe = /you now owe about (€[\d,]+)/i.exec(all);
    if (owe) must(b.money.savings < 0 && owe[1] === eur(b.money.savings), 'a debt that the meter does not show');
    if (/savings ran out/.test(all)) must(b.money.savings < 2.5, 'savings that ran out and are there');
    if (/have paid back what you owed/.test(all)) must(b.money.savings > -5, 'a debt paid back and still there');
  }
  // The incomes.
  const income = (text: RegExp, now: number, what: string) => {
    for (const t of texts) {
      const m = text.exec(t);
      if (m) must(m[1] === eur(now), what);
    }
  };
  if (!has('childBorn', 'ill', 'stoppedWork', 'retired', 'action')) income(/You find work in [^€]* for about (€[\d,]+) a month/, b.work.pay, 'pay of a new job');
  if (!has('childBorn', 'partnerIll', 'partnerRetired', 'partnerDied', 'separated')) income(/Your partner (?:finds work(?: after about (?:a month|\d+ months))?|loses their job and finds another within the year), for about (€[\d,]+) a month/, b.household.partnerPay, "pay of a partner's new job");
  if (a.work.status !== b.work.status) must(has('jobLost', 'jobFound', 'firstJob', 'stoppedWork', 'retired', 'action'), 'own work changes, untold');

  // The partner's work.
  const [p, q] = [partnerOf(a), partnerOf(b)];
  if (q && /stops working because of the illness/.test(about(q.id))) stopped.add(q.id);
  if (p && q && p.id === q.id) {
    if (p.does !== q.does) must(/\b(job|work|working|retirement age)\b/.test(about(q.id)), `partner ${p.does} to ${q.does}, untold`);
    if (p.does === 'out' && q.does === 'out' && !stopped.has(q.id)) must(/look(s|ing) for work|loses their job/.test(about(q.id)), 'a partner without work for a year, without a word');
    if (a.abroad !== b.abroad && p.does === 'working') must(/leaves their job/.test(about(q.id)), "a move ends the partner's job, untold");
  }

  // The home.
  const home = (v: LifeView) => [v.abroad, v.home.tenure, v.home.wasParents, v.home.place, v.home.cheaper].join();
  if (home(a) !== home(b)) must(/\b(flat|home|move|rent)\b/.test(all) && has('action', 'metPartner', 'separated', 'loanPaid', 'parentsHome'), `the home changes, untold: ${home(a)} to ${home(b)}`);

  // The people.
  for (const x of b.people) {
    const y = a.people.find((z) => z.id === x.id);
    const changed = !y || y.lives !== x.lives || y.needsHelp !== x.needsHelp || (y.does !== x.does && x.role === 'child');
    // Parents live with the reader or not as the reader moves.
    if (changed && !((x.role === 'mother' || x.role === 'father') && y && y.needsHelp === x.needsHelp && home(a) !== home(b))) must(about(x.id) !== '', `${x.id} changes, untold`);
  }
  for (const x of a.people) if (!b.people.some((z) => z.id === x.id)) must(about(x.id) !== '', `${x.id} is gone, untold`);

  // The daily help of a parent who dies ends: the bill, or the hours. Someone they still help keeps the hours going.
  for (const x of a.people) {
    if (b.people.some((z) => z.id === x.id) || (x.role !== 'mother' && x.role !== 'father')) continue;
    const ends = about(x.id);
    if (x.needsHelp === 'paid' && (a.money.helpPaid ?? 0) - (b.money.helpPaid ?? 0) >= 5) must(/The daily help you paid for, about €[\d,]+ a month, ends\.|You help your \w+ every week.* and no longer pay for it\./.test(ends), 'the bill for the help of a parent who died ends, untold');
    const helps = b.people.some((z) => z.needsHelp === 'you');
    // Work, a course, the habit of the year and the age of the children change free hours too; each has its own words.
    const other = a.work.status !== b.work.status || a.work.fourDay !== b.work.fourDay || a.work.remote !== b.work.remote || a.work.side !== b.work.side || has('schoolStage', 'separated') || year.action !== undefined;
    if (x.needsHelp === 'you' && !helps && !other && b.free - a.free >= 2) must(/You no longer give daily help, and you have about \d+ more free hours? a week\./.test(ends), 'the hours of the help of a parent who died come free, untold');
  }
  const paidEnds = /The daily help you paid for, about (€[\d,]+) a month, ends\./.exec(all);
  if (paidEnds) must(!!b.money.helpPaid || a.money.helpPaid === undefined || Math.abs(Number(paidEnds[1].replace(/\D/g, '')) - a.money.helpPaid) <= 0.2 * a.money.helpPaid + 5, 'the bill that ends is not the one that was paid');
  // Living alone in the home that was the parents': what that costs, without the help and the children, which are told by themselves.
  const homeCosts = year.events.filter((e) => e.kind === 'parentsHome').map((e) => /your costs go (up|down) by about €([\d,]+)/.exec(e.text))[0];
  if (homeCosts) {
    const costs = ({ money: m }: LifeView) => m.home + m.energy + m.living - (m.helpPaid ?? 0) - (m.childrenCost ?? 0) - (m.studyCost ?? 0) - (m.maintenanceOut ?? 0);
    must(costs(b) - costs(a) > 0 === (homeCosts[1] === 'up'), 'the home costs more or less, told the other way round');
  }

  // Parents who are dead.
  const living = b.people.some((x) => x.role === 'mother' || x.role === 'father');
  if (c.parents && !living) {
    const words = [whoYouAre(b), inWords('home', b).main, ...(b.home.tenure === 'parents' ? [why('moveOut', b)] : []), ...(has('parentDied') ? [] : texts)].join(' ');
    must(!/with your (parents|mother|father)\b|in your parents' home/.test(words), 'words about living with parents who are dead');
    if (b.home.tenure === 'parents') must(b.home.wasParents === true && b.money.home > 0 && b.money.energy > 0 && !b.money.parentsHelp, "the parents' home costs nothing");
  } else must(b.home.wasParents === undefined, "the home was the parents', and one of them lives");

  // One of them lives: nobody lives "with your parents".
  if (c.parents && b.people.filter((x) => x.role === 'mother' || x.role === 'father').length === 1) {
    const words = [whoYouAre(b), inWords('home', b).main, inWords('home', b).detail, inShort('home', b), sinceStart('home', a, b), ...(b.home.tenure === 'parents' ? [why('moveOut', b)] : []), ...texts].join(' ');
    must(!/\b(with|and) (your )?parents\b/i.test(words), 'one parent lives, and the words say parents');
  }

  // Hours of care by the youngest child at home. Without a free hour before, the death of a parent who was helped can be what opens them.
  const youngest = (v: LifeView) => Math.min(99, ...v.people.filter((x) => x.role === 'child' && x.lives === 'withYou').map((x) => x.age));
  if ([7, 18].includes(youngest(b)) && youngest(a) === youngest(b) - 1 && a.free >= 1 && b.free >= 5 && !has('parentDied')) must(/turns? (7|18), and you have about \d+ more free hours?/.test(all), 'hours that open up, untold');

  must(new Set(texts).size === texts.length, 'the same sentence twice');
  return out;
}

/** What they choose, in about three years of ten. Mostly something possible; moves of country and home, and care, more often than the others. */
export function choicesOf(life: Life, ctx: LifeContext): Choices {
  const { seed } = life;
  const choices: Choices = {};
  for (let y = 2026; y < 2040; y++) {
    if (luck(seed, 'chooses', y) > 0.3) continue;
    const can = luck(seed, 'any', y) < 0.1 ? [...ACTION_IDS] : optionsIn(life, ctx, choices, y).filter((o) => o.possible).map((o) => o.id);
    const big = can.filter((id) => ['abroad', 'back', 'moveOut', 'buy', 'sell', 'care', 'payCare'].includes(id));
    const from = big.length > 0 && luck(seed, 'big', y) < 0.4 ? big : can;
    choices[y] = from[Math.floor(luck(seed, 'which', y) * from.length)];
  }
  return choices;
}

/* The sentences of the year and 2040 screens: who you are, how a thing changed, and how two lives compare. They state, and never judge. */
import { LITTLE } from '../../life/engine';
import { describe, score } from '../../life/meters';
import { PLACE_NAMES, type ActionId } from '../../life/numbers';
import type { Hundred, LifeContext, LifeView, Matter, YearRecord } from '../../life/types';
import { eur, isShort, percent, plain, rounded, theirParents } from '../../life/words';
import { WORK_PHRASES } from './Summary';
import { livesIn } from './places';

const COUNTS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const childrenWords = (n: number) => (n === 1 ? 'a child' : `${COUNTS[n] ?? n} children`);
export const and = (parts: string[]) => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);

/** Who shares the home: "with your partner and two children", "on your own". */
export function household({ household: { partner, children } }: LifeView): string {
  const people = [...(partner ? ['your partner'] : []), ...(children.length ? [childrenWords(children.length)] : [])];
  return people.length ? `with ${and(people)}` : 'on your own';
}

const ownsHome = ({ home }: LifeView) => home.tenure === 'own' || home.tenure === 'loan';

function homeWords(view: LifeView): string {
  const own = ownsHome(view);
  const place = PLACE_NAMES[view.home.place];
  if (view.abroad) return `live in western Europe ${household(view)}${own ? `, with a flat of your own in ${place}` : ''}`;
  switch (view.home.tenure) {
    case 'rent': return `rent a flat in ${place}, where you live ${household(view)}`;
    case 'loan': return `live in ${place} ${household(view)}, in a flat you are paying off`;
    case 'own': return `live in ${place} ${household(view)}, in a flat you own`;
    case 'parents': {
      if (view.home.wasParents) return `live in ${place} ${household(view)}, in the home that was your parents'`;
      const { partner, children } = view.household;
      return `live with ${and([theirParents(view), ...(partner ? ['your partner'] : []), ...(children.length ? [childrenWords(children.length)] : [])])} in ${place}`;
    }
  }
}

function workWords({ work }: LifeView): string {
  if (work.status === 'student') return 'studying';
  if (work.status === 'retired') return 'retired';
  if (work.status === 'out') return work.chance ? 'out of work' : `not working because of ${work.chance === null ? 'the care for a parent' : 'an illness'}`;
  return `${WORK_PHRASES[work.kind ?? 'office']}${work.side ? ', with a small business on the side' : ''}`;
}

/** "You are 49, work in an office, and rent a flat in Titan, where you live on your own." */
export const whoYouAre = (view: LifeView): string => `You are ${view.age}, ${workWords(view)}, and ${homeWords(view)}.`;

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const STATUS: Record<LifeView['work']['status'], string> = { working: 'you worked', out: 'you were out of work', student: 'you were studying', retired: 'you were retired' };
const TENURE: Record<Exclude<LifeView['home']['tenure'], 'parents'>, string> = { rent: 'you rented', loan: 'you were paying off a flat', own: 'you owned your home' };
const tenureWords = (view: LifeView) =>
  view.home.wasParents ? "you lived in the home that was your parents'" : view.home.tenure === 'parents' ? `you lived with ${theirParents(view)}` : TENURE[view.home.tenure];
const SAME = 'As in 2026';

/** The neighbourhood of the home their "own home" is about: someone abroad may still own one here. */
const homeIn = (view: LifeView) => (view.abroad && !ownsHome(view) ? livesIn(view) : PLACE_NAMES[view.home.place]);

/** Between two numbers of hours as they are shown (whole ones from ten up), so that the three agree. */
const shownApart = (a: number, b: number) => Math.round((Number(plain(a)) - Number(plain(b))) * 10) / 10;

/** How a thing that matters changed since 2026, in a few words. Differences that would round to nothing read as no change. */
export function sinceStart(matter: Matter, now: LifeView, start: LifeView): string {
  const moved = (a: number, b: number, unit: (v: number) => string) => (unit(a) === unit(b) ? SAME : `${a > b ? 'Up' : 'Down'} from ${unit(b)} in 2026`);
  switch (matter) {
    case 'money': {
      // Between the two amounts as they are shown, so that the three agree.
      const d = rounded(now.money.left) - rounded(start.money.left);
      return d === 0 ? SAME : `€${Math.abs(d).toLocaleString('en-GB')} ${d > 0 ? 'more' : 'less'} than in 2026`;
    }
    case 'work':
      if (now.work.status !== start.work.status) return `In 2026 ${STATUS[start.work.status]}`;
      if (now.work.status === 'working') return moved(now.work.lossRisk ?? 0, start.work.lossRisk ?? 0, percent);
      if (now.work.status === 'out') return moved(now.work.chance ?? 0, start.work.chance ?? 0, percent);
      return SAME;
    case 'time': {
      const d = shownApart(now.free, start.free);
      return d === 0 ? SAME : `${plain(d)} ${plain(d) === '1' ? 'hour' : 'hours'} ${d > 0 ? 'more' : 'fewer'} than in 2026`;
    }
    case 'home': {
      // Someone who rents as before, but elsewhere, does not live as in 2026.
      const there = homeIn(now) === homeIn(start) ? '' : ` in ${homeIn(start)}`;
      if (tenureWords(now) !== tenureWords(start)) return `In 2026 ${tenureWords(start)}${there}`;
      const owned = now.home.tenure === 'loan' ? moved(now.home.owned, start.home.owned, percent) : SAME;
      return !there ? owned : owned === SAME ? `In 2026${there}` : `${owned},${there}`;
    }
    case 'health':
      return now.health.ill === start.health.ill ? SAME : 'None in 2026';
    default: {
      const [a, b] = [describe(matter, now), describe(matter, start)];
      return a.level === b.level ? SAME : `In 2026: ${lower(b.main)}`;
    }
  }
}

/** A score in a word or two, for a table with a column for each future. */
export function inShort(matter: Matter, view: LifeView): string {
  switch (matter) {
    case 'money': return `${eur(view.money.left)} ${isShort(view.money.left) ? 'short' : 'left'}`;
    case 'work':
      if (view.work.status === 'student') return 'Studying';
      if (view.work.status === 'retired') return 'Retired';
      return view.work.status === 'out' ? 'Out of work' : `Working, ${percent(view.work.lossRisk ?? 0)} risk`;
    case 'time': return `${plain(view.free)} hours`;
    case 'home': return { rent: 'Rented', own: 'Owned', loan: `${percent(view.home.owned)} yours`, parents: view.home.wasParents ? "Home that was your parents'" : `With ${theirParents(view).replace('your parents', 'parents')}` }[view.home.tenure];
    case 'health': return view.health.ill ? 'Long illness' : 'No long illness';
    default: return describe(matter, view).main;
  }
}

const MORE_LESS: Record<Exclude<Matter, 'health'>, [more: string, less: string]> = {
  money: ['more left each month', 'less left each month'],
  work: ['a higher chance of having work next year', 'a lower chance of having work next year'],
  time: ['more free hours a week', 'fewer free hours a week'],
  home: ['a larger share of your home that is yours', 'a smaller share of your home that is yours'],
  family: ['closer to family', 'less close to family'],
  friends: ['closer to friends', 'less close to friends'],
  learning: ['more learning', 'less learning'],
  safety: ['feeling safer', 'feeling less safe'],
};

const SUBJECT: Record<Matter, string> = {
  money: 'What is left each month',
  work: 'The chance of having work next year',
  time: 'Free time',
  home: 'The share of your home that is yours',
  health: 'Health',
  family: 'Closeness to family',
  friends: 'Closeness to friends',
  learning: 'Learning',
  safety: 'Feeling safe',
};

/** Your 2040 beside the same life without your changes, better or worse, in one sentence. */
export function withAndWithout(matter: Matter, mine: LifeView, without: LifeView, little: number): string {
  const alike = (how: string) => `${SUBJECT[matter]} is ${how} with and without your changes.`;
  if (matter === 'health') {
    if (mine.health.ill === without.health.ill) return alike('the same');
    return mine.health.ill ? 'With your changes you are ill; without them you are not.' : 'With your changes you are not ill; without them you are.';
  }
  // Free time is told in the hours shown beside it, also for someone out of work.
  const [a, b] = matter === 'time' ? [mine.free, without.free] : [score(matter, mine), score(matter, without)];
  if (a === null || b === null) return a === b ? alike('the same') : 'Your changes led to a different working life, so the two do not compare.';
  const d = a - b;
  // Exactly the same and nearly the same are two different things to say.
  if (Math.abs(d) < 1e-6) return alike('the same');
  // So is a difference between two amounts that are both shown as the same one.
  const apart = matter === 'money' ? Math.abs(rounded(a) - rounded(b)) : undefined;
  if (Math.abs(d) < little || apart === 0) return alike('about the same');
  const word = MORE_LESS[matter][d > 0 ? 0 : 1];
  const much = apart !== undefined ? `€${apart.toLocaleString('en-GB')} ` : matter === 'time' ? `${plain(shownApart(a, b))} ` : '';
  return `With your changes: ${much}${word}.`;
}

/** Where the same life without your changes ends up, when that is somewhere else. */
export function homeWithout(mine: LifeView, without: LifeView): string | undefined {
  return livesIn(mine) === livesIn(without) ? undefined : `Without your changes you would live in ${livesIn(without)}.`;
}

/** Quiet years in a row, in one line. */
export function quietYears(views: LifeView[]): string {
  const [first, last] = [views[0], views[views.length - 1]];
  const left = ({ money }: LifeView) => `${eur(money.left)}${isShort(money.left) ? ' short' : ''}`;
  return `${first.year} ${views.length === 2 ? 'and' : 'to'} ${last.year}, quiet years. Left each month: ${left(first)} in ${first.year}, ${left(last)} in ${last.year}.`;
}

export type Place = { below: number; same: number; above: number; of: number };

/** Where a score falls among the others; closer than `little` counts as the same. */
export function placeAmong(mine: number, others: number[], little: number): Place {
  const near = Math.max(little, 1e-6);
  const below = others.filter((v) => mine - v >= near).length;
  const above = others.filter((v) => v - mine >= near).length;
  return { below, above, same: others.length - below - above, of: others.length };
}

const THEY: Record<Exclude<Matter, 'health'>, (n: number) => [less: string, more: string]> = {
  money: (n) => [`${have(n)} less left each month than you`, `${have(n)} more`],
  work: (n) => [`${have(n)} a lower chance of work next year than you`, `${have(n)} a higher one`],
  time: (n) => [`${have(n)} fewer free hours than you`, `${have(n)} more`],
  home: (n) => [`${n === 1 ? 'owns' : 'own'} less of their home than you`, `${n === 1 ? 'owns' : 'own'} more`],
  family: (n) => [`${n === 1 ? 'is' : 'are'} less close to family than you`, `${n === 1 ? 'is' : 'are'} closer`],
  friends: (n) => [`${n === 1 ? 'is' : 'are'} less close to friends than you`, `${n === 1 ? 'is' : 'are'} closer`],
  learning: (n) => [`${n === 1 ? 'learns' : 'learn'} less than you`, `${n === 1 ? 'learns' : 'learn'} more`],
  safety: (n) => [`${n === 1 ? 'feels' : 'feel'} less safe than you`, `${n === 1 ? 'feels' : 'feel'} safer`],
};
const have = (n: number) => (n === 1 ? 'has' : 'have');

/** You among the lives like yours that reached 2040, for one thing. `place` is left out when there is no order to show. */
/** What free hours mean when lives are compared. */
export const TIME_OUT_OF_WORK = 'For anyone out of work, a full working week is counted as if they had a job.';

export function amongTheHundred(matter: Matter, view: LifeView, hundred: Hundred, ctx: LifeContext): { text: string; place?: Place } {
  const living = 100 - hundred.died;
  if (matter === 'health') {
    const { ill } = hundred.counts;
    const place = view.health.ill ? { below: 0, same: ill, above: living - ill, of: living } : { below: ill, same: living - ill, above: 0, of: living };
    return { text: `${ill || 'None'} of ${living} ${have(ill)} a long-lasting illness.`, place };
  }
  const others = hundred.scores[matter];
  const mine = score(matter, view);
  if (others.length === 0) return { text: 'This applies to none of the 100 in 2040.' };
  if (mine === null) return { text: `You are ${view.work.status === 'retired' ? 'retired' : 'studying'}, so there is no number of yours to place among them.` };
  const place = placeAmong(mine, others, ctx.numbers[LITTLE[matter]].mid);
  const who = matter === 'work' && others.length < living ? ` of working age` : '';
  return { text: `${place.below || 'None'} of ${place.of}${who} ${THEY[matter](place.below)[0]}, ${place.same || 'none'} about the same, and ${place.above || 'none'} ${THEY[matter](place.above)[1]}.${matter === 'time' ? ` ${TIME_OUT_OF_WORK}` : ''}`, place };
}

/** Rounded amounts that still add up: income less housing, energy and basic costs is what is left. */
export function monthTable(view: LifeView) {
  const near = (v: number) => Math.round(v / 5) * 5 + 0;
  const { money, household: h, work } = view;
  const own = near(work.pay);
  const partner = near(h.partnerPay);
  const other = near(money.income - work.pay - h.partnerPay);
  const income = own + partner + other;
  const home = near(money.home);
  const energy = near(money.energy);
  const left = near(money.left);
  // Basic costs are an average, so they take what the rounding leaves over.
  const living = income - home - energy - left;
  // The parts of them that are not the household's own, each shown once; `rest` is what is left of basic costs without them.
  const inside = { children: near(money.childrenCost ?? 0), study: near(money.studyCost ?? 0), help: near(money.helpPaid ?? 0), maintenance: near(money.maintenanceOut ?? 0) };
  const rest = living - inside.children - inside.study - inside.help - inside.maintenance;
  return { own, partner, other, income, home, energy, living, inside, rest, left };
}

/** What becomes of the money left in the table above it; nothing when none is left. */
export function whereItGoes(view: LifeView): string | undefined {
  const { left } = monthTable(view);
  if (left < 5) return undefined;
  const { share, known, back } = view.money.saves;
  const near = (v: number) => Math.round(v / 5) * 5;
  const money = (v: number) => `€${v.toLocaleString('en-GB')}`;
  const owed = Math.min(left, near(back));
  const rest = left - owed;
  const pays = owed > 0 ? `about ${money(owed)} pays back what you owe` : '';
  if (rest === 0) return `Of this, ${pays}.`;
  const saved = near((rest * share) / 100);
  const parts =
    share === 0 ? `nothing is saved and ${pays ? money(rest) : 'all of it'} counts as spent on other things`
    : saved === 0 ? `less than €5 is saved and the rest counts as spent on other things`
    : saved === rest ? `about ${money(saved)} is saved`
    : `about ${money(saved)} is saved and ${money(rest - saved)} counts as spent on other things`;
  const all = pays ? `Of this, ${pays}, ${parts}.` : `Of this, ${parts}.`;
  return known ? all : `${all} This uses the share in the middle, ${percent(share)}; your own shows after the first year.`;
}

/** What "other income" is made of for this person, or nothing when there is none. */
export function otherIncome({ money, home }: LifeView): string | undefined {
  const parts = [
    money.side && 'your side business',
    money.maintenanceIn && 'maintenance for your children',
    money.parentsHelp && 'help from your parents',
    money.letting && `rent from your flat in ${PLACE_NAMES[home.place]}`,
  ].filter((p): p is string => !!p);
  return parts.length ? `Other income is ${and(parts)}.` : undefined;
}

/** The part of a pension that comes from work abroad, the reader's and their partner's. */
export function pensionsFromAbroad({ work, household: h }: LifeView): string[] {
  const line = (whose: string, part = 0) => (part < 2.5 ? [] : [`About ${eur(part)} a month of ${whose} pension comes from work abroad. That part is paid from retirement age on and stays the same in 2026 euros.`]);
  return [...line('your', work.pensionThere), ...line('your partner’s', h.partnerPensionThere)];
}

type Did = NonNullable<YearRecord['action']>;
/** What could have ended the other way: an employer, luck or their own staying power decides. The rest is simply done. */
const COULD_FAIL: ReadonlySet<ActionId> = new Set(['course', 'switch', 'raise', 'fourday', 'remote', 'child', 'together', 'club', 'sport', 'save', 'side', 'hobby']);
export const resultWords = ({ id, result }: Did): string =>
  result === 'notPossible' ? 'Not possible' : result === 'failed' ? 'It did not work' : COULD_FAIL.has(id) ? 'It worked' : 'Done';

/** What of a home is theirs in euros, after the loan: savings alone would make whoever sold a flat look richer than whoever kept it. */
export function inTheHome({ home }: LifeView): string {
  if (home.worth === undefined) return 'No home of your own';
  const theirs = home.worth - (home.owed ?? 0);
  if (theirs < 0) return `Your home is worth ${eur(theirs)} less than its loan`;
  return `${eur(theirs)} in your home${home.owed ? ', after the loan' : ''}`;
}

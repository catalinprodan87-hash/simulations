/* What the balance report counts in the simulated lives. Nothing here judges a result: it only counts. */
import { FUTURE_IDS, type LifeData, type SimulationData, type Year } from '../src/data/schema';
import { readFileSync } from 'node:fs';
import { optionsIn } from '../src/life/actions';
import { pairs } from '../src/life/engine';
import { deathChance, dyingChance, illnessChance, lossChance, ordinaryBirth, partnerChance, separationChance } from '../src/life/engine/chances';
import { buyPlan } from '../src/life/engine/act';
import { ownIncome, owns, paymentFor, priceIn } from '../src/life/engine/money';
import { LAST, newRun, type Run, type State } from '../src/life/engine/state';
import { step } from '../src/life/engine/step';
import { start, viewOf } from '../src/life/engine/view';
import { ACTION_IDS, type ActionId } from '../src/life/numbers';
import { MATTERS, type Character, type Choices, type LifeContext, type LifeView, type Matter, type WorldId } from '../src/life/types';
import { lifeContext } from '../src/life/world';
import { countFamily, type Family } from './life-family';

const SIM = 'public/simulations/mankind-2040';
const read = (file: string) => JSON.parse(readFileSync(`${SIM}/${file}`, 'utf8'));
export const lifeData = read('life.json') as LifeData;
/** The three futures with only what the life model reads, and their likelihoods for a drawn world. */
export const sim = { manifest: read('manifest.json'), futures: Object.fromEntries(FUTURE_IDS.map((f) => [f, { indicators: read(`futures/${f}/indicators.json`) }])) } as unknown as SimulationData;
export const context = (future: WorldId): LifeContext => lifeContext(sim, lifeData, future);

export const RATES = ['jobLoss', 'illness', 'death', 'separation', 'partner', 'birth'] as const;
export type RateId = (typeof RATES)[number];
/** `cases`: years lived in which it could happen; `expected`: the chances of those years added up; `hits`: how often it did. */
export type Rate = { cases: number; expected: number; hits: number };

/** Adds one year of one life: the chances beforehand, and what then happened. */
function countYear(rates: Record<RateId, Rate>, chances: Partial<Record<RateId, number>>, after: State) {
  const happened: Record<RateId, boolean> = {
    jobLoss: after.lostJob, illness: after.ill, death: !after.alive,
    separation: after.separated, partner: after.partner, birth: after.childBorn,
  };
  for (const id of RATES) {
    const p = chances[id];
    if (!p) continue;
    rates[id].cases++;
    rates[id].expected += p;
    if (happened[id]) rates[id].hits++;
  }
}

export const emptyRates = () => Object.fromEntries(RATES.map((r) => [r, { cases: 0, expected: 0, hits: 0 }])) as Record<RateId, Rate>;

export const AGES = ['under45', '45to64', '65plus'] as const;
export type AgeId = (typeof AGES)[number];
/**
 * Deaths of people with and without a long-lasting illness. `cases`: years begun; `expected`: the published rate of each of those
 * years added up, the same for ill and well; `hits`: how many died.
 */
export type Deaths = Record<'ill' | 'well', Record<AgeId, Rate>> & { cells: Record<string, Cell> };
/** The same for one sex and year of age. */
export type Cell = { age: number; ill: Count; well: Count };
type Count = { cases: number; hits: number };
const byAges = () => Object.fromEntries(AGES.map((a) => [a, { cases: 0, expected: 0, hits: 0 }])) as Record<AgeId, Rate>;
export const emptyDeaths = (): Deaths => ({ ill: byAges(), well: byAges(), cells: {} });

/**
 * How many times as often ill people died as others of the same sex and age (Mantel-Haenszel). Ages taken together would mislead:
 * the ill are mostly the older ones.
 */
export function illRatio(cells: readonly Cell[]): number {
  let [ill, well] = [0, 0];
  for (const c of cells) {
    const all = c.ill.cases + c.well.cases;
    if (all === 0) continue;
    ill += (c.ill.hits * c.well.cases) / all;
    well += (c.well.hits * c.ill.cases) / all;
  }
  return ill / well;
}

export type Lived = {
  character: Character;
  /** Position of the person in the list. */
  who: number;
  /** One view a year, for as long as the life lasts. */
  views: LifeView[];
  /** For each year: lived on less than the basic costs. */
  short: boolean[];
  pay: number[];
  /** For each year: does not own, lives here, and has the deposit, the fees and the income for a loan (or the whole price). */
  couldBuy: boolean[];
  /** The loan as a share of the price, in %, for each home they bought with one. */
  loans: number[];
  /** The pension a month earned abroad by the end of the life, by them and by the partner they have then. */
  abroadPension: number;
  partnerAbroadPension: number;
};

/** For a home bought in the year just lived: the loan as it was taken, worked back from the payment, as a share of the price, in %. */
function loanShare(run: Run, s: State): number {
  const { n } = run;
  const years = Math.min(n('loan.years'), Math.floor(n('loan.maxAge') - (s.age - 1)));
  const payment = s.payment * (1 + n('cost.inflation') / 100);
  return (100 * payment) / paymentFor(run, 1, years) / priceIn(run, s.place, s.size, s.i - 1);
}

/** Every person's life, `lives` times, making ordinary decisions as often as people do. */
export function liveAll(people: readonly Character[], ctx: LifeContext, lives: number, rates = emptyRates(), deaths = emptyDeaths(), family?: Family): Lived[] {
  return people.flatMap((character, who) =>
    Array.from({ length: lives }, (_, k) => {
      const run = newRun(character, ctx, `report${who}-${k}`, true);
      const s = start(run);
      const views = [viewOf(run, s)];
      const short = [s.short];
      const pay = [ownIncome(run, s)];
      const could = () => !s.abroad && !owns(s) && typeof buyPlan(run, s) !== 'string';
      const couldBuy = [could()];
      const loans: number[] = [];
      let ended = false;
      let parted = false;
      while (s.alive && s.i < LAST) {
        const chances = {
          jobLoss: lossChance(run, s), illness: illnessChance(run, s), death: dyingChance(run, s),
          separation: separationChance(run, s), partner: partnerChance(run, s), birth: ordinaryBirth(run, s),
        };
        const health = s.ill ? 'ill' : 'well';
        const cell = (deaths.cells[`${character.gender} ${s.age}`] ??= { age: s.age, ill: { cases: 0, hits: 0 }, well: { cases: 0, hits: 0 } });
        cell[health].cases++;
        const dies = deaths[health][s.age < 45 ? 'under45' : s.age < 65 ? '45to64' : '65plus'];
        dies.cases++;
        dies.expected += deathChance(run, character.gender, s.age);
        s.lostJob = s.separated = s.childBorn = false;
        const owned = owns(s);
        const before = family && { ...s };
        step(run, s, undefined, undefined);
        if (!owned && s.tenure === 'loan') loans.push(loanShare(run, s));
        countYear(rates, chances, s);
        parted ||= s.separated;
        if (family && before && countFamily(family, run, before, s, parted)) ended = true;
        if (!s.alive) {
          dies.hits++;
          cell[health].hits++;
        }
        if (!s.alive) break;
        views.push(viewOf(run, s));
        short.push(s.short);
        pay.push(ownIncome(run, s));
        couldBuy.push(could());
      }
      if (family) {
        const some = (test: (p: LifeView['people'][number]) => boolean) => +views.some((v) => v.people.some(test));
        family.lives.all++;
        family.lives.needed += some((p) => p.needsHelp !== undefined);
        family.lives.helped += some((p) => p.needsHelp === 'you');
        family.lives.jobEnded += +ended;
      }
      return { character, who, views, short, pay, couldBuy, loans, abroadPension: s.pensionThere, partnerAbroadPension: s.partnerPensionThere };
    }),
  );
}

export type Tested = {
  action: ActionId;
  who: number;
  /** Of 100 lives, over the three things this person picked. */
  helped: number;
  hurt: number;
  /** Of 100 lives, for each of the nine things; left out when it means nothing for this person. */
  by: Partial<Record<Matter, readonly [helped: number, hurt: number]>>;
  /** Average difference in what they own in 2040, savings and home after loans. */
  wealth: number;
};

/** Every action that is possible for these people in a year (2026, before any choice, unless said otherwise), over 100 lives each. */
export function testActions(people: readonly Character[], ctx: LifeContext, only: readonly ActionId[] = ACTION_IDS, choices: Choices = {}, year: Year = 2026, seedOf = (who: number) => `report${who}`): Tested[] {
  return people.flatMap((character, who) => {
    const life = { character, seed: seedOf(who) };
    return optionsIn(life, ctx, choices, year)
      .filter((o) => o.possible && only.includes(o.id))
      .map(({ id }) => {
        const all = pairs(life, ctx, choices, year, id, MATTERS);
        const by: Tested['by'] = {};
        for (const m of MATTERS) {
          if (all.every((p) => p.changes[m] === null)) continue;
          by[m] = [all.filter((p) => p.changes[m] === 1).length, all.filter((p) => p.changes[m] === -1).length];
        }
        const sums = all.map((p) => character.matters.reduce((sum, m) => sum + (p.changes[m] ?? 0), 0));
        const ends = all.flatMap((p) => (p.wealth === null ? [] : [p.wealth]));
        return { action: id, who, helped: sums.filter((v) => v > 0).length, hurt: sums.filter((v) => v < 0).length, by, wealth: ends.reduce((a, b) => a + b, 0) / Math.max(1, ends.length) };
      });
  });
}

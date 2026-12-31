/*
 * "Where does this come from?" on the page of 2040, for what is not about one meter: the counts of the 100 lives and the table of
 * the three futures.
 */
import type { LifeNumberId } from '../../life/numbers';
import { WORK_KINDS, type Character, type LifeContext, type LifeNumbers, type LifeView, type Ref } from '../../life/types';
import { usualPrice } from '../../life/homes';
import { abroadId, birthId, deathIds, helpNowId, illDeathIds, illnessId, partnerId, separationId } from '../../life/engine/chances';
import { usualPartnerAge } from '../../life/engine/state';
import { city, numbers } from '../../life/words';
import { meterRefs, type Traced } from './meterRefs';

/** The chances of a year are drawn at the age at its start: 14 of them from 2026 to 2039. */
const DRAWS = 14;
const CITY_LINE = 'The numbers of the city move every year. The ones here are those of 2040.';

const isOf = (work: string | undefined) => WORK_KINDS.find((k) => k === work);
const isPublic = (kind: string) => kind === 'public' || kind === 'education' || kind === 'care';

/** What moves the counts of 100 lives like this person's, for the ages they pass through. */
export function hundredRefs(c: Character, n: LifeNumbers): Traced {
  const ages = Array.from({ length: DRAWS }, (_, i) => c.age + i);
  const [young, over50, fertile] = [ages.some((a) => a < 30), ages.some((a) => a >= 50), ages.filter((a) => a < 45)];
  const works = c.work !== 'retired';
  const usual = (age: number) => usualPartnerAge({ c, n: (id, neutral = 0) => n[id]?.mid ?? neutral }, age);
  // Today's partner has their own age; one they meet later has the usual one.
  const partners = [...ages.map(usual), ...(c.partner ? ages.map((_, i) => (c.partnerAge ?? usual(c.age)) + i) : [])];
  const couples = partners.map((p, k) => (p + ages[k % DRAWS]) / 2);
  const parents = (['mother', 'father'] as const).flatMap((who) => {
    const told = c.parents?.[who];
    return told === undefined ? [] : [told === 'unknown' ? c.age + n[who === 'mother' ? 'parents.motherOlder' : 'parents.fatherOlder'].mid : told];
  });
  const known = isOf(c.work) ?? isOf(c.lastWork);
  const kinds = known ? [known] : WORK_KINDS;
  const retireIds: LifeNumberId[] = [
    ...(c.gender === 'man' ? [] : (['retire.ageWoman2026', 'retire.ageWoman2035'] as const)),
    ...(c.gender === 'woman' ? [] : (['retire.ageMan'] as const)),
  ];
  const retires = c.age + DRAWS >= Math.min(...retireIds.map((id) => n[id].mid));
  const owner = c.home === 'own' || c.home === 'loan';
  const list = (yes: boolean, ...ids: LifeNumberId[]): Ref[] => (yes ? numbers(...ids) : []);
  const refs: Ref[] = [
    // have work, lost a job
    ...list(works, 'jobLoss.base'),
    ...list(works && young, 'jobLoss.under30'),
    ...list(works && over50, 'jobLoss.over50'),
    ...list(works && kinds.some(isPublic), 'jobLoss.public'),
    ...list(works && kinds.some((k) => !isPublic(k)), 'jobLoss.private'),
    ...list(works, ...kinds.map((k) => `exposure.${k}` as const), 'jobLoss.aiPass', 'jobLoss.unemploymentPass'),
    ...list(works, 'ordinary.jobChange', 'odds.loseJob.tenure.under1', 'ordinary.course', 'act.course.jobLoss'),
    ...list(c.work === 'student', 'student.finishAge', 'jobFind.firstJob'),
    ...list(works, 'jobFind.year', 'jobFind.later'),
    ...list(works && over50, 'jobFind.over50'),
    ...list(works, 'jobFind.unemploymentPass', 'act.abroad.job'),
    ...list(works && !c.ill, 'illness.stopWork'),
    ...list(works && retires, ...retireIds),
    ...list(works && parents.length > 0, 'help.given', 'act.care.stopsWork', ...parents.flatMap((p) => ages.map((_, i) => helpNowId(p + i))), 'help.dies'),
    // own a home: whoever owns one alone keeps it
    ...list(!owner || c.partner, 'ordinary.buy', `price.${c.place}`, 'home.family', 'home.priceFollowsRent', 'home.buyFees', 'loan.deposit', 'loan.rate', 'loan.years', 'loan.maxShare', 'loan.maxAge', 'home.sellFees'),
    // move out alone: rent to pay leaves less for a home of their own
    ...list(c.home === 'parents', 'ordinary.leaveParents'),
    // live abroad
    ...list(true, ...ages.map(abroadId), 'act.abroad.returns'),
    // live with a partner, separated
    ...list(true, ...ages.map(partnerId), ...couples.map(separationId)),
    ...list(c.gender !== 'other', 'partner.olderMan'),
    // had a child
    ...list(fertile.length > 0, ...fertile.map(birthId)),
    ...list(fertile.length > 0 && c.children.length === 0, 'ordinary.birthFirst'),
    ...list(fertile.length > 0 && c.children.length < 2, 'ordinary.birthSecond'),
    ...list(fertile.length > 0, 'ordinary.birthThird'),
    // have an illness
    ...list(!c.ill, ...ages.map(illnessId), 'illness.women', 'illness.airPass'),
    // died, or lost their partner
    ...list(true, ...[...ages, ...partners].flatMap(deathIds)),
    // who said whether they are ill has the risk of the ill or of the others
    ...list(c.ill !== undefined, ...ages.flatMap(illDeathIds)),
    ...(works ? city('unemployment', 'tasksAutomatedShare') : []),
    ...(!owner || c.partner ? city('avgRentEur') : []),
    ...(fertile.length > 0 ? city('birthsPerWoman') : []),
    ...(c.ill ? [] : city('airQualityPm25')),
  ];
  return {
    refs: once(refs),
    lines: [
      'The game lives 100 lives from 2026 with your answers. Each has luck of its own, and changes something only as often as people ordinarily do.',
      'Counted at the end of 2040, among those still living: who has work, owns a home, lives abroad, lives with a partner or has a long-lasting illness at that time, and who lost a job, separated or had a child at any time since 2026. The deaths are counted among all 100.',
      ...(c.ill ? ['You told us that you have a long-lasting illness. In this model it stays, so every one of the 100 has one.'] : []),
      ...(!owner || c.partner ? ['Who can pay for a home also depends on their pay, costs and savings. Those numbers are on the page “How this works”.'] : []),
      CITY_LINE,
    ],
  };
}

export type There = { title: string; records: { view: LifeView }[] };

/** What stands behind the table of the same life in each future: the numbers of every row, in every future. */
export function futuresRefs(lives: There[], c: Character, changed: boolean): Traced {
  const each = lives.map(({ title, records }) => {
    const lived = records.map((r) => r.view);
    const traced = c.matters.map((m) => meterRefs(m, lived, c));
    return { title, refs: traced.flatMap((t) => t.refs), lines: [...new Set(traced.flatMap((t) => t.lines))] };
  });
  const everywhere = (line: string) => each.every((f) => f.lines.includes(line));
  return {
    refs: once(each.flatMap((f) => f.refs)),
    lines: [
      `Each column is 2040 in this life, lived in that future: the same answers${changed ? ', the same choices' : ''} and the same luck. The numbers about people are the same in all ${lives.length === 3 ? 'three' : 'of them'}; the numbers of the city differ.`,
      ...each[0].lines.filter(everywhere),
      ...each.flatMap((f) => f.lines.filter((l) => !everywhere(l)).map((l) => `${f.title}: ${l}`)),
      CITY_LINE,
    ],
  };
}

/** Where the worth of the homes in the comparison comes from. */
export const homeRefs = (views: LifeView[], ctx: LifeContext): Ref[] => {
  const owned = views.filter((v) => v.home.worth !== undefined);
  const places = [...new Set(owned.map((v) => v.home.place))];
  const large = owned.some((v) => v.home.worth! > 1.001 * usualPrice(ctx, v.home.place, v.year));
  return owned.length === 0 ? [] : [...numbers(...places.map((p) => `price.${p}` as const), ...(large ? (['home.family'] as const) : []), 'home.priceFollowsRent'), ...city('avgRentEur'), ...(owned.some((v) => v.home.owed) ? numbers('loan.rate') : [])];
};

const once = (refs: Ref[]): Ref[] => [...new Map(refs.map((r) => [JSON.stringify(r), r])).values()];

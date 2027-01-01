/*
 * Lives of today in the words of versions 1 and 2, so that the fingerprints made then still show that the numbers, the years and all other
 * words of a life are the same. Played lives showed that these sentences were wrong or said too little; only they are put back here:
 * 1. A debt is told as part of the year just lived ("Over the last year ..."), not as if it were so now.
 * 2. A month that goes from money left to short, or back, is told in that year. In a year without other news it was a quiet year.
 * 3. A year in which pensions are not raised says what that takes from them; before, a sentence of its own said that the income went down.
 * 4. Between €2.50 and €5 left or short, the sentence says the €5 that the money of the month shows, not "about equal".
 * 5. How long someone looked for work is told in the first year of any search, not only after a job lost in that year.
 * 6. A new job after looking for a better-paid one is compared with what the old job would pay now, not with the pay of the year before;
 *    and a year in which none is found says that pay goes on, unless that job is lost in the same year.
 * 7. What an event of chance rests on ("Why?") is new, and the risk of a new job has another number behind it (oldTenure in testNumbers.ts).
 */
import type { Year } from '../../src/data/years';
import type { LifeNumberId } from '../../src/life/numbers';
import type { LifeEvent, YearRecord } from '../../src/life/types';
import { about, city, eur, numbers } from '../../src/life/words';

const debt = (text: string) =>
  text
    .replace(/^Over the last year your savings ran out: /, 'Your savings are gone, and ')
    .replace(/^Over the last year what came in was not enough: /, 'What comes in is not enough: ')
    .replace('nothing was left for', 'nothing is left for')
    .replace('you lived on', 'you live on')
    .replace(/^Over the last year your savings ran out, and you now owe/, 'Your savings are gone, and you owe')
    .replace(/^You now owe/, 'You owe')
    .replace(', and you now owe', ', and you owe');

const equal = (text: string, left: number) => (Math.abs(left) < 5 ? text.replace(/you (have|are) about €\d+ (left|short) each month/, 'what comes in and what goes out are about equal') : text);

/** `before`, `after`: their pay in the year before and in this one. */
const raise = (text: string, before: number, after: number) => {
  const same = Math.abs(after - before) < 5;
  return text
    .replace(/^You move to a new employer, .*$/, `You move to a new employer, ${same ? 'at about the same pay' : `for ${about(after)} a month, ${eur(after - before)} ${after > before ? 'more' : 'less'} than before`}.`)
    .replace(/^You look for a better-paid job and find none(\.$| this year; .*$)/, 'You look for a better-paid job and do not get one this year.');
};

/** For someone on their own. `payOfMove`: what a new job chosen in a year pays. `little`: the smallest change in money that counts (`little.money`). */
export function oldWords(years: YearRecord[], little: number, payOfMove?: (year: Year) => number): YearRecord[] {
  /** The pension fell in a year in which pensions were not raised, by enough to be told. */
  const lost = (r: YearRecord, k: number): LifeEvent[] => {
    const by = k > 0 ? r.view.work.pay - years[k - 1].view.work.pay : 0;
    if (Math.abs(by) < little || !r.events.some((e) => e.kind === 'pensionFrozen')) return [];
    return [{ kind: 'income', turning: false, text: `Your own income goes ${by > 0 ? 'up' : 'down'} by about ${eur(by)} a month.`, refs: [...numbers('pay.growthPass', 'pay.pensionGrowthPass'), ...city('gdpPerPerson')] }];
  };
  return years.map((r, k) => ({
    ...r,
    events: r.events.map(({ why: _why, ...e }) => ({ ...e, refs: e.refs.map((ref) => ('number' in ref && ref.number === 'odds.loseJob.tenure.under1' ? { number: 'act.raise.newJobRisk' as LifeNumberId } : ref)) })).flatMap((e): LifeEvent[] => {
      if (e.kind === 'debt') return [{ ...e, text: debt(e.text) }];
      if (e.kind === 'action' && k > 0) {
        // Who loses the new job in the same year: the year shows no pay of it any more.
        const lostAgain = r.events.some((x) => x.kind === 'jobLost');
        // Its parts in the order of then: the fingerprint is one of the text.
        const inOrder = e.text.startsWith('You look for a better-paid job') ? { kind: e.kind, text: '', turning: e.turning, refs: e.refs } : e;
        return [{ ...inOrder, text: raise(e.text, years[k - 1].view.work.pay, lostAgain && payOfMove ? payOfMove(years[k - 1].view.year) : r.view.work.pay) }];
      }
      if (e.kind === 'pensionFrozen') return [{ ...e, text: 'Pensions are not raised this year.' }];
      if (e.kind === 'balance') return r.events.length === 1 ? [{ ...e, kind: 'quiet', turning: false, text: equal(e.text, r.view.money.left) }] : [];
      if (e.kind === 'jobFound' && !r.events.some((x) => x.kind === 'jobLost')) return [{ ...e, text: e.text.replace(/ after about (a month|\d+ months)/, '') }];
      if (e.kind === 'quiet') return [{ ...e, text: equal(e.text, r.view.money.left) }];
      return [e];
    }).concat(lost(r, k)),
  }));
}

/* What was changed in a year and what became of it: every change, in the order in which they were chosen. */
import { Fragment } from 'react';
import { actionTitles } from '../../life/actions';
import type { ActionId, Done, LifeView, YearRecord } from '../../life/types';
import { resultWords } from './lifeWords';

/** What became of the changes of the year before this record. */
export const doneOf = ({ action, also = [] }: Pick<YearRecord, 'action' | 'also'>): Done[] => (action ? [action, ...also] : []);

export type Told = { id: ActionId; title: string; result: string };
/** The same in words. `before`: the year in which they were chosen. */
export function toldOf(record: YearRecord | undefined, before: LifeView | undefined): Told[] {
  const all = record && before ? doneOf(record) : [];
  if (all.length === 0) return [];
  const titles = actionTitles(all.map((d) => ({ id: d.id, no: d.result === 'notPossible' })), before!);
  return all.map((d, i) => ({ id: d.id, title: titles[i], result: resultWords(d) }));
}

/** "Your change in 2031: " or "Your changes in 2031: ". */
export const leadOf = (told: readonly Told[], year: number) => `Your change${told.length > 1 ? 's' : ''} in ${year}: `;

/** "Take a hobby course. It worked. Buy a flat. Not possible." `lead` stands before the first; `mark` lights the sentence being read. */
export function Did({ told, lead = '', mark = () => undefined }: { told: readonly Told[]; lead?: string; mark?: (sentence: number) => string | undefined }) {
  return (
    <>
      {told.map(({ id, title, result }, i) => (
        <Fragment key={id}>
          {i > 0 && ' '}
          <span className={mark(2 * i)}>{i === 0 && lead}<strong>{title}</strong>.</span>{' '}
          <span className={mark(2 * i + 1)}>{result}.</span>
        </Fragment>
      ))}
    </>
  );
}

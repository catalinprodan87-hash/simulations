/*
 * "Why?": how likely something that luck decided was, for people like the reader, and each step from the usual chance to it. It tells
 * good and bad news in the same words, and every number in it leads to where it comes from.
 */
import { useId, useState } from 'react';
import type { Year } from '../../data/years';
import type { LifeEvent, Ref, Why, YearRecord } from '../../life/types';
import { Sheet } from '../Sheet';
import type { WhereAsked } from './Where';
import { aboutEvent, barOf, largestOf, SHOWN, stepWords, tellWhy, type WhyAbout, type WhyGroup } from './whyWords';
import './Why.css';

export type WhyAsked = {
  /** What it is about, as it stands on the screen: the sentence of an event, or the name of a chance. */
  title: string;
  why: Why;
  about: WhyAbout;
  /** Years behind now it was "in 2031"; a chance told before it comes is about "the year ahead". */
  year: Year;
  ahead?: true;
};

const LUCK = 'Luck decided: with the same chance it happens to some people and not to others.';
const LUCK_AHEAD = 'Luck decides: with the same chance it happens to some people and not to others.';
/** Said of a death: true of the model, where only age, illness, the need of help and schooling move it. */
const DEATH = 'When someone dies is chance. Nothing you chose in this life changed it.';

/** The numbers of factors.ts compare two groups; a step compares with everybody (life/odds.ts). */
const COMPARED = 'The numbers below compare one group of people with another. The step compares with the average of everybody of that age, so it can be smaller, or point the other way.';
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function WhyBody({ asked: { why, about, year, ahead }, onWhere }: { asked: WhyAsked; onWhere: (asked: WhereAsked) => void }) {
  const told = tellWhy(why, about, ahead ? 'in the year ahead' : `in ${year}`);
  const chance = `The chance of ${about.what}`;
  const all = [...told.groups.flatMap((g) => g.steps.map((s) => s.times)), ...(told.rest ? [told.rest.times] : [])];
  const where = (what: string, words: string, refs: Ref[], world: boolean) =>
    onWhere({
      title: `${chance}. ${what}`,
      refs,
      lines: [
        `${words}.`,
        ...(refs.some((r) => 'number' in r && r.number.startsWith('odds.')) ? [COMPARED] : []),
        ...(world && ahead ? [`This is about the year after ${year}, so it rests on what can be expected of that year. Below is the city in ${year}.`] : []),
      ],
    });
  const row = (key: number, what: string, times: number, refs: Ref[], world = false) => {
    const words = stepWords(times);
    return (
      <li key={key}>
        <button type="button" className="whysheet__step" onClick={() => where(what, words, refs, world)}>
          <span className="whysheet__words">
            <strong>{what}</strong>
            <span className="visually-hidden">. </span>
            <span>{words}</span>
          </span>
          <span className="whysheet__bar" aria-hidden="true">
            <i data-way={times > 1 ? 'up' : 'down'} style={{ width: `${barOf(times, all) / 2}%` }} />
          </span>
          <span className="visually-hidden">. Where does this come from?</span>
        </button>
      </li>
    );
  };
  const names: Record<WhyGroup['from'], string> = {
    you: about.partner ? 'What you told about your partner' : 'What you told', life: 'This life so far', world: ahead ? 'The year ahead' : `The year ${year}`, choice: 'What you chose',
  };
  // Of a long list the five largest stand first; the others, and the smaller things together, wait behind "Show all".
  const steps = told.groups.flatMap((g) => g.steps);
  const count = steps.length + (told.rest ? 1 : 0);
  const first = count > SHOWN ? largestOf(steps) : new Set(steps);
  const groups = (wanted: boolean) => told.groups.map(({ from, steps: of }) => {
    const here = of.filter((s) => first.has(s) === wanted);
    if (count > SHOWN) here.sort((a, b) => Math.abs(Math.log(b.times)) - Math.abs(Math.log(a.times)));
    return here.length > 0 && <Group key={from} name={names[from]}>{here.map((s, i) => row(i, capital(s.what), s.times, s.refs, from === 'world'))}</Group>;
  });
  const rest = told.rest && <Group name="The rest">{row(0, 'Smaller things together', told.rest.times, told.rest.refs)}</Group>;
  return (
    <div className="whysheet">
      <h4 className="whysheet__what">{chance}</h4>
      <p className="whysheet__usual">{told.usual}</p>
      {told.own ? <p className="whysheet__own">{told.own}</p> : why.steps.length === 0 && why.chance < 100 && <p>The game knows nothing that makes it more or less likely than that.</p>}
      <button type="button" className="whysheet__link" onClick={() => onWhere({ title: told.usual, refs: why.refs })}>
        Where does this come from? <span className="visually-hidden">The usual chance</span>
      </button>
      {all.length > 0 && (
        <>
          <p className="whysheet__small" aria-hidden="true">Bars to the left of the line: less likely. To the right: more likely.</p>
          {groups(true)}
          {count > SHOWN ? (
            <details className="whysheet__more">
              <summary>Show all {count} <span className="whysheet__small">({count - first.size} more)</span></summary>
              {groups(false)}
              {rest}
            </details>
          ) : rest}
          {told.all && <p><strong>{count > SHOWN ? told.all.replace('All together', `All ${count} together`) : told.all}</strong></p>}
          {told.held && <p>{told.held}</p>}
          <p className="whysheet__small">The steps are multiplied with each other. Open one to see where it comes from. They say what goes together in groups of people, not what caused this.</p>
        </>
      )}
      <p className="whysheet__luck">{about.death ? DEATH : ahead ? LUCK_AHEAD : LUCK}</p>
    </div>
  );
}

function Group({ name, children }: { name: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <h5 className="whysheet__from" id={id}>{name}</h5>
      <ul role="list">{children}</ul>
    </section>
  );
}

type ButtonProps = { asked: WhyAsked[]; /** What a screen reader hears behind the word. */ about: string; className?: string; onWhere: (asked: WhereAsked) => void };

/** Opens the answer in a dialog, which gives the focus back to this button. Of several things, each one stands folded under its own sentence. */
export function WhyButton({ asked, about, className = 'game__link', onWhere }: ButtonProps) {
  const [open, setOpen] = useState(false);
  // "Why?" beside a death would ask for a reason, and there is only how likely it was.
  const words = asked.every((a) => a.about.death) ? 'How likely was this?' : 'Why?';
  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {words} <span className="visually-hidden">{about}</span>
      </button>
      {open && (
        <Sheet title={words} onClose={() => setOpen(false)}>
          {asked.length === 1 ? (
            <>
              <p className="whysheet__title">{asked[0].title}</p>
              <WhyBody asked={asked[0]} onWhere={onWhere} />
            </>
          ) : asked.map((a, i) => (
            <details key={i} className="whysheet__one" open={i === 0}>
              <summary>{a.title}</summary>
              <WhyBody asked={a} onWhere={onWhere} />
            </details>
          ))}
        </Sheet>
      )}
    </>
  );
}

export const whyOf = (e: LifeEvent, year: Year): WhyAsked[] => (e.why ? [{ title: e.text, why: e.why, about: aboutEvent(e), year }] : []);

/** On the card of a year: everything luck decided in it, but for a death. That is asked under "More about", beside its own sentence. */
export function WhyOfYear({ record, onWhere }: { record: YearRecord; onWhere: (asked: WhereAsked) => void }) {
  const { year } = record.view;
  const asked = record.events.flatMap((e) => whyOf(e, year)).filter((a) => !a.about.death);
  return asked.length > 0 ? <WhyButton asked={asked} about={`What luck decided in ${year}`} className="yearcard__why" onWhere={onWhere} /> : null;
}

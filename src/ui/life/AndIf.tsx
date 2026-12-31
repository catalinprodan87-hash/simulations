/*
 * "And if?": something the reader picks happens in a year the reader picks, over 100 lives like theirs, with it and without it.
 * During a life their own coming luck is not shown; on the 2040 page their own life with it stands beside the life as it was.
 * Nothing here changes the life.
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { FIRST_YEAR, LAST_YEAR, YEARS, type SimulationData, type Year } from '../../data/schema';
import { unchanged } from '../../life/choices';
import { LITTLE, ifInLife, whyNotIf } from '../../life/engine';
import type { LivesClient } from '../../life/livesClient';
import { MATTER_LABELS, describe } from '../../life/meters';
import type { LifeNumberId } from '../../life/numbers';
import { IF_EVENTS, type AndIf, type Choices, type IfEvent, type IfResult, type Life, type LifeContext, type LifeView, type Matter, type Names, type PersonId, type Ref, type Tally, type WorldId, type YearRecord } from '../../life/types';
import { namesOf } from '../../life/peopleWords';
import { numbers } from '../../life/words';
import { useStill } from '../../scene/media';
import { Sheet } from '../Sheet';
import { MiddleChart, MiddleKey } from './MiddleChart';
import type { WhereAsked } from './Where';
import { wealthLine } from './ChangeCard';
import { inTheHome } from './lifeWords';
import { meterRefs } from './meterRefs';
import './AndIf.css';

export const IF_LABELS: Record<IfEvent, string> = {
  loseJob: 'You lose your job',
  partnerLosesJob: 'Your partner loses their job',
  ill: 'You fall ill for a long time',
  partnerIll: 'Your partner falls ill for a long time',
  parentNeedsHelp: 'A parent of yours starts needing help every day',
  separate: 'You and your partner separate',
  meetPartner: 'You meet someone and move in together',
  partnerDies: 'Your partner dies',
};

/** Below this many lives the counts of better and worse say nothing. */
export const FEW_LIVES = 20;

const jobRefs: LifeNumberId[] = ['jobLoss.base', 'jobLoss.under30', 'jobLoss.over50', 'jobLoss.public', 'jobLoss.private', 'jobLoss.unemploymentPass', 'jobLoss.aiPass', 'jobFind.year', 'jobFind.later'];
const illRefs: LifeNumberId[] = ['illness.under30', 'illness.30to44', 'illness.45to59', 'illness.60plus', 'illness.women', 'illness.payLoss', 'illness.stopWork'];
/** The numbers behind each event itself; what followed brings its own. */
const EVENT_REFS: Record<IfEvent, LifeNumberId[]> = {
  loseJob: jobRefs,
  partnerLosesJob: jobRefs,
  ill: illRefs,
  partnerIll: illRefs,
  parentNeedsHelp: ['help.now65to74', 'help.now75to84', 'help.now85plus', 'help.given', 'help.dies'],
  separate: ['separation.under40', 'separation.over40', 'separation.pays', 'separation.childrenStayWoman', 'home.sellFees'],
  meetPartner: ['ordinary.partnerUnder40', 'ordinary.partnerOver40', 'ordinary.partnerOver60', 'ordinary.partnerWorks'],
  partnerDies: [
    'death.man18to29', 'death.man30to44', 'death.man45to59', 'death.man60to69', 'death.man70to79', 'death.man80plus', 'death.man90plus',
    'death.woman18to29', 'death.woman30to44', 'death.woman45to59', 'death.woman60to69', 'death.woman70to79', 'death.woman80plus', 'death.woman90plus',
  ],
};

/** What own words filled in. */
export type AndIfFill = { event?: IfEvent; year?: number };

export type AndIfProps = {
  sim: SimulationData;
  client: LivesClient;
  contexts: Record<WorldId, LifeContext>;
  life: Life;
  future: WorldId;
  choices: Choices;
  /** The year the 100 lives go on from: the one being lived, or 2026 from the 2040 page. */
  now: Year;
  /** The years from 2026 to `now`, for where the numbers come from. */
  lived: LifeView[];
  /** The reader's whole life, on the 2040 page only. */
  own?: YearRecord[];
  /** The names the reader gave, for the sentences of their own life. */
  names?: Names;
  fill?: AndIfFill;
  onWhere: (asked: WhereAsked) => void;
  onClose: () => void;
};

/** On the 2040 page the reader's own life stands beside the 100, and these start without any change they made, a plan for saving included. */
const changedIn = (own: YearRecord[] | undefined, life: Life) => own !== undefined && (own.some((r) => r.action !== undefined) || Object.keys(life.plans ?? {}).length > 0);
const useStart = (life: Life, own: YearRecord[] | undefined) => {
  const without = own !== undefined;
  return useMemo<Life>(() => (without ? unchanged(life) : life), [life, without]);
};

export function AndIfView(props: AndIfProps) {
  const { life, contexts, future, choices, now, own, fill, onClose } = props;
  const ctx = contexts[future];
  const after = useMemo(() => YEARS.filter((y) => y > now), [now]);
  const [event, setEvent] = useState(fill?.event);
  const [year, setYear] = useState<Year>(() => after.find((y) => y === fill?.year) ?? after[0] ?? LAST_YEAR);
  /** The question put to the 100 lives: the one picked, once asked for. */
  const [asked, setAsked] = useState<AndIf>();
  /** Own words named a year that cannot be asked: said until the reader picks a year. */
  const [picked, setPicked] = useState(false);
  const instead = !picked && fill?.year !== undefined && fill.year !== year && after.length > 0;
  const changed = changedIn(own, life);
  const from = useStart(life, own);
  const why = useMemo(
    () => new Map(after.length === 0 ? [] : IF_EVENTS.map((e) => [e, whyNotIf(from, ctx, choices, now, { event: e, year })])),
    [after, from, ctx, choices, now, year],
  );
  const listId = useId();
  const yearId = useId();

  return (
    <Sheet title="And if?" onClose={onClose}>
      <div className="andif">
        <p>
          {changed
            ? `These 100 lives start as you were in ${now}. The changes you made are not in them; they are in your own life, shown after them.`
            : own
            ? `These are 100 lives like yours from ${now} on. Your own life with it is shown after them.`
            : `These are 100 lives like yours from ${now} on. What will happen in your own life is not shown.`}
        </p>
        <p>Nothing here changes your life.</p>
        {after.length === 0 ? (
          <p>{LAST_YEAR} is the last year of this life.</p>
        ) : (
          <form
            className="andif__form"
            onSubmit={(e) => {
              e.preventDefault();
              if (event && why.get(event) === null) setAsked({ event, year });
            }}
          >
            <p className="andif__year">
              <label htmlFor={yearId}>In which year</label>
              <select id={yearId} value={year} onChange={(e) => {
                setYear(Number(e.target.value) as Year);
                setPicked(true);
                setAsked(undefined);
              }}>
                {after.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </p>
            {instead && <p>{fill.year! > LAST_YEAR ? `This life ends in ${LAST_YEAR}` : 'That year is not ahead of you'}; {year} is shown.</p>}
            <h4 className="andif__h4" id={listId}>What could happen</h4>
            <ul className="andif__events" role="list" aria-labelledby={listId}>
              {IF_EVENTS.map((e) => {
                const reason = why.get(e);
                return (
                  <li key={e}>
                    {reason ? (
                      <p className="andif__not"><span>{IF_LABELS[e]}</span> <small>{reason}</small></p>
                    ) : (
                      <button type="button" className="andif__event" aria-pressed={event === e} onClick={() => {
                        setEvent(e);
                        if (e !== event) setAsked(undefined);
                      }}>
                        {IF_LABELS[e]}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            {event && why.get(event) === null && <button type="submit" className="andif__go">Show what follows</button>}
          </form>
        )}
        {asked && <Answer key={`${asked.event} ${asked.year}`} {...props} q={asked} />}
      </div>
    </Sheet>
  );
}

type Got = { result: IfResult } | { failed: true } | undefined;

/** One question's answer. It is a new one for another question, so nothing of an old one can stay. */
function Answer(props: AndIfProps & { q: AndIf }) {
  const { client, future, life, choices, now, q, own } = props;
  const from = useStart(life, own);
  const [got, setGot] = useState<Got>();
  const [round, setRound] = useState(0);
  useEffect(() => {
    let live = true;
    client.andIf(future, from, choices, now, q).then(
      (result) => live && setGot({ result }),
      (e: unknown) => {
        console.warn(e);
        if (live) setGot({ failed: true });
      },
    );
    return () => {
      live = false;
    };
  }, [client, future, from, choices, now, q, round]);

  const id = useId();
  const still = useStill();
  const heading = useRef<HTMLHeadingElement>(null);
  // It opens below the question, on a phone below the edge of the screen: whoever asked is taken to it.
  const show = () => heading.current?.scrollIntoView?.({ block: 'start', behavior: still ? 'auto' : 'smooth' });
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    show();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  // While the lives are counted there is little below it, so it may not have come all the way up.
  useEffect(() => {
    if (got && document.activeElement === heading.current) show();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [got]);
  const result = got && 'result' in got ? got.result : undefined;
  return (
    <>
      <section className="andif__answer" aria-labelledby={id}>
        <h4 className="andif__h4" id={id} tabIndex={-1} ref={heading}>{IF_LABELS[q.event]} in {q.year}</h4>
        <p role="status">
          {!got ? 'Living 100 lives like yours…'
            : !result ? 'The 100 lives could not be calculated.'
            : result.lives < FEW_LIVES ? `Only ${result.lives} of the 100 lives, too few to compare.`
            : `${result.lives} of the 100 lives count.`}
        </p>
        {got && !result && (
          <button type="button" className="andif__other" onClick={(e) => {
            // The button goes away with the message.
            e.currentTarget.closest('section')?.querySelector('h4')?.focus();
            setGot(undefined);
            setRound(round + 1);
          }}>
            Try again
          </button>
        )}
        {result && <Result {...props} result={result} />}
      </section>
      {own && <OwnLife {...props} own={own} />}
    </>
  );
}

const unique = (refs: Ref[]) => [...new Map(refs.map((r) => [JSON.stringify(r), r])).values()];

function Result({ result, q, life, lived, now, own, onWhere }: AndIfProps & { q: AndIf; result: IfResult }) {
  const { lives, left, after, tally, byMatter, middle, wealth, owned } = result;
  const { matters } = life.character;
  const enough = lives >= FEW_LIVES;
  /** Some of the lives go on to 2040, so there is something to compare that they own. */
  const reach = middle.money?.at(-1)?.with != null;
  const average = wealthLine(wealth);
  const betterId = useId();
  const leftId = useId();
  return (
    <>
      {left.length === 1 && <p>In {left[0].count} of the 100 lives, {left[0].reason}.</p>}
      {left.length > 1 && (
        <div>
          <p id={leftId}>The other {100 - lives} of the 100 lives do not count:</p>
          <ul className="andif__left" aria-labelledby={leftId}>
            {left.map(({ reason, count }) => <li key={reason}>In {count}, {reason}.</li>)}
          </ul>
        </div>
      )}
      {enough && (
        <>
          <h5 className="andif__h5" id={betterId}>Better or worse</h5>
          <p className="andif__small">Each life with it is compared with the same life without it, on average over the years from {q.year} to {LAST_YEAR}.</p>
          <ul className="andif__splits" role="list" aria-labelledby={betterId}>
            <Split name="Everything that matters to you, together" tally={tally} lives={lives} />
            {matters.map((m) => <Split key={m} name={MATTER_LABELS[m]} tally={byMatter[m]} lives={lives} />)}
          </ul>
        </>
      )}
      {after.length > 0 && (
        <>
          <h5 className="andif__h5">What followed</h5>
          <ul className="andif__after" role="list">
            {after.map((a) => (
              <li key={a.text}>
                <strong>{a.of === undefined ? `${a.count} of ${lives} lives:` : `${a.count} of the ${a.of} lives that reach ${LAST_YEAR}:`}</strong> {a.text}
                {a.without !== undefined && <span className="andif__small"> Without it: {a.without} of {a.of ?? lives}.</span>}
              </li>
            ))}
          </ul>
        </>
      )}
      {enough && (
        <>
          <h5 className="andif__h5">The middle life, year by year</h5>
          <p className="andif__small">Each year, half of the lives that go on are above this value and half below it.</p>
          <MiddleKey />
          {matters.map((m) => <MiddleChart key={m} matter={m} points={middle[m] ?? []} />)}
          {reach && (
            <p>
              {average
                ? `With it, ${average.charAt(0).toLowerCase()}${average.slice(1)}`
                : 'With it, what you own in 2040, savings and home together after loans, differs by less than €1,000 on average.'}
              {` Of the ${owned.lives} lives that reach ${LAST_YEAR}, it is at least €1,000 more in ${owned.more || 'none'} and at least €1,000 less in ${owned.less || 'none'}.`}
              {owned.parted > 0 && ` In ${owned.parted} of them the two of you separate later without it, and your home is sold to share what you own; with it, the home stays yours. That large difference in ${owned.parted === 1 ? 'one life' : 'few lives'} moves the average.`}
            </p>
          )}
        </>
      )}
      <button type="button" className="andif__link" onClick={() => onWhere(whereOf(q, result, life, lived, now, changedIn(own, life)))}>
        Where does this come from?
      </button>
    </>
  );
}

function whereOf(q: AndIf, result: IfResult, life: Life, lived: LifeView[], now: Year, changed: boolean): WhereAsked {
  const { matters } = life.character;
  const meters = matters.map((m) => meterRefs(m, lived, life.character));
  return {
    title: `And if? ${IF_LABELS[q.event]} in ${q.year}`,
    refs: unique([...numbers(...EVENT_REFS[q.event]), ...result.after.flatMap((a) => a.refs), ...meters.flatMap((t) => t.refs), ...matters.flatMap((m) => numbers(LITTLE[m]))]),
    lines: [
      `The 100 lives start as yours ${changed ? `was in ${now}, without the changes you made since` : `is in ${now}`}. In each, this is made to happen on the way into ${q.year}, and all other luck stays the same.`,
      'A difference smaller than the last numbers below counts as “about the same”.',
    ],
  };
}

const PARTS = [
  ['helped', 'closer', 'better'],
  ['little', 'same', 'about the same'],
  ['hurt', 'further', 'worse'],
] as const;

/** Of the lives counted, in three patterns with their numbers below; a screen reader gets one sentence instead. */
function Split({ name, tally, lives }: { name: string; tally?: Tally; lives: number }) {
  const id = useId();
  return (
    <li aria-labelledby={id}>
      <span className="andif__of" id={id}>{name}</span>
      {!tally ? (
        <span>Does not apply in any of these lives.</span>
      ) : (
        <div className="tally">
          <p className="visually-hidden">With it, better in {tally.helped} of {lives} lives, about the same in {tally.little}, worse in {tally.hurt}.</p>
          <span className="tally__bar" aria-hidden="true">
            {PARTS.map(([part, look]) => tally[part] > 0 && <i key={part} className={`is-${look}`} style={{ flexGrow: tally[part] }} />)}
          </span>
          <span className="tally__numbers" aria-hidden="true">
            {PARTS.map(([part, look, word]) => <span key={part}><i className={`tally__key is-${look}`} />{tally[part]} {word}</span>)}
          </span>
        </div>
      )}
    </li>
  );
}

/** The reader's own life with it: the same luck otherwise. */
function OwnLife({ life, contexts, future, choices, q, own, names = {} }: AndIfProps & { q: AndIf; own: YearRecord[] }) {
  const { years: withIt, place } = useMemo(() => ifInLife(life, contexts[future], choices, q), [life, contexts, future, choices, q]);
  const id = useId();
  const at = q.year - FIRST_YEAR;
  /** A parent who needs the help only with it, and whom nobody helps in any year. */
  const needs = (r: YearRecord) => r.view.people.filter((p) => p.needsHelp !== undefined).map((p) => p.id);
  const parent = q.event === 'parentNeedsHelp' && withIt[at].view.people.find((p) => p.needsHelp !== undefined && !needs(own[at]).includes(p.id));
  const alone = parent && withIt.slice(at).every((r) => (r.view.people.find((p) => p.id === parent.id)?.needsHelp ?? 'none') === 'none');
  // Whoever comes into the life with it is someone else than the one the reader named, so only those who were there before keep a name.
  const before = own[at - 1].view.people.map((p) => p.id);
  const said = (r: YearRecord, known: (id: PersonId) => boolean) =>
    r.events.map((e, k) => {
      const who = namesOf(e.who?.filter(known), names);
      return <span key={k}>{k > 0 && ' '}{who && <><span className="event__who">{who}</span>{' '}</>}{e.text}</span>;
    });
  const [end, was] = [withIt[withIt.length - 1].view, own[own.length - 1].view];
  return (
    <section className="andif__own" aria-labelledby={id}>
      <h4 className="andif__h4" id={id}>Your own life with it</h4>
      {place === 'none' ? (
        <p>In your own life it has no place in {q.year}, so nothing differs.</p>
      ) : place === 'anyway' ? (
        <p>In your own life it happens in {q.year} anyway, so nothing differs.</p>
      ) : (
        <>
          <p className="andif__small">The same life with the same luck otherwise. Your life stays as it was.</p>
          <h5 className="andif__h5">What happened in {q.year}</h5>
          <dl className="andif__pair">
            <div><dt>With it</dt><dd>{said(withIt[at], (id) => before.includes(id))}</dd></div>
            <div><dt>As it was</dt><dd>{said(own[at], () => true)}</dd></div>
          </dl>
          {alone && <p>In this life nobody is counted as giving your {parent.role} the help, and no figure was found for what follows from that.</p>}
          <h5 className="andif__h5">In {LAST_YEAR}</h5>
          <ul className="andif__things" role="list">
            {life.character.matters.map((m) => <Beside key={m} matter={m} withIt={end} was={was} />)}
          </ul>
        </>
      )}
    </section>
  );
}

function Beside({ matter, withIt, was }: { matter: Matter; withIt: LifeView; was: LifeView }) {
  const id = useId();
  // Savings alone would make a life that kept its flat look poorer than one that sold it.
  const withHome = matter === 'money' && (withIt.home.worth !== undefined || was.home.worth !== undefined);
  const said = (v: LifeView) => {
    const { main, detail } = describe(matter, v);
    return (
      <>
        <span>{main}</span>
        {detail && <small>{detail}</small>}
        {withHome && <small>{inTheHome(v)}</small>}
      </>
    );
  };
  return (
    <li aria-labelledby={id}>
      <h6 className="andif__of" id={id}>{MATTER_LABELS[matter]}</h6>
      <dl className="andif__pair">
        <div><dt>With it</dt><dd>{said(withIt)}</dd></div>
        <div><dt>As it was</dt><dd>{said(was)}</dd></div>
      </dl>
    </li>
  );
}

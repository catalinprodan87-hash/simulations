/* One question on one screen. Choosing from a list moves on; typed and multiple answers have a button for that. */
import { useRef, useState, type FormEvent, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { FIRST_YEAR, type SimulationData } from '../../data/schema';
import type { Start } from '../../life/factors';
import { MAX_MATTERS, type LifeContext, type Matter, type Topic } from '../../life/types';
import { eur, plain } from '../../life/words';
import { WhereButton } from './Events';
import { PLACE_REFS, homePayRanges, placeFacts } from './places';
import { Summary } from './Summary';
import { Where } from './Where';
import {
  CHAPTERS, GENDER_OPTIONS, HOME_OPTIONS, HOUSEHOLD_OPTIONS, ILL_OPTIONS, MATTER_OPTIONS, MAX_AGE, MAX_CHILDREN, MAX_CHILD_AGE, MIN_AGE,
  MAX_PARTNER_AGE, MIN_PARENT_GAP, MIN_PARTNER_AGE, OLDEST_PARENT, PARENTS, PAY_RANGES, SAVINGS_RANGES, SCHOOL_OPTIONS, START_OPTIONS,
  TOPIC_OPTIONS,
  WORK_KIND_OPTIONS, WORK_OPTIONS, answered, atSchool, chapterOf, hasKind, householdOf, isPick, mostYears, oldestChildAt, paysForHome,
  validAge, validChildAge, validParentAge, validPartnerAge, validYears, withChildren, withHome, withHousehold, withPlace, withStart, withWork,
  type Chapter, type Draft, type Option, type Parent, type PickId, type Question, type QuestionId, type SchoolLevel,
} from './questions';

type Props = {
  sim: SimulationData;
  /** The numbers of 2026. */
  ctx: LifeContext;
  question: Question;
  /** Its place in its chapter, and how many questions the chapter has for this person. */
  number: number;
  total: number;
  draft: Draft;
  heading: RefObject<HTMLHeadingElement>;
  /** Keep what is entered so far, without moving. */
  onDraft: (draft: Draft) => void;
  /** This question is answered or skipped: keep that and move on. */
  onAnswer: (draft: Draft) => void;
  /** Open another question to change its answer. */
  onChange: (id: QuestionId) => void;
  /** The last question is done. */
  onDone: () => void;
  onBack: () => void;
};

/** Said on every chapter's page, and again where a question is about health, habits or how a couple gets on. */
export const STAYS = 'It stays on this device, in memory only, unless you choose to save the life.';
const PRIVATE = new Set<QuestionId>(['health', 'smoking', 'alcohol', 'sport', 'sleep', 'mood', 'lonely', 'partnerIll', 'closeness', 'childhood']);

const SKIP_NOTE = 'If you skip this, the game uses the average of people like you.';
/** Where a life has to start somewhere, and skipping means more than that. */
const SKIP_NOTES: Partial<Record<QuestionId, string>> = {
  debts: 'If you skip this, you start without debts, and your chances use the average of people like you.',
  partnerIll: 'If you skip this, your partner starts without one.',
  help: 'If you skip this, the game counts on no help.',
};

const INCOME_HINT = 'Pay, pension or benefit, and maintenance if you get it.';

function hintFor(id: QuestionId, draft: Draft): string | undefined {
  switch (id) {
    case 'education': case 'partnerEducation': return 'Only what is finished counts, not what is still going on.';
    case 'tenure': return `In whole years, from 0 for less than a year to ${mostYears(draft, 'tenure')} at your age.`;
    case 'debts': return 'Loans from a bank or a shop, credit cards, unpaid bills, and money owed to people you know.';
    case 'alcohol': return 'A lot is 60 grams of alcohol or more: about a litre and a half of beer, or most of a bottle of wine.';
    case 'sport': return 'Sport or exercise in your free time, once a week or more. The way to work or to the shops does not count.';
    case 'partnerContract': return 'If your partner does not work, skip this.';
    case 'together': return `In whole years, from 0 for less than a year to ${mostYears(draft, 'together')} at ${draft.partnerAge === undefined ? 'your age' : 'your ages'}.`;
    case 'school': return '“Badly” means marks that may stay below 5 on average in the exam after eight classes. A little under half of pupils do “well”.';
    case 'help': return 'Family or friends who could give you money, not only lend it.';
    case 'age': return `From ${MIN_AGE} to ${MAX_AGE}.`;
    case 'pay':
      return draft.work === 'student' ? `${INCOME_HINT} Help from your parents counts too.` : INCOME_HINT;
    case 'place': return 'If you live somewhere else, choose the one most like yours.';
    case 'savings': return 'All of it together, in euros.';
    case 'health': return 'Count one that limits your daily life. If you’d rather not say, you start without one, and the 100 lives use the average chance of dying.';
    case 'partnerAge':
      return draft.gender === 'other'
        ? 'If you don’t know, the game takes your own age.'
        : 'If you don’t know, the game uses the usual difference in age between partners.';
    case 'parents': return 'Age today. Leave it empty if you don’t know it: the game then uses the usual age. If you’d rather not say, the game leaves your parents out.';
    case 'leaveOut': return 'What you leave out never happens in the game. The results say what was left out.';
    case 'matters': return 'Pick up to five. Each year, suggestions aim for these.';
    default: return undefined;
  }
}

/* Every number the life uses can be traced, so say what is taken from a range, and from the open ends. */
const PAY_NOTE = 'The game uses the middle of your range: €400 for under €500, €5,500 for over €4,500.';
const RANGE_NOTES: Partial<Record<QuestionId, string>> = {
  pay: PAY_NOTE,
  partnerPay: PAY_NOTE,
  savings: 'The game uses the middle of your range: €120,000 for over €80,000.',
  debts: 'The game uses the middle of your range: €40,000 for over €30,000.',
};

type BarProps = { count: string; onBack: () => void; /** How many chapters are behind the reader, and how far they are in this one, 0 to 1. */ done: number; part: number };
export function ProgressBar({ count, onBack, done, part }: BarProps) {
  return (
    <>
      <div className="create__bar">
        <button type="button" className="create__link" onClick={onBack}>
          Back
        </button>
        <p className="create__count" id="create-count">
          {count}
        </p>
      </div>
      <div className="create__progress" aria-hidden="true">
        {CHAPTERS.map((c, i) => (
          <i key={c.id}>
            <b style={{ width: `${i < done ? 100 : i === done ? Math.round(part * 100) : 0}%` }} />
          </i>
        ))}
      </div>
    </>
  );
}

export const chapterCount = (c: Chapter) => `Chapter ${CHAPTERS.indexOf(c) + 1} of ${CHAPTERS.length}`;

export function QuestionScreen(props: Props) {
  const { question, number, total, draft, heading, onBack } = props;
  const hint = hintFor(question.id, draft);
  const chapter = chapterOf(question.id);
  const outside = question.id === 'leaveOut' ? 'One more page' : 'Last question';
  return (
    <main className="create">
      <ProgressBar count={chapter ? `${chapterCount(chapter)}, question ${number} of ${total}` : outside} onBack={onBack}
        done={chapter ? CHAPTERS.indexOf(chapter) : CHAPTERS.length} part={number / total} />
      <h1 className="create__question" id="create-question" ref={heading} tabIndex={-1} aria-describedby="create-count">
        {question.title}
      </h1>
      {hint && <p className="create__hint">{hint}</p>}
      {RANGE_NOTES[question.id] && <p className="create__note">{RANGE_NOTES[question.id]}</p>}
      <Answer {...props} />
      {PRIVATE.has(question.id) && <p className="create__note">{STAYS}</p>}
    </main>
  );
}

function Answer(props: Props) {
  const { question, draft, onAnswer } = props;
  if (isPick(question.id)) return <PickAnswer {...props} id={question.id} />;
  switch (question.id) {
    case 'gender':
      return (
        <>
          <Choices options={GENDER_OPTIONS} chosen={draft.gender} onPick={(gender) => onAnswer({ ...draft, gender })} />
          <p className="create__note">
            “Another gender” uses the average of women and men, because the statistics have no better number.
          </p>
        </>
      );
    case 'age': return <AgeAnswer {...props} />;
    case 'work': return <WorkAnswer {...props} />;
    case 'pay':
      return <Choices options={PAY_RANGES} chosen={draft.pay} onPick={(pay) => onAnswer({ ...draft, pay })} />;
    case 'tenure': case 'together': return <YearsAnswer {...props} id={question.id} />;
    case 'school': return <SchoolAnswer {...props} />;
    case 'household': {
      const now = householdOf(draft);
      return (
        <Choices options={HOUSEHOLD_OPTIONS} chosen={now === 'parents' ? undefined : now} onPick={(h) => onAnswer(withHousehold(draft, h))} />
      );
    }
    case 'partnerPay':
      return (
        <Choices options={PAY_RANGES} chosen={draft.partnerPay}
          onPick={(partnerPay) => onAnswer({ ...draft, partnerPay })} />
      );
    case 'children': return <ChildrenAnswer {...props} />;
    case 'place': return <PlaceAnswer {...props} />;
    case 'home': return <HomeAnswer {...props} />;
    case 'health': {
      const chosen = !answered(draft, 'health') ? undefined : draft.ill === undefined ? 'unsaid' : draft.ill ? 'yes' : 'no';
      return (
        <Choices options={ILL_OPTIONS} chosen={chosen}
          onPick={(v) => onAnswer({ ...draft, ill: v === 'unsaid' ? undefined : v === 'yes' })} />
      );
    }
    case 'savings':
      return <Choices options={SAVINGS_RANGES} chosen={draft.savings} onPick={(savings) => onAnswer({ ...draft, savings })} />;
    case 'parents': return <ParentsAnswer {...props} />;
    case 'partnerAge': return <PartnerAgeAnswer {...props} />;
    case 'leaveOut': return <LeaveOutAnswer {...props} />;
    case 'matters': return <MattersAnswer {...props} />;
    default: return null;
  }
}

/** A click from a mouse or finger, or Enter or Space on the button. The second half of a double click is ignored. */
const once = (run: () => void) => (e: MouseEvent) => {
  if (e.detail <= 1) run();
};

type ChoicesProps<T> = {
  options: readonly Option<T>[];
  chosen: T | undefined;
  onPick: (value: T) => void;
  grid?: boolean | 'three';
  labelledBy?: string;
};

function Choices<T extends string | number | boolean>({ options, chosen, onPick, grid, labelledBy = 'create-question' }: ChoicesProps<T>) {
  return (
    <div className={`create__options${grid ? ' create__options--grid' : ''}${grid === 'three' ? ' create__options--three' : ''}`} role="group" aria-labelledby={labelledBy}>
      {options.map((o) => (
        <button key={o.label} type="button" className="create__option" aria-pressed={chosen === o.value}
          onClick={once(() => onPick(o.value))}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Leaves the question without an answer, and says what the game does then. */
function Skip({ id, draft, onSkip }: { id: keyof Start; draft: Draft; onSkip: () => void }) {
  return (
    <>
      <button type="button" className="create__option create__option--centre create__skip" aria-pressed={answered(draft, id) && draft.start?.[id] === undefined}
        aria-describedby="create-skip" onClick={once(onSkip)}>
        Skip
      </button>
      <p className="create__note" id="create-skip">
        {SKIP_NOTES[id] ?? SKIP_NOTE}
      </p>
    </>
  );
}

/** One of the questions that may be skipped, answered from a list. */
function PickAnswer({ id, draft, onAnswer }: Props & { id: PickId }) {
  return (
    <>
      <Choices<string | number | boolean> options={START_OPTIONS[id]} chosen={draft.start?.[id]} onPick={(v) => onAnswer(withStart(draft, id, v as never))} />
      <Skip id={id} draft={draft} onSkip={() => onAnswer(withStart(draft, id, undefined))} />
    </>
  );
}

/** Whole years, in the job or together. */
function YearsAnswer({ id, draft, onAnswer }: Props & { id: 'tenure' | 'together' }) {
  const given = draft.start?.[id];
  const most = mostYears(draft, id);
  const [text, setText] = useState(given === undefined ? '' : String(given));
  // An answer that no longer fits, after a change of age, says so at once.
  const [wrong, setWrong] = useState(given !== undefined && !validYears(given, most));
  const field = useRef<HTMLInputElement>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text !== '' && validYears(Number(text), most)) return onAnswer(withStart(draft, id, Number(text)));
    setWrong(true);
    field.current?.focus();
  };
  return (
    <form className="create__form" noValidate onSubmit={submit}>
      <input ref={field} className="create__number" type="number" inputMode="numeric" min={0} max={most} step={1} value={text}
        aria-labelledby="create-question" aria-invalid={wrong} aria-describedby={wrong ? 'create-problem' : undefined}
        onChange={(e) => {
          setText(e.target.value);
          setWrong(false);
        }} />
      {wrong && <Problem>Enter a whole number of years from 0 to {most}, or skip this.</Problem>}
      <button type="submit" className="create__go">
        Continue
      </button>
      <Skip id={id} draft={draft} onSkip={() => onAnswer(withStart(draft, id, undefined))} />
    </form>
  );
}

/** How school goes for each child of school age. With one of them, the answer moves on. */
function SchoolAnswer({ draft, onDraft, onAnswer }: Props) {
  const children = draft.children ?? [];
  const pupils = children.flatMap((age, i) => (atSchool(age) ? [{ age, i }] : []));
  const said = draft.start?.school ?? [];
  const change = (at: number, level: SchoolLevel) => withStart(draft, 'school', children.map((_, i) => (i === at ? level : (said[i] ?? null))));
  const pick = (at: number, level: SchoolLevel) => (pupils.length === 1 ? onAnswer(change(at, level)) : onDraft(change(at, level)));
  const none = !said.some((s) => s !== null);
  return (
    <>
      {pupils.map(({ age, i }) => (
        <fieldset key={i} className="create__parent">
          <legend id={`school-${i}`}>{children.length === 1 ? 'Your child' : `Child ${i + 1}`}, aged {age}</legend>
          <Choices grid="three" labelledBy={`school-${i}`} options={SCHOOL_OPTIONS} chosen={said[i] ?? undefined} onPick={(level) => pick(i, level)} />
        </fieldset>
      ))}
      {pupils.length > 1 && (
        <>
          <p className="create__note">A child you leave out counts with the average.</p>
          <button type="button" className="create__go" onClick={once(() => onAnswer(none ? withStart(draft, 'school', undefined) : draft))}>
            Continue
          </button>
        </>
      )}
      <Skip id="school" draft={draft} onSkip={() => onAnswer(withStart(draft, 'school', undefined))} />
    </>
  );
}

function WorkAnswer({ draft, onDraft, onAnswer }: Props) {
  const kinds = useRef<HTMLHeadingElement | null>(null);
  const open = hasKind(draft.work);
  const kindTitle = draft.work === 'student' ? 'What are you studying for?' : 'What kind of work did you have, or want?';
  const focusKinds = useRef(false);
  return (
    <>
      <Choices
        grid
        options={WORK_OPTIONS}
        chosen={draft.work}
        onPick={(work) => {
          const next = withWork(draft, work);
          if (!hasKind(work)) return onAnswer(next);
          onDraft(next);
          if (open) kinds.current?.focus();
          else focusKinds.current = true;
        }}
      />
      {open && (
        <>
          <h2
            className="create__sub"
            id="create-kinds"
            tabIndex={-1}
            ref={(el) => {
              kinds.current = el;
              if (el && focusKinds.current) {
                focusKinds.current = false;
                el.focus();
              }
            }}
          >
            {kindTitle}
          </h2>
          <Choices grid labelledBy="create-kinds" options={WORK_KIND_OPTIONS} chosen={draft.lastWork}
            onPick={(lastWork) => onAnswer({ ...draft, lastWork })} />
        </>
      )}
    </>
  );
}

/** Six neighbourhoods with their numbers of today. None is called better than another: the reader sees what they cost and how far they are. */
function PlaceAnswer({ sim, ctx, draft, onAnswer }: Props) {
  const [asking, setAsking] = useState(false);
  const { rent, commuteMinutes } = ctx.world;
  return (
    <>
      <p className="create__note">
        Rent and price are those of the usual two-room flat advertised there. The trip to work is an average, each way. In the whole city the
        average rent is {eur(rent[0])} a month and the trip takes {plain(commuteMinutes[0])} minutes.
      </p>
      <div className="create__options" role="group" aria-labelledby="create-question">
        {placeFacts(ctx).map((p) => (
          <button key={p.id} type="button" className="create__option place" aria-pressed={draft.place === p.id}
            onClick={once(() => onAnswer(withPlace(draft, p.id, (place) => homePayRanges(ctx, place))))}>
            <span className="place__name">{p.name}</span>{' '}
            <span className="place__where">{p.where}</span>{' '}
            <span className="place__facts">
              <span>Rent {p.rent}</span>{' '}
              <span>Price {p.price}</span>{' '}
              <span>Trip to work {p.trip}</span>
            </span>{' '}
            {p.note && <span className="place__note">{p.note}</span>}
          </button>
        ))}
      </div>
      <p className="create__note">Reputation, schools, noise and safety are not in these numbers, and the game does not count them.</p>
      <WhereButton about="The numbers of the neighbourhoods" onClick={() => setAsking(true)} />
      {asking && (
        <Where title="Rent, price and the trip to work in six neighbourhoods" refs={PLACE_REFS} sim={sim} numbers={ctx.numbers} year={FIRST_YEAR}
          onClose={() => setAsking(false)} />
      )}
    </>
  );
}

const HOME_PAY = {
  rent: { title: 'What is your rent each month?', typical: 'a typical rent' },
  loan: { title: 'What do you pay on the loan each month?', typical: 'a typical payment' },
};

/** A tenant or someone with a loan is asked the amount on the same screen, and the two are kept together. */
function HomeAnswer({ ctx, draft, onAnswer }: Props) {
  const [home, setHome] = useState(draft.home);
  const amounts = useRef<HTMLHeadingElement | null>(null);
  const focusAmounts = useRef(false);
  const ask = paysForHome(home) ? HOME_PAY[home] : undefined;
  // The question before this one is the neighbourhood.
  const ranges = homePayRanges(ctx, draft.place!);
  const [lowest, highest] = [ranges[0], ranges[ranges.length - 1]].map(({ value, label }) => `${eur(value)} if ${label.charAt(0).toLowerCase()}${label.slice(1)}`);
  const options: Option<number | 'unsaid'>[] = [...ranges, { value: 'unsaid', label: 'I’d rather not say' }];
  // An amount belongs to the home it was given for: a rent is not a loan payment.
  const chosen = home !== draft.home || !('homePay' in draft || draft.matters?.length) ? undefined : draft.homePay ?? 'unsaid';
  return (
    <>
      <Choices
        options={HOME_OPTIONS}
        chosen={home}
        onPick={(picked) => {
          if (!paysForHome(picked)) return onAnswer(withHome(draft, picked));
          if (picked === home) amounts.current?.focus();
          else focusAmounts.current = true;
          setHome(picked);
        }}
      />
      <p className="create__note">With your parents means without a partner or children of your own there: the game does not know a home with all of them.</p>
      {ask && home && (
        <>
          <h2
            className="create__sub"
            id="create-amount"
            tabIndex={-1}
            ref={(el) => {
              amounts.current = el;
              if (el && focusAmounts.current) {
                focusAmounts.current = false;
                el.focus();
              }
            }}
          >
            {ask.title}
          </h2>
          <p className="create__note">
            For the whole home, without bills. The game uses the middle of your range ({lowest}, {highest}), or {ask.typical} if you’d rather not say.
          </p>
          <Choices grid labelledBy="create-amount" options={options} chosen={chosen}
            onPick={(v) => onAnswer(withHome(draft, home, v === 'unsaid' ? undefined : v))} />
        </>
      )}
    </>
  );
}

const Problem = ({ children }: { children: ReactNode }) => (
  <p className="create__problem" id="create-problem" role="alert">
    {children}
  </p>
);

function AgeAnswer({ draft, onDraft, onAnswer }: Props) {
  const [text, setText] = useState(draft.age === undefined ? '' : String(draft.age));
  const [wrong, setWrong] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  const change = (value: string) => {
    setText(value);
    setWrong(false);
    const next: Draft = { ...draft };
    const age = value === '' ? undefined : Number(value);
    if (validAge(age)) next.age = age;
    else delete next.age;
    onDraft(next);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (answered(draft, 'age')) return onAnswer(draft);
    setWrong(true);
    field.current?.focus();
  };

  return (
    <form className="create__form" noValidate onSubmit={submit}>
      <input ref={field} className="create__number" type="number" inputMode="numeric" min={MIN_AGE} max={MAX_AGE} step={1}
        value={text} onChange={(e) => change(e.target.value)} aria-labelledby="create-question"
        aria-invalid={wrong} aria-describedby={wrong ? 'create-problem' : undefined} />
      {wrong && <Problem>Enter your age as a whole number from {MIN_AGE} to {MAX_AGE}.</Problem>}
      <button type="submit" className="create__go">
        Continue
      </button>
    </form>
  );
}

function PartnerAgeAnswer({ draft, onDraft, onAnswer }: Props) {
  const [text, setText] = useState(draft.partnerAge === undefined ? '' : String(draft.partnerAge));
  const [wrong, setWrong] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  /** The draft with what stands in the field. */
  const withAge = (value: string): Draft => {
    const next: Draft = { ...draft };
    delete next.partnerAgeUnknown;
    const age = value === '' ? undefined : Number(value);
    if (validPartnerAge(age)) next.partnerAge = age;
    else delete next.partnerAge;
    return next;
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = withAge(text);
    if (next.partnerAge !== undefined) return onAnswer(next);
    setWrong(true);
    field.current?.focus();
  };

  return (
    <form className="create__form" noValidate onSubmit={submit}>
      <input ref={field} className="create__number" type="number" inputMode="numeric" min={MIN_PARTNER_AGE} max={MAX_PARTNER_AGE} step={1}
        value={text} aria-labelledby="create-question" aria-invalid={wrong} aria-describedby={wrong ? 'create-problem' : undefined}
        onChange={(e) => {
          setText(e.target.value);
          setWrong(false);
          onDraft(withAge(e.target.value));
        }} />
      {wrong && <Problem>Enter their age as a whole number from {MIN_PARTNER_AGE} to {MAX_PARTNER_AGE}, or choose “I don’t know”.</Problem>}
      <button type="submit" className="create__go">
        Continue
      </button>
      <button type="button" className="create__option create__option--centre" aria-pressed={!!draft.partnerAgeUnknown}
        onClick={once(() => onAnswer({ ...withAge(''), partnerAgeUnknown: true }))}>
        I don’t know
      </button>
    </form>
  );
}

type ParentForm = { living?: boolean; text: string };

/** Mother and father on one screen: living or not, with an age for whoever lives, or neither said at all. */
function ParentsAnswer({ draft, onAnswer }: Props) {
  const [form, setForm] = useState<Record<Parent, ParentForm>>(() => {
    const of = (p: Parent): ParentForm => {
      if (!draft.parents) return { text: '' };
      const age = draft.parents[p];
      return { living: age !== undefined, text: typeof age === 'number' ? String(age) : '' };
    };
    return { mother: of('mother'), father: of('father') };
  });
  const [problem, setProblem] = useState<{ who?: Parent; text: string }>();
  const fields = useRef(new Map<Parent, HTMLElement>());
  const change = (p: Parent, patch: Partial<ParentForm>) => {
    setForm((f) => ({ ...f, [p]: { ...f[p], ...patch } }));
    setProblem(undefined);
  };
  const age = draft.age!;
  const youngest = age + MIN_PARENT_GAP;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const fail = (who: Parent | undefined, text: string) => {
      setProblem({ who, text });
      if (who) fields.current.get(who)?.focus();
    };
    const open = PARENTS.find((p) => form[p].living === undefined);
    if (open) return fail(open, 'Say for each of your parents whether they are living, or choose “I’d rather not say”.');
    const parents: NonNullable<Draft['parents']> = {};
    for (const p of PARENTS) {
      if (!form[p].living) continue;
      const { text } = form[p];
      if (text !== '' && !validParentAge(Number(text), age)) {
        return fail(p, `A parent’s age is a whole number from ${youngest} to ${OLDEST_PARENT} at your age.`);
      }
      parents[p] = text === '' ? 'unknown' : Number(text);
    }
    if (draft.home === 'parents' && Object.keys(parents).length === 0) return fail('mother', 'You live with your parents, so at least one of them is living.');
    onAnswer({ ...draft, parents });
  };

  return (
    <form className="create__form" noValidate onSubmit={submit}>
      {PARENTS.map((p) => (
        <fieldset key={p} className="create__parent">
          <legend>Your {p}</legend>
          <div className="create__options create__options--grid">
            {([[true, 'Living'], [false, 'Not living']] as const).map(([living, label], k) => (
              <button key={label} type="button" className="create__option" aria-pressed={form[p].living === living}
                ref={(el) => {
                  // Where the focus goes when nothing is said of this parent yet.
                  if (k === 0 && el && form[p].living !== true) fields.current.set(p, el);
                }}
                onClick={() => change(p, { living })}>
                {label}
              </button>
            ))}
          </div>
          {form[p].living && (
            <div className="create__child">
              <label htmlFor={`age-${p}`}>Your {p}’s age</label>
              <input id={`age-${p}`} className="create__number" type="number" inputMode="numeric" min={youngest} max={OLDEST_PARENT} step={1}
                ref={(el) => {
                  if (el) fields.current.set(p, el);
                }}
                value={form[p].text} aria-invalid={problem?.who === p} aria-describedby={problem?.who === p ? 'create-problem' : undefined}
                onChange={(e) => change(p, { text: e.target.value })} />
            </div>
          )}
        </fieldset>
      ))}
      {problem && <Problem>{problem.text}</Problem>}
      <button type="submit" className="create__go">
        Continue
      </button>
      <button type="button" className="create__option create__option--centre" aria-pressed={'parents' in draft && !draft.parents}
        onClick={once(() => onAnswer({ ...draft, parents: undefined }))}>
        I’d rather not say
      </button>
    </form>
  );
}

function ChildrenAnswer({ draft, onDraft, onAnswer }: Props) {
  const [rows, setRows] = useState(() =>
    (draft.children?.length ? draft.children.map(String) : ['']).map((text, key) => ({ key, text, school: draft.start?.school?.[key] ?? null })),
  );
  const [problem, setProblem] = useState<{ key: number; text: string }>();
  const fields = useRef(new Map<number, HTMLInputElement>());
  const added = useRef<number>(undefined);
  const nextKey = useRef(rows.length);

  const keep = (next: typeof rows) => {
    setRows(next);
    setProblem(undefined);
    onDraft(withRows(next.filter((r) => r.text !== '' && validChildAge(Number(r.text)))));
  };
  // How school goes stays with its child when another line goes or an age changes.
  const withRows = (all: typeof rows) => withChildren(draft, all.map((r) => ({ age: Number(r.text), school: r.school })));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const oldest = oldestChildAt(draft.age!);
    const find = (test: (text: string) => boolean, text: string) => {
      const row = rows.find((r) => test(r.text));
      return row && { key: row.key, text };
    };
    const found =
      find((t) => t === '', `Enter each child’s age, from 0 to ${MAX_CHILD_AGE}, or remove the empty line.`) ??
      find((t) => !validChildAge(Number(t)), `A child’s age is a whole number from 0 to ${MAX_CHILD_AGE}.`) ??
      find(
        (t) => Number(t) > oldest,
        `A parent has to be at least ${MIN_PARENT_GAP} years older than their oldest child. At your age, ${oldest} is the most.`,
      );
    if (!found) return onAnswer(withRows(rows));
    setProblem(found);
    fields.current.get(found.key)?.focus();
  };

  return (
    <form className="create__form" noValidate onSubmit={submit}>
      {rows.map((row, i) => (
        <div className="create__child" key={row.key}>
          <label htmlFor={`child-${row.key}`}>Child {i + 1}, age</label>
          <input
            id={`child-${row.key}`}
            ref={(el) => {
              if (!el) return void fields.current.delete(row.key);
              fields.current.set(row.key, el);
              if (added.current === row.key) {
                added.current = undefined;
                el.focus();
              }
            }}
            className="create__number" type="number" inputMode="numeric" min={0} max={MAX_CHILD_AGE} step={1}
            value={row.text}
            aria-invalid={problem?.key === row.key}
            aria-describedby={problem?.key === row.key ? 'create-problem' : undefined}
            onChange={(e) => keep(rows.map((r) => (r.key === row.key ? { ...r, text: e.target.value } : r)))}
          />
          {rows.length > 1 && (
            <button type="button" className="create__link" aria-label={`Remove child ${i + 1}`}
              onClick={() => {
                keep(rows.filter((r) => r.key !== row.key));
                // The button goes with its line: hand focus to a field that stays.
                fields.current.get(rows[i === 0 ? 1 : i - 1].key)?.focus();
              }}>
              Remove
            </button>
          )}
        </div>
      ))}
      {rows.length < MAX_CHILDREN && (
        <button type="button" className="create__option create__option--centre"
          onClick={() => {
            added.current = nextKey.current;
            keep([...rows, { key: nextKey.current++, text: '', school: null }]);
          }}>
          Add a child
        </button>
      )}
      {problem && <Problem>{problem.text}</Problem>}
      <button type="submit" className="create__go">
        Continue
      </button>
    </form>
  );
}

function LeaveOutAnswer({ draft, onDraft, onAnswer }: Props) {
  const ticked = draft.leaveOut ?? [];
  // Kept in the order of the list, whatever the order of ticking.
  const toggle = (topic: Topic) => onDraft({ ...draft, leaveOut: TOPIC_OPTIONS.map((o) => o.value).filter((t) => (t === topic) !== ticked.includes(t)) });
  return (
    <>
      <div className="create__options" role="group" aria-labelledby="create-question">
        {TOPIC_OPTIONS.map((o) => (
          <label key={o.value} className="create__check">
            <input type="checkbox" checked={ticked.includes(o.value)} onChange={() => toggle(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
      <button type="button" className="create__go" onClick={once(() => onAnswer(draft))}>
        {ticked.length > 0 ? 'Leave these out' : 'Nothing to leave out'}
      </button>
    </>
  );
}

function MattersAnswer({ ctx, draft, onDraft, onDone, onChange }: Props) {
  const picked: Matter[] = draft.matters ?? [];
  const full = picked.length >= MAX_MATTERS;
  const toggle = (m: Matter) => {
    const next = picked.includes(m) ? picked.filter((x) => x !== m) : [...picked, m];
    onDraft({ ...draft, matters: next });
  };
  const summary = <Summary ctx={ctx} draft={draft} onChange={onChange} />;
  // A surprise person is new to the reader, so comes first; your own answers are only there to check.
  return (
    <>
      {draft.surprised && summary}
      <div className="create__options create__options--grid" role="group" aria-labelledby="create-question">
        {MATTER_OPTIONS.map((o) => {
          const on = picked.includes(o.value);
          return (
            <button key={o.value} type="button" className="create__option" aria-pressed={on} disabled={full && !on}
              aria-describedby={full && !on ? 'create-full' : undefined} onClick={once(() => toggle(o.value))}>
              {o.label}
            </button>
          );
        })}
      </div>
      <p className="create__note" id="create-full" role="status">
        {full ? 'Five is the most. Take one off to pick another.' : ''}
      </p>
      <button type="button" className="create__go" disabled={!picked.length} onClick={once(onDone)}>
        Choose your future
      </button>
      {!draft.surprised && summary}
    </>
  );
}

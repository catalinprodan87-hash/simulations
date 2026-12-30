/* One question on one screen. Choosing from a list moves on; typed and multiple answers have a button for that. */
import { useRef, useState, type FormEvent, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { FIRST_YEAR, type SimulationData } from '../../data/schema';
import { MAX_MATTERS, type LifeContext, type Matter } from '../../life/types';
import { eur, plain } from '../../life/words';
import { WhereButton } from './Events';
import { PLACE_REFS, homePayRanges, placeFacts } from './places';
import { Summary } from './Summary';
import { Where } from './Where';
import {
  GENDER_OPTIONS, HOME_OPTIONS, HOUSEHOLD_OPTIONS, ILL_OPTIONS, MATTER_OPTIONS, MAX_AGE, MAX_CHILDREN, MAX_CHILD_AGE, MIN_AGE,
  MAX_PARTNER_AGE, MIN_PARENT_GAP, MIN_PARTNER_AGE, OLDEST_PARENT, PARENTS, PAY_RANGES, SAVINGS_RANGES, WORK_KIND_OPTIONS, WORK_OPTIONS,
  answered, hasKind, householdOf, oldestChildAt, paysForHome, validAge, validChildAge, validParentAge, validPartnerAge, withHousehold, withPlace,
  type Draft, type Option, type Parent, type Question, type QuestionId,
} from './questions';

type Props = {
  sim: SimulationData;
  /** The numbers of 2026. */
  ctx: LifeContext;
  question: Question;
  number: number;
  total: number;
  draft: Draft;
  heading: RefObject<HTMLHeadingElement>;
  /** Keep what is entered so far, without moving. */
  onDraft: (draft: Draft) => void;
  /** This question is answered: keep it and move on. */
  onAnswer: (draft: Draft) => void;
  /** Open another question to change its answer. */
  onChange: (id: QuestionId) => void;
  /** The last question is done. */
  onDone: () => void;
  onBack: () => void;
};

const INCOME_HINT = 'Pay, pension or benefit, and maintenance if you get it.';

function hintFor(id: QuestionId, draft: Draft): string | undefined {
  switch (id) {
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
};

export function QuestionScreen(props: Props) {
  const { question, number, total, draft, heading, onBack } = props;
  const hint = hintFor(question.id, draft);
  return (
    <main className="create">
      <div className="create__bar">
        <button type="button" className="create__link" onClick={onBack}>
          Back
        </button>
        <p className="create__count" id="create-count">
          Question {number} of {total}
        </p>
      </div>
      <div className="create__progress" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <i key={i} className={i < number ? 'is-on' : undefined} />
        ))}
      </div>
      <h1 className="create__question" id="create-question" ref={heading} tabIndex={-1} aria-describedby="create-count">
        {question.title}
      </h1>
      {hint && <p className="create__hint">{hint}</p>}
      {RANGE_NOTES[question.id] && <p className="create__note">{RANGE_NOTES[question.id]}</p>}
      <Answer {...props} />
    </main>
  );
}

function Answer(props: Props) {
  const { question, draft, onAnswer } = props;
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
    case 'household':
      return (
        <Choices options={HOUSEHOLD_OPTIONS} chosen={householdOf(draft)} onPick={(h) => onAnswer(withHousehold(draft, h))} />
      );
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
    case 'matters': return <MattersAnswer {...props} />;
  }
}

/** A click from a mouse or finger, or Enter or Space on the button. The second half of a double click is ignored. */
const once = (run: () => void) => (e: MouseEvent) => {
  if (e.detail <= 1) run();
};

type ChoicesProps<T> = {
  options: Option<T>[];
  chosen: T | undefined;
  onPick: (value: T) => void;
  grid?: boolean;
  labelledBy?: string;
};

function Choices<T extends string | number>({ options, chosen, onPick, grid, labelledBy = 'create-question' }: ChoicesProps<T>) {
  return (
    <div className={grid ? 'create__options create__options--grid' : 'create__options'} role="group" aria-labelledby={labelledBy}>
      {options.map((o) => (
        <button key={o.value} type="button" className="create__option" aria-pressed={chosen === o.value}
          onClick={once(() => onPick(o.value))}>
          {o.label}
        </button>
      ))}
    </div>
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
          const next: Draft = { ...draft, work };
          // The kind of work means something else for each of these.
          if (work !== draft.work) delete next.lastWork;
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
  const [home, setHome] = useState(draft.home === 'parents' ? undefined : draft.home);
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
          if (!paysForHome(picked)) {
            const next: Draft = { ...draft, home: picked };
            delete next.homePay;
            return onAnswer(next);
          }
          if (picked === home) amounts.current?.focus();
          else focusAmounts.current = true;
          setHome(picked);
        }}
      />
      {ask && (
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
            onPick={(v) => onAnswer({ ...draft, home, homePay: v === 'unsaid' ? undefined : v })} />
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
    (draft.children?.length ? draft.children.map(String) : ['']).map((text, key) => ({ key, text })),
  );
  const [problem, setProblem] = useState<{ key: number; text: string }>();
  const fields = useRef(new Map<number, HTMLInputElement>());
  const added = useRef<number>(undefined);
  const nextKey = useRef(rows.length);

  const keep = (next: typeof rows) => {
    setRows(next);
    setProblem(undefined);
    const ages = next.filter((r) => r.text !== '').map((r) => Number(r.text)).filter(validChildAge);
    const d: Draft = { ...draft, children: ages };
    // An empty list would mean "no children".
    if (!ages.length) delete d.children;
    onDraft(d);
  };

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
    if (!found) return onAnswer({ ...draft, children: rows.map((r) => Number(r.text)) });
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
            keep([...rows, { key: nextKey.current++, text: '' }]);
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

/* One question on one screen. Choosing from a list moves on; typed and multiple answers have a button for that. */
import { useRef, useState, type FormEvent, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { MAX_MATTERS, type Matter } from '../../life/types';
import { Summary } from './Summary';
import {
  GENDER_OPTIONS, HOME_OPTIONS, HOME_PAY_RANGES, HOUSEHOLD_OPTIONS, ILL_OPTIONS, MATTER_OPTIONS, MAX_AGE, MAX_CHILDREN, MAX_CHILD_AGE, MIN_AGE,
  MIN_PARENT_GAP, PARENTS_OPTIONS, PAY_RANGES, SAVINGS_RANGES, WORK_KIND_OPTIONS, WORK_OPTIONS,
  answered, hasKind, householdOf, oldestChildAt, paysForHome, validAge, validChildAge, withHousehold,
  type Draft, type Option, type Question, type QuestionId,
} from './questions';

type Props = {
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
    case 'savings': return 'All of it together, in euros.';
    case 'health': return 'Count one that limits your daily life. If you’d rather not say, the game assumes you have none.';
    case 'parents': return 'If you’d rather not say, the game leaves them out.';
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
    case 'parents': {
      // Someone who lives with their parents has at least one.
      const options = draft.home === 'parents' ? PARENTS_OPTIONS.filter((o) => o.value !== 0) : PARENTS_OPTIONS;
      const chosen = !answered(draft, 'parents') ? undefined : draft.parentsAlive ?? 'unsaid';
      return (
        <Choices options={options} chosen={chosen}
          onPick={(v) => onAnswer({ ...draft, parentsAlive: v === 'unsaid' ? undefined : v })} />
      );
    }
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

const HOME_PAY = {
  rent: {
    title: 'What is your rent each month?',
    note: 'For the whole home, without bills. The game uses the middle of your range (€200 if under €250, €1,250 if over €1,000), or a typical rent if you’d rather not say.',
  },
  loan: {
    title: 'What do you pay on the loan each month?',
    note: 'For the whole home, without bills. The game uses the middle of your range (€200 if under €250, €1,250 if over €1,000), or a typical payment if you’d rather not say.',
  },
};

const HOME_PAY_OPTIONS: Option<number | 'unsaid'>[] = [...HOME_PAY_RANGES, { value: 'unsaid', label: 'I’d rather not say' }];

/** A tenant or someone with a loan is asked the amount on the same screen, and the two are kept together. */
function HomeAnswer({ draft, onAnswer }: Props) {
  const [home, setHome] = useState(draft.home === 'parents' ? undefined : draft.home);
  const amounts = useRef<HTMLHeadingElement | null>(null);
  const focusAmounts = useRef(false);
  const ask = paysForHome(home) ? HOME_PAY[home] : undefined;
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
          <p className="create__note">{ask.note}</p>
          <Choices grid labelledBy="create-amount" options={HOME_PAY_OPTIONS} chosen={chosen}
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

function MattersAnswer({ draft, onDraft, onDone, onChange }: Props) {
  const picked: Matter[] = draft.matters ?? [];
  const full = picked.length >= MAX_MATTERS;
  const toggle = (m: Matter) => {
    const next = picked.includes(m) ? picked.filter((x) => x !== m) : [...picked, m];
    onDraft({ ...draft, matters: next });
  };
  const summary = <Summary draft={draft} onChange={onChange} />;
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

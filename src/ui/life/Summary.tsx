/* Who this is, in plain words and by chapter, on the last question. Each underlined part opens its question. */
import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Start } from '../../life/factors';
import { PLACE_NAMES } from '../../life/numbers';
import type { LifeContext } from '../../life/types';
import { homePayRanges } from './places';
import {
  CHAPTERS, PARENTS, PAY_RANGES, SAVINGS_RANGES, START_OPTIONS, TOPIC_WORDS, WORK_KIND_OPTIONS, about, answered, atSchool, householdOf, isOptional, said,
  type Draft, type Household, type Option, type QuestionId,
} from './questions';

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const label = <T,>(options: readonly Option<T>[], value: T) => options.find((o) => o.value === value)?.label ?? '';

export const WORK_PHRASES = {
  office: 'work in an office',
  tech: 'work in tech and IT',
  trades: 'work in the trades',
  transport: 'work in transport',
  care: 'work in health and care',
  education: 'work in education',
  services: 'work in shops and services',
  public: 'work in the public sector',
  student: 'are a student',
  retired: 'are retired',
};

const HOUSEHOLD_PHRASES: Record<Exclude<Household, 'parents'>, string> = {
  alone: 'on your own',
  partner: 'with a partner',
  partnerChildren: 'with a partner and children',
  children: 'with your children, without a partner',
};

const GENDER_PHRASES = { woman: 'a woman', man: 'a man', other: 'of another gender' };

/** Whom they live with; of their parents, the one who lives when they told about them. */
function householdPhrase({ household, parents }: Pick<Draft, 'parents'> & { household: Household }): string {
  if (household !== 'parents') return HOUSEHOLD_PHRASES[household];
  const living = parents ? PARENTS.filter((p) => parents[p] !== undefined) : [];
  return `with your ${living.length === 1 ? living[0] : 'parents'}`;
}

/** What was said of the parents, a sentence for each of them. */
function parentsPhrase(parents: Draft['parents']): string {
  if (!parents) return 'You’d rather not say whether your parents are living';
  if (!PARENTS.some((p) => parents[p] !== undefined)) return 'Neither of your parents is living';
  return PARENTS.map((p) => {
    const age = parents[p];
    return `Your ${p} is ${age === undefined ? 'not living' : age === 'unknown' ? 'living' : `living, aged ${age}`}`;
  }).join('. ');
}

const list = (items: number[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

const EDUCATION_PHRASES = { high: 'a university degree', middle: 'high school or a trade school', low: 'ten classes or fewer' };
const CONTRACT_PHRASES = { permanent: 'a permanent contract', temporary: 'a temporary contract', self: 'work for themselves or without a contract' };
const SCHOOL_WORDS = { well: 'well', middling: 'so-so', badly: 'badly', unsaid: '(not said)' };
const years = (n: number) => (n === 0 ? 'less than a year' : `${n} ${n === 1 ? 'year' : 'years'}`);

/** What a skipped question was about; in a list after "Skipped". */
const SKIPPED_NAMES: Partial<Record<QuestionId, string>> = {
  education: 'education', contract: 'contract', tenure: 'years in the job', smoking: 'smoking', alcohol: 'alcohol', sport: 'exercise', sleep: 'sleep',
  mood: 'how often you felt happy', lonely: 'loneliness', childhood: 'money at home as a child', partnerEducation: 'your partner’s education',
  partnerContract: 'your partner’s contract', together: 'years together', married: 'whether you are married', closeness: 'how you get on', school: 'school',
};
/** Skipping these means something else than the average, so it is said. */
const SKIPPED_APART: Partial<Record<QuestionId, [before: string, name: string, after: string]>> = {
  debts: ['Debts besides a home loan:', 'Debts', 'You start without any, and your chances use the average of people like you.'],
  partnerIll: ['Your partner’s health:', 'Your partner’s health', 'Your partner starts without a long-lasting illness.'],
  help: ['Help with money in a bad year:', 'Help with money', 'The game counts on none.'],
};

export function Summary({ ctx, draft, onChange }: { ctx: LifeContext; draft: Draft; onChange: (id: QuestionId) => void }) {
  const part = (id: QuestionId, text: string, name = text) => (
    // A link, so that it wraps with the sentence around it. It stays on this address and opens the question.
    <Link to="" className="create__fact" aria-label={`${name}, change`}
      onClick={(e) => {
        e.preventDefault();
        onChange(id);
      }}>
      {text}
    </Link>
  );
  const start: Start = draft.start ?? {};
  const kids = draft.children ?? [];

  /** The sentence that tells one answer. */
  const tell = (id: QuestionId): ReactNode => {
    switch (id) {
      // One sentence for both.
      case 'gender': return <>You are {part(id, GENDER_PHRASES[draft.gender!])}{answered(draft, 'age') && <>, aged {part('age', String(draft.age))}</>}.</>;
      case 'age': return answered(draft, 'gender') ? null : <>You are {part(id, String(draft.age))}.</>;
      case 'place': return <>You live in {part(id, PLACE_NAMES[draft.place!])}.</>;
      case 'home': return homePhrase();
      case 'education': return <>You have {part(id, EDUCATION_PHRASES[start.education!])}.</>;
      case 'work': {
        const kind = () => lower(label(WORK_KIND_OPTIONS, draft.lastWork!));
        const { work } = draft;
        return <>You {part(id, work === 'looking' ? `are looking for work (${kind()})` : `${WORK_PHRASES[work!]}${work === 'student' ? ` (for ${kind()})` : ''}`)}.</>;
      }
      case 'contract':
        return start.contract === 'self' ? <>You {part(id, 'work for yourself or without a contract')}.</> : <>You have {part(id, CONTRACT_PHRASES[start.contract!])}.</>;
      case 'tenure': return <>You have been in this job for {part(id, years(start.tenure!), `Years in the job, ${years(start.tenure!)}`)}.</>;
      case 'pay':
        return draft.pay === 0 ? <>{part(id, 'Nothing')} comes in for you each month.</> : <>Each month {part(id, lower(label(PAY_RANGES, draft.pay!)))} comes in for you, after tax.</>;
      case 'savings': return <>You have saved {part(id, lower(label(SAVINGS_RANGES, draft.savings!)))}.</>;
      case 'debts': {
        const owed = lower(label<number>(START_OPTIONS.debts, start.debts!));
        return <>Besides a home loan you owe {part(id, owed, `Debts, ${owed}`)}.</>;
      }
      case 'health':
        return draft.ill === undefined
          ? <>Long-lasting illness: {part(id, 'Not said', 'Long-lasting illness not said')}.</>
          : <>You have {part(id, draft.ill ? 'a long-lasting illness' : 'no long-lasting illness')}.</>;
      case 'smoking': return <>You {part(id, { never: 'have never smoked', stopped: 'smoked before, or smoke only now and then', daily: 'smoke every day' }[start.smoking!])}.</>;
      case 'alcohol': return <>You drink a lot at one time {part(id, { little: 'never or less than once a week', heavy: 'once a week or more' }[start.alcohol!], `Drinking a lot at one time, ${start.alcohol === 'heavy' ? 'once a week or more' : 'never or less than once a week'}`)}.</>;
      case 'sport': return <>You {part(id, { little: 'do not exercise every week', often: 'exercise every week' }[start.sport!])}.</>;
      case 'sleep': return <>You sleep {part(id, { enough: 'six hours or more', short: 'less than six hours' }[start.sleep!], `Sleep, ${start.sleep === 'short' ? 'less than six hours' : 'six hours or more'}`)}.</>;
      case 'mood': return <>In the last four weeks you have felt happy {part(id, { well: 'sometimes or more often', low: 'rarely or never' }[start.mood!], `Felt happy ${start.mood === 'low' ? 'rarely or never' : 'sometimes or more often'}`)}.</>;
      case 'lonely': return <>You feel lonely {part(id, { no: 'never, seldom or now and then', yes: 'often' }[start.lonely!], `Lonely, ${start.lonely === 'yes' ? 'often' : 'never, seldom or now and then'}`)}.</>;
      case 'household': return <>You live {part(id, HOUSEHOLD_PHRASES[householdOf(draft) as Exclude<Household, 'parents'>])}.</>;
      case 'partnerAge':
        return draft.partnerAge !== undefined
          ? <>Your partner is {part(id, String(draft.partnerAge), `Your partner’s age, ${draft.partnerAge}`)}.</>
          : <>Your partner’s age: {part(id, 'Not said', 'Your partner’s age not said')}.</>;
      case 'partnerPay': return <>Your partner brings in {part(id, lower(label(PAY_RANGES, draft.partnerPay!)), `Your partner brings in ${lower(label(PAY_RANGES, draft.partnerPay!))}`)}.</>;
      case 'partnerEducation': return <>Your partner has {part(id, EDUCATION_PHRASES[start.partnerEducation!], `Your partner’s education, ${EDUCATION_PHRASES[start.partnerEducation!]}`)}.</>;
      case 'partnerContract': {
        const phrase = start.partnerContract === 'self' ? 'works for themselves or without a contract' : `has ${CONTRACT_PHRASES[start.partnerContract!]}`;
        return <>Your partner {part(id, phrase, `Your partner ${phrase}`)}.</>;
      }
      case 'partnerIll': {
        const phrase = start.partnerIll ? 'a long-lasting illness' : 'no long-lasting illness';
        return <>Your partner has {part(id, phrase, `Your partner has ${phrase}`)}.</>;
      }
      case 'together': return <>You have lived together for {part(id, years(start.together!), `Years together, ${years(start.together!)}`)}.</>;
      case 'married': return <>You are {part(id, start.married === 'yes' ? 'married to each other' : 'not married to each other')}.</>;
      case 'closeness': return <>The two of you {part(id, start.closeness === 'close' ? 'get on well' : 'often argue')}.</>;
      case 'children': return <>Your {kids.length === 1 ? 'child is' : 'children are'} {part(id, list(kids), `Ages of your children, ${list(kids)}`)}.</>;
      case 'school': {
        const pupils = kids.flatMap((age, i) => (atSchool(age) ? [{ age, how: SCHOOL_WORDS[start.school?.[i] ?? 'unsaid'] }] : []));
        const text = pupils.length === 1 ? pupils[0].how : pupils.map((p) => `${p.how} at ${p.age}`).join(', ');
        return <>School goes {part(id, text, `School goes ${text}`)}.</>;
      }
      case 'parents': return <>{part(id, parentsPhrase(draft.parents))}.</>;
      case 'childhood': return <>When you were about 14, {part(id, start.childhood === 'fine' ? 'there was enough money at home' : 'there was often too little money at home')}.</>;
      case 'help': return <>In a bad year {part(id, start.help ? 'family or friends could help you with money' : 'nobody could help you with money')}.</>;
      default: return null;
    }
  };

  /** What they do not want in this life; a made-up person is never asked. */
  function leftOutPhrase(): ReactNode {
    const words = (draft.leaveOut ?? []).map((t) => lower(TOPIC_WORDS[t])).join(', ');
    return words
      ? <p>Left out of this life: {part('leaveOut', words, `Left out of this life: ${words}`)}.</p>
      : <p>{part('leaveOut', 'Nothing is left out of this life')}.</p>;
  }

  function homePhrase(): ReactNode {
    const { home, place, homePay } = draft;
    if (home === 'parents') return <>You live {part('home', householdPhrase({ household: 'parents', parents: draft.parents }))}.</>;
    if (home === 'own') return <>You {part('home', 'own your home, without a loan')}.</>;
    const what = part('home', home === 'rent' ? 'rent your home' : 'own your home, with a loan');
    if (homePay !== undefined) return <>You {what} and pay {part('home', lower(label(homePayRanges(ctx, place!), homePay)))} a month{home === 'loan' && ' on it'}.</>;
    return <>You {what}. {home === 'rent' ? 'Rent' : 'Loan payment'}: {part('home', 'Not said', home === 'rent' ? 'Rent not said' : 'Loan payment not said')}.</>;
  }

  return (
    <section className="create__summary" aria-labelledby="create-you">
      <h2 className="create__you-title" id="create-you">
        This is you
      </h2>
      <p className="create__note">Tap an underlined part to change it.</p>
      {CHAPTERS.map((c) => {
        const ids = about(draft, c);
        // Illness and parents have their own words for what was not said.
        const skipped = ids.filter((id) => isOptional(id) && id !== 'health' && id !== 'parents' && !said(draft, id));
        const average = skipped.filter((id) => SKIPPED_NAMES[id]);
        const told = ids.filter((id) => !skipped.includes(id));
        return (
          <Fragment key={c.id}>
            <h3 className="create__part">{c.title}</h3>
            <p>
              {told.map((id) => (
                <Fragment key={id}>
                  {answered(draft, id) ? tell(id) : <>{c.questions.find((q) => q.id === id)!.title} {part(id, 'Still to answer', `${c.questions.find((q) => q.id === id)!.title} Still to answer`)}.</>}{' '}
                </Fragment>
              ))}
              {skipped.map((id) => {
                const apart = SKIPPED_APART[id];
                return apart && <Fragment key={id}>{apart[0]} {part(id, 'Skipped', `${apart[1]} skipped`)}. {apart[2]} </Fragment>;
              })}
            </p>
            {average.length > 0 && (
              <p className="create__skipped">
                Skipped, the average of people like you:{' '}
                {average.map((id, i) => (
                  <Fragment key={id}>
                    {i > 0 && ', '}
                    {part(id, SKIPPED_NAMES[id]!, `${SKIPPED_NAMES[id]!.charAt(0).toUpperCase()}${SKIPPED_NAMES[id]!.slice(1)}, skipped`)}
                  </Fragment>
                ))}
                .
              </p>
            )}
          </Fragment>
        );
      })}
      {!draft.surprised && leftOutPhrase()}
    </section>
  );
}

/* Who this is, in plain words, on the last question. Each underlined part opens its question. */
import { Link } from 'react-router-dom';
import { PLACE_NAMES } from '../../life/numbers';
import type { LifeContext } from '../../life/types';
import { homePayRanges } from './places';
import {
  PARENTS, PAY_RANGES, SAVINGS_RANGES, WORK_KIND_OPTIONS, householdOf, paysForHome,
  type Draft, type Household, type Option, type QuestionId,
} from './questions';

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const label = <T,>(options: Option<T>[], value: T) => options.find((o) => o.value === value)?.label ?? '';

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
  const household = householdOf(draft);
  const kids = draft.children ?? [];
  const { gender, age, work, pay, savings, place, home } = draft;
  if (!gender || age === undefined || !work || pay === undefined || savings === undefined || !place || !household) {
    return null;
  }
  return (
    <section className="create__summary" aria-labelledby="create-you">
      <h2 className="create__you-title" id="create-you">
        This is you
      </h2>
      <p>
        You are {part('gender', GENDER_PHRASES[gender])}, aged {part('age', String(age))}. You{' '}
        {work === 'looking'
          ? part('work', `are looking for work (${lower(label(WORK_KIND_OPTIONS, draft.lastWork!))})`)
          : part('work', `${WORK_PHRASES[work]}${work === 'student' ? ` (for ${lower(label(WORK_KIND_OPTIONS, draft.lastWork!))})` : ''}`)}
        .{' '}
        {pay === 0 ? (
          <>{part('pay', 'Nothing')} comes in for you each month.</>
        ) : (
          <>Each month {part('pay', lower(label(PAY_RANGES, pay)))} comes in for you, after tax.</>
        )}{' '}
        You live{' '}
        {part('household', householdPhrase({ household, parents: draft.parents }))} in {part('place', PLACE_NAMES[place])}.
        {draft.partner && draft.partnerPay !== undefined && (
          <> Your partner brings in {part('partnerPay', lower(label(PAY_RANGES, draft.partnerPay)))}.</>
        )}
        {draft.partner && (draft.partnerAge !== undefined
          ? <> Your partner is {part('partnerAge', String(draft.partnerAge), `Your partner’s age, ${draft.partnerAge}`)}.</>
          : <> Your partner’s age: {part('partnerAge', 'Not said', 'Your partner’s age not said')}.</>)}
        {kids.length > 0 && (
          <> Your {kids.length === 1 ? 'child is' : 'children are'} {part('children', list(kids))}.</>
        )}
        {home === 'own' && <> You {part('home', 'own your home, without a loan')}.</>}
        {paysForHome(home) && draft.homePay !== undefined && (
          <>
            {' '}You {part('home', home === 'rent' ? 'rent your home' : 'own your home, with a loan')} and pay{' '}
            {part('home', lower(label(homePayRanges(ctx, place), draft.homePay)))} a month{home === 'loan' && ' on it'}.
          </>
        )}
        {paysForHome(home) && draft.homePay === undefined && (
          <>
            {' '}You {part('home', home === 'rent' ? 'rent your home' : 'own your home, with a loan')}.{' '}
            {home === 'rent' ? 'Rent' : 'Loan payment'}:{' '}
            {part('home', 'Not said', home === 'rent' ? 'Rent not said' : 'Loan payment not said')}.
          </>
        )}{' '}
        You have saved {part('savings', lower(label(SAVINGS_RANGES, savings)))}.{' '}
        {part('parents', parentsPhrase(draft.parents))}.{' '}
        {draft.ill === undefined ? (
          <>Long-lasting illness: {part('health', 'Not said', 'Long-lasting illness not said')}.</>
        ) : (
          <>You have {part('health', draft.ill ? 'a long-lasting illness' : 'no long-lasting illness')}.</>
        )}
      </p>
      <p className="create__note">Tap an underlined part to change it.</p>
    </section>
  );
}

import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Create } from '../../../src/ui/life/Create';
import { clearSession, getSession, updateSession } from '../../../src/life/session';
import { makeData } from '../makeData';
import { testSim } from '../../life/testNumbers';
import { realContext } from './realNumbers';

const ID = 'mankind-2040';
const sim = { ...makeData(), futures: testSim.futures };

beforeEach(() => clearSession(ID));

const show = () =>
  render(
    <MemoryRouter>
      <Create simId={ID} sim={sim} ctx={realContext()} />
    </MemoryRouter>,
  );

const user = () => userEvent.setup();
type User = ReturnType<typeof user>;
const press = (u: User, name: string | RegExp) => u.click(screen.getByRole('button', { name }));
const title = () => screen.getByRole('heading', { level: 1 });
const progress = () => screen.getByText(/^Question \d+ of \d+$/).textContent;

async function toHousehold(u: User, { age = '40', work = 'Office' } = {}) {
  await press(u, 'Create your character');
  await press(u, 'Woman');
  await u.type(screen.getByRole('spinbutton'), `${age}{Enter}`);
  await press(u, work);
  await press(u, '€1,200 to €1,800');
}

/** Both parents living, of ages not given. */
async function parents(u: User, living: [boolean, boolean] = [true, true]) {
  for (const [name, is] of [['Your mother', living[0]], ['Your father', living[1]]] as const) {
    await u.click(within(screen.getByRole('group', { name })).getByRole('button', { name: is ? 'Living' : 'Not living' }));
  }
  await press(u, 'Continue');
}

async function finish(u: User) {
  await press(u, 'Money');
  await press(u, 'Health');
  await press(u, 'Choose your future');
  await press(u, /Fractured/);
}

describe('welcome', () => {
  it('says what the game is and what it is not', () => {
    show();
    expect(title()).toHaveTextContent('Your 2040');
    expect(screen.getByText(/Live 2026 to 2040 in Bucharest/)).toBeInTheDocument();
    expect(screen.getByText(/not a prediction or advice/)).toBeInTheDocument();
    expect(screen.getByText(/as often as the data says/)).toBeInTheDocument();
    expect(screen.getByText(/Nothing you enter is sent anywhere/)).toBeInTheDocument();
    expect(screen.getByText(/close or reload/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Continue where you were' })).toBeNull();
    expect(screen.getByRole('link', { name: /Back to/ })).toHaveAttribute('href', '/sim/mankind-2040');
  });

  it('continues a draft, at the first open question', async () => {
    updateSession(ID, { draft: { gender: 'man', age: 30 } });
    const u = user();
    show();
    await press(u, 'Continue where you were');
    expect(title()).toHaveTextContent('What do you do?');
  });

  it('starts afresh with "Create your character"', async () => {
    updateSession(ID, { draft: { gender: 'man', age: 30 } });
    const u = user();
    show();
    await press(u, 'Create your character');
    expect(getSession(ID).draft).toEqual({});
  });

  it('renders nothing once the life has begun', () => {
    updateSession(ID, { stage: 'year' });
    const { container } = show();
    expect(container).toBeEmptyDOMElement();
  });
});

describe('paths', () => {
  it('alone: skips partner and children, and gives beginLife the character', async () => {
    const u = user();
    show();
    await toHousehold(u);
    expect(progress()).toBe('Question 5 of 11');
    await press(u, 'On my own');
    expect(title()).toHaveTextContent('Which neighbourhood do you live in?');
    expect(progress()).toBe('Question 6 of 11');
    await press(u, /^Titan/);
    expect(title()).toHaveTextContent('What is your home?');
    expect(progress()).toBe('Question 7 of 11');
    await press(u, 'I rent');
    await press(u, '€400 to €550');
    await press(u, '€2,000 to €10,000');
    await press(u, 'No');
    await parents(u);
    expect(progress()).toBe('Question 11 of 11');
    await finish(u);
    const s = getSession(ID);
    expect(s.stage).toBe('year');
    expect(s.future).toBe('fractured');
    expect(s.life!.character).toEqual({
      gender: 'woman', age: 40, work: 'office', pay: 1500, partner: false, partnerPay: 0, children: [], parents: { mother: 'unknown' as const, father: 'unknown' as const },
      place: 'titan', home: 'rent', homePay: 475, savings: 6000, ill: false, matters: ['money', 'health'],
    });
    expect(s.life!.seed).toMatch(/^.{8,}$/);
  });

  it('partner: asks what the partner brings in', async () => {
    const u = user();
    show();
    await toHousehold(u);
    await press(u, 'With a partner');
    expect(title()).toHaveTextContent('How old is your partner?');
    expect(progress()).toBe('Question 6 of 13');
    await press(u, 'I don’t know');
    expect(title()).toHaveTextContent('What comes in for your partner each month?');
    await press(u, 'Nothing');
    await press(u, /^Obor/);
    await press(u, 'I own it with a loan');
    await press(u, 'I’d rather not say');
    await press(u, 'Almost nothing');
    await press(u, 'I’d rather not say');
    await press(u, 'I’d rather not say');
    await finish(u);
    const c = getSession(ID).life!.character;
    expect(c).toMatchObject({ partner: true, partnerPay: 0, children: [], place: 'obor', home: 'loan', savings: 0 });
    expect('parents' in c).toBe(false);
    expect('partnerAge' in c).toBe(false);
    expect('homePay' in c).toBe(false);
    expect('ill' in c).toBe(false);
  });

  it('partner and children: up to five ages, added and removed', async () => {
    const u = user();
    show();
    await toHousehold(u);
    await press(u, 'Partner and children');
    await u.type(screen.getByRole('spinbutton'), '38{Enter}');
    await press(u, '€800 to €1,200');
    expect(title()).toHaveTextContent('How old are your children?');
    expect(progress()).toBe('Question 8 of 14');
    await u.type(screen.getByLabelText('Child 1, age'), '3');
    expect(screen.queryByRole('button', { name: /Remove child/ })).toBeNull();
    for (let n = 2; n <= 5; n++) {
      await press(u, 'Add a child');
      expect(screen.getByLabelText(`Child ${n}, age`)).toHaveFocus();
      await u.keyboard(String(n + 3));
    }
    expect(screen.queryByRole('button', { name: 'Add a child' })).toBeNull();
    await press(u, 'Remove child 2');
    await press(u, 'Continue');
    expect(title()).toHaveTextContent('Which neighbourhood do you live in?');
    expect(getSession(ID).draft.children).toEqual([3, 6, 7, 8]);
    expect(getSession(ID).draft.partnerPay).toBe(1000);
  });

  it('children without a partner', async () => {
    const u = user();
    show();
    await toHousehold(u);
    await press(u, 'Children without a partner');
    expect(title()).toHaveTextContent('How old are your children?');
    expect(progress()).toBe('Question 6 of 12');
    await u.type(screen.getByLabelText('Child 1, age'), '12{Enter}');
    expect(getSession(ID).draft).toMatchObject({ partner: false, children: [12] });
  });

  it('with parents: no partner, children or home question, and parents cannot both be gone', async () => {
    const u = user();
    show();
    await press(u, 'Create your character');
    await press(u, 'Woman');
    await u.type(screen.getByRole('spinbutton'), '22{Enter}');
    await press(u, 'Student');
    expect(title()).toHaveTextContent('What do you do?');
    expect(screen.getByRole('heading', { level: 2, name: 'What are you studying for?' })).toHaveFocus();
    await u.click(within(screen.getByRole('group', { name: 'What are you studying for?' })).getByRole('button', { name: 'Health and care' }));
    expect(screen.getByText(/Help from your parents counts too/)).toBeInTheDocument();
    await press(u, 'Under €500');
    await press(u, 'With my parents');
    expect(progress()).toBe('Question 6 of 10');
    await press(u, /^Rahova/);
    expect(title()).toHaveTextContent('How much have you saved?');
    expect(progress()).toBe('Question 7 of 10');
    await press(u, 'Up to €2,000');
    await press(u, 'Yes');
    await parents(u, [false, false]);
    expect(screen.getByRole('alert')).toHaveTextContent('at least one of them is living');
    await parents(u, [true, false]);
    expect(screen.getByRole('link', { name: 'with your mother, change' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /are a student \(for health and care\)/ })).toBeInTheDocument();
    await finish(u);
    expect(getSession(ID).life!.character).toMatchObject({ work: 'student', lastWork: 'care', place: 'rahova', home: 'parents', partner: false, children: [], parents: { mother: 'unknown' } });
  });

  it('looking for work: asks the kind of work on the same screen', async () => {
    const u = user();
    show();
    await press(u, 'Create your character');
    await press(u, 'Another gender');
    await u.type(screen.getByRole('spinbutton'), '33{Enter}');
    await press(u, 'Looking for work');
    expect(title()).toHaveTextContent('What do you do?');
    expect(screen.getByRole('heading', { level: 2, name: 'What kind of work did you have, or want?' })).toHaveFocus();
    const kinds = screen.getByRole('group', { name: 'What kind of work did you have, or want?' });
    await u.click(within(kinds).getByRole('button', { name: 'Transport' }));
    expect(title()).toHaveTextContent('What comes in for you each month');
    expect(screen.getByText(/benefit/i)).toBeInTheDocument();
    expect(getSession(ID).draft).toMatchObject({ gender: 'other', work: 'looking', lastWork: 'transport' });
  });

  it('retired: asks about the pension; another work choice forgets the kind of work', async () => {
    updateSession(ID, { stage: 'questions', question: 2, draft: { gender: 'man', age: 70, work: 'looking', lastWork: 'tech' } });
    const u = user();
    show();
    await press(u, 'Retired');
    expect(screen.getByText(/pension/i)).toBeInTheDocument();
    expect('lastWork' in getSession(ID).draft).toBe(false);
  });
});

describe('the kind of work', () => {
  it('is asked anew when a student turns out to be looking for work', async () => {
    updateSession(ID, { stage: 'questions', question: 2, draft: { gender: 'man', age: 24, work: 'student', lastWork: 'tech' } });
    const u = user();
    show();
    await press(u, 'Looking for work');
    expect('lastWork' in getSession(ID).draft).toBe(false);
    expect(screen.getByRole('heading', { level: 2, name: 'What kind of work did you have, or want?' })).toHaveFocus();
  });
});

describe('limits and messages', () => {
  it('keeps the age between 18 and 90', async () => {
    const u = user();
    show();
    await press(u, 'Create your character');
    await press(u, 'Man');
    for (const bad of ['17', '91', '30.5', '']) {
      const field = screen.getByRole('spinbutton');
      await u.clear(field);
      if (bad) await u.type(field, bad);
      await press(u, 'Continue');
      expect(screen.getByRole('alert')).toHaveTextContent('from 18 to 90');
      expect(field).toHaveAttribute('aria-invalid', 'true');
      expect(field).toHaveFocus();
      expect(title()).toHaveTextContent('How old are you today?');
      expect(getSession(ID).draft.age).toBeUndefined();
    }
    await u.type(screen.getByRole('spinbutton'), '90{Enter}');
    expect(title()).toHaveTextContent('What do you do?');
  });

  it('wants a parent at least 14 years older than the oldest child', async () => {
    updateSession(ID, { stage: 'questions', question: 6, draft: { gender: 'man', age: 30, work: 'office', pay: 650, partner: false } });
    const u = user();
    show();
    await press(u, 'Continue');
    expect(screen.getByRole('alert')).toHaveTextContent(/each child/i);
    await u.type(screen.getByLabelText('Child 1, age'), '26');
    await press(u, 'Continue');
    expect(screen.getByRole('alert')).toHaveTextContent('from 0 to 25');
    await u.clear(screen.getByLabelText('Child 1, age'));
    await u.type(screen.getByLabelText('Child 1, age'), '17');
    await press(u, 'Continue');
    expect(screen.getByRole('alert')).toHaveTextContent('at least 14 years older');
    expect(screen.getByRole('alert')).toHaveTextContent('16');
    await u.clear(screen.getByLabelText('Child 1, age'));
    await u.type(screen.getByLabelText('Child 1, age'), '16{Enter}');
    expect(title()).toHaveTextContent('Which neighbourhood do you live in?');
  });

  it('takes one to five things that matter', async () => {
    updateSession(ID, { stage: 'questions', question: 13, draft: DONE });
    const u = user();
    show();
    const next = screen.getByRole('button', { name: 'Choose your future' });
    expect(next).toBeDisabled();
    for (const m of ['Money', 'My work', 'Free time', 'Health', 'Family']) await press(u, m);
    expect(screen.getByRole('button', { name: 'Friends' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Money' })).toBeEnabled();
    expect(screen.getByRole('status')).toHaveTextContent(/Five is the most/);
    await press(u, 'Money');
    expect(screen.getByRole('button', { name: 'Friends' })).toBeEnabled();
    expect(getSession(ID).draft.matters).toEqual(['work', 'time', 'health', 'family']);
  });
});

const DONE = {
  gender: 'woman' as const, age: 40, work: 'office' as const, pay: 1500, partner: false, partnerPay: 0, children: [],
  place: 'titan' as const, home: 'rent' as const, savings: 1000, parents: { mother: 'unknown' as const, father: 'unknown' as const },
};

describe('the neighbourhood', () => {
  const at = (draft: object = {}) => updateSession(ID, { stage: 'questions', question: 7, draft: { ...DONE, ...draft } });

  it('offers six, each with its numbers, and says what is not in them', () => {
    at({ place: undefined });
    show();
    expect(title()).toHaveTextContent('Which neighbourhood do you live in?');
    expect(screen.getByText('If you live somewhere else, choose the one most like yours.')).toBeInTheDocument();
    const six = within(screen.getByRole('group', { name: 'Which neighbourhood do you live in?' })).getAllByRole('button');
    expect(six.map((b) => b.querySelector('.place__name')!.textContent)).toEqual(['Aviației', 'Obor', 'Titan', 'Berceni', 'Rahova', 'Drumul Taberei']);
    expect(six[4]).toHaveAccessibleName(/^Rahova Sector 5, trams, no metro Rent €\d+ a month Price €\d+,000 Trip to work \d+ minutes, \d+ (more|less) than the city average$/);
    expect(six[0]).toHaveTextContent('mostly a newer one');
    expect(screen.getByText(/Reputation, schools, noise and safety are not in these numbers/)).toBeInTheDocument();
  });

  it('opens where the numbers come from', async () => {
    at();
    const u = user();
    show();
    await press(u, /^Where does this come from\?/);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getAllByText(/Obor/).length).toBeGreaterThan(1);
    // No future is chosen yet, so none is named.
    for (const f of sim.manifest.futures) expect(dialog).not.toHaveTextContent(f.title);
    expect(getSession(ID).draft.place).toBe('titan');
  });

  it('asks for the rent again after a change to a place with other rents, and only then', async () => {
    updateSession(ID, { stage: 'questions', question: 13, draft: { ...DONE, homePay: 475, ill: false, matters: ['money'] } });
    const u = user();
    show();
    await u.click(screen.getByRole('link', { name: 'Titan, change' }));
    await press(u, /^Titan/);
    expect(title()).toHaveTextContent('What matters most to you?');
    await u.click(screen.getByRole('link', { name: 'Titan, change' }));
    await press(u, /^Aviației/);
    expect(title()).toHaveTextContent('What is your home?');
    await press(u, 'I rent');
    expect(screen.getByRole('button', { name: '€850 to €1,150' })).toBeInTheDocument();
    await press(u, '€600 to €850');
    expect(title()).toHaveTextContent('What matters most to you?');
    expect(screen.getByRole('region', { name: 'This is you' })).toHaveTextContent('in Aviației. You rent your home and pay €600 to €850 a month.');
  });
});

describe('rent, loan payment and health', () => {
  const atHome = (draft: object = {}) =>
    updateSession(ID, { stage: 'questions', question: 9, draft: { ...DONE, home: undefined, ...draft } });

  it('asks a tenant for the rent and someone with a loan for the payment, on the home screen', async () => {
    atHome();
    const u = user();
    show();
    expect(screen.queryByRole('group', { name: /each month/ })).toBeNull();
    await press(u, 'I rent');
    expect(title()).toHaveTextContent('What is your home?');
    expect(screen.getByRole('heading', { level: 2, name: 'What is your rent each month?' })).toHaveFocus();
    expect(screen.getByText(/typical rent/)).toHaveTextContent('€200 if under €250, €1,250 if over €1,000');
    await press(u, 'I own it with a loan');
    expect(screen.getByRole('heading', { level: 2, name: 'What do you pay on the loan each month?' })).toHaveFocus();
    expect(screen.getByText(/typical payment/)).toBeInTheDocument();
    const amounts = screen.getByRole('group', { name: 'What do you pay on the loan each month?' });
    await u.click(within(amounts).getByRole('button', { name: 'Over €1,000' }));
    expect(title()).toHaveTextContent('How much have you saved?');
    expect(getSession(ID).draft).toMatchObject({ home: 'loan', homePay: 1250 });
  });

  it('asks nothing more of an owner without a loan, and forgets the rent', async () => {
    atHome({ home: 'rent', homePay: 650 });
    const u = user();
    show();
    expect(screen.getByRole('button', { name: '€550 to €750' })).toHaveAttribute('aria-pressed', 'true');
    await press(u, 'I own it without a loan');
    expect(title()).toHaveTextContent('How much have you saved?');
    expect('homePay' in getSession(ID).draft).toBe(false);
  });

  it('does not carry a rent over to a loan, or keep half an answer', async () => {
    atHome({ home: 'rent', homePay: 650 });
    const u = user();
    show();
    await press(u, 'I own it with a loan');
    const amounts = screen.getByRole('group', { name: 'What do you pay on the loan each month?' });
    for (const b of within(amounts).getAllByRole('button')) expect(b).toHaveAttribute('aria-pressed', 'false');
    await press(u, 'Back');
    expect(getSession(ID).draft).toMatchObject({ home: 'rent', homePay: 650 });
  });

  it('drops the rent for someone who moves in with their parents', async () => {
    updateSession(ID, { stage: 'questions', question: 4, draft: { ...DONE, homePay: 650, matters: ['money'] } });
    const u = user();
    show();
    await press(u, 'With my parents');
    expect('homePay' in getSession(ID).draft).toBe(false);
  });

  it('asks about health in neutral words and says what silence means', async () => {
    updateSession(ID, { stage: 'questions', question: 11, draft: { ...DONE, parents: undefined } });
    const u = user();
    show();
    expect(title()).toHaveTextContent('Do you have a long-lasting illness or health problem?');
    expect(screen.getByText(/If you’d rather not say, you start without one, and the 100 lives use the average chance of dying\./)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { pressed: false }).map((b) => b.textContent)).toEqual(['Yes', 'No', 'I’d rather not say']);
    await press(u, 'Yes');
    expect(getSession(ID).draft.ill).toBe(true);
    await press(u, 'Back');
    expect(screen.getByRole('button', { name: 'Yes' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows both in the summary, and "Not said" for what was not', async () => {
    updateSession(ID, { stage: 'questions', question: 13, draft: { ...DONE, matters: ['money'] } });
    const u = user();
    show();
    const you = () => screen.getByRole('region', { name: 'This is you' });
    expect(you()).toHaveTextContent('You rent your home. Rent: Not said.');
    expect(you()).toHaveTextContent('Long-lasting illness: Not said.');
    act(() => updateSession(ID, { draft: { ...DONE, home: 'loan', ill: false, matters: ['money'] } }));
    expect(you()).toHaveTextContent('Loan payment: Not said.');
    expect(you()).toHaveTextContent('You have no long-lasting illness.');
    act(() => updateSession(ID, { draft: { ...DONE, homePay: 475, ill: true, matters: ['money'] } }));
    expect(you()).toHaveTextContent('You rent your home and pay €400 to €550 a month.');
    expect(you()).toHaveTextContent('You have a long-lasting illness.');
    await u.click(within(you()).getByRole('link', { name: '€400 to €550, change' }));
    expect(title()).toHaveTextContent('What is your home?');
  });
});

describe('money', () => {
  it('asks for all income, maintenance included', () => {
    updateSession(ID, { stage: 'questions', question: 3, draft: { ...DONE } });
    show();
    expect(screen.getByText(/Pay, pension or benefit, and maintenance if you get it\./)).toBeInTheDocument();
  });


  it('takes "Nothing" as own pay and says it in plain words', async () => {
    updateSession(ID, { stage: 'questions', question: 3, draft: { ...DONE, matters: ['money'] } });
    const u = user();
    show();
    await press(u, 'Nothing');
    expect(getSession(ID).draft.pay).toBe(0);
    expect(screen.getByRole('region', { name: 'This is you' })).toHaveTextContent('Nothing comes in for you each month.');
  });

  it('says which number the game takes from a range', () => {
    const at = (question: number) => {
      act(() => updateSession(ID, { stage: 'questions', question, draft: { ...DONE, partner: true } }));
    };
    at(3);
    show();
    const pay = 'The game uses the middle of your range: €400 for under €500, €5,500 for over €4,500.';
    expect(screen.getByText(pay)).toBeInTheDocument();
    at(6);
    expect(screen.getByText(pay)).toBeInTheDocument();
    at(10);
    expect(screen.getByText('The game uses the middle of your range: €120,000 for over €80,000.')).toBeInTheDocument();
  });
});

describe('the partner’s age and the parents', () => {
  const at = (question: number, draft: object = {}) => {
    updateSession(ID, { stage: 'questions', question, draft: { ...DONE, partner: true, partnerPay: 1000, ...draft } });
    const u = user();
    show();
    return u;
  };

  it('takes an age from 18 to 100, or "I don’t know", and says what that means', async () => {
    const u = at(5);
    expect(title()).toHaveTextContent('How old is your partner?');
    expect(screen.getByText(/the usual difference in age between partners/)).toBeInTheDocument();
    await u.type(screen.getByRole('spinbutton'), '12{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('from 18 to 100');
    await u.clear(screen.getByRole('spinbutton'));
    await u.type(screen.getByRole('spinbutton'), '36{Enter}');
    expect(getSession(ID).draft).toMatchObject({ partnerAge: 36 });
  });

  it('"I don’t know" takes an age typed before with it', async () => {
    const u = at(5, { partnerAge: 36 });
    await press(u, 'I don’t know');
    expect('partnerAge' in getSession(ID).draft).toBe(false);
    expect(getSession(ID).draft).toMatchObject({ partnerAgeUnknown: true });
  });

  it('asks about mother and father each, with an age that may be left empty', async () => {
    const u = at(12, { parents: undefined, matters: undefined });
    const mother = () => screen.getByRole('group', { name: 'Your mother' });
    const father = () => screen.getByRole('group', { name: 'Your father' });
    await press(u, 'Continue');
    expect(screen.getByRole('alert')).toHaveTextContent('each of your parents');
    await u.click(within(mother()).getByRole('button', { name: 'Living' }));
    await u.type(screen.getByLabelText('Your mother’s age'), '45');
    await u.click(within(father()).getByRole('button', { name: 'Not living' }));
    await press(u, 'Continue');
    expect(screen.getByRole('alert')).toHaveTextContent('from 54 to 105');
    expect(screen.getByLabelText('Your mother’s age')).toHaveFocus();
    await u.clear(screen.getByLabelText('Your mother’s age'));
    await u.type(screen.getByLabelText('Your mother’s age'), '68{Enter}');
    expect(getSession(ID).draft.parents).toEqual({ mother: 68 });
    expect(screen.getByRole('region', { name: 'This is you' })).toHaveTextContent('Your mother is living, aged 68. Your father is not living.');
  });

  it('can be left unsaid as a whole', async () => {
    const u = at(12);
    await press(u, 'I’d rather not say');
    expect(getSession(ID).draft.parents).toBeUndefined();
    expect(screen.getByRole('region', { name: 'This is you' })).toHaveTextContent('You’d rather not say whether your parents are living.');
  });
});

describe('order on the last question', () => {
  const before = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
  const summaryFirst = () =>
    before(screen.getByRole('region', { name: 'This is you' }), screen.getByRole('button', { name: 'Money' }));

  it('is matters first for someone who answered, also after changing an answer', async () => {
    updateSession(ID, { stage: 'questions', question: 12, draft: { ...DONE, ill: false, parents: undefined } });
    const u = user();
    show();
    await parents(u);
    expect(summaryFirst()).toBe(false);
    expect(
      before(screen.getByRole('button', { name: 'Choose your future' }), screen.getByRole('region', { name: 'This is you' })),
    ).toBe(true);
    await u.click(screen.getByRole('link', { name: '40, change' }));
    await u.type(screen.getByRole('spinbutton'), '{Enter}');
    expect(summaryFirst()).toBe(false);
  });

  it('is the summary first after "Surprise me", also after leaving, coming back and changing an answer', async () => {
    const u = user();
    const first = show();
    await press(u, 'Surprise me with a character');
    expect(summaryFirst()).toBe(true);
    first.unmount();
    show();
    expect(summaryFirst()).toBe(true);
    await u.click(screen.getByRole('link', { name: /^a (wo)?man, change|^of another gender, change/ }));
    await press(u, 'Man');
    expect(summaryFirst()).toBe(true);
  });

  it('lets "Surprise me" leave nothing extra in the character', async () => {
    const u = user();
    show();
    await press(u, 'Surprise me with a character');
    await press(u, 'Choose your future');
    await press(u, /Fractured/);
    expect('surprised' in getSession(ID).life!.character).toBe(false);
  });
});

describe('back', () => {
  it('keeps the answers, and leaves the questions for the welcome page', async () => {
    const u = user();
    show();
    await toHousehold(u);
    await press(u, 'Back');
    expect(screen.getByRole('button', { name: '€1,200 to €1,800' })).toHaveAttribute('aria-pressed', 'true');
    await press(u, 'Back');
    expect(screen.getByRole('button', { name: 'Office' })).toHaveAttribute('aria-pressed', 'true');
    await press(u, 'Back');
    expect(screen.getByRole('spinbutton')).toHaveValue(40);
    await press(u, 'Back');
    await press(u, 'Back');
    expect(title()).toHaveTextContent('Your 2040');
    await press(u, 'Continue where you were');
    expect(title()).toHaveTextContent('Who do you live with?');
  });

  it('is where you were after leaving the screen and coming back', async () => {
    const u = user();
    const first = show();
    await toHousehold(u);
    first.unmount();
    show();
    expect(title()).toHaveTextContent('Who do you live with?');
  });
});

describe('keyboard', () => {
  it('moves focus to each new question and answers with Enter or Space', async () => {
    const u = user();
    show();
    screen.getByRole('button', { name: 'Create your character' }).focus();
    await u.keyboard('{Enter}');
    expect(title()).toHaveFocus();
    expect(title()).toHaveTextContent('Who are you?');
    expect(title()).toHaveAccessibleDescription('Question 1 of 11');
    await u.tab();
    expect(screen.getByRole('button', { name: 'Woman' })).toHaveFocus();
    await u.keyboard(' ');
    expect(title()).toHaveTextContent('How old are you today?');
    expect(title()).toHaveFocus();
    await u.tab();
    await u.keyboard('45{Enter}');
    expect(title()).toHaveFocus();
    expect(title()).toHaveTextContent('What do you do?');
  });
});

describe('surprise me', () => {
  it('lands on the last question with a summary that can be changed', async () => {
    const u = user();
    show();
    await press(u, 'Surprise me with a character');
    expect(title()).toHaveTextContent('What matters most to you?');
    expect(title()).toHaveFocus();
    expect(screen.getByRole('region', { name: 'This is you' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Choose your future' })).toBeEnabled();
  });

  it('changes one answer and comes back, asking only what is newly needed', async () => {
    updateSession(ID, { stage: 'questions', question: 13, draft: { ...DONE, partnerPay: undefined, matters: ['money'] } });
    const u = user();
    show();
    const you = screen.getByRole('region', { name: 'This is you' });
    expect(you).toHaveTextContent('You are a woman, aged 40');
    await u.click(within(you).getByRole('link', { name: '40, change' }));
    await u.clear(screen.getByRole('spinbutton'));
    await u.type(screen.getByRole('spinbutton'), '41{Enter}');
    expect(title()).toHaveTextContent('What matters most to you?');
    await u.click(screen.getByRole('link', { name: 'on your own, change' }));
    await press(u, 'With a partner');
    expect(title()).toHaveTextContent('How old is your partner?');
    await u.type(screen.getByRole('spinbutton'), '45{Enter}');
    expect(title()).toHaveTextContent('What comes in for your partner');
    await press(u, 'Nothing');
    expect(title()).toHaveTextContent('What matters most to you?');
  });

  it('asks about parents again when living with them contradicts "neither"', async () => {
    updateSession(ID, { stage: 'questions', question: 4, draft: { ...DONE, age: 25, parents: {}, matters: ['money'] } });
    const u = user();
    show();
    await press(u, 'With my parents');
    expect(title()).toHaveTextContent('Are your parents living?');
  });
});

describe('choice of a future', () => {
  const ready = () => updateSession(ID, { stage: 'futures', draft: { ...DONE, matters: ['money'] } });

  it('shows the three futures with likelihood and the Speculative label, and why', async () => {
    ready();
    const u = user();
    show();
    expect(title()).toHaveTextContent('Choose your future');
    expect(screen.getByText('The same life meets a different world in each one.')).toBeInTheDocument();
    for (const f of sim.manifest.futures) {
      const band = screen.getByRole('button', { name: new RegExp(f.title) });
      expect(band).toHaveTextContent(`${f.likelihood.percent}% likely`);
      expect(band).toHaveTextContent(f.summary);
    }
    expect(screen.getByText('Speculative')).toBeInTheDocument();
    const why = screen.getByRole('button', { name: 'Why these likelihoods?' });
    await u.click(why);
    expect(why).toHaveAttribute('aria-expanded', 'true');
  });

  it('goes back to the last question', async () => {
    ready();
    const u = user();
    show();
    await press(u, 'Back');
    expect(title()).toHaveTextContent('What matters most to you?');
  });

  it('offers a world nobody knows first, says how it is drawn and how likely each future is, and begins that life', async () => {
    ready();
    const u = user();
    show();
    const buttons = screen.getAllByRole('button').map((b) => b.textContent!);
    const at = (part: string) => buttons.findIndex((t) => t.includes(part));
    const [first] = sim.manifest.futures;
    expect(at('Nobody knows')).toBeGreaterThan(-1);
    expect(at('Nobody knows')).toBeLessThan(at(first.title));
    const nobody = screen.getByRole('button', { name: 'Nobody knows', description: /The world is drawn for this life/ });
    for (const f of sim.manifest.futures) expect(nobody).toHaveTextContent(`${f.shortTitle} ${f.likelihood.percent}%`);
    expect(nobody).toHaveTextContent('Every year it moves, mostly by chance, and a recession or an energy crisis can come.');
    // The written ones stand under a heading of their own, and nothing decides between them any more.
    const compare = screen.getByRole('heading', { name: 'To compare' });
    expect(nobody.compareDocumentPosition(compare) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(compare.compareDocumentPosition(screen.getByRole('button', { name: new RegExp(first.title) })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole('button', { name: /chance decide/ })).toBeNull();
    await u.click(nobody);
    expect(getSession(ID)).toMatchObject({ future: 'drawn', stage: 'year', year: 2026 });
    act(() => clearSession(ID));
  });
});

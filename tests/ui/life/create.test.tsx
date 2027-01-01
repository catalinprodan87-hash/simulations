import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Create } from '../../../src/ui/life/Create';
import { clearSession, getSession, updateSession } from '../../../src/life/session';
import { makeData } from '../makeData';
import { testSim } from '../../life/testNumbers';
import { STEPS, steps, type StepId } from '../../../src/ui/life/questions';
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
/** The page between the last chapter and the summary. */
const leaveNothing = (u: User) => press(u, 'Nothing to leave out');
const title = () => screen.getByRole('heading', { level: 1 });
const progress = () => screen.getByText(/^(Chapter \d of 6|One more page|Last question)/).textContent;
const step = (id: StepId) => STEPS.indexOf(id);
const begin = (u: User) => press(u, 'Start this chapter');
const skipChapter = (u: User) => press(u, 'Skip this chapter');
/** This question, and the answer to it. */
async function reply(u: User, question: string, answer: string | RegExp) {
  expect(title()).toHaveTextContent(question);
  if (typeof answer === 'string' && /^\d+$/.test(answer)) await u.type(screen.getAllByRole('spinbutton')[0], `${answer}{Enter}`);
  else await press(u, answer);
}

/** The first two chapters and the start of the third, up to the income. */
async function toMoney(u: User, { age = '40', work = 'Office' } = {}) {
  await press(u, 'Create your character');
  await begin(u);
  await press(u, 'Woman');
  await u.type(screen.getByRole('spinbutton'), `${age}{Enter}`);
  await press(u, /^Titan/);
  await press(u, 'I rent');
  await press(u, '€400 to €550');
  await skipChapter(u);
  await reply(u, 'What do you do?', work);
}
/** Everything that can be skipped is, up to who they live with. */
async function toHousehold(u: User, who: { age?: string; work?: string } = {}) {
  await toMoney(u, who);
  await skipChapter(u);
  await press(u, '€1,200 to €1,800');
  await press(u, '€2,000 to €10,000');
  await skipChapter(u);
  await begin(u);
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
    expect(screen.getByText(/not asked about ethnicity, religion or politics/)).toHaveTextContent('The odds in the game therefore do not know about them');
    expect(screen.queryByRole('button', { name: 'Continue where you were' })).toBeNull();
    expect(screen.getByRole('link', { name: /Back to/ })).toHaveAttribute('href', '/sim/mankind-2040');
  });

  it('continues a draft, at the first open question', async () => {
    updateSession(ID, { draft: { gender: 'man', age: 30 } });
    const u = user();
    show();
    await press(u, 'Continue where you were');
    expect(title()).toHaveTextContent('Which neighbourhood do you live in?');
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
  it('everything skipped: only what the game needs is asked, and nothing more is in the character', async () => {
    const u = user();
    show();
    let taps = 0;
    const tap = async (name: string | RegExp) => {
      taps++;
      await press(u, name);
    };
    await tap('Create your character');
    expect([title().textContent, progress()]).toEqual(['You', 'Chapter 1 of 6']);
    expect(screen.queryByRole('button', { name: 'Skip this chapter' })).toBeNull();
    await tap('Start this chapter');
    expect(progress()).toBe('Chapter 1 of 6, question 1 of 4');
    await tap('Woman');
    await u.type(screen.getByRole('spinbutton'), '40');
    await tap('Continue');
    await tap(/^Titan/);
    await tap('I own it without a loan');
    expect([title().textContent, progress()]).toEqual(['Education and work', 'Chapter 2 of 6']);
    await tap('Skip this chapter');
    expect([title().textContent, progress()]).toEqual(['What do you do?', 'Chapter 2 of 6, question 1 of 1']);
    await tap('Office');
    expect(title()).toHaveTextContent('Money');
    await tap('Skip this chapter');
    await tap('€1,200 to €1,800');
    await tap('€2,000 to €10,000');
    expect(title()).toHaveTextContent('Health and habits');
    await tap('Skip this chapter');
    expect(title()).toHaveTextContent('Your people');
    await tap('Skip this chapter');
    expect(progress()).toBe('Chapter 5 of 6, question 1 of 1');
    await tap('On my own');
    expect(title()).toHaveTextContent('Your past and support');
    await tap('Skip this chapter');
    expect(progress()).toBe('One more page');
    await tap('Nothing to leave out');
    expect([title().textContent, progress()]).toEqual(['What matters most to you?', 'Last question']);
    await tap('Money');
    const you = screen.getByRole('region', { name: 'This is you' });
    expect(you).toHaveTextContent('Skipped, the average of people like you: education, contract, years in the job.');
    expect(you).toHaveTextContent('Debts besides a home loan: Skipped. You start without any, and your chances use the average of people like you.');
    await tap('Choose your future');
    expect(taps).toBe(18);
    await press(u, /Fractured/);
    expect(getSession(ID).life!.character).toEqual({
      gender: 'woman', age: 40, work: 'office', pay: 1500, partner: false, partnerPay: 0, children: [], place: 'titan', home: 'own', savings: 6000, matters: ['money'],
    });
    expect(getSession(ID).life!.seed).toMatch(/^.{8,}$/);
  });

  it('everything answered: every answer is in the character', async () => {
    const u = user();
    show();
    await press(u, 'Create your character');
    await begin(u);
    await reply(u, 'Who are you?', 'Woman');
    await reply(u, 'How old are you today?', '40');
    await reply(u, 'Which neighbourhood do you live in?', /^Titan/);
    await press(u, 'I rent');
    await reply(u, 'What is your home?', '€400 to €550');
    await begin(u);
    await reply(u, 'What is the highest level of education you have finished?', 'A university degree');
    await reply(u, 'What do you do?', 'Office');
    expect(progress()).toBe('Chapter 2 of 6, question 3 of 4');
    await reply(u, 'What kind of contract do you have?', 'Permanent');
    await reply(u, 'How many years have you been in this job?', '7');
    await begin(u);
    await reply(u, 'What comes in for you each month, after tax?', '€1,200 to €1,800');
    await reply(u, 'How much have you saved?', '€2,000 to €10,000');
    await reply(u, 'How much do you owe, besides a home loan?', '€1,000 to €5,000');
    await begin(u);
    await reply(u, 'Do you have a long-lasting illness or health problem?', 'No');
    await reply(u, 'Do you smoke?', 'I smoked before, or only now and then');
    await reply(u, 'How often do you drink a lot at one time?', 'Never, or less than once a week');
    await reply(u, 'Do you exercise every week?', 'Every week');
    await reply(u, 'How long do you usually sleep at night?', 'Less than six hours');
    await reply(u, 'How often have you felt happy in the last four weeks?', 'Sometimes, or more often');
    await reply(u, 'How often do you feel lonely?', 'Often');
    await begin(u);
    await reply(u, 'Who do you live with?', 'Partner and children');
    await reply(u, 'How old is your partner?', '38');
    await reply(u, 'What comes in for your partner each month?', '€800 to €1,200');
    await reply(u, 'What is the highest level of education your partner has finished?', 'Ten classes or fewer');
    await reply(u, 'What kind of contract does your partner have?', 'Temporary, until a set date');
    await reply(u, 'Does your partner have a long-lasting illness or health problem?', 'Yes');
    await reply(u, 'How many years have you lived together?', '12');
    await reply(u, 'Are you married to each other?', 'No');
    await reply(u, 'How do the two of you get on?', 'We often argue');
    await reply(u, 'How old are your children?', '8');
    await reply(u, 'How is school going?', 'So-so');
    expect(title()).toHaveTextContent('Are your parents living?');
    expect(progress()).toBe('Chapter 5 of 6, question 12 of 12');
    await parents(u);
    await begin(u);
    await reply(u, 'How was money at home when you were about 14?', 'Bad, there was often too little');
    await reply(u, 'Could family or friends help you with money in a bad year?', 'Yes');
    await leaveNothing(u);
    await finish(u);
    const s = getSession(ID);
    expect([s.stage, s.future]).toEqual(['year', 'fractured']);
    expect(s.life!.character).toEqual({
      gender: 'woman', age: 40, work: 'office', pay: 1500, partner: true, partnerAge: 38, partnerPay: 1000, children: [8], parents: { mother: 'unknown', father: 'unknown' },
      place: 'titan', home: 'rent', homePay: 475, savings: 6000, ill: false, matters: ['money', 'health'],
      start: {
        education: 'high', contract: 'permanent', tenure: 7, debts: 3000, smoking: 'stopped', alcohol: 'little', sport: 'often', sleep: 'short', mood: 'well', lonely: 'yes',
        childhood: 'hard', help: true, partnerEducation: 'low', partnerContract: 'temporary', partnerIll: true, together: 12, married: 'no', closeness: 'tense', school: ['middling'],
      },
    });
  });

  it('alone: skips partner and children', async () => {
    const u = user();
    show();
    await toHousehold(u);
    expect(progress()).toBe('Chapter 5 of 6, question 1 of 2');
    await press(u, 'On my own');
    expect(title()).toHaveTextContent('Are your parents living?');
    await parents(u);
    await skipChapter(u);
    await leaveNothing(u);
    await finish(u);
    expect(getSession(ID).life!.character).toMatchObject({ partner: false, children: [], parents: { mother: 'unknown', father: 'unknown' }, homePay: 475 });
  });

  it('partner: asks what the partner brings in, and about a contract only when that can be pay', async () => {
    const u = user();
    show();
    await toHousehold(u);
    await press(u, 'With a partner');
    expect(title()).toHaveTextContent('How old is your partner?');
    await press(u, 'I don’t know');
    expect(title()).toHaveTextContent('What comes in for your partner each month?');
    await press(u, 'Nothing');
    await press(u, 'Skip');
    expect(title()).toHaveTextContent('Does your partner have a long-lasting illness');
    expect(screen.getByText('If you skip this, your partner starts without one.')).toBeInTheDocument();
    for (const next of ['How many years', 'Are you married', 'How do the two', 'Are your parents living?']) {
      await press(u, 'Skip');
      expect(title()).toHaveTextContent(next);
    }
    await press(u, 'I’d rather not say');
    await skipChapter(u);
    await leaveNothing(u);
    await finish(u);
    const c = getSession(ID).life!.character;
    expect(c).toMatchObject({ partner: true, partnerPay: 0, children: [] });
    for (const key of ['parents', 'partnerAge', 'ill', 'start']) expect(key in c, key).toBe(false);
  });

  it('partner and children: up to five ages, added and removed, and school for those who are at school', async () => {
    const u = user();
    show();
    await toHousehold(u);
    await press(u, 'Partner and children');
    await u.type(screen.getByRole('spinbutton'), '38{Enter}');
    await press(u, '€800 to €1,200');
    for (let i = 0; i < 6; i++) await press(u, 'Skip');
    expect(title()).toHaveTextContent('How old are your children?');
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
    expect(title()).toHaveTextContent('How is school going?');
    expect(getSession(ID).draft.children).toEqual([3, 6, 7, 8]);
    expect(getSession(ID).draft.partnerPay).toBe(1000);
    expect(screen.getAllByRole('group').filter((g) => g.tagName === 'FIELDSET').map((g) => g.querySelector('legend')!.textContent)).toEqual(['Child 2, aged 6', 'Child 3, aged 7', 'Child 4, aged 8']);
    const school = async (child: string, how: string) => u.click(within(screen.getAllByRole('group', { name: child })[0]).getByRole('button', { name: how }));
    await school('Child 2, aged 6', 'Well');
    await school('Child 4, aged 8', 'Badly');
    await press(u, 'Continue');
    expect(getSession(ID).draft.start).toEqual({ school: [null, 'well', null, 'badly'] });

    // Back, the first two children go, and one more has a birthday: how school goes stays with its child.
    await press(u, 'Back');
    await press(u, 'Back');
    await press(u, 'Remove child 1');
    await press(u, 'Remove child 1');
    await u.clear(screen.getByLabelText('Child 2, age'));
    await u.type(screen.getByLabelText('Child 2, age'), '12');
    await press(u, 'Continue');
    expect(getSession(ID).draft).toMatchObject({ children: [7, 12], start: { school: [null, 'badly'] } });
    await press(u, 'Skip');
    expect('start' in getSession(ID).draft).toBe(false);
    expect(title()).toHaveTextContent('Are your parents living?');
  });

  it('children without a partner', async () => {
    const u = user();
    show();
    await toHousehold(u);
    await press(u, 'Children without a partner');
    expect(title()).toHaveTextContent('How old are your children?');
    expect(progress()).toBe('Chapter 5 of 6, question 2 of 3');
    await u.type(screen.getByLabelText('Child 1, age'), '20{Enter}');
    expect(title()).toHaveTextContent('Are your parents living?');
    expect(getSession(ID).draft).toMatchObject({ partner: false, children: [20] });
  });

  it('with parents: said with the home, no partner or children question, and parents cannot both be gone', async () => {
    const u = user();
    show();
    await press(u, 'Create your character');
    await begin(u);
    await press(u, 'Woman');
    await u.type(screen.getByRole('spinbutton'), '22{Enter}');
    await press(u, /^Rahova/);
    await press(u, 'I live with my parents, in their home');
    await begin(u);
    await press(u, 'High school or a trade school, with or without a course after it');
    await press(u, 'Student');
    expect(title()).toHaveTextContent('What do you do?');
    expect(screen.getByRole('heading', { level: 2, name: 'What are you studying for?' })).toHaveFocus();
    await u.click(within(screen.getByRole('group', { name: 'What are you studying for?' })).getByRole('button', { name: 'Health and care' }));
    // A student has no contract and no years in a job.
    expect(title()).toHaveTextContent('Money');
    await begin(u);
    expect(screen.getByText(/Help from your parents counts too/)).toBeInTheDocument();
    await press(u, 'Under €500');
    await press(u, 'Up to €2,000');
    await press(u, 'Nothing');
    await skipChapter(u);
    expect(screen.getByText('1 question.')).toBeInTheDocument();
    await begin(u);
    await parents(u, [false, false]);
    expect(screen.getByRole('alert')).toHaveTextContent('at least one of them is living');
    await parents(u, [true, false]);
    await skipChapter(u);
    await leaveNothing(u);
    expect(screen.getByRole('link', { name: 'with your mother, change' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /are a student \(for health and care\)/ })).toBeInTheDocument();
    await finish(u);
    expect(getSession(ID).life!.character).toMatchObject({ work: 'student', lastWork: 'care', place: 'rahova', home: 'parents', partner: false, children: [], parents: { mother: 'unknown' }, start: { education: 'middle', debts: 0 } });
  });

  it('looking for work: asks the kind of work on the same screen, and nothing about a contract', async () => {
    const u = user();
    updateSession(ID, { stage: 'questions', question: step('work'), draft: { gender: 'other', age: 33, start: { contract: 'self', tenure: 3, education: 'low' } } });
    show();
    await press(u, 'Looking for work');
    expect(title()).toHaveTextContent('What do you do?');
    expect(screen.getByRole('heading', { level: 2, name: 'What kind of work did you have, or want?' })).toHaveFocus();
    const kinds = screen.getByRole('group', { name: 'What kind of work did you have, or want?' });
    await u.click(within(kinds).getByRole('button', { name: 'Transport' }));
    expect(getSession(ID).draft).toEqual({ gender: 'other', age: 33, work: 'looking', lastWork: 'transport', start: { education: 'low' } });
    await begin(u);
    expect(title()).toHaveTextContent('What comes in for you each month');
    expect(screen.getByText(/benefit/i)).toBeInTheDocument();
  });

  it('retired: asks about the pension; another work choice forgets the kind of work', async () => {
    updateSession(ID, { stage: 'questions', question: step('work'), draft: { gender: 'man', age: 70, work: 'looking', lastWork: 'tech' } });
    const u = user();
    show();
    await press(u, 'Retired');
    await begin(u);
    expect(screen.getByText(/pension/i)).toBeInTheDocument();
    expect('lastWork' in getSession(ID).draft).toBe(false);
  });
});

describe('the kind of work', () => {
  it('is asked anew when a student turns out to be looking for work', async () => {
    updateSession(ID, { stage: 'questions', question: step('work'), draft: { gender: 'man', age: 24, work: 'student', lastWork: 'tech' } });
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
    await begin(u);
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
    expect(title()).toHaveTextContent('Which neighbourhood do you live in?');
  });

  it('wants a parent at least 14 years older than the oldest child', async () => {
    updateSession(ID, { stage: 'questions', question: step('children'), draft: { gender: 'man', age: 30, work: 'office', pay: 650, partner: false } });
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
    expect(title()).toHaveTextContent('How is school going?');
  });

  it('takes one to five things that matter', async () => {
    updateSession(ID, { stage: 'questions', question: step('matters'), draft: DONE });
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
  const at = (draft: object = {}) => updateSession(ID, { stage: 'questions', question: step('place'), draft: { ...DONE, ...draft } });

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
    updateSession(ID, { stage: 'questions', question: step('matters'), draft: { ...DONE, homePay: 475, ill: false, matters: ['money'] } });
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
    updateSession(ID, { stage: 'questions', question: step('home'), draft: { ...DONE, home: undefined, ...draft } });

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
    expect(title()).toHaveTextContent('Education and work');
    expect(getSession(ID).draft).toMatchObject({ home: 'loan', homePay: 1250 });
  });

  it('asks nothing more of an owner without a loan, and forgets the rent', async () => {
    atHome({ home: 'rent', homePay: 650 });
    const u = user();
    show();
    expect(screen.getByRole('button', { name: '€550 to €750' })).toHaveAttribute('aria-pressed', 'true');
    await press(u, 'I own it without a loan');
    expect(title()).toHaveTextContent('Education and work');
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

  it('living with parents drops the rent and the people of the old home; moving out asks whom they live with', async () => {
    const start = { education: 'high' as const, married: 'yes' as const, together: 3, partnerIll: false, school: ['well' as const] };
    updateSession(ID, { stage: 'questions', question: step('matters'), draft: { ...DONE, homePay: 650, partner: true, partnerAge: 38, partnerPay: 1000, children: [9], start, matters: ['money'] } });
    const u = user();
    show();
    await u.click(screen.getByRole('link', { name: 'rent your home, change' }));
    await press(u, 'I live with my parents, in their home');
    expect(title()).toHaveTextContent('What matters most to you?');
    const d = getSession(ID).draft;
    expect(d).toMatchObject({ home: 'parents', partner: false, children: [], start: { education: 'high' } });
    expect(Object.keys(d.start!)).toEqual(['education']);
    expect('homePay' in d || 'partnerAge' in d).toBe(false);
    await u.click(screen.getByRole('link', { name: 'with your parents, change' }));
    await press(u, 'I own it without a loan');
    expect(title()).toHaveTextContent('Who do you live with?');
    // Back from a question that the change brought along leads to the change, and from there to the summary.
    await press(u, 'Back');
    expect(title()).toHaveTextContent('What is your home?');
    await press(u, 'Back');
    expect(screen.getByRole('region', { name: 'This is you' })).toHaveTextContent('Who do you live with? Still to answer.');
    await press(u, 'Choose your future');
    await press(u, 'On my own');
    expect(title()).toHaveTextContent('What matters most to you?');
  });

  it('asks about health in neutral words and says what silence means', async () => {
    updateSession(ID, { stage: 'questions', question: step('health'), draft: { ...DONE, parents: undefined } });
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
    updateSession(ID, { stage: 'questions', question: step('matters'), draft: { ...DONE, matters: ['money'] } });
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
    updateSession(ID, { stage: 'questions', question: step('pay'), draft: { ...DONE } });
    show();
    expect(screen.getByText(/Pay, pension or benefit, and maintenance if you get it\./)).toBeInTheDocument();
  });


  it('takes "Nothing" as own pay and says it in plain words', async () => {
    updateSession(ID, { stage: 'questions', question: step('pay'), draft: { ...DONE, matters: ['money'] } });
    const u = user();
    show();
    await press(u, 'Nothing');
    expect(getSession(ID).draft.pay).toBe(0);
    expect(screen.getByRole('region', { name: 'This is you' })).toHaveTextContent('Nothing comes in for you each month.');
  });

  it('says which number the game takes from a range', () => {
    const at = (question: StepId) => {
      act(() => updateSession(ID, { stage: 'questions', question: step(question), draft: { ...DONE, partner: true } }));
    };
    at('pay');
    show();
    const pay = 'The game uses the middle of your range: €400 for under €500, €5,500 for over €4,500.';
    expect(screen.getByText(pay)).toBeInTheDocument();
    at('partnerPay');
    expect(screen.getByText(pay)).toBeInTheDocument();
    at('savings');
    expect(screen.getByText('The game uses the middle of your range: €120,000 for over €80,000.')).toBeInTheDocument();
    at('debts');
    expect(screen.getByText('The game uses the middle of your range: €40,000 for over €30,000.')).toBeInTheDocument();
  });
});

describe('the partner’s age and the parents', () => {
  const at = (question: StepId, draft: object = {}) => {
    updateSession(ID, { stage: 'questions', question: step(question), draft: { ...DONE, partner: true, partnerPay: 1000, ...draft } });
    const u = user();
    show();
    return u;
  };

  it('takes an age from 18 to 100, or "I don’t know", and says what that means', async () => {
    const u = at('partnerAge');
    expect(title()).toHaveTextContent('How old is your partner?');
    expect(screen.getByText(/the usual difference in age between partners/)).toBeInTheDocument();
    await u.type(screen.getByRole('spinbutton'), '12{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('from 18 to 100');
    await u.clear(screen.getByRole('spinbutton'));
    await u.type(screen.getByRole('spinbutton'), '36{Enter}');
    expect(getSession(ID).draft).toMatchObject({ partnerAge: 36 });
  });

  it('"I don’t know" takes an age typed before with it', async () => {
    const u = at('partnerAge', { partnerAge: 36 });
    await press(u, 'I don’t know');
    expect('partnerAge' in getSession(ID).draft).toBe(false);
    expect(getSession(ID).draft).toMatchObject({ partnerAgeUnknown: true });
  });

  it('asks about mother and father each, with an age that may be left empty', async () => {
    const u = at('parents', { parents: undefined, matters: ['money'] });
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
    const u = at('parents', { matters: ['money'] });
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
    updateSession(ID, { stage: 'questions', question: step('parents'), draft: { ...DONE, ill: false, parents: undefined } });
    const u = user();
    show();
    await parents(u);
    await skipChapter(u);
    await leaveNothing(u);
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
    await toMoney(u);
    expect(title()).toHaveTextContent('Money');
    await press(u, 'Back');
    expect(screen.getByRole('button', { name: 'Office' })).toHaveAttribute('aria-pressed', 'true');
    await press(u, 'Back');
    expect(title()).toHaveTextContent('Education and work');
    await press(u, 'Back');
    expect(screen.getByRole('button', { name: '€400 to €550' })).toHaveAttribute('aria-pressed', 'true');
    await press(u, 'Back');
    await press(u, 'Back');
    expect(screen.getByRole('spinbutton')).toHaveValue(40);
    await press(u, 'Back');
    await press(u, 'Back');
    expect(title()).toHaveTextContent('You');
    await press(u, 'Back');
    expect(title()).toHaveTextContent('Your 2040');
    await press(u, 'Continue where you were');
    expect([title().textContent, progress()]).toEqual(['Money', 'Chapter 3 of 6']);
  });

  it('continues in the middle of a chapter at the first question that is neither answered nor skipped', async () => {
    updateSession(ID, { draft: { ...DONE, parents: undefined, partner: undefined, children: undefined, start: { smoking: 'daily' as const }, ...{ left: ['job'], skipped: ['debts', 'alcohol'], ill: true } } as object });
    const u = user();
    show();
    await press(u, 'Continue where you were');
    expect(title()).toHaveTextContent('Do you exercise every week?');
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
    expect(title()).toHaveTextContent('You');
    expect(title()).toHaveAccessibleDescription('Chapter 1 of 6');
    await u.tab();
    expect(screen.getByRole('button', { name: 'Start this chapter' })).toHaveFocus();
    await u.keyboard('{Enter}');
    expect(title()).toHaveFocus();
    expect(title()).toHaveTextContent('Who are you?');
    expect(title()).toHaveAccessibleDescription('Chapter 1 of 6, question 1 of 4');
    await u.tab();
    expect(screen.getByRole('button', { name: 'Woman' })).toHaveFocus();
    await u.keyboard(' ');
    expect(title()).toHaveTextContent('How old are you today?');
    expect(title()).toHaveFocus();
    await u.tab();
    await u.keyboard('45{Enter}');
    expect(title()).toHaveFocus();
    expect(title()).toHaveTextContent('Which neighbourhood do you live in?');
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
    updateSession(ID, { stage: 'questions', question: step('matters'), draft: { ...DONE, partnerPay: undefined, matters: ['money'] } });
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
    updateSession(ID, { stage: 'questions', question: step('home'), draft: { ...DONE, age: 25, parents: {}, matters: ['money'] } });
    const u = user();
    show();
    await press(u, 'I live with my parents, in their home');
    expect(title()).toHaveTextContent('Are your parents living?');
  });
});

describe('the page of a chapter', () => {
  const at = (id: StepId, draft: object = {}) => {
    updateSession(ID, { stage: 'questions', question: step(id), draft: { gender: 'woman', age: 40, ...draft } });
    const u = user();
    show();
    return u;
  };
  const moved = () => within(screen.getByRole('region', { name: 'What these answers change' })).queryAllByRole('listitem').map((l) => l.textContent);

  it('says what the answers move, from the table the game uses', () => {
    at('habits');
    expect(moved()).toEqual(['getting a long-lasting illness', 'dying']);
    act(() => updateSession(ID, { question: step('people') }));
    expect(moved()).toEqual(['separating from a partner', 'a child of yours studying after school']);
    act(() => updateSession(ID, { question: step('job') }));
    expect(moved()).toHaveLength(6);
    act(() => updateSession(ID, { question: step('you') }));
    expect(moved()).toEqual([]);
  });

  it('says how many questions there are, what skipping means and where the answers stay', () => {
    at('people');
    expect(screen.getByText('2 to 12 questions, depending on your answers.')).toBeInTheDocument();
    expect(screen.getByText(/The game then uses the average of people like you/)).toHaveTextContent('your partner starts without a long-lasting illness');
    expect(screen.getByText('Your answers stay on this device, in memory only, unless you choose to save the life.')).toBeInTheDocument();
    act(() => updateSession(ID, { question: step('job') }));
    expect(screen.getByText('2 to 4 questions, depending on your answers.')).toBeInTheDocument();
    act(() => updateSession(ID, { draft: { work: 'retired' } }));
    expect(screen.getByText('2 questions.')).toBeInTheDocument();
    act(() => updateSession(ID, { question: step('past') }));
    expect(screen.getByText('2 questions.')).toBeInTheDocument();
  });

  it('says that skipping clears answers, only when there are some that can be skipped', () => {
    const clears = () => screen.queryByText(/“Skip this chapter” clears/)?.textContent;
    at('habits');
    expect(clears()).toBeUndefined();
    act(() => updateSession(ID, { draft: { ill: true, start: { smoking: 'daily', education: 'low' } } }));
    expect(clears()).toBe('You have answered 2 questions here that can be skipped. “Skip this chapter” clears those answers too.');
    act(() => updateSession(ID, { question: step('job'), draft: { work: 'office', start: { education: 'low' } } }));
    expect(clears()).toBe('You have answered one question here that can be skipped. “Skip this chapter” clears that answer too.');
    // What the game needs stays, so it is not counted.
    act(() => updateSession(ID, { draft: { work: 'office' } }));
    expect(clears()).toBeUndefined();
  });

  it('skipping leaves out what was answered in it before, and starting it asks everything again', async () => {
    const u = at('habits', { ill: true, start: { smoking: 'daily', education: 'low' } });
    await skipChapter(u);
    expect(title()).toHaveTextContent('Your people');
    expect(getSession(ID).draft).toEqual({ gender: 'woman', age: 40, start: { education: 'low' }, left: ['habits'] });
    await press(u, 'Back');
    expect(title()).toHaveTextContent('Health and habits');
    await begin(u);
    expect(title()).toHaveTextContent('Do you have a long-lasting illness');
    expect(getSession(ID).draft).not.toHaveProperty('left');
  });

  it('says again where the answers stay on every question of health, habits and the couple', () => {
    at('health', { ...DONE, partner: true, partnerPay: 1000 });
    for (const id of ['health', 'smoking', 'alcohol', 'sport', 'sleep', 'mood', 'lonely', 'partnerIll', 'closeness'] as const) {
      act(() => updateSession(ID, { question: step(id) }));
      expect(screen.getByText('It stays on this device, in memory only, unless you choose to save the life.'), id).toBeInTheDocument();
    }
  });
});

describe('questions that may be skipped', () => {
  it('each has "Skip", which leaves nothing behind and shows as skipped on the way back', async () => {
    updateSession(ID, { stage: 'questions', question: step('smoking'), draft: { ...DONE, start: { smoking: 'daily' } } });
    const u = user();
    show();
    expect(screen.getByRole('button', { name: 'Every day' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Skip' })).toHaveAccessibleDescription('If you skip this, the game uses the average of people like you.');
    await press(u, 'Skip');
    expect('start' in getSession(ID).draft).toBe(false);
    await press(u, 'Back');
    expect(screen.getByRole('button', { name: 'Skip' })).toHaveAttribute('aria-pressed', 'true');
    await press(u, 'I never have');
    expect(getSession(ID).draft).toMatchObject({ start: { smoking: 'never' } });
    expect('skipped' in getSession(ID).draft).toBe(false);
  });

  it('years in the job end at age minus 16, and years together when the younger of the two was 14', async () => {
    updateSession(ID, { stage: 'questions', question: step('tenure'), draft: { ...DONE, age: 30, partner: true, partnerAge: 25, partnerPay: 0 } });
    const u = user();
    show();
    expect(screen.getByText('In whole years, from 0 for less than a year to 14 at your age.')).toBeInTheDocument();
    for (const bad of ['15', '2.5', '']) {
      await u.clear(screen.getByRole('spinbutton'));
      if (bad) await u.type(screen.getByRole('spinbutton'), bad);
      await press(u, 'Continue');
      expect(screen.getByRole('alert')).toHaveTextContent('from 0 to 14');
      expect(screen.getByRole('spinbutton')).toHaveFocus();
    }
    await u.type(screen.getByRole('spinbutton'), '0{Enter}');
    expect(getSession(ID).draft.start).toEqual({ tenure: 0 });
    act(() => updateSession(ID, { question: step('together') }));
    expect(screen.getByText(/to 11 at your ages/)).toBeInTheDocument();
  });

  it('a change of age that no longer fits the years in the job asks for them again', async () => {
    updateSession(ID, { stage: 'questions', question: step('matters'), draft: { ...DONE, start: { tenure: 20 }, matters: ['money'] } });
    const u = user();
    show();
    await u.click(screen.getByRole('link', { name: '40, change' }));
    await u.clear(screen.getByRole('spinbutton'));
    await u.type(screen.getByRole('spinbutton'), '30{Enter}');
    expect(title()).toHaveTextContent('How many years have you been in this job?');
    expect(screen.getByRole('alert')).toHaveTextContent('from 0 to 14');
    await press(u, 'Skip');
    expect(title()).toHaveTextContent('What matters most to you?');
    expect(getSession(ID).draft.start).toBeUndefined();
  });

  it('can be answered from the summary, also in a chapter that was skipped', async () => {
    updateSession(ID, { stage: 'questions', question: step('matters'), draft: { ...DONE, matters: ['money'], ...{ left: ['habits', 'past'] } } as object });
    const u = user();
    show();
    await u.click(screen.getByRole('link', { name: 'Sleep, skipped, change' }));
    expect(title()).toHaveTextContent('How long do you usually sleep at night?');
    await press(u, 'Back');
    expect(title()).toHaveTextContent('What matters most to you?');
    await u.click(screen.getByRole('link', { name: 'Sleep, skipped, change' }));
    await press(u, 'Less than six hours');
    expect(title()).toHaveTextContent('What matters most to you?');
    await u.click(screen.getByRole('link', { name: 'Sleep, less than six hours, change' }));
    await press(u, 'Skip');
    expect(screen.getByRole('link', { name: 'Sleep, skipped, change' })).toBeInTheDocument();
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

describe('what to leave out', () => {
  const HEAD = 'Is there something you do not want in this life?';
  const boxes = () => screen.getAllByRole('checkbox');
  const box = (name: string) => screen.getByRole('checkbox', { name });
  const at = (draft: object = {}, id: StepId = 'leaveOut') => {
    updateSession(ID, { stage: 'questions', question: step(id), draft: { ...DONE, ...draft } });
    const u = user();
    show();
    return u;
  };

  it('comes after the last question of the last chapter, with five boxes, none ticked', async () => {
    const u = at({}, 'help');
    await press(u, 'Yes');
    expect([title().textContent, screen.getByText('One more page').textContent]).toEqual([HEAD, 'One more page']);
    expect(screen.getByText('What you leave out never happens in the game. The results say what was left out.')).toBeInTheDocument();
    expect(boxes().map((b) => [b.closest('label')!.textContent, (b as HTMLInputElement).checked])).toEqual(
      ['Another person beside a couple', 'Feeling low for a long time', 'A child who is bullied', 'A child who uses drugs', 'A child who becomes a parent before 20']
        .map((text) => [text, false]),
    );
    expect(screen.getByRole('group', { name: HEAD })).toBeInTheDocument();
  });

  it('is still shown once when the last chapter is skipped, and the button says what it does', async () => {
    const u = at({}, 'past');
    await skipChapter(u);
    expect(title()).toHaveTextContent(HEAD);
    await press(u, 'Nothing to leave out');
    expect(title()).toHaveTextContent('What matters most to you?');
    expect(screen.getByRole('region', { name: 'This is you' })).toHaveTextContent('Nothing is left out of this life.');
  });

  it('keeps the ticks on the way back, lists them in the summary and writes them to the character', async () => {
    const u = at();
    await u.click(screen.getByText('A child who uses drugs'));
    await u.click(box('Another person beside a couple'));
    await press(u, 'Back');
    expect(title()).not.toHaveTextContent(HEAD);
    await press(u, 'Yes');
    expect([box('Another person beside a couple'), box('A child who uses drugs'), box('A child who is bullied')].map((b) => (b as HTMLInputElement).checked))
      .toEqual([true, true, false]);
    await press(u, 'Leave these out');
    const you = screen.getByRole('region', { name: 'This is you' });
    expect(you).toHaveTextContent('Left out of this life: another person beside a couple, a child who uses drugs.');
    await press(u, 'Money');
    await press(u, 'Choose your future');
    await press(u, /Fractured/);
    expect(getSession(ID).life!.character.leaveOut).toEqual(['otherPeople', 'drugs']);
  });

  it('is changed from the summary, and with nothing ticked the character has no such field', async () => {
    const u = at({ leaveOut: ['lowMood'], matters: ['money'] }, 'matters');
    await u.click(screen.getByRole('link', { name: 'Left out of this life: feeling low for a long time, change' }));
    expect(title()).toHaveTextContent(HEAD);
    expect(title()).toHaveFocus();
    await u.click(box('Feeling low for a long time'));
    await press(u, 'Nothing to leave out');
    expect(title()).toHaveTextContent('What matters most to you?');
    await u.click(screen.getByRole('link', { name: 'Nothing is left out of this life, change' }));
    await press(u, 'Back');
    await press(u, 'Choose your future');
    await press(u, /Fractured/);
    expect(getSession(ID).life!.character).not.toHaveProperty('leaveOut');
  });

  it('a made-up person gets none, and no page', async () => {
    const u = user();
    show();
    await press(u, 'Surprise me with a character');
    expect(screen.getByRole('region', { name: 'This is you' })).not.toHaveTextContent(/left out/i);
    await press(u, 'Back');
    expect(title()).not.toHaveTextContent(HEAD);
    expect(steps(getSession(ID).draft)).not.toContain('leaveOut');
  });
});

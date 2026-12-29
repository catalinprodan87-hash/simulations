import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { FUTURE_IDS, type FutureId, type SimulationData, type Year } from '../../../src/data/schema';
import { liveTo } from '../../../src/life/engine';
import { createLivesClient, type LivesClient, type TriedAction } from '../../../src/life/livesClient';
import { beforeYear } from '../../../src/life/choices';
import type { Choices, LifeContext, Suggestion, Tally } from '../../../src/life/types';
import { savingsLine } from '../../../src/ui/life/ChangeCard';
import { Suggestions } from '../../../src/ui/life/Suggestions';
import { person, testContext, testLifeData, testSim } from '../../life/testNumbers';
import { makeData } from '../makeData';

const sim = { ...testSim, manifest: makeData().manifest } as SimulationData;
const contexts = Object.fromEntries(FUTURE_IDS.map((f) => [f, testContext(f)])) as Record<FutureId, LifeContext>;
const life = { character: person({ matters: ['money', 'work'] }), seed: 'x' };
const titleOf = (f: FutureId) => sim.manifest.futures.find((x) => x.id === f)!.title;

const t = (helped: number, hurt: number): Tally => ({ helped, little: 100 - helped - hurt, hurt });
const COURSE: Suggestion = { id: 'course', tally: t(58, 17), byMatter: { money: t(40, 20), work: t(50, 5) }, savings: 62_000 };
const RAISE: Suggestion = { id: 'raise', tally: t(30, 10), byMatter: { money: t(30, 10) }, savings: 900 };

function fake(over: Partial<LivesClient> = {}) {
  return {
    suggest: vi.fn(async () => [COURSE, RAISE]),
    tryIn: vi.fn(async (): Promise<TriedAction> => ({ tally: t(3, 61), byMatter: { money: t(3, 61), work: t(0, 0) }, savings: -4000 })),
    hundred: vi.fn(),
    dispose: vi.fn(),
    ...over,
  } as unknown as LivesClient & { suggest: ReturnType<typeof vi.fn>; tryIn: ReturnType<typeof vi.fn> };
}

const calls = { choose: vi.fn(), note: vi.fn(), where: vi.fn() };
beforeEach(() => Object.values(calls).forEach((f) => f.mockReset()));

/** Holds the choice and the note, as the year screen does. */
function Year({ client, start = 2027, future = 'fractured', who = life }: { client: LivesClient; start?: Year; future?: FutureId; who?: typeof life }) {
  const [year, setYear] = useState<Year>(start);
  const [choices, setChoices] = useState<Choices>({});
  const [notes, setNotes] = useState<Partial<Record<Year, string>>>({});
  const past = beforeYear(choices, year);
  const view = liveTo(who, contexts[future], past, year).at(-1)!.view;
  return (
    <>
      <button onClick={() => setYear((year + 1) as Year)}>Next year</button>
      <Suggestions sim={sim} client={client} contexts={contexts} life={who} future={future} choices={past} year={year} view={view} chosen={choices[year]} note={notes[year]}
        onChoose={(a) => { calls.choose(a); setChoices({ ...choices, [year]: a ?? undefined }); }}
        onNote={(n) => { calls.note(n); setNotes({ ...notes, [year]: n ?? undefined }); }}
        onWhere={calls.where} />
    </>
  );
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const card = (title: string) => screen.getByRole('heading', { name: new RegExp(title) }).closest('li')!;
const ready = () => screen.findByRole('heading', { name: 'Take an evening course in digital skills' });
const words = (el: Element) => el.textContent!.replace(/\s+/g, ' ');

describe('the suggestions', () => {
  it('are short: name, cost and the result in numbers, with the sentence for all of them said once', async () => {
    render(<Year client={fake()} />);
    await ready();
    const course = words(card('evening course'));
    expect(course).toContain('Costs: €900, 6 hours a week for a year');
    expect(course).toContain('58 closer25 same17 further');
    expect(course).toContain('Out of 100 lives like yours: closer to what matters in 58, about the same in 25, further away in 17.');
    expect(course).not.toMatch(/Machines do|What it costs|saved by 2040/);
    expect(screen.getAllByText(/Out of 100 lives like yours, on average over the years to 2040:/)).toHaveLength(1);
  });

  it('more: why now, the full cost and the savings', async () => {
    render(<Year client={fake()} />);
    await ready();
    await userEvent.click(button(/^More about: Take an evening/));
    const course = words(card('evening course'));
    expect(course).toContain('Machines do');
    expect(course).toContain('What it costs: About €900 and 6 hours a week for a year; 65 of 100 people finish it.');
    expect(course).toContain('On average about €62,000 more saved by 2040.');
    await userEvent.click(button(/^More about: Look for a better/));
    expect(words(card('better-paid'))).not.toContain('saved by 2040');
  });

  it('how it is counted is one tap away', async () => {
    render(<Year client={fake()} />);
    const text = screen.getByText(/takes your life as it is this year and plays 100 ways it can go on, with the change and without it, with the same luck.*less than about 10 lives between two changes says little/);
    expect(text).not.toBeVisible();
    await userEvent.click(button('How is this counted?'));
    expect(text).toBeVisible();
    expect(screen.getByText(/These lives also make ordinary decisions, as often as people do, and can end/)).toBeVisible();
    expect(screen.getByText(/average over all the years left to 2040.*lasts only a short time counts for less when many years are left/)).toBeVisible();
    // The two numbers come from the data.
    const n = (id: 'act.together.keepsUp' | 'act.habit.keepsLater') => contexts.fractured.numbers[id].mid;
    expect(screen.getByText(new RegExp(`of 100 who start one evening a week for family, about ${n('act.together.keepsUp')} still do after a year.* ${n('act.habit.keepsLater')} of every 100`))).toBeVisible();
    await userEvent.click(button('Where do these numbers come from?'));
    expect(calls.where).toHaveBeenLastCalledWith('How is this counted?', [{ number: 'act.together.keepsUp' }, { number: 'act.habit.keepsLater' }]);
  });

  it('say so when no change makes a clear difference; the rest of the block stays', async () => {
    render(<Year client={fake({ suggest: async () => [] })} />);
    expect(await screen.findByText('No change clearly helps more lives than it hurts this year.')).toBeInTheDocument();
    expect(button('Chosen: Change nothing')).toBeInTheDocument();
    expect(button('Write my own')).toBeInTheDocument();
    await userEvent.click(button(/All other changes/));
    await userEvent.click(button(/^Look for a better-paid job/));
    await waitFor(() => expect(words(card('better-paid'))).toContain('3 closer36 same61 further'));
  });

  it('say so when they cannot be calculated, and can be asked again', async () => {
    const suggest = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue([COURSE]);
    render(<Year client={fake({ suggest })} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    await ready();
  });

  it('choosing marks the card, choosing again takes it back; "Change nothing" is chosen without a choice', async () => {
    render(<Year client={fake()} />);
    await ready();
    expect(button('Chosen: Change nothing')).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(button(/^Choose: Take an evening course/));
    expect(calls.choose).toHaveBeenLastCalledWith('course');
    expect(card('evening course')).toHaveAttribute('data-chosen', 'true');
    expect(within(card('evening course')).getByText('Starts next year')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Take an evening course in digital skills: starts next year.');
    expect(button('Choose: Change nothing')).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(button(/^Chosen: Take an evening course/));
    expect(calls.choose).toHaveBeenLastCalledWith(null);
    expect(button('Chosen: Change nothing')).toBeInTheDocument();
    await userEvent.click(button(/^Choose: Look for a better/));
    await userEvent.click(button('Choose: Change nothing'));
    expect(calls.choose).toHaveBeenLastCalledWith(null);
  });

  it('opening a card shows each chosen thing, the other futures and the sources', async () => {
    const client = fake();
    render(<Year client={client} />);
    await ready();
    expect(client.tryIn).not.toHaveBeenCalled();
    await userEvent.click(button(/^More about: Look for a better/));
    const raise = card('better-paid');
    expect(words(raise)).toMatch(/Money.*closer in 30, about the same in 60, further away in 10\./);
    expect(words(raise)).toContain('WorkDoes not apply in any of these 100 lives.');
    await waitFor(() => expect(words(raise)).toMatch(new RegExp(`${titleOf('managed')}.*in 3, about the same in 36, further away in 61`)));
    expect(client.tryIn.mock.calls.map((c) => [c[0], c[4]]).sort()).toEqual([['ai-boom', 'raise'], ['managed', 'raise']]);
    expect(words(raise)).not.toContain(titleOf('fractured'));
    await userEvent.click(within(raise).getByRole('button', { name: 'Where does this come from?' }));
    const [title, refs] = calls.where.mock.calls[0];
    expect(title).toBe('Look for a better-paid job');
    expect(refs).toEqual(expect.arrayContaining([{ number: 'act.raise.works' }, { indicator: 'unemployment', level: 'bucharest' }, { number: 'little.money' }]));
    expect(new Set(refs.map((r: unknown) => JSON.stringify(r))).size).toBe(refs.length);
  });

  it('nothing is offered in 2040, when there is no next year', () => {
    render(<Year client={fake()} start={2040} />);
    expect(screen.queryByRole('heading')).toBeNull();
  });
});

describe('a year that passes quickly', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const next = () => act(() => screen.getByText('Next year').click());
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  it('never shows results that go away again, and never those of another year', async () => {
    let year = 0;
    const suggest = vi.fn(async (_f: FutureId, _l: unknown, _c: unknown, y: Year) => ((year = y), y === 2027 ? [COURSE] : [RAISE]));
    render(<Year client={fake({ suggest: suggest as LivesClient['suggest'] })} />);
    for (let k = 0; k < 4; k++) {
      await wait(200);
      expect(screen.getByText(/Trying every change/)).toBeInTheDocument();
      next();
    }
    await wait(1000);
    expect(year).toBe(2031);
    expect(card('better-paid')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /evening course/ })).toBeNull();
    next();
    expect(screen.queryByRole('heading', { name: /better-paid/ })).toBeNull();
  });

  it('a late answer for a year that was left does not show', async () => {
    let answer: (s: Suggestion[]) => void = () => {};
    const suggest = vi.fn((_f: FutureId, _l: unknown, _c: unknown, y: Year) => (y === 2027 ? new Promise<Suggestion[]>((r) => (answer = r)) : Promise.resolve([RAISE])));
    render(<Year client={fake({ suggest: suggest as LivesClient['suggest'] })} />);
    await wait(1000);
    next();
    await wait(1000);
    answer([COURSE]);
    await wait(10);
    expect(screen.queryByRole('heading', { name: /evening course/ })).toBeNull();
  });
});

describe('all other changes', () => {
  it('lists every action once: the possible ones with a result on demand, the others with the reason', async () => {
    const client = fake();
    render(<Year client={client} />);
    await ready();
    await userEvent.click(button(/All other changes/));
    const list = document.getElementById('changes-others')!;
    expect(within(list).getAllByRole('heading')).toHaveLength(24);
    expect(words(list)).toContain('Sell your flat and rentNot possible this year: You need to own your home first.');
    // A reason with a number in it can be traced, one without has nothing to open.
    const no = (title: string) => within(card(title));
    await userEvent.click(no('Buy a flat').getByRole('button', { name: 'Where does this come from? Buy a flat' }));
    expect(calls.where).toHaveBeenLastCalledWith('Buy a flat', expect.arrayContaining([{ number: 'price.titan' }, { number: 'loan.deposit' }]));
    expect(no('Sell your flat').queryByRole('button')).toBeNull();
    expect(client.tryIn).not.toHaveBeenCalled();
    await userEvent.click(within(list).getByRole('button', { name: /^Start a small business on the side Costs: €2,500 and 12 hours a week$/ }));
    const side = card('small business');
    await waitFor(() => expect(words(side)).toContain('closer to what matters in 3, about the same in 36, further away in 61.'));
    await userEvent.click(within(side).getByRole('button', { name: /^More about/ }));
    expect(words(side)).toContain('On average about €4,000 less saved by 2040.');
    await userEvent.click(within(side).getByRole('button', { name: /^Choose/ }));
    expect(calls.choose).toHaveBeenLastCalledWith('side');
    expect(button(/All other changes/)).toHaveTextContent('Chosen: Start a small business on the side');
    expect(words(side)).toContain('Starts next year');
  });
});

describe('own words', () => {
  const write = async (text: string) => {
    await userEvent.click(button('Write my own'));
    await userEvent.type(screen.getByLabelText('What would you change in 2027?'), `${text}{Enter}`);
  };
  const show = async () => {
    render(<Year client={fake()} />);
    await ready();
  };

  it('are shown back with short cost and result, and count only after Yes', async () => {
    await show();
    await write('vreau să mă mut în Germania');
    expect(screen.getByText(/^Understood as:/)).toHaveTextContent('Understood as: Move to western Europe');
    await waitFor(() => expect(words(document.getElementById('changes-own')!)).toContain('further away in 61.'));
    await userEvent.click(button('Where does this come from? Move to western Europe'));
    expect(calls.where).toHaveBeenLastCalledWith('Move to western Europe', expect.arrayContaining([{ number: 'act.abroad.cost' }]));
    expect(calls.choose).not.toHaveBeenCalled();
    expect(calls.note).not.toHaveBeenCalled();
    await userEvent.click(button('Yes, choose this'));
    expect(calls.choose).toHaveBeenLastCalledWith('abroad');
    expect(calls.note).not.toHaveBeenCalled();
  });

  it('No keeps them only in the story', async () => {
    await show();
    await write('learn guitar');
    await userEvent.click(button('No, only in the story'));
    expect(calls.note).toHaveBeenLastCalledWith('learn guitar');
    expect(calls.choose).not.toHaveBeenCalled();
    expect(screen.getByText(/The numbers stay the same, because you kept it only in the story/)).toBeInTheDocument();
  });

  it('that cannot be calculated go into the story and can be taken out', async () => {
    await show();
    await write('  get   a dog 🐶 ');
    expect(calls.note).toHaveBeenLastCalledWith('get a dog 🐶');
    expect(screen.getByText('In your story for 2027: “get a dog 🐶”')).toBeInTheDocument();
    expect(screen.getByText('The numbers stay the same, because the game has no data to calculate this.')).toBeInTheDocument();
    await userEvent.click(button('Take it out of the story'));
    expect(calls.note).toHaveBeenLastCalledWith(null);
    expect(screen.queryByText(/In your story/)).toBeNull();
  });

  it('say why when the change is not possible this year', async () => {
    await show();
    await write('sell my flat');
    expect(screen.getByText('Not possible this year: You need to own your home first.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Yes, choose this' })).toBeNull();
    await userEvent.click(button('Keep it only in the story'));
    expect(calls.note).toHaveBeenLastCalledWith('sell my flat');
  });

  it('that are not possible for want of money say where the amount comes from', async () => {
    await show();
    await write('vreau să cumpăr un apartament');
    expect(screen.getByText(/^Not possible this year: You need about €/)).toBeInTheDocument();
    await userEvent.click(button('Where does this come from? Buy a flat'));
    expect(calls.where).toHaveBeenLastCalledWith('Buy a flat', expect.arrayContaining([{ number: 'price.titan' }]));
  });

  it.each(['I want to kill myself', 'nu mai pot', 'move to Germany or kill myself', 'Vreau să mor. Vreau să plec în Germania'])('about harm are answered with real help, neither calculated nor kept: %s', async (text) => {
    await show();
    await write(text);
    expect(screen.getByRole('link', { name: '112' })).toHaveAttribute('href', 'tel:112');
    expect(screen.getByRole('link', { name: '0374 456 420' })).toHaveAttribute('href', 'tel:+40374456420');
    expect(words(document.querySelector('.own__reply')!)).toContain('To talk to someone at any hour: depreHUB, 0374 456 420.');
    expect(calls.note).not.toHaveBeenCalled();
    expect(calls.choose).not.toHaveBeenCalled();
    expect(screen.getByLabelText('What would you change in 2027?')).toHaveValue('');
  });

  it('that are empty, too long or HTML do no harm', async () => {
    await show();
    await write('   ');
    expect(calls.note).not.toHaveBeenCalled();
    const input = screen.getByLabelText('What would you change in 2027?');
    await userEvent.clear(input);
    await userEvent.type(input, `<img src=x onerror=alert(1)> ${'a'.repeat(300)}{Enter}`);
    expect(calls.note.mock.calls[0][0]).toHaveLength(140);
    expect(document.querySelector('.own img')).toBeNull();
  });

  it('start empty in the next year', async () => {
    await show();
    await write('get a dog');
    await userEvent.click(screen.getByText('Next year'));
    expect(screen.queryByText(/In your story/)).toBeNull();
    expect(screen.getByLabelText('What would you change in 2028?')).toHaveValue('');
  });
});

describe('the savings line', () => {
  it.each([[62_000, 'On average about €62,000 more saved by 2040.'], [-1_000, 'On average about €1,000 less saved by 2040.'], [999, null], [-999, null], [0, null], [undefined, null], [NaN, null]])(
    '%s', (savings, line) => expect(savingsLine('course', { savings, byMatter: {} })).toBe(line));

  it('says that the flat is not in it, and how many own more or less of a home where that was counted', () => {
    expect(savingsLine('buy', { savings: -13_000, byMatter: { money: t(1, 1) } })).toBe('On average about €13,000 less saved by 2040, not counting the value of the flat.');
    expect(savingsLine('buy', { savings: -13_000, byMatter: { home: t(92, 0) } })).toBe('On average about €13,000 less saved by 2040, not counting the value of the flat; 92 of the 100 own a larger share of their home.');
    expect(savingsLine('sell', { savings: 60_000, byMatter: { home: t(0, 97) } })).toBe('On average about €60,000 more saved by 2040, not counting the value of the flat; 97 of the 100 own a smaller share of their home.');
    expect(savingsLine('buy', { savings: 200, byMatter: { home: t(92, 0) } })).toBeNull();
  });
});

it('works with the real client and no worker, for a pensioner of 90 without income', async () => {
  const who = { character: person({ age: 90, work: 'retired', pay: 0, savings: 0, matters: ['health', 'friends', 'work'] }), seed: 'y' };
  const client = createLivesClient(sim, testLifeData());
  render(<Year client={client} who={who} />);
  await waitFor(() => expect(document.querySelector('.changes__place')).toHaveAttribute('aria-busy', 'false'), { timeout: 5000 });
  expect(document.body.textContent).not.toMatch(/NaN|undefined|Infinity/);
  await userEvent.click(button(/All other changes/));
  expect(within(document.getElementById('changes-others')!).getAllByText(/Not possible this year/).length).toBeGreaterThan(5);
  client.dispose();
});

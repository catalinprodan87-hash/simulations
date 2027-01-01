import { chosenIn } from '../../../src/life/choices';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useMemo, useState } from 'react';
import { FUTURE_IDS, type FutureId, type SimulationData, type Year } from '../../../src/data/schema';
import { liveTo } from '../../../src/life/engine';
import { createLivesClient, type LivesClient, type TriedAction } from '../../../src/life/livesClient';
import { beforeYear } from '../../../src/life/choices';
import type { Choices, LifeContext, WorldId, Suggestion, Tally } from '../../../src/life/types';
import { wealthLine } from '../../../src/ui/life/ChangeCard';
import { AREAS, AREA_OF, type Area } from '../../../src/life/areas';
import { actionTitle, optionsIn } from '../../../src/life/actions';
import { ACTION_IDS, type ActionId } from '../../../src/life/numbers';
import { yearNow } from '../../../src/ui/life/yearNow';
import { useSuggestions } from '../../../src/ui/life/changeResults';
import { AreaChanges, Suggestions, type SuggestionsProps } from '../../../src/ui/life/Suggestions';
import { person, testContext, testLifeData, testSim } from '../../life/testNumbers';
import { makeData } from '../makeData';

const sim = { ...testSim, manifest: makeData().manifest } as SimulationData;
const contexts = Object.fromEntries(FUTURE_IDS.map((f) => [f, testContext(f)])) as Record<WorldId, LifeContext>;
const life = { character: person({ matters: ['money', 'work'] }), seed: 'x' };
const titleOf = (f: FutureId) => sim.manifest.futures.find((x) => x.id === f)!.title;

const t = (helped: number, hurt: number): Tally => ({ helped, little: 100 - helped - hurt, hurt });
const COURSE: Suggestion = { id: 'course', tally: t(58, 17), byMatter: { money: t(40, 20), work: t(50, 5) }, wealth: 62_000 };
const RAISE: Suggestion = { id: 'raise', tally: t(30, 10), byMatter: { money: t(30, 10) }, wealth: 900 };

function fake(over: Partial<LivesClient> = {}) {
  return {
    suggest: vi.fn(async () => [COURSE, RAISE]),
    tryIn: vi.fn(async (): Promise<TriedAction> => ({ tally: t(3, 61), byMatter: { money: t(3, 61), work: t(0, 0) }, change: -1, wealth: -4000 })),
    hundred: vi.fn(),
    dispose: vi.fn(),
    ...over,
  } as unknown as LivesClient & { suggest: ReturnType<typeof vi.fn>; tryIn: ReturnType<typeof vi.fn> };
}

const calls = { choose: vi.fn(), back: vi.fn(), nothing: vi.fn(), note: vi.fn(), where: vi.fn() };
beforeEach(() => Object.values(calls).forEach((f) => f.mockReset()));

/** Holds the choices, the note and what the 100 lives said, as the year screen does; one panel is open at a time. */
function Year({ client, start = 2027, future = 'fractured', who = life, show }: { client: LivesClient; start?: Year; future?: FutureId; who?: typeof life; show?: { id: ActionId } }) {
  const [year, setYear] = useState<Year>(start);
  const [choices, setChoices] = useState<Choices>({});
  const [notes, setNotes] = useState<Partial<Record<Year, string>>>({});
  const past = beforeYear(choices, year);
  const view = liveTo(who, contexts[future], past, year).at(-1)!.view;
  const [panel, setPanel] = useState<Area | 'year' | 'none'>('year');
  const chosen = chosenIn(choices, year);
  const upTo = chosen.length > 0 ? { ...past, [year]: chosen } : past;
  const now = useMemo(() => yearNow(who, contexts[future], upTo, year), [who, future, choices, year]);
  const found = useSuggestions({ client, life: who, choices: upTo, year }, future);
  const set = (ids: readonly ActionId[]) => setChoices({ ...choices, [year]: ids.length > 0 ? ids : undefined });
  const of: SuggestionsProps = {
    sim, client, contexts, life: who, future, choices: upTo, year, view, chosen, now, note: notes[year], found,
    onChoose: (a, instead) => { calls.choose(a); set([...chosen.filter((id) => id !== instead), a]); },
    onTakeBack: (a) => { calls.back(a); set(chosen.filter((id) => id !== a)); },
    onNothing: () => { calls.nothing(); set([]); },
    onNote: (n) => { calls.note(n); setNotes({ ...notes, [year]: n ?? undefined }); },
    onWhere: calls.where,
  };
  const at = show ? AREA_OF[show.id] : panel;
  return (
    <>
      <button onClick={() => setYear((year + 1) as Year)}>Next year</button>
      {(['none', 'year', ...AREAS] as const).map((a) => <button key={a} onClick={() => setPanel(a)}>open {a}</button>)}
      {at === 'year' ? <Suggestions {...of} /> : at !== 'none' && <AreaChanges {...of} area={at} show={show} />}
    </>
  );
}
const open = (panel: Area | 'year' | 'none') => userEvent.click(screen.getByText(`open ${panel}`));
const inArea = () => screen.getByRole('region', { name: 'What you can change' });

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
    expect(course).not.toMatch(/Machines do|What it costs|savings and home together/);
    expect(screen.getAllByText(/Out of 100 lives like yours, on average over the years to 2040:/)).toHaveLength(1);
  });

  it('more: why now, the full cost and what they own in 2040', async () => {
    render(<Year client={fake()} />);
    await ready();
    await userEvent.click(button(/^More about: Take an evening/));
    const course = words(card('evening course'));
    expect(course).toContain('Machines do');
    expect(course).toContain('What it costs: About €900 and 6 hours a week for a year; 65 of 100 people finish it.');
    expect(course).toContain('On average about €62,000 more by 2040 in savings and home together, after loans.');
    await userEvent.click(button(/^More about: Look for a better/));
    expect(words(card('better-paid'))).not.toContain('savings and home together');
  });

  it('how it is counted is one tap away', async () => {
    render(<Year client={fake()} />);
    const text = screen.getByText(/takes your life as it is this year and plays 100 ways it can go on, with the change and without it, with the same luck.*less than about 10 lives between two changes says little/);
    expect(text).not.toBeVisible();
    await userEvent.click(button('How is this counted?'));
    expect(text).toBeVisible();
    expect(screen.getByText(/These lives also make ordinary decisions, as often as people do, and can end/)).toBeVisible();
    expect(screen.getByText(/average over all the years left to 2040.*lasts only a short time counts for less when many years are left/)).toBeVisible();
    expect(screen.getByText(/^At most one of the up to three suggestions is a move to another neighbourhood, and between equal results the change that is larger on average comes first\.$/)).toBeVisible();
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
    await open('work');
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
    expect(calls.back).toHaveBeenLastCalledWith('course');
    expect(button('Chosen: Change nothing')).toBeInTheDocument();
    await userEvent.click(button(/^Choose: Look for a better/));
    await userEvent.click(button('Choose: Change nothing'));
    expect(calls.nothing).toHaveBeenCalledTimes(1);
    expect(button('Chosen: Change nothing')).toBeInTheDocument();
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

describe('the changes of an area', () => {
  it('every change stands in exactly one area: the possible ones with a result on demand, the others with the reason', async () => {
    const client = fake();
    render(<Year client={client} />);
    await ready();
    const view = liveTo(life, contexts.fractured, {}, 2027).at(-1)!.view;
    const options = optionsIn(life, contexts.fractured, {}, 2027);
    // The numbers of the tests drop no change, so each one there is is looked for.
    expect(options.map((o) => o.id).sort()).toEqual([...ACTION_IDS].sort());
    const seen: string[] = [];
    for (const area of AREAS) {
      await open(area);
      const titles = within(inArea()).getAllByRole('heading').map((h) => (h.querySelector('.change__open > span') ?? h).textContent!);
      const here = options.filter((o) => AREA_OF[o.id] === area && o.id !== 'move-titan').map((o) => actionTitle(o.id, view));
      expect(titles.filter((name) => name !== 'What you can change' && name !== 'Move to another neighbourhood').sort(), area).toEqual(here.sort());
      seen.push(...here);
    }
    expect(seen).toHaveLength(ACTION_IDS.length - 1);
    expect(new Set(seen).size).toBe(seen.length);

    await open('home');
    expect(words(inArea())).toContain('Sell your flat and rentNot possible this year: You need to own your home first.');
    // A reason with a number in it can be traced, one without has nothing to open.
    const no = (title: string) => within(card(title));
    await userEvent.click(no('Buy a flat').getByRole('button', { name: 'Where does this come from? Buy a flat' }));
    expect(calls.where).toHaveBeenLastCalledWith('Buy a flat', expect.arrayContaining([{ number: 'price.titan' }, { number: 'loan.deposit' }]));
    expect(no('Sell your flat').queryByRole('button')).toBeNull();
    expect(client.tryIn).not.toHaveBeenCalled();

    await open('money');
    await userEvent.click(within(inArea()).getByRole('button', { name: /^Start a small business on the side Costs: €2,500 and 12 hours a week$/ }));
    const side = card('small business');
    await waitFor(() => expect(words(side)).toContain('closer to what matters in 3, about the same in 36, further away in 61.'));
    await userEvent.click(within(side).getByRole('button', { name: /^More about/ }));
    expect(words(side)).toContain('On average about €4,000 less by 2040 in savings and home together, after loans.');
    await userEvent.click(within(side).getByRole('button', { name: /^Choose/ }));
    expect(calls.choose).toHaveBeenLastCalledWith('side');
    expect(screen.getAllByRole('status').map((el) => el.textContent)).toContain('Start a small business on the side: starts next year.');
    expect(words(side)).toContain('Starts next year');
    // The panel of the year says so, and where it stands.
    await open('year');
    const named = 'Chosen for 2027: Start a small business on the side, under Money.';
    expect(screen.getByText(/^Chosen for 2027:/)).toHaveTextContent(named);
    // Another area says so too; the area it stands in marks it instead.
    await open('work');
    expect(screen.getByText(/^Chosen for 2027:/)).toHaveTextContent(named);
    await open('money');
    expect(screen.queryByText(/^Chosen for 2027:/)).toBeNull();
  });

  it('marks a suggested one with its result out of 100, and opening it asks nothing again', async () => {
    const client = fake();
    render(<Year client={client} />);
    await ready();
    await open('work');
    const course = button(/^Take an evening course/);
    expect(course).toHaveTextContent('Suggested Closer to what matters to you in 58 of 100 lives, further away in 17');
    expect(button(/^Ask for a four-day week/)).not.toHaveTextContent('Suggested');
    await userEvent.click(course);
    expect(words(card('evening course'))).toContain('58 closer25 same17 further');
    expect(client.tryIn).not.toHaveBeenCalled();
  });

  it('what is possible stands before what is not', async () => {
    render(<Year client={fake()} />);
    await open('home');
    const no = [...inArea().querySelectorAll(':scope > .changes__list > li')].map((li) => li.classList.contains('change--no'));
    expect(no).toContain(true);
    expect(no).toEqual([...no].sort((a, b) => Number(a) - Number(b)));
  });

  it('Home leads with something possible, and says so when nothing is', async () => {
    /** The first change on show, and whether it can be done. */
    const first = () => inArea().querySelector('.change')!.classList.contains('change--no');
    let none = 0;
    for (const c of [{}, { savings: 0, pay: 400 }, { home: 'own', savings: 0 }, { savings: 0, pay: 0, work: 'looking', lastWork: 'office' }, { age: 24, home: 'parents', savings: 0 }, { savings: 100, pay: 650, homePay: 325 }] as Parameters<typeof person>[0][]) {
      const who = { character: person({ matters: ['money', 'work'], ...c }), seed: 'x' };
      const here = optionsIn(who, contexts.fractured, {}, 2027).filter((o) => AREA_OF[o.id] === 'home' && o.id !== 'move-titan');
      const { unmount } = render(<Year client={fake()} who={who} />);
      await open('home');
      const can = here.some((o) => o.possible);
      expect(!!within(inArea()).queryByText(/^Nothing here can be changed this year\. Below is why\.$/)).toBe(!can);
      expect(first()).toBe(!can);
      if (!can) none++;
      unmount();
    }
    expect(none).toBeGreaterThan(0);
  });

  it('does not repeat what the bars mean: one tap says it', async () => {
    render(<Year client={fake()} />);
    await open('work');
    expect(screen.getByText(/Out of 100 lives like yours, on average/)).not.toBeVisible();
    await userEvent.click(button('What do the bars mean?'));
    expect(screen.getByText(/Out of 100 lives like yours, on average/)).toBeVisible();
    await open('year');
    expect(screen.getByText(/Out of 100 lives like yours, on average/)).toBeVisible();
  });

  it('the 100 lives are asked for once a year, however often a panel is opened', async () => {
    const client = fake();
    render(<Year client={client} />);
    await ready();
    for (const panel of ['none', 'year', 'money', 'none', 'work', 'year'] as const) await open(panel);
    expect(button('Chosen: Change nothing')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Take an evening course in digital skills' })).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 600));
    expect(client.suggest).toHaveBeenCalledTimes(1);
  });
});

describe('moving to another neighbourhood', () => {
  const others = async (who = life) => {
    render(<Year client={fake()} who={who} />);
    await ready();
    await open('home');
    return within(screen.getByRole('region', { name: 'Move to another neighbourhood' }));
  };

  it('has its five moves together, without the one to where they live, and says once what is not counted', async () => {
    const group = await others();
    expect(group.getByRole('heading', { level: 4 })).toHaveTextContent('Move to another neighbourhood');
    expect(group.getAllByRole('heading', { level: 5 }).map((h) => /Move to (Aviației|Obor|Titan|Berceni|Rahova|Drumul Taberei)/.exec(h.textContent!)![1])).toEqual([
      'Aviației', 'Obor', 'Berceni', 'Rahova', 'Drumul Taberei',
    ]);
    expect(document.body.textContent!.match(/Not counted: reputation, schools, noise, safety, or leaving friends nearby\./g)).toHaveLength(1);
    // Nowhere else among the other changes.
    expect(screen.getAllByRole('heading', { name: /^Move to (Aviației|Obor|Titan|Berceni|Rahova|Drumul Taberei)/ })).toHaveLength(5);
  });

  it('gives the reason for a move that cannot be paid, with its numbers', async () => {
    const poor = { character: person({ savings: 100, pay: 650, homePay: 325, matters: ['money', 'work'] }), seed: 'x' };
    const group = await others(poor);
    const no = group.getAllByText(/^Not possible this year: /);
    expect(no.length).toBeGreaterThan(0);
    await userEvent.click(within(no[0].closest('li')!).getByRole('button', { name: /Where does this come from/ }));
    expect(calls.where).toHaveBeenCalled();
  });

  it('says a reason that holds for all of them once', async () => {
    const group = await others({ character: person({ age: 24, home: 'parents', matters: ['money', 'work'] }), seed: 'x' });
    expect(group.queryAllByRole('listitem')).toHaveLength(0);
    expect(group.getByText(/^To Aviației, Obor, Berceni, Rahova and Drumul Taberei: not possible this year\. .+/)).toBeInTheDocument();
  });

  it('is a card like the others when it is suggested, with what is not counted', async () => {
    const MOVE: Suggestion = { id: 'move-rahova', tally: t(40, 12), byMatter: { money: t(60, 5), work: t(0, 0) }, wealth: 4000 };
    render(<Year client={fake({ suggest: vi.fn(async () => [COURSE, MOVE]) })} />);
    await ready();
    const move = screen.getByRole('heading', { level: 3, name: 'Move to Rahova' }).closest('li')!;
    expect(words(move)).toMatch(/Costs: .*Not counted: reputation, schools, noise, safety, or leaving friends nearby\./);
    expect(words(card('evening course'))).not.toContain('Not counted');
    await userEvent.click(button(/^More about: Move to Rahova/));
    expect(words(move)).toContain('the average trip to work takes');
    await userEvent.click(button(/^Choose: Move to Rahova/));
    expect(calls.choose).toHaveBeenLastCalledWith('move-rahova');
    // In its area it stands with the other moves, marked.
    await open('home');
    expect(screen.getAllByRole('heading', { name: /^Move to (Aviației|Obor|Rahova|Berceni|Drumul Taberei)/ })).toHaveLength(5);
    // What is suggested is counted again beside it.
    await waitFor(() => expect(button(/^Move to Rahova/)).toHaveTextContent('Suggested Closer to what matters to you in 40 of 100 lives'));
  });

  it('opens the card of a move picked on the map of the city, with the focus on it, and chooses nothing', async () => {
    const client = fake();
    const who = { character: person({ savings: 30_000, pay: 2500 }), seed: 'x' };
    const { rerender } = render(<Year client={client} who={who} />);
    await ready();
    rerender(<Year client={client} who={who} show={{ id: 'move-obor' }} />);
    const move = await screen.findByRole('button', { name: /^Move to Obor/ });
    await waitFor(() => expect(move).toHaveFocus());
    expect(move).toHaveAttribute('aria-expanded', 'true');
    expect(calls.choose).not.toHaveBeenCalled();
    // The reader can close it; picked again on the map, it opens again.
    await userEvent.click(move);
    expect(move).toHaveAttribute('aria-expanded', 'false');
    rerender(<Year client={client} who={who} show={{ id: 'move-obor' }} />);
    await waitFor(() => expect(move).toHaveAttribute('aria-expanded', 'true'));
  });

  it('always says the change in the trip to work, except to someone who no longer travels to it', async () => {
    const group = await others({ character: person({ savings: 30_000, pay: 2500, matters: ['money', 'work'] }), seed: 'x' });
    // In the test numbers: Titan +1, Obor -5, Rahova +7.
    expect(group.getByRole('button', { name: /^Move to Obor/ })).toHaveTextContent('Trip to work: 6 minutes shorter each way, on average');
    expect(group.getByRole('button', { name: /^Move to Rahova/ })).toHaveTextContent('Trip to work: 6 minutes longer each way, on average');
  });

  it('says nothing of a trip to someone retired', async () => {
    const group = await others({ character: person({ age: 70, work: 'retired', savings: 30_000, matters: ['money', 'work'] }), seed: 'x' });
    expect(group.getByRole('button', { name: /^Move to Obor/ })).not.toHaveTextContent('Trip to work');
  });

  it('tells an owner what the move does to savings and home together, and what the price in Aviației stands for', async () => {
    const owner = (place: 'titan' | 'aviatiei') => ({ character: person({ place, home: 'own', savings: 90_000, matters: ['money', 'work'] }), seed: 'x' });
    const moves: Suggestion[] = [
      { id: 'move-rahova', tally: t(40, 12), byMatter: { money: t(40, 12) }, wealth: 21_000 },
      { id: 'move-aviatiei', tally: t(20, 12), byMatter: { money: t(20, 12) }, wealth: -400 },
    ];
    const { unmount } = render(<Year client={fake({ suggest: vi.fn(async () => moves) })} who={owner('titan')} />);
    const rahova = words((await screen.findByRole('heading', { level: 3, name: 'Move to Rahova' })).closest('li')!);
    expect(rahova).toContain('This result leaves out what you own: on average about €21,000 more by 2040 in savings and home together, after loans and the costs of this deal.');
    expect(rahova).toMatch(/Costs: about €.* to sell and buy/);
    expect(rahova).not.toContain('Aviației');
    const newer = words(screen.getByRole('heading', { level: 3, name: 'Move to Aviației' }).closest('li')!);
    expect(newer).toContain('This result leaves out what you own: on average it changes by less than €1,000 by 2040, savings and home together, after loans and the costs of this deal.');
    expect(newer).toContain('mostly a newer one. An older flat there is worth less, so part of the difference is the building.');
    unmount();
    render(<Year client={fake({ suggest: vi.fn(async () => [moves[0]]) })} who={owner('aviatiei')} />);
    expect(words((await screen.findByRole('heading', { level: 3, name: 'Move to Rahova' })).closest('li')!)).toContain('part of the difference is the building');
  });

  it('says what buying or selling does to savings and home together on the card, not only under More', async () => {
    const card = async (name: RegExp) =>
      words((await screen.findByRole('heading', { level: 3, name })).closest('li')!);
    const only = (id: 'buy' | 'sell', wealth: number) => fake({ suggest: vi.fn(async (): Promise<Suggestion[]> => [{ id, tally: t(20, 12), byMatter: { money: t(20, 12) }, wealth }]) });
    const { unmount } = render(<Year client={only('sell', -74_000)} who={{ character: person({ home: 'own', savings: 9000, matters: ['money'] }), seed: 'x' }} />);
    const sold = await card(/^Sell your flat/);
    expect(sold).toContain('This result leaves out what you own: on average about €74,000 less by 2040 in savings and home together, after loans and the costs of this deal.');
    expect(sold).not.toContain('part of the difference is the building');
    // Under More it is not said a second time.
    await userEvent.click(button(/^More about: Sell your flat/));
    expect((await card(/^Sell your flat/)).match(/€74,000/g)).toHaveLength(1);
    unmount();
    render(<Year client={only('buy', 31_000)} who={{ character: person({ home: 'rent', pay: 2500, savings: 60_000, matters: ['money'] }), seed: 'x' }} />);
    expect(await card(/^Buy a flat/)).toContain('This result leaves out what you own: on average about €31,000 more by 2040');
  });

  it('tells a tenant nothing of selling', async () => {
    render(<Year client={fake({ suggest: vi.fn(async (): Promise<Suggestion[]> => [{ id: 'move-aviatiei', tally: t(20, 12), byMatter: {}, wealth: 21_000 }]) })} />);
    const card = (await screen.findByRole('heading', { level: 3, name: 'Move to Aviației' })).closest('li')!;
    expect(words(card)).not.toMatch(/what you own|building/);
  });

  it('own words know where they live', async () => {
    const inObor = { character: person({ place: 'obor', savings: 30_000, matters: ['money', 'work'] }), seed: 'x' };
    render(<Year client={fake()} who={inObor} />);
    await ready();
    await userEvent.click(button('Write my own'));
    await userEvent.type(screen.getByLabelText('What would you change in 2027?'), 'move to Titan{Enter}');
    expect(screen.getByText(/^Understood as:/)).toHaveTextContent('Understood as: Move to Titan');
    expect(words(document.querySelector('.own__reply')!)).toContain('Not counted: reputation');
    expect(calls.choose).not.toHaveBeenCalled();
  });
});

describe('the cards about daily help for a parent, and the move abroad', () => {
  const NOT = 'Not counted: what the help means to your parent and to you. The numbers hold only its';
  const inNeed = Array.from({ length: 200 }, (_, k) => ({ character: person({ age: 58, savings: 90_000, matters: ['money', 'work'], parents: { mother: 88 } }), seed: `n${k}` }))
    .find((who) => liveTo(who, contexts.fractured, {}, 2027).at(-1)!.view.people[0]?.needsHelp === 'none')!;

  it('say what is not counted and how far the bill can lie from the middle, wherever they stand', async () => {
    const suggested: Suggestion[] = [{ id: 'care', tally: t(20, 10), byMatter: {}, wealth: 0 }];
    render(<Year client={fake({ suggest: vi.fn(async () => suggested) })} who={inNeed} />);
    const care = (await screen.findByRole('heading', { level: 3, name: 'Help your mother yourself' })).closest('li')!;
    expect(words(care)).toContain(`${NOT} hours, its cost and, for a few, the job.`);
    await open('family');
    await userEvent.click(button(/^Pay for daily help for your mother/));
    const paid = words(card('Pay for daily help'));
    expect(paid).toContain(`${NOT} cost and your time.`);
    expect(paid).toMatch(/About one in ten families pay nothing and one in ten €[\d,]+ or more a month; your own bill shows once it begins\./);
    await open('year');
    await userEvent.click(button('Write my own'));
    await userEvent.type(screen.getByLabelText('What would you change in 2027?'), 'pay for help for my mother{Enter}');
    expect(screen.getByText(/^Understood as:/)).toHaveTextContent('Understood as: Pay for daily help for your mother');
    expect(words(document.querySelector('.own__reply')!)).toContain(`${NOT} cost and your time.`);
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
    expect(screen.getByText('The numbers stay the same: the game did not recognise this as something it can calculate.')).toBeInTheDocument();
    await userEvent.click(button('Take it out of the story'));
    expect(calls.note).toHaveBeenLastCalledWith(null);
    expect(screen.queryByText(/In your story/)).toBeNull();
  });

  it('do not take the place of what was written before without saying so', async () => {
    await show();
    await write('get a dog');
    const input = screen.getByLabelText('What would you change in 2027?');
    await userEvent.type(input, 'learn to juggle{Enter}');
    expect(calls.note).toHaveBeenCalledTimes(1);
    expect(screen.getByText('There is one note a year. For 2027 you wrote: “get a dog”. The new one would take its place: “learn to juggle”.')).toBeInTheDocument();
    await userEvent.click(button('Keep the old one'));
    expect(calls.note).toHaveBeenCalledTimes(1);
    expect(screen.getByText('In your story for 2027: “get a dog”')).toBeInTheDocument();
    // The new words are still in the field.
    expect(input).toHaveValue('learn to juggle');
    await userEvent.type(input, '{Enter}');
    await userEvent.click(button('Replace it'));
    expect(calls.note).toHaveBeenLastCalledWith('learn to juggle');
    expect(screen.getByText('In your story for 2027: “learn to juggle”')).toBeInTheDocument();
    expect(input).toHaveValue('');
    // The same words again, or a change kept in the story, go the same way.
    await userEvent.type(input, 'learn to juggle{Enter}');
    expect(screen.queryByRole('button', { name: 'Replace it' })).toBeNull();
    await userEvent.type(input, 'learn guitar{Enter}');
    await userEvent.click(button('No, only in the story'));
    expect(button('Replace it')).toBeInTheDocument();
    expect(calls.note).toHaveBeenLastCalledWith('learn to juggle');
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
    expect(screen.getByText(/^Not possible this year: You need about €.* of what is left each month is saved, and the rest counts as spent on other things\.$/)).toBeInTheDocument();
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

it.each([
  [62_000, 'On average about €62,000 more by 2040 in savings and home together, after loans.'],
  [-1_000, 'On average about €1,000 less by 2040 in savings and home together, after loans.'],
  [999, null], [-999, null], [0, null], [undefined, null], [NaN, null],
])('the line on what they own in 2040: %s', (wealth, line) => expect(wealthLine(wealth)).toBe(line));

it('works with the real client and no worker, for a pensioner of 90 without income', async () => {
  const who = { character: person({ age: 90, work: 'retired', pay: 0, savings: 0, matters: ['health', 'friends', 'work'] }), seed: 'y' };
  const client = createLivesClient(sim, testLifeData());
  render(<Year client={client} who={who} />);
  await waitFor(() => expect(document.querySelector('.changes__place')).toHaveAttribute('aria-busy', 'false'), { timeout: 5000 });
  expect(document.body.textContent).not.toMatch(/NaN|undefined|Infinity/);
  let no = 0;
  for (const area of AREAS) {
    await open(area);
    no += within(inArea()).queryAllByText(/Not possible this year|not possible this year/).length;
    expect(document.body.textContent).not.toMatch(/NaN|undefined|Infinity/);
  }
  expect(no).toBeGreaterThan(5);
  client.dispose();
});

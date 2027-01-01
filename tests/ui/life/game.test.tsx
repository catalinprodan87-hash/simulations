import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { clearSimulationCache } from '../../../src/data/load';
import type { FutureId, Year } from '../../../src/data/schema';
import { liveTo } from '../../../src/life/engine';
import { LIFE_NUMBERS } from '../../../src/life/numbers';
import { beginLife, clearSession, getSession, updateSession, type LifeSession } from '../../../src/life/session';
import type { Character, Life } from '../../../src/life/types';
import { LifeScreen } from '../../../src/ui/life/LifeScreen';
import { placeFacts } from '../../../src/ui/life/places';
import type { AreaChanges, SuggestionsProps } from '../../../src/ui/life/Suggestions';
import { PLAY_MS } from '../../../src/ui/life/YearScreen';
import * as lives from '../../../src/life/livesClient';
import { person, testContext } from '../../life/testNumbers';
import { serveFiles } from './fromDisk';

// The block of suggestions has its own tests; here it is one button for each thing it can report.
vi.mock('../../../src/ui/life/Suggestions', () => ({
  Suggestions: (p: SuggestionsProps) => (
    <section aria-label={`Changes in ${p.year}`}>
      <p>before: {Object.keys(p.choices).join(' ') || 'none'}</p>
      <button type="button" aria-pressed={p.chosen.includes('raise')} onClick={() => p.onChoose('raise')}>Better job</button>
      <button type="button" onClick={() => p.onNothing()}>Nothing</button>
      <button type="button" onClick={() => p.onNote('adopt a cat')}>Write</button>
    </section>
  ),
  AreaChanges: (p: Parameters<typeof AreaChanges>[0]) => (
    <section aria-label={`Changes in ${p.area}`}>
      {p.show && <p>asked for: {p.show.id}</p>}
      <button type="button" aria-pressed={p.chosen.includes('raise')} onClick={() => p.onChoose('raise')}>Better job</button>
    </section>
  ),
}));

const ID = 'mankind-2040';
const FUTURE: FutureId = 'fractured';
const ctx = testContext(FUTURE);

beforeEach(() => {
  clearSession(ID);
  clearSimulationCache();
  serveFiles();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => {
  // jsdom runs its frames on the clock of the moment: left waiting on a fake one, no later test would get a frame.
  if (vi.isFakeTimers()) act(() => void vi.runOnlyPendingTimers());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const show = (id = ID) =>
  render(
    <MemoryRouter initialEntries={[`/sim/${id}/you`]}>
      <Routes>
        <Route path="/sim/:id/you" element={<LifeScreen />} />
      </Routes>
    </MemoryRouter>,
  );

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
/** One of the five buttons below the map. */
const area = (name: string) => within(screen.getByRole('navigation', { name: 'Your life' })).getByRole('button', { name: new RegExp(`^${name}`) });
/** Everything about the year on show. */
const more = () => press(/^More about \d{4}$/);
const panel = () => screen.queryByTestId('life-sheet');
const year = () => Number(screen.getByRole('heading', { level: 1 }).textContent!.slice(0, 4));

async function live(over: Partial<Character> = {}, seed = 'abc', session: Partial<LifeSession> = {}): Promise<Life> {
  const life = { character: person(over), seed };
  beginLife(ID, life, FUTURE);
  updateSession(ID, session);
  show();
  await screen.findByRole('group', { name: /Map of/ }, { timeout: 5000 });
  return life;
}

/** Which files have been fetched since. */
function asked() {
  const urls: string[] = [];
  const real = fetch;
  vi.stubGlobal('fetch', (url: string) => (urls.push(url), real(url)));
  return (part: string) => urls.filter((u) => u.includes(part)).map((u) => u.slice(u.lastIndexOf('/') + 1));
}

/** The years in which something turns this life. */
const turns = (life: Life, choices = {}): Year[] =>
  liveTo(life, ctx, choices, 2040).filter((r) => r.events.some((e) => e.turning)).map((r) => r.view.year);

/** A life whose first turning point comes after a few quiet years. */
function withQuietYears() {
  for (let k = 0; ; k++) {
    const life = { character: person(), seed: `q${k}` };
    const [first] = turns(life);
    if (first >= 2029 && first <= 2035) return { life, first };
  }
}

describe('loading', () => {
  it('says so when the numbers of a life do not load', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    serveFiles('/life.json');
    show();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Could not load the simulation');
    expect(screen.getByRole('link', { name: /home$/ })).toHaveAttribute('href', `/sim/${ID}`);
  });

  it('says when there is no such simulation', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    show('nothing-here');
    expect(await screen.findByRole('heading', { level: 1, name: 'Simulation not found' })).toBeInTheDocument();
  });

  it('starts with the questions, and finds a life that is under way', async () => {
    const { unmount } = show();
    expect(await screen.findByRole('button', { name: 'Create your character' })).toBeInTheDocument();
    unmount();
    await live({}, 'abc', { year: 2030 });
    expect(year()).toBe(2030);
  });
});

describe('the map', () => {
  it('is the one of the neighbourhood the home is in', async () => {
    await live({ place: 'obor' });
    expect(await screen.findByRole('group', { name: 'Map of Obor' }, { timeout: 5000 })).toBeInTheDocument();
  });
  it('of another neighbourhood is fetched only when it is needed', async () => {
    const files = asked();
    await live({ place: 'obor' }, 'abc', { year: 2028 });
    expect(files('/places/')).toEqual(['obor.json']);
    expect(files('city.json')).toEqual([]);
  });

  it('follows a move, a look back and the way back to the present', async () => {
    await live({ savings: 90_000, homePay: 325 }, 'abc', { year: 2030, choices: { 2027: 'move-obor' } });
    expect(await screen.findByRole('group', { name: 'Map of Obor' }, { timeout: 5000 })).toBeInTheDocument();
    press('Look at 2029');
    press('Look at 2028');
    press('Look at 2027');
    expect(await screen.findByRole('group', { name: 'Map of Titan' }, { timeout: 5000 })).toBeInTheDocument();
    press('Back to 2030');
    expect(await screen.findByRole('group', { name: 'Map of Obor' }, { timeout: 5000 })).toBeInTheDocument();
  });

  it('that does not load is said in words, is not replaced by another, and can be tried again', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    serveFiles('/places/obor.json');
    beginLife(ID, { character: person({ savings: 90_000, homePay: 325 }), seed: 'abc' }, FUTURE);
    updateSession(ID, { year: 2027, choices: { 2027: 'move-obor' } });
    show();
    await screen.findByRole('group', { name: 'Map of Titan' }, { timeout: 5000 });
    press('Next year');
    expect(await screen.findByText('The map of Obor did not load.')).toBeInTheDocument();
    expect(document.querySelector('.game__drawn')).toHaveAttribute('data-away');
    // The game goes on.
    press('Next year');
    expect(year()).toBe(2029);
    serveFiles();
    press('Try again');
    expect(await screen.findByRole('group', { name: 'Map of Obor' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByText('The map of Obor did not load.')).toBeNull();
    expect(document.querySelector('.game__drawn')).not.toHaveAttribute('data-away');
  });
});

describe('the map of the city', () => {
  const rich = { savings: 90_000, homePay: 325 };
  const open = async (over: Partial<Character> = rich, session: Partial<LifeSession> = {}) => {
    await live(over, 'abc', session);
    // On the page of 2040 it stands on the page itself.
    if (session.stage !== 'end') fireEvent.click(area('Home'));
    button('See the map of Bucharest').focus();
    press('See the map of Bucharest');
    return screen.findByRole('dialog', { name: /^Bucharest in/ });
  };
  const tap = async (dialog: HTMLElement, name: string) => {
    await within(dialog).findByRole('group', { name: /^Map of Bucharest/ });
    const list = within(dialog).getByRole('list', { name: 'Neighbourhoods on the map' });
    const target = within(list).getAllByRole('button').find((x) => x.textContent!.includes(name))!;
    target.focus();
    fireEvent.click(target);
    return target;
  };

  it('opens from the year on show, closes with Escape and gives the focus back', async () => {
    const u = userEvent.setup();
    const dialog = await open(rich, { year: 2030, looking: 2028 });
    expect(dialog).toHaveAccessibleName('Bucharest in 2028');
    expect(await within(dialog).findByRole('group', { name: 'Map of Bucharest in 2028' })).toBeInTheDocument();
    await u.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(button('See the map of Bucharest')).toHaveFocus();
  });

  it('gives the numbers of a neighbourhood in that year, and goes back to what was pressed', async () => {
    const dialog = await open(rich, { year: 2030 });
    const pressed = await tap(dialog, 'Obor');
    expect(within(dialog).getByRole('heading', { name: 'Obor' })).toHaveFocus();
    expect(dialog).toHaveTextContent('Sector 2');
    const facts = placeFacts(ctx, 2030).find((f) => f.id === 'obor')!;
    for (const said of [facts.rent, facts.price, facts.trip]) expect(dialog).toHaveTextContent(said);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Back to the map' }));
    expect(pressed).toHaveFocus();
  });

  it('leads to the card of the move, and chooses nothing', async () => {
    const dialog = await open(rich, { year: 2028 });
    await tap(dialog, 'Obor');
    expect(dialog).toHaveTextContent('Nothing is chosen yet.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'See the move to Obor' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('asked for: move-obor')).toBeInTheDocument();
    expect(getSession(ID).choices).toEqual({});
    // It stands under Home, and is not gone to again once that is closed.
    expect(area('Home')).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(area('Home'));
    fireEvent.click(area('Home'));
    expect(screen.queryByText('asked for: move-obor')).toBeNull();
  });

  it('says why a move is not possible, and offers none at home, in the past or at the end', async () => {
    const poor = await open({ savings: 0, pay: 650, homePay: 325 }, { year: 2026 });
    await tap(poor, 'Aviației');
    expect(poor).toHaveTextContent('Moving to Aviației is not possible this year');
    expect(within(poor).queryByRole('button', { name: /^See the move/ })).toBeNull();
    fireEvent.click(within(poor).getByRole('button', { name: 'Back to the map' }));
    await tap(poor, 'Titan');
    expect(poor).toHaveTextContent('You live here.');
    expect(within(poor).queryByRole('button', { name: /^See the move/ })).toBeNull();
    act(() => updateSession(ID, { year: 2030, looking: 2028 }));
    fireEvent.click(within(poor).getByRole('button', { name: 'Back to the map' }));
    await tap(poor, 'Aviației');
    expect(poor).not.toHaveTextContent(/not possible|You can move/);
  });

  it('names where the life without changes went on, beside the way to the map', async () => {
    const dialog = await open(rich, { year: 2030, choices: { 2027: 'move-obor' } });
    expect(screen.getByText('Without your changes you would live in Titan.')).toBeInTheDocument();
    await tap(dialog, 'Titan');
    expect(dialog).toHaveTextContent('Without your changes you would live here.');
  });

  it('says when it does not load, and tries again', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    serveFiles('/city.json');
    const dialog = await open();
    expect(await within(dialog).findByText('The map of Bucharest did not load.')).toBeInTheDocument();
    serveFiles();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Try again' }));
    expect(await within(dialog).findByRole('group', { name: 'Map of Bucharest in 2026' })).toBeInTheDocument();
  });

  it('stays open under "Where does this come from?", which Escape closes first', async () => {
    const u = userEvent.setup();
    const dialog = await open();
    await tap(dialog, 'Obor');
    await u.click(within(dialog).getByRole('button', { name: /^Where does this come from\?/ }));
    expect(screen.getAllByRole('dialog')).toHaveLength(2);
    await u.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBe(dialog);
    await u.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('is there in 2040 too', async () => {
    const dialog = await open(rich, { year: 2040, stage: 'end', choices: { 2027: 'move-obor' } });
    await tap(dialog, 'Titan');
    expect(dialog).toHaveTextContent('Without your changes you would live here.');
    expect(within(dialog).queryByRole('button', { name: /^See the move/ })).toBeNull();
  });
});

describe('a year', () => {
  it('2026 says who you are, that nothing has happened, and what you can do', async () => {
    await live();
    expect(year()).toBe(2026);
    expect(screen.getByRole('heading', { name: 'This is you' })).toBeInTheDocument();
    expect(screen.getByText(/^You are 35, work in an office/)).toBeInTheDocument();
    expect(screen.getByText('Each year, change something or press Play.')).toBeInTheDocument();
    expect(screen.getAllByRole('status').some((s) => s.textContent!.includes('Nothing has happened yet.'))).toBe(true);
    // At first the map, the card and the areas: no panel.
    expect(panel()).toBeNull();
    more();
    expect(screen.getByRole('heading', { name: 'This is you' })).toHaveFocus();
    expect(screen.getByText(/^You are 35, work in an office/)).toBeInTheDocument();
    expect(screen.getByText(/A possible life, not a prediction or advice/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'How this works' })).toHaveAttribute('href', `/sim/${ID}/about`);
  });

  it('shows only what matters to this person', async () => {
    await live({ matters: ['health', 'friends'] });
    more();
    const meters = within(screen.getByRole('list', { name: 'What matters to you' }));
    expect(meters.getAllByRole('button').map((b) => b.querySelector('.meter__name')!.textContent)).toEqual(['Health', 'Friends']);
  });

  it('has the news of Bucharest first, then Romania, with ways into Explore at this future and year', async () => {
    await live({}, 'abc', { year: 2031 });
    more();
    expect(screen.getByRole('link', { name: 'Explore Bucharest in 2031' })).toHaveAttribute('href', `/sim/${ID}/explore?future=${FUTURE}&year=2031&level=bucharest`);
    const places = within(screen.getByRole('region', { name: 'In the news' })).getAllByRole('heading', { level: 3 });
    expect(places.map((h) => h.textContent)).toEqual(['Bucharest', 'Romania']);
  });

  it('next year applies the choice of this year and tells what became of it', async () => {
    const life = await live();
    more();
    press('Better job');
    expect(getSession(ID).choices).toEqual({ 2026: 'raise' });
    expect(button('Better job')).toHaveAttribute('aria-pressed', 'true');
    button('Next year').focus();
    press('Next year');
    expect(year()).toBe(2027);
    expect(button('Next year')).toHaveFocus();
    const record = liveTo(life, ctx, { 2026: 'raise' }, 2027)[1];
    expect(screen.getByText('Look for a better-paid job').closest('p')).toHaveTextContent(
      `Your change in 2026: Look for a better-paid job. ${record.action!.result === 'worked' ? 'It worked' : 'It did not work'}.`,
    );
    const events = within(screen.getByRole('region', { name: 'What happened in 2027' }));
    for (const e of record.events) expect(events.getAllByText(e.text)[0]).toBeInTheDocument();
    // The panel closes with its year.
    expect(panel()).toBeNull();
    more();
    const all = within(screen.getByRole('region', { name: 'What happened' }));
    for (const e of record.events) expect(all.getAllByText(e.text)[0]).toBeInTheDocument();
    // the changes of the years before are known to the suggestions, this year has none yet
    expect(screen.getByText('before: 2026')).toBeInTheDocument();
    expect(button('Better job')).toHaveAttribute('aria-pressed', 'false');
  });

  it('a choice can be taken back, and own words are kept for the story', async () => {
    await live();
    more();
    press('Better job');
    press('Nothing');
    expect(getSession(ID).choices).toEqual({});
    press('Write');
    expect(getSession(ID).notes).toEqual({ 2026: 'adopt a cat' });
    press('Next year');
    expect(screen.getByText('adopt a cat').closest('p')).toHaveTextContent('In 2026 you wrote: adopt a cat. The numbers stay as they are.');
  });

  it('a choice that is not possible is told as such', async () => {
    await live({ home: 'rent' }, 'abc', { year: 2027, choices: { 2026: 'sell' } });
    expect(screen.getByText('Sell your flat and rent').closest('p')).toHaveTextContent('Your change in 2026: Sell your flat and rent. Not possible.');
  });

  it('says the year and what happened once, politely', async () => {
    const life = await live();
    press('Next year');
    const texts = liveTo(life, ctx, {}, 2027)[1].events.map((e) => e.text).join(' ');
    expect(screen.getAllByRole('status').map((s) => s.textContent)).toEqual([`2027. ${texts}`]);
  });
});

describe('play', () => {
  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

  it('goes through quiet years at a calm pace and stops at a turning point', async () => {
    const { life, first } = withQuietYears();
    await live(life.character, life.seed);
    vi.useFakeTimers();
    press('Play');
    expect(year()).toBe(2027);
    expect(button('Pause')).toBeInTheDocument();
    // while the years pass there is nothing to choose
    expect(panel()).toBeNull();
    wait(PLAY_MS - 1);
    expect(year()).toBe(2027);
    wait(1);
    expect(year()).toBe(2028);
    wait(PLAY_MS * 20);
    expect(year()).toBe(first);
    expect(button('Play')).toBeInTheDocument();
    expect(screen.getByText(/Play stopped here/)).toBeInTheDocument();
    expect(getSession(ID).choices).toEqual({});
  });

  it('reaches 2040 and stops there, from one turning point to the next', async () => {
    const life = await live();
    vi.useFakeTimers();
    const stops: Year[] = [];
    while (getSession(ID).stage === 'year') {
      press('Play');
      wait(PLAY_MS * 20);
      stops.push(getSession(ID).year);
    }
    expect(stops).toEqual([...turns(life).filter((y) => y < 2040), 2040]);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^2040\. You are 49/);
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
    wait(PLAY_MS * 5);
    expect(getSession(ID).year).toBe(2040);
  });

  it('pauses by hand, when a panel opens, when the map opens something, and when the page is hidden', async () => {
    const { life } = withQuietYears();
    await live(life.character, life.seed);
    vi.useFakeTimers();
    const stands = () => {
      const now = year();
      wait(PLAY_MS * 3);
      expect(year()).toBe(now);
      expect(button('Play')).toBeInTheDocument();
      act(() => updateSession(ID, { year: 2026 }));
    };
    press('Play');
    press('Pause');
    stands();

    press('Play');
    more();
    expect(screen.getByRole('heading', { name: 'What happened' })).toHaveFocus();
    fireEvent.click(screen.getAllByRole('button', { name: /Money.*Where does this come from/ })[0]);
    const dialog = screen.getByRole('dialog', { name: 'Where does this come from?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    stands();

    press('Play');
    fireEvent.click(area('Money'));
    stands();
    // Pressed with a panel open, Play closes it first.
    fireEvent.click(area('Work'));
    press('Play');
    expect(panel()).toBeNull();
    press('Pause');
    act(() => updateSession(ID, { year: 2026 }));

    press('Play');
    press('Map only');
    press('Back to the game');
    stands();

    press('Play');
    fireEvent.click(within(screen.getByRole('list', { name: 'On the map' })).getByRole('button', { name: /^Home/ }));
    press('Close');
    stands();

    press('Play');
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    hidden.mockReturnValue(false);
    stands();
  });

  it('Next year stops it and goes one year on', async () => {
    const { life } = withQuietYears();
    await live(life.character, life.seed);
    vi.useFakeTimers();
    press('Play');
    press('Next year');
    expect(year()).toBe(2028);
    wait(PLAY_MS * 3);
    expect(year()).toBe(2028);
  });
});

describe('a replay', () => {
  const choices = { 2026: 'sell', 2029: 'raise', 2031: 'raise' } as const;
  const replayed = async () => {
    // A tenant cannot sell: that choice comes along and is told as not possible.
    const life = await live({ home: 'rent' }, 'abc', { year: 2040, stage: 'end', choices, notes: { 2030: 'adopt a cat' } });
    press('Replay in Managed Transition');
    return { life, managed: testContext('managed') };
  };

  it('shows a choice as chosen only when its year comes, and lets it be changed or kept', async () => {
    const { life, managed } = await replayed();
    expect(getSession(ID)).toMatchObject({ year: 2026, future: 'managed', life, choices });
    expect(screen.getByText(/Your changes from before come along/)).toBeInTheDocument();
    press('Next year');
    expect(screen.getByText('Sell your flat and rent').closest('p')).toHaveTextContent('Your change in 2026: Sell your flat and rent. Not possible.');
    expect(screen.queryByText(/Your changes from before come along/)).toBeNull();
    for (const y of [2027, 2028]) {
      expect(year()).toBe(y);
      more();
      expect(button('Better job')).toHaveAttribute('aria-pressed', 'false');
      press('Next year');
    }
    // Seen without opening anything.
    expect(area('Work')).toHaveAccessibleName('Work, change chosen: Look for a better-paid job');
    more();
    expect(button('Better job')).toHaveAttribute('aria-pressed', 'true');
    press('Next year');
    expect(screen.getByText('Look for a better-paid job').closest('p')).toHaveTextContent('Your change in 2029: Look for a better-paid job.');
    press('Next year');
    expect(screen.getByText('adopt a cat').closest('p')).toHaveTextContent('In 2030 you wrote: adopt a cat.');
    // The next one still waits; taken back now, it never happens, and the earlier ones stay.
    more();
    expect(button('Better job')).toHaveAttribute('aria-pressed', 'true');
    press('Nothing');
    press('Next year');
    expect(screen.queryByText('Look for a better-paid job')).toBeNull();
    expect(getSession(ID).choices).toEqual({ 2026: 'sell', 2029: 'raise' });
    const [here] = liveTo(life, managed, { 2026: 'sell', 2029: 'raise' }, 2032).slice(-1);
    for (const e of here.events) expect(screen.getAllByText(e.text).length).toBeGreaterThan(0);
  });

  it('Play brings the waiting choices in their years', async () => {
    const { life, managed } = await replayed();
    vi.useFakeTimers();
    while (getSession(ID).stage === 'year') {
      press('Play');
      act(() => vi.advanceTimersByTime(PLAY_MS * 20));
    }
    expect(getSession(ID)).toMatchObject({ year: 2040, stage: 'end', choices, notes: { 2030: 'adopt a cat' } });
    const became = liveTo(life, managed, choices, 2040).filter((r) => r.action).map((r) => [r.view.year - 1, r.action!.id]);
    expect(became).toEqual([[2026, 'sell'], [2029, 'raise'], [2031, 'raise']]);
    expect(screen.getAllByText(/^You chose: /)).toHaveLength(3);
  });

  it('looking back during a replay does not start or lose what waits', async () => {
    await replayed();
    press('Next year');
    press('Look at 2026');
    more();
    expect(within(screen.getByRole('region', { name: 'What you changed in 2026' })).getByText(/Sell your flat and rent/)).toBeInTheDocument();
    press('Back to 2027');
    expect(getSession(ID)).toMatchObject({ year: 2027, looking: undefined, choices });
  });
});

describe('looking back', () => {
  it('shows an earlier year without letting it change, and comes back', async () => {
    await live({}, 'abc', { year: 2030, choices: { 2029: 'raise' }, notes: { 2029: 'adopt a cat' } });
    press('Look at 2029');
    expect(year()).toBe(2029);
    // A choice made that year is no choice for the next one: no area carries the mark.
    expect(document.querySelector('.areabar [data-chosen]')).toBeNull();
    fireEvent.click(area('Work'));
    expect(screen.queryByRole('region', { name: /^Changes in/ })).toBeNull();
    expect(screen.getByRole('region', { name: 'What you changed in 2029' })).toBeInTheDocument();
    fireEvent.click(area('Work'));
    more();
    expect(screen.queryByRole('region', { name: /^Changes in/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Next year' })).toBeNull();
    // With what became of it, which the next year says.
    expect(screen.getByRole('region', { name: 'What you changed in 2029' })).toHaveTextContent(/Look for a better-paid job\. It (worked|did not work)\..*adopt a cat/);
    press('Look at 2028');
    expect(year()).toBe(2028);
    press('Back to 2030');
    expect(year()).toBe(2030);
    expect(getSession(ID).choices).toEqual({ 2029: 'raise' });
  });

  it('stops at 2026', async () => {
    await live({}, 'abc', { year: 2027 });
    press('Look at 2026');
    expect(button('Look at 2025')).toHaveAttribute('aria-disabled', 'true');
    press('Look at 2025');
    expect(year()).toBe(2026);
  });

  it('starting again asks first, names what is lost, and then lives on from there', async () => {
    await live({}, 'abc', { year: 2032, choices: { 2027: 'club', 2029: 'raise', 2031: 'sport' }, notes: { 2030: 'adopt a cat' } });
    for (const y of [2031, 2030, 2029]) press(`Look at ${y}`);
    press('Start again from 2029');
    const dialog = within(screen.getByRole('dialog', { name: 'Start again from 2029?' }));
    expect(dialog.getAllByRole('listitem').map((l) => l.textContent)).toEqual([
      '2029: Look for a better-paid job', '2030: “adopt a cat”', '2031: Run or exercise twice a week',
    ]);
    fireEvent.click(dialog.getByRole('button', { name: 'Keep my life as it is' }));
    expect(getSession(ID)).toMatchObject({ year: 2032, looking: 2029 });
    press('Start again from 2029');
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Start again from 2029' }));
    expect(getSession(ID)).toMatchObject({ year: 2029, looking: undefined, choices: { 2027: 'club' }, notes: {} });
    expect(button('Next year')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());
  });

  it('starting again also names what still waits for its year after a replay', async () => {
    await live({}, 'abc', { year: 2029, choices: { 2026: 'save', 2029: 'club', 2035: 'sport' }, notes: { 2027: 'adopt a cat', 2036: 'learn the violin' } });
    for (const y of [2028, 2027]) press(`Look at ${y}`);
    press('Start again from 2027');
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getAllByRole('listitem').map((l) => l.textContent)).toEqual([
      '2027: “adopt a cat”', '2029: Join a neighbourhood club',
      '2035: Run or exercise twice a week (still waiting for its year)', '2036: “learn the violin” (still waiting for its year)',
    ]);
    fireEvent.click(dialog.getByRole('button', { name: 'Start again from 2027' }));
    expect(getSession(ID)).toMatchObject({ choices: { 2026: 'save' }, notes: {} });
  });

  it.each([
    ['a change', { choices: { 2035: 'sport' } }],
    ['a note', { notes: { 2035: 'learn the violin' } }],
  ] as const)('starting again never says that nothing is lost while %s waits for its year', async (_, waiting) => {
    await live({}, 'abc', { year: 2029, ...waiting });
    press('Look at 2028');
    press('Start again from 2028');
    expect(within(screen.getByRole('dialog')).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByRole('dialog')).toHaveTextContent('You will lose what you chose and wrote from 2028 on');
  });

  it('starting again says so when nothing was chosen or written from that year on', async () => {
    await live({}, 'abc', { year: 2029, choices: { 2026: 'save' } });
    press('Look at 2028');
    press('Start again from 2028');
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('You chose and wrote nothing from 2028 on, so nothing of that is lost.');
    expect(within(dialog).queryByRole('listitem')).toBeNull();
  });
});

const onMap = (name: RegExp) => within(screen.getByRole('list', { name: 'On the map' })).getByRole('button', { name });

describe('the areas and the map', () => {
  it('Money shows the month as a table that adds up', async () => {
    await live({ partner: true, partnerPay: 800 });
    fireEvent.click(area('Money'));
    expect(screen.getByRole('heading', { name: 'Money' })).toHaveFocus();
    const rows = within(screen.getByRole('table', { name: 'Money in a month of 2026' })).getAllByRole('row');
    const amount = Object.fromEntries(rows.map((r) => {
      const [name, value] = [within(r).getByRole('rowheader').textContent!, within(r).getByRole('cell').textContent!];
      return [name, Number(value.replace(/[€,]/g, '').replace('−', '-'))];
    }));
    expect(amount['Your own income'] + amount['Your partner’s income']).toBe(amount['Comes in']);
    expect(amount['Comes in'] + amount.Housing + amount.Energy + amount['Basic costs']).toBe('Left' in amount ? amount.Left : -amount.Short);
    expect(screen.getByText(/^Of this, about €\d+ is saved and €[\d,]+ counts as spent on other things\./)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Changes in money' })).toBeInTheDocument();
  });

  it.each([
    [/^Home/, 'Home', 'Your home in Titan'],
    [/^You, 35/, 'You', undefined],
    [/to work/, 'Work', 'You work in an office'],
  ])('a tap on %s opens %s, and Escape goes back to its label', async (label, name, says) => {
    await live({ partner: true, partnerPay: 800 });
    onMap(label).focus();
    fireEvent.click(onMap(label));
    expect(screen.getByRole('heading', { level: 2, name })).toHaveFocus();
    expect(area(name)).toHaveAttribute('aria-expanded', 'true');
    if (says) expect(screen.getByRole('heading', { name: says })).toBeInTheDocument();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(panel()).toBeNull();
    expect(onMap(label)).toHaveFocus();
  });

  it('someone tapped on the map opens in Family; from the list the way back leads to their row', async () => {
    const u = userEvent.setup();
    await live({ partner: true, partnerPay: 800 });
    await u.click(onMap(/^Your partner/));
    expect(screen.getByRole('heading', { name: 'Your partner' })).toHaveFocus();
    expect(area('Family')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByRole('button', { name: /All your people/ })).toBeNull();
    await u.click(button('Close'));
    expect(onMap(/^Your partner/)).toHaveFocus();
    const row = () => within(screen.getByRole('region', { name: 'Your people' })).getByRole('button', { name: /^Your partner/ });
    await u.click(area('Family'));
    for (const back of ['press', 'Escape']) {
      await u.click(row());
      if (back === 'press') await u.click(button(/All your people/));
      else await u.keyboard('{Escape}');
      expect(row()).toHaveFocus();
    }
    await u.keyboard('{Escape}');
    expect(panel()).toBeNull();
    expect(area('Family')).toHaveFocus();
  });

  it('one panel is open at a time; the open area, Close and Escape close it, and the focus goes back', async () => {
    const u = userEvent.setup();
    await live();
    await u.click(area('You'));
    expect(within(screen.getByRole('list', { name: 'How you are' })).getAllByRole('button').map((b) => b.querySelector('.meter__name')!.textContent)).toEqual(['Health', 'Free time', 'Family', 'Friends']);
    await u.click(area('Work'));
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Work');
    expect(area('You')).toHaveAttribute('aria-expanded', 'false');
    await u.click(area('Work'));
    expect(panel()).toBeNull();
    expect(area('Work')).toHaveFocus();
    more();
    await u.keyboard('{Escape}');
    expect(button('More about 2026')).toHaveFocus();
    await u.click(area('Home'));
    await u.click(button('Close'));
    expect(area('Home')).toHaveFocus();
  });

  it('a chosen change is seen on its area, whichever panel it was chosen in', async () => {
    await live();
    expect(area('Work')).toHaveAccessibleName('Work');
    fireEvent.click(area('Work'));
    press('Better job');
    expect(getSession(ID).choices).toEqual({ 2026: 'raise' });
    expect(area('Work')).toHaveAccessibleName('Work, change chosen: Look for a better-paid job');
    expect(document.querySelectorAll('.areabar [data-chosen]')).toHaveLength(1);
  });

  it('the card can be folded, stays so from year to year, and a turning point opens it again', async () => {
    const { life, first } = withQuietYears();
    await live(life.character, life.seed);
    const card = () => screen.getByRole('region', { name: /^What happened in/ });
    press('Next year');
    press('What happened in 2027');
    await waitFor(() => expect(button('What happened in 2027')).toHaveFocus());
    expect(button('What happened in 2027')).toHaveAttribute('aria-expanded', 'false');
    press('Next year');
    expect(card()).toHaveTextContent(/^What happened in 2028\s*$/);
    vi.useFakeTimers();
    press('Play');
    act(() => vi.advanceTimersByTime(PLAY_MS * 20));
    expect(year()).toBe(first);
    expect(card()).toHaveTextContent(/Play stopped here/);
  });

  it('a thing in the city opens its news item', async () => {
    await live({}, 'abc', { year: 2036 });
    const map = within(screen.getByRole('list', { name: 'On the map' }));
    const thing = map.getAllByRole('button').find((b) => !/^(Home|You|Metro|Bus|Tram|\+)|to work/.test(b.textContent!))!;
    thing.focus();
    fireEvent.click(thing);
    expect(screen.getByText(/It stands at an example spot on the map/)).toBeInTheDocument();
    expect(screen.getByText('Speculative')).toBeInTheDocument();
    press('Close');
    expect(screen.getByRole('heading', { name: 'What happened in 2036' })).toBeInTheDocument();
    expect(thing).toHaveFocus();
  });
});

describe('map only', () => {
  const screenApi = (fullscreen: () => Promise<void>) => {
    let element: Element | null = null;
    const change = (el: Element | null) => {
      element = el;
      document.dispatchEvent(new Event('fullscreenchange'));
    };
    const request = vi.fn(() => fullscreen().then(() => change(document.documentElement)));
    const exit = vi.fn(async () => change(null));
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => element });
    Object.assign(document, { exitFullscreen: exit });
    Object.assign(document.documentElement, { requestFullscreen: request });
    return { request, exit, change };
  };
  afterEach(() => {
    for (const key of ['fullscreenElement', 'exitFullscreen']) Reflect.deleteProperty(document, key);
    Reflect.deleteProperty(document.documentElement, 'requestFullscreen');
  });
  const alone = () => {
    expect(year()).toBe(2030);
    expect(button('Back to the game')).toHaveFocus();
    for (const gone of ['Next year', 'Play', 'Map only', 'More about 2030']) expect(screen.queryByRole('button', { name: gone })).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Your life' })).toBeNull();
  };
  const back = () => {
    expect(button('Next year')).toBeInTheDocument();
    expect(button('Map only')).toHaveFocus();
  };

  it('works the same where the browser has no full screen, and comes back by the button and by Escape', async () => {
    const u = userEvent.setup();
    await live({}, 'abc', { year: 2030 });
    await u.click(area('Money'));
    await u.click(button('Map only'));
    alone();
    await u.click(button('Back to the game'));
    back();
    await u.click(button('Map only'));
    alone();
    await u.keyboard('{Escape}');
    back();
    expect(panel()).toBeNull();
  });

  it('asks for full screen where there is one, and leaving it by the browser comes back too', async () => {
    const u = userEvent.setup();
    const api = screenApi(async () => {});
    await live({}, 'abc', { year: 2030 });
    expect(api.request).not.toHaveBeenCalled();
    await u.click(button('Map only'));
    alone();
    expect(api.request).toHaveBeenCalledTimes(1);
    act(() => api.change(null));
    back();
    await u.click(button('Map only'));
    await u.click(button('Back to the game'));
    back();
    expect(api.exit).toHaveBeenCalledTimes(1);
  });

  it('a browser that refuses full screen still shows the map alone', async () => {
    const u = userEvent.setup();
    screenApi(() => Promise.reject(new TypeError('no')));
    await live({}, 'abc', { year: 2030 });
    await u.click(button('Map only'));
    alone();
  });

  it('what is tapped on the map opens in the game', async () => {
    await live({}, 'abc', { year: 2030 });
    press('Map only');
    fireEvent.click(onMap(/^Home/));
    expect(screen.getByRole('heading', { level: 2, name: 'Home' })).toHaveFocus();
    expect(button('Next year')).toBeInTheDocument();
  });
});

describe('the 100 lives', () => {
  it('are asked for only when a year stands still: never while Play runs or when looking back, and once however often a panel opens', async () => {
    const suggest = vi.fn((..._: unknown[]) => Promise.resolve([]));
    const made = vi.spyOn(lives, 'createLivesClient').mockReturnValue({ suggest, dispose: () => {} } as unknown as lives.LivesClient);
    const { life } = withQuietYears();
    await live(life.character, life.seed);
    const settle = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
    const years = () => suggest.mock.calls.map((c) => c[3]);
    vi.useFakeTimers();
    press('Play');
    suggest.mockClear();
    await settle(PLAY_MS + 100);
    expect(year()).toBe(2028);
    expect(years()).toEqual([]);
    press('Pause');
    await settle(1000);
    expect(years()).toEqual([2028]);
    for (const name of ['Money', 'Work', 'Work', 'Home', 'Home']) fireEvent.click(area(name));
    more();
    press('Close');
    await settle(2000);
    expect(years()).toEqual([2028]);
    press('Look at 2027');
    await settle(2000);
    press('Back to 2028');
    await settle(2000);
    expect(years()).toEqual([2028]);
    made.mockRestore();
  });
});

describe('the neighbourhood', () => {
  const where = () => document.querySelector('.hud__where')!;
  const rich = { savings: 90_000, homePay: 325 };

  it('stands beside the year, in every year the one of that time', async () => {
    beginLife(ID, { character: person(rich), seed: 'abc' }, FUTURE);
    updateSession(ID, { year: 2030, choices: { 2027: 'move-obor' } });
    show();
    await screen.findByRole('button', { name: 'Next year' });
    expect(where()).toHaveTextContent(/^You, 39 in Obor€[\d,]+ (left|short) a month \d+ h free a week$/);
    press('Look at 2029');
    press('Look at 2028');
    expect(where()).toHaveTextContent('in Obor');
    press('Look at 2027');
    expect(where()).toHaveTextContent('in Titan');
  });

  it('without a map the life goes on, and home still opens', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    serveFiles('/places/rahova.json');
    beginLife(ID, { character: person({ ...rich, place: 'rahova' }), seed: 'abc' }, FUTURE);
    show();
    expect(await screen.findByText('The map of Rahova did not load.')).toBeInTheDocument();
    press('Your home');
    expect(screen.getByRole('heading', { level: 2, name: 'Home' })).toHaveFocus();
    expect(screen.getByRole('heading', { name: 'Your home in Rahova' })).toBeInTheDocument();
    press('Close');
    press('Next year');
    expect(year()).toBe(2027);
  });

  it('is named at the end: now, in 2026, without your changes, in each future and in the story', async () => {
    beginLife(ID, { character: person({ ...rich, matters: ['home', 'time'] }), seed: 'abc' }, FUTURE);
    updateSession(ID, { year: 2040, stage: 'end', choices: { 2026: 'move-obor' } });
    show();
    expect(await screen.findByRole('heading', { level: 1, name: /You are 49.* in Obor/ })).toBeInTheDocument();
    expect(screen.getByText('Without your changes you would live in Titan.')).toBeInTheDocument();
    const row = within(screen.getByRole('region', { name: 'Your 2040 in each future' })).getByRole('row', { name: /^Where you live/ });
    expect(within(row).getAllByRole('cell').map((c) => c.textContent)).toEqual(['Obor', 'Obor', 'Obor']);
    const story = screen.getByRole('region', { name: 'Your story' });
    expect(story).toHaveTextContent('rent a flat in Titan');
    expect(story).toHaveTextContent('You chose: Move to Obor.');
  });

  it('a replay where the move cannot be paid stays in the first neighbourhood and says so', async () => {
    beginLife(ID, { character: person({ savings: 0, pay: 650, homePay: 325 }), seed: 'abc' }, FUTURE);
    updateSession(ID, { year: 2027, choices: { 2026: 'move-aviatiei' } });
    show();
    expect(await screen.findByRole('heading', { name: 'What happened in 2027' })).toBeInTheDocument();
    expect(where()).toHaveTextContent('in Titan');
    expect(screen.getByRole('region', { name: 'What happened in 2027' })).toHaveTextContent(/not possible/i);
  });
});

describe('where a number comes from', () => {
  it('opens for a meter with city and own numbers, and gives the focus back', async () => {
    const u = userEvent.setup();
    await live({ matters: ['work'] }, 'abc', { year: 2031 });
    more();
    const meter = within(screen.getByRole('list', { name: 'What matters to you' })).getByRole('button', { name: /^Work/ });
    await u.click(meter);
    const dialog = screen.getByRole('dialog', { name: 'Where does this come from?' });
    const row = within(dialog).getByText('Unemployment, Bucharest').closest('li')!;
    expect(within(row).getByText('4.5%')).toBeInTheDocument();
    expect(within(row).getByText('2031, Fractured World')).toBeInTheDocument();
    expect(within(row).getByText('Speculative')).toBeInTheDocument();
    expect(within(dialog).getAllByText(/A value for tests only/).length).toBeGreaterThan(0);
    await u.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(meter).toHaveFocus();
  });

  it('opens for an event', async () => {
    await live({}, 'abc', { year: 2027 });
    more();
    fireEvent.click(within(screen.getByRole('region', { name: 'What happened' })).getAllByRole('button', { name: /^Where does this come from/ })[0]);
    expect(screen.getByRole('dialog', { name: 'Where does this come from?' })).toBeInTheDocument();
  });
});

describe('2040', () => {
  const end = (session: Partial<LifeSession> = {}, over: Partial<Character> = {}) => live(over, 'abc', { year: 2040, stage: 'end', ...session });

  it('says who you are, and says so when nothing was changed', async () => {
    await end();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/You are 49/);
    expect(screen.getByText(/You changed nothing in this life/)).toBeInTheDocument();
    expect(screen.queryByText('Without your changes')).toBeNull();
    expect(button('Same life, new luck')).toBeInTheDocument();
    expect(screen.getByText(/A possible life, not a prediction or advice/)).toBeInTheDocument();
  });

  it('puts each thing beside 2026 and beside the same life without your changes', async () => {
    await end({ choices: { 2026: 'club' } }, { matters: ['friends', 'home'] });
    expect(screen.getAllByText('Without your changes')).toHaveLength(2);
    expect(screen.getByText('The share of your home that is yours is the same with and without your changes.')).toBeInTheDocument();
  });

  it('counts what is theirs in a home beside the savings, so that whoever sold does not only look richer', async () => {
    await end({ choices: { 2026: 'sell' } }, { matters: ['money'], home: 'own', savings: 9000 });
    const money = within(screen.getByRole('region', { name: 'What matters to you' }));
    const [now, start, without] = ['Now', 'In 2026', 'Without your changes'].map((when) => money.getByText(when).closest('div')!);
    expect(now).toHaveTextContent('No home of your own');
    expect(start).toHaveTextContent(/€[\d,]+ in your home$/);
    expect(without).toHaveTextContent(/€[\d,]+ in your home$/);
    fireEvent.click(money.getByRole('button', { name: /^Where does this come from/ }));
    expect(screen.getByRole('dialog', { name: 'Where does this come from?' })).toHaveTextContent(/Titan/);
  });

  it('counts a home after its loan', async () => {
    await end({}, { matters: ['money'], home: 'loan' });
    expect(screen.getAllByText(/in your home(, after the loan)?$/)).toHaveLength(2);
    expect(screen.getAllByText(/in your home, after the loan$/).length).toBeGreaterThan(0);
  });

  it("names the size of a family's flat among the sources of its worth, and only there", async () => {
    const sources = async (children: number[]) => {
      await end({}, { matters: ['money'], home: 'own', partner: true, partnerPay: 900, children });
      fireEvent.click(within(screen.getByRole('region', { name: 'What matters to you' })).getByRole('button', { name: /^Where does this come from/ }));
      const text = screen.getByRole('dialog', { name: 'Where does this come from?' }).textContent!;
      cleanup();
      clearSession(ID);
      return text;
    };
    const { what: name } = LIFE_NUMBERS['home.family'];
    expect(await sources([])).not.toContain(name);
    // The child has grown up by 2040; the flat is as large as it was.
    expect(await sources([10])).toContain(name);
  });

  it('says nothing of homes to a tenant who never owned one', async () => {
    await end({}, { matters: ['money'], home: 'rent' });
    expect(screen.queryByText(/in your home|No home of your own/)).toBeNull();
  });

  it('places you among the 100 once they have been lived, and says how many died', async () => {
    await end({}, { matters: ['money', 'health'] });
    expect(await screen.findByText(/^(\d+|None) of \d+ ha(s|ve) less left each month than you, \d+ about the same, and (\d+|none) ha(s|ve) more\.$/)).toBeInTheDocument();
    expect(screen.getByText(/of \d+ ha(s|ve) a long-lasting illness\.$/)).toBeInTheDocument();
    expect(screen.getByText(/(\d+ of the 100 died before the end of 2040|All 100 are still living)/)).toBeInTheDocument();
    expect(screen.getByText(/lost a job at least once/)).toBeInTheDocument();
  });

  it('shows the same life in the three futures and names what was not possible', async () => {
    const life = await end({ choices: { 2026: 'sell' } }, { matters: ['money'] });
    const table = within(screen.getByRole('region', { name: 'Your 2040 in each future' }));
    expect(table.getAllByRole('columnheader')).toHaveLength(3);
    expect(table.getAllByRole('cell').length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText('In 2026 “Sell your flat and rent” was not possible in any of the three futures, so it changed nothing there.')).toBeInTheDocument();
    expect(life.seed).toBe('abc');
  });

  it('says where the counts of the 100 lives come from, once there are any', async () => {
    await end({}, { matters: ['money'] });
    const part = within(screen.getByRole('region', { name: '100 lives like yours' }));
    fireEvent.click(await part.findByRole('button', { name: /^Where does this come from/ }));
    const dialog = within(screen.getByRole('dialog', { name: 'Where does this come from?' }));
    expect(dialog.getByText(/^Counted at the end of 2040/)).toBeInTheDocument();
    expect(dialog.getByText('Unemployment, Bucharest')).toBeInTheDocument();
    expect(dialog.getByText('Employees in Bucharest or Romania who lose their job (not by choice)')).toBeInTheDocument();
    expect(dialog.getAllByText('2040, Fractured World').length).toBeGreaterThan(0);
    expect(dialog.queryByText('2040, AI Boom, Uneven Gains')).toBeNull();
  });

  it('says where the table of the three futures comes from, with the city numbers of each', async () => {
    await end({}, { matters: ['work'] });
    const part = within(screen.getByRole('region', { name: 'The same life in each future' }));
    fireEvent.click(part.getByRole('button', { name: /^Where does this come from/ }));
    const row = within(screen.getByRole('dialog')).getByText('Unemployment, Bucharest').closest('li')!;
    for (const f of ['AI Boom, Uneven Gains', 'Fractured World', 'Managed Transition']) expect(within(row).getByText(`2040, ${f}`)).toBeInTheDocument();
  });

  it('tells the story with choices and own words, and opens a year of it', async () => {
    await end({ choices: { 2027: 'raise' }, notes: { 2030: 'adopt a cat' } });
    const story = within(screen.getByRole('region', { name: 'Your story' }));
    // every year is there once, also the quiet ones inside their line
    const years = screen.getByRole('region', { name: 'Your story' }).querySelectorAll('.story-year__when');
    expect([...years].map((y) => Number(y.textContent!.slice(-4)))).toEqual(Array.from({ length: 15 }, (_, i) => 2026 + i));
    expect(story.getByText('Look for a better-paid job').closest('p')).toHaveTextContent(/^You chose: Look for a better-paid job\. It (worked|did not work)\.$/);
    expect(story.getByText('adopt a cat')).toBeInTheDocument();
    press('Look at 2030');
    expect(year()).toBe(2030);
    press('Back to 2040');
    expect(getSession(ID)).toMatchObject({ stage: 'end', year: 2040, looking: undefined });
  });

  it('puts quiet years in a row in one line that opens, and keeps every other year on its own', async () => {
    const life = await end({ choices: { 2027: 'raise' } });
    const records = liveTo(life, ctx, { 2027: 'raise' }, 2040);
    const region = screen.getByRole('region', { name: 'Your story' });
    const runs = [...region.querySelectorAll('details')];
    expect(runs.length).toBeGreaterThan(0);
    const inside = runs.flatMap((d) => [...d.querySelectorAll('.story-year__when')].map((y) => Number(y.textContent!.slice(-4))));
    for (const y of inside) {
      expect(y).not.toBe(2027);
      expect(records[y - 2026].events.every((e) => e.kind === 'quiet')).toBe(true);
    }
    expect(runs[0].open).toBe(false);
    expect(runs[0].querySelector('summary')).toHaveTextContent(/^\d{4} (to|and) \d{4}, quiet years\. Left each month: €[\d,]+( short)? in \d{4}, €[\d,]+( short)? in \d{4}\.$/);
  });

  it('lives again with new luck, in another future, or as someone new', async () => {
    const life = await end({ choices: { 2027: 'raise' } });
    press('Same choices, new luck');
    expect(getSession(ID)).toMatchObject({ stage: 'year', year: 2026, future: FUTURE, choices: { 2027: 'raise' } });
    expect(getSession(ID).life!.seed).not.toBe(life.seed);
    expect(screen.getByText(/Your changes from before come along/)).toBeInTheDocument();

    act(() => updateSession(ID, { life, stage: 'end', year: 2040 }));
    press('Replay in Managed Transition');
    expect(getSession(ID)).toMatchObject({ stage: 'year', year: 2026, future: 'managed', life });

    act(() => updateSession(ID, { stage: 'end', year: 2040 }));
    press('Start a new life');
    const ask = screen.getByRole('dialog', { name: 'Start a new life?' });
    expect(ask).toHaveTextContent('your character, the story of your life up to 2040');
    fireEvent.click(within(ask).getByRole('button', { name: 'Keep my life as it is' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(getSession(ID).life).toBeDefined();

    press('Start a new life');
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Start a new life' }));
    expect(await screen.findByRole('button', { name: 'Create your character' })).toBeInTheDocument();
    expect(getSession(ID).life).toBeUndefined();
  });

  it('links to 2040 in this future and to the comparison', async () => {
    await end();
    expect(screen.getByRole('link', { name: 'Explore 2040 in this future' })).toHaveAttribute('href', `/sim/${ID}/explore?future=${FUTURE}&year=2040&level=bucharest`);
    expect(screen.getByRole('link', { name: 'Compare the futures' })).toHaveAttribute('href', expect.stringContaining(`/sim/${ID}/compare`));
  });
});

describe('a plan for saving in the game', () => {
  const well = { pay: 3500, home: 'own' as const, children: [] };

  it('leaves the panel open, marks Money, and is told when looking back', async () => {
    await live(well, 'abc', { year: 2028 });
    fireEvent.click(area('Money'));
    fireEvent.click(await screen.findByRole('radio', { name: /^Half/ }));
    expect(getSession(ID).life!.plans).toEqual({ 2028: 50 });
    expect(panel()).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^Half/ })).toBeChecked();
    expect(area('Money')).toHaveAccessibleName('Money, You planned to save half of the money left');
    press('Next year');
    expect(panel()).not.toBeInTheDocument();
    expect(area('Money')).toHaveAccessibleName('Money');
    press('Look at 2028');
    fireEvent.click(area('Money'));
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(within(panel()!).getByText('You planned to save half of the money left.')).toBeInTheDocument();
  });

  it('is lost with the years when starting again, and says so before', async () => {
    const life = { character: person(well), seed: 'abc', plans: { 2027: 25, 2029: 0 } } as Life;
    beginLife(ID, life, FUTURE);
    updateSession(ID, { life, year: 2031, looking: 2028 });
    show();
    await screen.findByRole('group', { name: /Map of/ }, { timeout: 5000 });
    press('Start again from 2028');
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('2029: You planned to save nothing');
    expect(dialog).not.toHaveTextContent('2027');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Start again from 2028' }));
    expect(getSession(ID).life!.plans).toEqual({ 2027: 25 });
  });

  it('2040: counts as a change, stands in the story, and is compared with the life without it', async () => {
    const life = { character: person({ ...well, matters: ['money', 'work', 'health'] }), seed: 'abc', plans: { 2027: 75 } } as Life;
    beginLife(ID, life, FUTURE);
    updateSession(ID, { life, year: 2040, stage: 'end' });
    show();
    await screen.findByRole('heading', { name: 'Your story' }, { timeout: 5000 });
    expect(screen.getByText('You planned to save three quarters of the money left.')).toBeInTheDocument();
    expect(screen.queryByText(/You changed nothing in this life/)).not.toBeInTheDocument();
    expect(screen.getAllByText('Without your changes').length).toBeGreaterThan(0);
  });
});

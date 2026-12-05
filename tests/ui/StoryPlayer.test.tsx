import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { memo } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Story, StoryScene } from '../../src/data/schema';
import { sceneToTimeline } from '../../src/sim/story';
import { StoryPlayer } from '../../src/ui/StoryPlayer';
import { makeData } from './makeData';

// MapView needs WebGL: a stand-in records the props it is given and lets tests tap a person or a dot.
const map = vi.hoisted(() => ({ calls: [] as Record<string, any>[] }));
vi.mock('../../src/ui/MapView', () => ({
  // memo, like the real MapView: it renders again only when a prop changes.
  MapView: memo(function MapView(props: Record<string, any>) {
    map.calls.push(props);
    return (
      <section aria-label="Living map">
        <button type="button" onClick={() => props.onSelectCharacter('maria')}>
          tap Maria
        </button>
        <button type="button" onClick={() => props.onSelectFigure({ ageBand: '30-44', jobFamily: 'Care', mood: 'ok' })}>
          tap a dot
        </button>
        {props.children}
      </section>
    );
  }),
}));
const lastMap = () => map.calls[map.calls.length - 1];

const scene = (over: Partial<StoryScene>): StoryScene => ({
  year: 2026,
  level: 'world',
  camera: { center: [10, 20], zoom: 2 },
  narration: 'Narration.',
  focusIndicators: ['happiness'],
  focusCharacters: ['maria'],
  durationMs: 10_000,
  ...over,
});
const SCENES: StoryScene[] = [
  scene({ narration: 'First narration.' }),
  scene({ year: 2030, camera: { center: [23.6, 46.77], zoom: 6 }, narration: 'Second narration.', focusIndicators: ['gdp'], durationMs: 8_000 }),
  scene({ year: 2040, level: 'bucharest', camera: { center: [26.1, 44.43], zoom: 10.2 }, narration: 'Third narration.', focusIndicators: ['metro'], durationMs: 6_000 }),
];

function setup(scenes = SCENES, future: 'ai-boom' | 'fractured' | 'managed' = 'ai-boom') {
  const data = makeData();
  const story: Story = { future, title: 'The boom, year by year', scenes };
  data.futures[future].story = story;
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime, delay: null });
  const { unmount } = render(
    <MemoryRouter initialEntries={[`/sim/mini/story/${future}`]}>
      <Routes>
        <Route path="/sim/:id/story/:future" element={<StoryPlayer id="mini" data={data} future={future} />} />
      </Routes>
    </MemoryRouter>,
  );
  return { user, data, unmount };
}
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const caption = () => screen.getByRole('heading', { level: 2, name: /·/ });
const live = () => document.querySelector('[aria-live="polite"]') as HTMLElement;

beforeEach(() => {
  map.calls.length = 0;
  vi.useFakeTimers();
  // Testing Library spots fake timers by the global `jest`; give it vitest's clock so user-event does not wait forever.
  vi.stubGlobal('jest', { advanceTimersByTime: vi.advanceTimersByTime.bind(vi) });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Object.defineProperty(document, 'hidden', { configurable: true, value: false });
});

describe('StoryPlayer', () => {
  it('shows the back link, the story title, the scene count, the year and level, and the narration', () => {
    setup();
    expect(screen.getByRole('link', { name: 'Mini home' })).toHaveAttribute('href', '/sim/mini');
    expect(screen.getByRole('heading', { level: 1, name: 'The boom, year by year' })).toBeInTheDocument();
    expect(screen.getByText('Scene 1 of 3')).toBeInTheDocument();
    expect(caption()).toHaveTextContent('2026 · World');
    expect(live()).toHaveTextContent('First narration.');
  });

  it('speaks the year and place before the narration, inside the live region', () => {
    setup();
    expect(live().textContent).toBe('2026, World. First narration.');
  });

  it('hands the map the scene as a paused timeline state, the camera and the focus characters', () => {
    setup();
    expect(lastMap().state).toEqual(sceneToTimeline(SCENES[0], 'ai-boom'));
    expect(lastMap().camera).toEqual(SCENES[0].camera);
    expect(lastMap().highlight).toEqual(['maria']);
  });

  it('starts playing on arrival and moves to the next scene when its time is up', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    advance(9_000);
    expect(caption()).toHaveTextContent('2026 · World');
    advance(1_500);
    expect(caption()).toHaveTextContent('2030 · World');
    expect(screen.getByText('Scene 2 of 3')).toBeInTheDocument();
  });

  it('flies the camera to the new scene on Next, and back on Previous', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Next scene' }));
    expect(lastMap().camera).toEqual(SCENES[1].camera);
    expect(caption()).toHaveTextContent('2030 · World');
    expect(live()).toHaveTextContent('Second narration.');
    await user.click(screen.getByRole('button', { name: 'Next scene' }));
    expect(lastMap().camera).toEqual(SCENES[2].camera);
    expect(lastMap().state.level).toBe('bucharest');
    expect(caption()).toHaveTextContent('2040 · Bucharest');
    await user.click(screen.getByRole('button', { name: 'Previous scene' }));
    expect(lastMap().camera).toEqual(SCENES[1].camera);
    expect(caption()).toHaveTextContent('2030 · World');
  });

  it('Previous on the first scene stays on it', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Previous scene' }));
    expect(screen.getByText('Scene 1 of 3')).toBeInTheDocument();
  });

  it('keeps the same camera object value while only time passes (no re-flight on every tick)', () => {
    setup();
    advance(3_000);
    expect(new Set(map.calls.map((c) => JSON.stringify(c.camera))).size).toBe(1);
  });

  it('announces the narration once per scene: the live region holds only the narration and does not change on ticks', () => {
    setup();
    const region = live();
    const before = region.innerHTML;
    const changes: string[] = [];
    const observer = new MutationObserver((records) => records.forEach((r) => changes.push(r.type)));
    observer.observe(region, { subtree: true, childList: true, characterData: true, attributes: true });
    advance(5_000);
    expect(region.innerHTML).toBe(before);
    expect(region.textContent).toBe('2026, World. First narration.');
    expect(changes).toEqual([]);
    observer.disconnect();
  });

  it('pause stops the clock, play resumes it', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    const bar = screen.getByRole('progressbar');
    const at = bar.getAttribute('aria-valuenow');
    advance(60_000);
    expect(caption()).toHaveTextContent('2026 · World');
    expect(bar.getAttribute('aria-valuenow')).toBe(at);
    expect(vi.getTimerCount()).toBe(0);
    await user.click(screen.getByRole('button', { name: 'Play' }));
    advance(10_500);
    expect(caption()).toHaveTextContent('2030 · World');
  });

  it('does not count time while the page is hidden', () => {
    setup();
    advance(2_000);
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    advance(60_000);
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
    advance(1_000);
    expect(caption()).toHaveTextContent('2026 · World');
    advance(7_500); // 2 + 1 + 7.5 = 10.5 s of watched time
    expect(caption()).toHaveTextContent('2030 · World');
  });

  it('shows the story progress as a progress bar', async () => {
    const { user } = setup();
    const bar = screen.getByRole('progressbar', { name: 'Story progress' });
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '100');
    expect(bar).toHaveAttribute('aria-valuenow', '0');
    await user.click(screen.getByRole('button', { name: 'Next scene' })); // 10 of 24 s
    expect(bar).toHaveAttribute('aria-valuenow', String(Math.round((10 / 24) * 100)));
  });

  it('lists the focus indicators with value, unit, trend and confidence; one with no value says so', async () => {
    const { user } = setup();
    const happiness = screen.getByRole('button', { name: /Happiness/ });
    expect(happiness).toHaveTextContent('Happiness5 /10 Projection');
    await user.click(screen.getByRole('button', { name: 'Next scene' }));
    expect(screen.getByRole('button', { name: /GDP per person/ })).toHaveTextContent('— no data');
    await user.click(screen.getByRole('button', { name: 'Next scene' }));
    const metro = screen.getByRole('button', { name: /Metro network/ });
    expect(metro).toHaveTextContent('114 km');
    expect(metro).toHaveTextContent('→');
    expect(metro).toHaveTextContent(', steady');
  });

  it('opens the chart with source and confidence from a focus indicator, for the scene level', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: /Happiness/ }));
    const dialog = screen.getByRole('dialog', { name: /Happiness/ });
    expect(within(dialog).getByRole('img', { name: /Happiness, World/ })).toBeInTheDocument();
    expect(dialog).toHaveTextContent('Projection');
    expect(dialog).toHaveTextContent('World Happiness Report');
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('pauses the story while a chart is open', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: /Happiness/ }));
    advance(30_000);
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(caption()).toHaveTextContent('2026 · World');
  });

  it('shows the focus characters with their age and that year\'s update, and opens their card', async () => {
    const { user } = setup();
    const person = screen.getByRole('button', { name: /Maria Ionescu/ });
    expect(person).toHaveTextContent('Maria Ionescu, 40');
    expect(person).toHaveTextContent('Maria in 2026: story');
    await user.click(screen.getByRole('button', { name: 'Next scene' }));
    expect(screen.getByRole('button', { name: /Maria Ionescu/ })).toHaveTextContent('Maria Ionescu, 44');
    expect(screen.getByRole('button', { name: /Maria Ionescu/ })).toHaveTextContent('Maria in 2030: story');
    await user.click(screen.getByRole('button', { name: /Maria Ionescu/ }));
    const dialog = screen.getByRole('dialog', { name: 'Maria Ionescu' });
    expect(dialog).toHaveTextContent('Works night shifts.');
  });

  it('opens the character card and the figure card from taps on the map', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'tap Maria' }));
    expect(screen.getByRole('dialog', { name: 'Maria Ionescu' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'tap a dot' }));
    expect(screen.getByRole('dialog', { name: 'Someone on the map' })).toHaveTextContent('Aged 30–44');
  });

  it('"Jump into Explore here" links to Explore at this scene\'s future, year and level', async () => {
    const { user } = setup();
    const jump = screen.getByRole('link', { name: 'Jump into Explore here' });
    const t = sceneToTimeline(SCENES[0], 'ai-boom');
    expect(jump).toHaveAttribute('href', `/sim/mini/explore?future=${t.future}&year=${t.year}&level=${t.level}`);
    await user.click(screen.getByRole('button', { name: 'Next scene' }));
    await user.click(screen.getByRole('button', { name: 'Next scene' }));
    expect(screen.getByRole('link', { name: 'Jump into Explore here' })).toHaveAttribute(
      'href',
      '/sim/mini/explore?future=ai-boom&year=2040&level=bucharest',
    );
  });

  it('ends with a panel offering the other two futures, Compare 2040, Explore and Watch again', async () => {
    const { user } = setup(SCENES, 'fractured');
    expect(screen.queryByText('End of this future')).toBeNull();
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'Next scene' }));
    expect(screen.getByRole('heading', { name: 'End of this future' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument(); // stopped
    expect(screen.getByRole('link', { name: /^Watch Boom title/ })).toHaveAttribute('href', '/sim/mini/story/ai-boom');
    expect(screen.getByRole('link', { name: /^Watch Managed title/ })).toHaveAttribute('href', '/sim/mini/story/managed');
    expect(screen.queryByRole('link', { name: /^Watch Fractured title/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Compare the futures in 2040' })).toHaveAttribute('href', '/sim/mini/compare?year=2040&level=world');
    expect(screen.getByRole('link', { name: 'Explore freely' })).toHaveAttribute('href', '/sim/mini/explore?future=fractured');
    await user.click(screen.getByRole('button', { name: 'Watch again' }));
    expect(screen.queryByText('End of this future')).toBeNull();
    expect(screen.getByText('Scene 1 of 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });

  it('the end panel shows each other future with its likelihood and a reasoning toggle', async () => {
    const { user } = setup(SCENES, 'fractured');
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'Next scene' }));
    const boom = screen.getByRole('link', { name: /Watch Boom title.*40% likely.*Speculative/ });
    expect(within(boom).getByText('Speculative')).toHaveClass('badge', 'badge--speculative');
    expect(screen.getByRole('link', { name: /Watch Managed title.*25% likely.*Speculative/ })).toBeInTheDocument();
    const why = screen.getByRole('button', { name: /Why these likelihoods\?/ });
    const target = document.getElementById(why.getAttribute('aria-controls') ?? '')!;
    expect(target).not.toBeVisible();
    await user.click(why);
    expect(target).toBeVisible();
    expect(target).toHaveTextContent('Plain-English reasoning for odds');
  });

  it('ends by itself when the last scene runs out, and its clock stops', () => {
    const started = vi.spyOn(globalThis, 'setInterval');
    const stopped = vi.spyOn(globalThis, 'clearInterval');
    setup();
    advance(10_000 + 8_000 + 6_000 + 500);
    expect(screen.getByRole('heading', { name: 'End of this future' })).toBeInTheDocument();
    expect(started).toHaveBeenCalledTimes(1);
    expect(stopped).toHaveBeenCalledTimes(1);
    expect(stopped.mock.calls[0][0]).toBe(started.mock.results[0].value);
  });

  it('stops its timer when it leaves the screen', () => {
    const { unmount } = setup();
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
  it('renders the map O(scenes), not O(ticks): ticks inside a scene never re-render it', async () => {
    const { user } = setup();
    const before = map.calls.length;
    advance(9_000); // 90 ticks, still scene 1
    expect(map.calls.length).toBe(before);
    await user.click(screen.getByRole('button', { name: 'Next scene' }));
    expect(map.calls.length).toBeLessThanOrEqual(before + 1);
  });

  it('gives the map the scene index as cameraKey', async () => {
    const { user } = setup();
    expect(lastMap().cameraKey).toBe(0);
    await user.click(screen.getByRole('button', { name: 'Next scene' }));
    expect(lastMap().cameraKey).toBe(1);
  });

  it('puts focus on the end panel heading when the story ends, then on Pause after Watch again', async () => {
    const { user } = setup();
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'Next scene' }));
    expect(screen.getByRole('heading', { name: 'End of this future' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Watch again' }));
    expect(screen.getByRole('button', { name: 'Pause' })).toHaveFocus();
  });

  it('resumes after a sheet closes only if the story was playing when it opened', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: /Happiness/ }));
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    advance(10_500);
    expect(caption()).toHaveTextContent('2030 · World');
  });

  it('stays paused after a sheet closes when the story was paused when it opened', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    await user.click(screen.getByRole('button', { name: /Maria Ionescu/ }));
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    advance(30_000);
    expect(caption()).toHaveTextContent('2026 · World');
  });
});

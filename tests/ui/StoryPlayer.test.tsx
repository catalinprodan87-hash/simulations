import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { memo } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Story, StoryScene } from '../../src/data/schema';
import { MAX_SPEECH_WAIT_MS, sceneToTimeline } from '../../src/sim/story';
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
// The real caption, with every render recorded, so a test can see one that lasts a single frame.
const captions = vi.hoisted(() => ({ calls: [] as { text: string; speaking?: number }[] }));
vi.mock('../../src/ui/StoryCaption', async (original) => {
  const { StoryCaption } = await original<typeof import('../../src/ui/StoryCaption')>();
  return {
    StoryCaption: (props: { text: string; speaking?: number }) => {
      captions.calls.push(props);
      return <StoryCaption {...props} />;
    },
  };
});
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
  captions.calls.length = 0;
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
  it('carries the story\'s future colour on <main>, by position', () => {
    setup(SCENES, 'fractured');
    expect(screen.getByRole('main')).toHaveAttribute('data-tone', '2');
  });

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

  it('puts the year and place between the map and the caption, and drops them on the end screen', async () => {
    const { user } = setup();
    const heading = caption();
    expect(heading.textContent).toBe('2026 · World');
    expect(heading).toHaveClass('story__when');
    expect(heading.parentElement).toHaveClass('story__stage');
    expect(heading.previousElementSibling).toContainElement(screen.getByRole('region', { name: 'Living map' }));
    expect(heading.nextElementSibling).toHaveClass('story__side');
    expect(heading.querySelector('.story__year')).toHaveTextContent(/^2026$/);
    expect(heading.querySelector('.story__place')).toHaveTextContent(/^World$/);
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'Next scene' }));
    expect(screen.queryByRole('heading', { level: 2, name: /·/ })).toBeNull();
    expect(document.querySelector('.story__year')).toBeNull();
  });

  it('draws the progress as one segment per scene: done ones full, later ones empty', async () => {
    const { user } = setup();
    const fills = () =>
      [...screen.getByRole('progressbar').querySelectorAll('.story__seg')].map((seg) => (seg.firstElementChild as HTMLElement).style.width);
    expect(fills()).toEqual(['0%', '0%', '0%']);
    await user.click(screen.getByRole('button', { name: 'Next scene' }));
    expect(fills()).toEqual(['100%', '0%', '0%']);
    advance(4_000); // half of scene 2
    expect(fills()).toEqual(['100%', '50%', '0%']);
    for (let i = 0; i < 2; i++) await user.click(screen.getByRole('button', { name: 'Next scene' }));
    expect(fills()).toEqual(['100%', '100%', '100%']);
  });

  it('gives each "Watch" link on the end screen its own future\'s colour', async () => {
    const { user } = setup(SCENES, 'fractured');
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'Next scene' }));
    expect(screen.getByRole('link', { name: /^Watch Boom title/ })).toHaveAttribute('data-tone', '1');
    expect(screen.getByRole('link', { name: /^Watch Managed title/ })).toHaveAttribute('data-tone', '3');
  });

  it('lists the focus indicators with value, unit, trend and confidence; one with no value says so', async () => {
    const { user } = setup();
    const happiness = screen.getByRole('button', { name: /Happiness/ });
    expect(happiness).toHaveTextContent('Happiness 5 /10 Projection');
    await user.click(screen.getByRole('button', { name: 'Next scene' }));
    expect(screen.getByRole('button', { name: /GDP per person/ })).toHaveTextContent('— no data');
    await user.click(screen.getByRole('button', { name: 'Next scene' }));
    const metro = screen.getByRole('button', { name: /Metro network/ });
    expect(metro).toHaveAccessibleName(/114 ?km, steady/);
    expect(metro).toHaveTextContent('114 →'); // the arrow stays with its number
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
    expect(within(boom).getByText('Speculative')).toHaveClass('chip', 'chip--speculative');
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

/* Read aloud: a fake speechSynthesis records what is spoken and lets a test end or fail an utterance. */
class FakeUtterance {
  lang = '';
  rate = 1;
  voice: unknown = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  constructor(public text: string) {}
}
function installSpeech(voices: { lang: string; name: string; voiceURI?: string; localService?: boolean }[] = []) {
  const log = { spoken: [] as FakeUtterance[], cancels: 0, queue: [] as FakeUtterance[], listeners: {} as Record<string, () => void> };
  const synth = {
    speak: vi.fn((u: FakeUtterance) => {
      log.spoken.push(u);
      log.queue.push(u);
    }),
    // Like Chrome: cancel reports every unfinished utterance as an error, a moment later.
    cancel: vi.fn(() => {
      log.cancels++;
      const dropped = log.queue;
      log.queue = [];
      setTimeout(() => dropped.forEach((u) => u.onerror?.({ error: 'interrupted' })), 0);
    }),
    resume: vi.fn(),
    getVoices: () => voices,
    addEventListener: (n: string, f: () => void) => (log.listeners[n] = f),
    removeEventListener: (n: string) => delete log.listeners[n],
  };
  vi.stubGlobal('speechSynthesis', synth);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  const texts = () => log.spoken.map((u) => u.text);
  /** End every queued utterance, in order. */
  const finishAll = () => act(() => { const q = log.queue; log.queue = []; q.forEach((u) => u.onend?.()); });
  return { log, synth, texts, finishAll };
}
const toggle = () => screen.getByRole('button', { name: 'Read aloud' });

describe('StoryPlayer read aloud', () => {
  it('has no toggle when the browser cannot speak', () => {
    setup();
    expect(screen.queryByRole('button', { name: 'Read aloud' })).not.toBeInTheDocument();
  });

  it('is off by default, with aria-pressed that follows the choice', async () => {
    const sp = installSpeech();
    const { user } = setup();
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    expect(sp.log.spoken).toEqual([]);
    await user.click(toggle());
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
  });

  it('speaks "<year>, <place>." and then the narration sentence by sentence, as soon as it is turned on', async () => {
    const sp = installSpeech();
    const { user } = setup([scene({ narration: 'One here. Two there! Is it three?' })]);
    await user.click(toggle());
    expect(sp.texts()).toEqual(['2026, World.', 'One here.', 'Two there!', 'Is it three?']);
    expect(sp.log.spoken.every((u) => u.lang === 'en-GB' && u.rate === 1)).toBe(true);
  });

  it('prefers an English voice when there is one', async () => {
    const en = { lang: 'en-GB', name: 'Daniel' };
    const sp = installSpeech([{ lang: 'fr-FR', name: 'Amelie' }, { lang: 'en-US', name: 'Sam' }, en]);
    const { user } = setup();
    await user.click(toggle());
    expect(sp.log.spoken[0].voice).toBe(en);
  });

  it('keeps the live region quiet while reading aloud and restores it after', async () => {
    installSpeech();
    const { user } = setup();
    const region = () => screen.getByText(/First narration/).closest('[aria-live]')!;
    expect(region()).toHaveAttribute('aria-live', 'polite');
    await user.click(toggle());
    expect(region()).toHaveAttribute('aria-live', 'off');
    expect(screen.getByText(/First narration/)).toBeVisible();
    await user.click(toggle());
    expect(region()).toHaveAttribute('aria-live', 'polite');
  });

  it('turning it off cancels the speech at once, and the scene timer carries on', async () => {
    const sp = installSpeech();
    const { user } = setup();
    await user.click(toggle());
    advance(3_000);
    const before = sp.log.cancels;
    await user.click(toggle());
    expect(sp.log.cancels).toBeGreaterThan(before);
    advance(7_500);
    expect(caption()).toHaveTextContent('2030 · World');
  });

  it('never cuts a scene off: it waits at the end of its time until the speech has ended', async () => {
    const sp = installSpeech();
    const { user } = setup();
    await user.click(toggle());
    advance(15_000);
    expect(caption()).toHaveTextContent('2026 · World');
    sp.finishAll();
    advance(300);
    expect(caption()).toHaveTextContent('2030 · World');
    advance(0); // a new scene speaks one task later, so the cancel can settle
    expect(sp.texts().slice(-2)).toEqual(['2030, World.', 'Second narration.']);
  });

  it('speech that ends early does not shorten the scene', async () => {
    const sp = installSpeech();
    const { user } = setup();
    await user.click(toggle());
    sp.finishAll();
    advance(5_000);
    expect(caption()).toHaveTextContent('2026 · World');
  });

  it('an utterance error counts as done, so the story never stalls', async () => {
    const sp = installSpeech();
    const { user } = setup();
    await user.click(toggle());
    act(() => sp.log.spoken[0].onerror?.({ error: 'not-allowed' }));
    advance(10_500);
    expect(caption()).toHaveTextContent('2030 · World');
  });

  it('the "canceled" error our own cancel causes is not mistaken for the end', async () => {
    const sp = installSpeech();
    const { user } = setup();
    await user.click(toggle());
    const first = [...sp.log.spoken];
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    act(() => first.forEach((u) => u.onerror?.({ error: 'canceled' })));
    await user.click(screen.getByRole('button', { name: 'Play' }));
    advance(15_000);
    expect(caption()).toHaveTextContent('2026 · World');
  });

  it('Next cancels and speaks the next scene; Previous speaks the earlier one', async () => {
    const sp = installSpeech();
    const { user } = setup();
    await user.click(toggle());
    const before = sp.log.cancels;
    await user.click(screen.getByRole('button', { name: 'Next scene' }));
    expect(sp.log.cancels).toBeGreaterThan(before);
    expect(sp.texts().slice(-2)).toEqual(['2030, World.', 'Second narration.']);
    await user.click(screen.getByRole('button', { name: 'Previous scene' }));
    expect(sp.texts().slice(-2)).toEqual(['2026, World.', 'First narration.']);
  });

  it('Pause cancels, and Play speaks the scene again from its start', async () => {
    const sp = installSpeech();
    const { user } = setup();
    await user.click(toggle());
    const n = sp.log.spoken.length;
    const c = sp.log.cancels;
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    expect(sp.log.cancels).toBeGreaterThan(c);
    expect(sp.log.spoken.length).toBe(n);
    await user.click(screen.getByRole('button', { name: 'Play' }));
    expect(sp.texts().slice(n)).toEqual(['2026, World.', 'First narration.']);
  });

  it('Play does not repeat a scene whose speech had finished', async () => {
    const sp = installSpeech();
    const { user } = setup();
    await user.click(toggle());
    sp.finishAll();
    const n = sp.log.spoken.length;
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    await user.click(screen.getByRole('button', { name: 'Play' }));
    expect(sp.log.spoken.length).toBe(n);
  });

  it('an open chart cancels the speech; closing it speaks again if unfinished', async () => {
    const sp = installSpeech();
    const { user } = setup();
    await user.click(toggle());
    const n = sp.log.spoken.length;
    const c = sp.log.cancels;
    await user.click(screen.getByRole('button', { name: /Maria Ionescu/ }));
    expect(sp.log.cancels).toBeGreaterThan(c);
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(sp.texts().slice(n)).toEqual(['2026, World.', 'First narration.']);
  });

  it('a sheet opened while paused does not start the speech on close', async () => {
    const sp = installSpeech();
    const { user } = setup();
    await user.click(toggle());
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    const n = sp.log.spoken.length;
    await user.click(screen.getByRole('button', { name: /Maria Ionescu/ }));
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(sp.log.spoken.length).toBe(n);
  });

  it('a hidden tab cancels the speech; showing it again speaks if unfinished', async () => {
    const sp = installSpeech();
    const { user } = setup();
    await user.click(toggle());
    const n = sp.log.spoken.length;
    const c = sp.log.cancels;
    act(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(sp.log.cancels).toBeGreaterThan(c);
    act(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    advance(0);
    expect(sp.texts().slice(n)).toEqual(['2026, World.', 'First narration.']);
  });

  it('cancels when the player unmounts', async () => {
    const sp = installSpeech();
    const { user, unmount } = setup();
    await user.click(toggle());
    const c = sp.log.cancels;
    unmount();
    expect(sp.log.cancels).toBeGreaterThan(c);
  });

  it('speaks nothing at the end panel', async () => {
    const sp = installSpeech();
    const { user } = setup();
    await user.click(toggle());
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'Next scene' }));
    expect(screen.getByRole('heading', { name: 'End of this future' })).toBeInTheDocument();
    const n = sp.log.spoken.length;
    advance(5_000);
    expect(sp.log.spoken.length).toBe(n);
    expect(sp.log.queue).toEqual([]);
  });

  it('Watch again speaks the first scene', async () => {
    const sp = installSpeech();
    const { user } = setup();
    await user.click(toggle());
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'Next scene' }));
    await user.click(screen.getByRole('button', { name: 'Watch again' }));
    expect(sp.texts().slice(-2)).toEqual(['2026, World.', 'First narration.']);
  });

  it('Previous on the first scene cancels and speaks it again', async () => {
    const sp = installSpeech();
    const { user } = setup();
    await user.click(toggle());
    const n = sp.log.spoken.length;
    const c = sp.log.cancels;
    await user.click(screen.getByRole('button', { name: 'Previous scene' }));
    expect(sp.log.cancels).toBeGreaterThan(c);
    expect(sp.texts().slice(n)).toEqual(['2026, World.', 'First narration.']);
  });

  it('turning it on while paused is silent until Play, which speaks the current scene', async () => {
    const sp = installSpeech();
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    await user.click(toggle());
    advance(100);
    expect(sp.log.spoken).toEqual([]);
    // Play is a click, so the speak that follows may be synchronous (the turn-on flag outlives the silent turn-on).
    act(() => screen.getByRole('button', { name: 'Play' }).click());
    expect(sp.log.spoken.length).toBeGreaterThan(0);
    expect(sp.texts()).toEqual(['2026, World.', 'First narration.']);
  });

  it('if the browser never reports the end, the story still moves on after the time plus the cap', async () => {
    const sp = installSpeech();
    const { user } = setup();
    await user.click(toggle());
    advance(10_000 + MAX_SPEECH_WAIT_MS - 500);
    expect(caption()).toHaveTextContent('2026 · World');
    advance(1_000);
    expect(caption()).toHaveTextContent('2030 · World');
    advance(0);
    expect(sp.texts().slice(-2)).toEqual(['2030, World.', 'Second narration.']);
  });

  it('the last scene plays out with read-aloud on; the end panel waits for its speech', async () => {
    const sp = installSpeech();
    const { user } = setup([scene({ durationMs: 2_000 })]);
    await user.click(toggle());
    advance(5_000);
    expect(screen.queryByRole('heading', { name: 'End of this future' })).not.toBeInTheDocument();
    sp.finishAll();
    advance(300);
    expect(screen.getByRole('heading', { name: 'End of this future' })).toBeInTheDocument();
    expect(sp.log.cancels).toBeGreaterThan(0);
    advance(100);
    expect(sp.log.queue).toEqual([]);
  });

  it('the last scene ends at the cap if its speech never ends', async () => {
    installSpeech();
    const { user } = setup([scene({ durationMs: 2_000 })]);
    await user.click(toggle());
    advance(2_000 + MAX_SPEECH_WAIT_MS + 200);
    expect(screen.getByRole('heading', { name: 'End of this future' })).toBeInTheDocument();
  });

  it('asks the browser to resume before speaking (Chrome can be stuck paused)', async () => {
    const sp = installSpeech();
    const { user } = setup();
    await user.click(toggle());
    expect(sp.synth.resume).toHaveBeenCalled();
  });

  it('picks up voices that arrive late (voiceschanged) and stops listening on unmount', async () => {
    const voices: { lang: string; name: string }[] = [];
    const sp = installSpeech(voices);
    const { user, unmount } = setup();
    expect(sp.log.listeners.voiceschanged).toBeTypeOf('function');
    const en = { lang: 'en_GB', name: 'Daniel' };
    voices.push(en);
    act(() => sp.log.listeners.voiceschanged());
    await user.click(toggle());
    expect(sp.log.spoken[0].voice).toBe(en);
    unmount();
    expect(sp.log.listeners.voiceschanged).toBeUndefined();
  });

  it('with the first speak after a Next, speaking waits one task so the cancel can settle', async () => {
    const sp = installSpeech();
    const { user } = setup();
    await user.click(toggle());
    const n = sp.log.spoken.length;
    act(() => screen.getByRole('button', { name: 'Next scene' }).click());
    expect(sp.log.spoken.length).toBe(n); // not yet
    advance(0);
    expect(sp.texts().slice(n)).toEqual(['2030, World.', 'Second narration.']);
  });

  it('the speak that turning it on causes happens inside the click itself (iOS needs the gesture)', () => {
    const sp = installSpeech();
    setup();
    act(() => screen.getByRole('button', { name: 'Read aloud' }).click());
    expect(sp.log.spoken.length).toBeGreaterThan(0);
  });
});

describe('StoryPlayer read aloud: waiting and restarts', () => {
  it('Pause during the last scene\'s wait keeps the caption; Play speaks it again', async () => {
    const sp = installSpeech();
    const { user } = setup([scene({ durationMs: 2_000 })]);
    await user.click(toggle());
    advance(3_000);
    const n = sp.log.spoken.length;
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.queryByRole('heading', { name: 'End of this future' })).not.toBeInTheDocument();
    expect(caption()).toHaveTextContent('2026 · World');
    await user.click(screen.getByRole('button', { name: 'Play' }));
    advance(0);
    expect(sp.texts().slice(n)).toEqual(['2026, World.', 'Narration.']);
  });

  it('a speech restarted by Play is not cut off before its own cap', async () => {
    installSpeech();
    const { user } = setup([scene({ durationMs: 2_000 }), scene({ year: 2030, narration: 'Next.' })]);
    await user.click(toggle());
    advance(5_000);
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    await user.click(screen.getByRole('button', { name: 'Play' }));
    advance(0);
    advance(MAX_SPEECH_WAIT_MS + 1_500); // past the first-start deadline (2000 + cap) and past 15 s of the restarted speech
    expect(caption()).toHaveTextContent('2026 · World');
    advance(1_000); // the restart (at 5000) has its own full budget: 5000 + 2000 + cap = 22000
    expect(caption()).toHaveTextContent('2030 · World');
  });

  it('a Next followed by a Pause in the same task never speaks the new scene (the deferred speak is cleared)', async () => {
    const sp = installSpeech();
    const { user } = setup();
    await user.click(toggle());
    const n = sp.log.spoken.length;
    const r = sp.synth.resume.mock.calls.length;
    act(() => screen.getByRole('button', { name: 'Next scene' }).click());
    act(() => screen.getByRole('button', { name: 'Pause' }).click());
    advance(0);
    expect(sp.log.spoken.length).toBe(n);
    expect(sp.texts()).not.toContain('Second narration.');
    expect(sp.synth.resume).toHaveBeenCalledTimes(r); // the deferred speak never ran at all
  });
});

describe('StoryPlayer read aloud: the lit-up sentence', () => {
  const THREE = [
    scene({ narration: 'First one. Second one. Third one.' }),
    scene({ year: 2030, narration: 'Fourth one. Fifth one. Sixth one.' }),
  ];
  type Speech = ReturnType<typeof installSpeech>;
  /** Utterance `i` of everything spoken so far starts: 0 is the intro, 1 the first sentence. */
  const start = (sp: Speech, i: number) => act(() => sp.log.spoken[i].onstart?.());
  const region = () => document.querySelector('.story__narration') as HTMLElement;
  const withClass = (c: string) => [...region().querySelectorAll(`.${c}`)].map((e) => e.textContent);
  const lit = () => withClass('sentence--lit');
  const past = () => withClass('sentence--past');
  const expectPlain = () => {
    expect(lit()).toEqual([]);
    expect(past()).toEqual([]);
  };
  const press = (name: string) => screen.getByRole('button', { name });
  /** Read aloud is on and the second sentence is being spoken. */
  async function speakingSecond(voices?: Parameters<typeof installSpeech>[0]) {
    const sp = installSpeech(voices);
    const { user } = setup(THREE);
    await user.click(toggle());
    start(sp, 2);
    expect(lit()).toEqual(['Second one.']);
    return { sp, user };
  }

  it('lights nothing before speech starts, nor while the year and place are spoken', async () => {
    const sp = installSpeech();
    const { user } = setup(THREE);
    expectPlain();
    await user.click(toggle());
    expectPlain();
    start(sp, 0);
    expectPlain();
  });

  it('lights the sentence being spoken, dims the earlier ones, and holds it until the next one starts', async () => {
    const { sp } = await speakingSecond();
    expect(past()).toEqual(['First one.']);
    act(() => sp.log.spoken[2].onend?.());
    expect(lit()).toEqual(['Second one.']);
    start(sp, 3);
    expect(lit()).toEqual(['Third one.']);
    expect(past()).toEqual(['First one.', 'Second one.']);
  });

  it('clears when the last sentence ends', async () => {
    const { sp } = await speakingSecond();
    start(sp, 3);
    sp.finishAll();
    expectPlain();
  });

  it.each(['Pause', 'Next scene', 'Read aloud'])('clears on "%s", and a late start from the cancelled speech lights nothing', async (name) => {
    const { sp, user } = await speakingSecond();
    const old = [...sp.log.spoken];
    await user.click(press(name));
    expectPlain();
    act(() => old.forEach((u) => u.onstart?.()));
    expectPlain();
  });

  it('after Next, the new scene lights its own sentences', async () => {
    const { sp, user } = await speakingSecond();
    const n = sp.log.spoken.length;
    await user.click(press('Next scene'));
    start(sp, n + 1);
    expect(lit()).toEqual(['Fourth one.']);
  });

  it('after Pause and Play nothing is lit until the new speech starts a sentence', async () => {
    const { sp, user } = await speakingSecond();
    const n = sp.log.spoken.length;
    await user.click(press('Pause'));
    await user.click(press('Play'));
    advance(0);
    expect(sp.log.spoken.length).toBe(n * 2);
    expectPlain();
    start(sp, n); // the year and place again
    expectPlain();
    start(sp, n + 1);
    expect(lit()).toEqual(['First one.']);
    expect(past()).toEqual([]);
  });

  it('a voice change clears the light, and only the new voice\'s starts light a sentence', async () => {
    const { sp } = await speakingSecond([
      { lang: 'en-GB', name: 'Daniel', voiceURI: 'dan' },
      { lang: 'en-US', name: 'Samantha', voiceURI: 'sam' },
    ]);
    const n = sp.log.spoken.length;
    act(() => void fireEvent.change(screen.getByRole('combobox', { name: 'Voice' }), { target: { value: 'sam' } }));
    localStorage.clear(); // the choice is stored: it must not reach the next test
    expectPlain();
    advance(0);
    expect(sp.log.spoken.length).toBe(n * 2);
    start(sp, 3); // the old voice
    expectPlain();
    start(sp, n + 2);
    expect(lit()).toEqual(['Second one.']);
  });

  it('clears on an error', async () => {
    const { sp } = await speakingSecond();
    act(() => sp.log.spoken[2].onerror?.({ error: 'not-allowed' }));
    expectPlain();
  });

  it('clears when the tab is hidden', async () => {
    await speakingSecond();
    act(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expectPlain();
  });

  it('an engine that never reports a start lights nothing, and the last end still finishes the scene', async () => {
    const sp = installSpeech();
    const { user } = setup(THREE);
    await user.click(toggle());
    advance(5_000);
    expectPlain();
    sp.finishAll();
    expectPlain();
    advance(5_500); // the scene's own 10 s: without the end it would wait for the cap
    expect(caption()).toHaveTextContent('2030 · World');
  });

  it('when the stall cap moves the story on, not even the first render of the new caption is lit', async () => {
    await speakingSecond();
    advance(10_000 + MAX_SPEECH_WAIT_MS + 500); // no end event ever comes
    expect(caption()).toHaveTextContent('2030 · World');
    const renders = captions.calls.filter((c) => c.text === THREE[1].narration);
    expect(renders.length).toBeGreaterThan(0);
    expect(renders.map((c) => c.speaking).filter((n) => n !== undefined)).toEqual([]);
    expectPlain();
  });

  it('after the local-voice retry only the starts of the retry count', async () => {
    const { sp } = await speakingSecond([
      { lang: 'en-GB', name: 'Libby Online (Natural)', voiceURI: 'net', localService: false },
      { lang: 'en-GB', name: 'Daniel', voiceURI: 'dan', localService: true },
    ]);
    const n = sp.log.spoken.length;
    act(() => sp.log.spoken[2].onerror?.({ error: 'network' }));
    expectPlain(); // at once, before the retry speaks
    advance(0);
    expect(sp.log.spoken.length).toBe(n * 2);
    start(sp, 3); // the failed run
    expectPlain();
    start(sp, n + 1);
    expect(lit()).toEqual(['First one.']);
  });

  it('leaves the live region\'s text and politeness alone', async () => {
    const sp = installSpeech();
    const { user } = setup(THREE);
    const text = '2026, World. First one. Second one. Third one.';
    expect(region().textContent).toBe(text);
    await user.click(toggle());
    const before = { text: region().textContent, live: region().getAttribute('aria-live') };
    expect(before).toEqual({ text, live: 'off' });
    start(sp, 2);
    expect(lit()).toEqual(['Second one.']);
    expect({ text: region().textContent, live: region().getAttribute('aria-live') }).toEqual(before);
  });
});

describe('StoryPlayer voice picker', () => {
  const VOICES = [
    { lang: 'en-US', name: 'Samantha', voiceURI: 'sam' },
    { lang: 'en-GB', name: 'Daniel', voiceURI: 'dan' },
    { lang: 'en-GB', name: 'Serena (Premium)', voiceURI: 'ser' },
    { lang: 'fr-FR', name: 'Amelie', voiceURI: 'ame' },
  ];
  const picker = () => screen.getByRole('combobox', { name: 'Voice' }) as HTMLSelectElement;
  const optionTexts = () => within(picker()).getAllByRole('option').map((o) => o.textContent);
  const choose = (value: string) => act(() => void fireEvent.change(picker(), { target: { value } }));
  afterEach(() => localStorage.clear());

  it('is absent while read aloud is off', () => {
    installSpeech(VOICES);
    setup();
    expect(screen.queryByRole('combobox', { name: 'Voice' })).not.toBeInTheDocument();
  });

  it('is absent with fewer than two English voices', async () => {
    installSpeech([VOICES[0], VOICES[3]]);
    const { user } = setup();
    await user.click(toggle());
    expect(screen.queryByRole('combobox', { name: 'Voice' })).not.toBeInTheDocument();
  });

  it('lists Automatic first, then the English voices best first, with a visible label and a help line', async () => {
    installSpeech(VOICES);
    const { user } = setup();
    await user.click(toggle());
    expect(optionTexts()).toEqual(['Automatic (best available)', 'Serena (Premium, UK)', 'Daniel (UK)', 'Samantha (US)']);
    expect(screen.getByText('Voice')).toBeVisible();
    expect(screen.getByText("Want a more natural voice? Your device's speech settings can add better ones.")).toBeVisible();
    expect(picker().value).toBe('');
  });

  it('uses the best voice by default', async () => {
    const sp = installSpeech(VOICES);
    const { user } = setup();
    await user.click(toggle());
    expect((sp.log.spoken[0].voice as any).voiceURI).toBe('ser');
  });

  it('choosing a voice stores its voiceURI, and the next utterance uses it', async () => {
    const sp = installSpeech(VOICES);
    const { user } = setup();
    await user.click(toggle());
    choose('sam');
    expect(localStorage.getItem('simulations.voice')).toBe('sam');
    expect(picker().value).toBe('sam');
    await user.click(screen.getByRole('button', { name: 'Next scene' }));
    expect((sp.log.spoken[sp.log.spoken.length - 1].voice as any).voiceURI).toBe('sam');
  });

  it('a stored voice is used on the next mount, and Automatic clears it', async () => {
    localStorage.setItem('simulations.voice', 'dan');
    const sp = installSpeech(VOICES);
    const { user } = setup();
    await user.click(toggle());
    expect(picker().value).toBe('dan');
    expect((sp.log.spoken[0].voice as any).voiceURI).toBe('dan');
    choose('');
    advance(0);
    expect(localStorage.getItem('simulations.voice')).toBeNull();
    expect((sp.log.spoken[sp.log.spoken.length - 1].voice as any).voiceURI).toBe('ser');
  });

  it('keeps working when storage throws', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('blocked'); });
    const sp = installSpeech(VOICES);
    const { user } = setup();
    await user.click(toggle());
    choose('sam');
    advance(0);
    expect((sp.log.spoken[sp.log.spoken.length - 1].voice as any).voiceURI).toBe('sam');
    expect(picker().value).toBe('sam');
  });

  it('changing the voice mid-scene cancels and reads the scene again one task later, once, and restarts the stall cap', async () => {
    const sp = installSpeech(VOICES);
    const { user } = setup([scene({ durationMs: 2_000 }), scene({ year: 2030, narration: 'Next.' })]);
    await user.click(toggle());
    advance(5_000); // past its time, waiting for the speech
    const n = sp.log.spoken.length;
    const c = sp.log.cancels;
    choose('dan');
    expect(sp.log.cancels).toBeGreaterThan(c);
    expect(sp.log.spoken.length).toBe(n); // not in the same task as the cancel
    advance(0);
    expect(sp.texts().slice(n)).toEqual(['2026, World.', 'Narration.']);
    expect(sp.log.spoken.slice(n).every((u) => (u.voice as any).voiceURI === 'dan')).toBe(true);
    advance(0);
    expect(sp.log.spoken.length).toBe(n + 2); // nothing extra
    advance(16_000); // the old deadline (2000 + cap = 17000 from the scene start) has passed
    expect(caption()).toHaveTextContent('2026 · World');
    advance(1_500);
    expect(caption()).toHaveTextContent('2030 · World');
  });

  it('a voice change while paused keeps the waiting gesture flag, so Play speaks inside the click', async () => {
    const sp = installSpeech(VOICES);
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    await user.click(toggle()); // turning it on while paused speaks nothing yet
    choose('dan');
    expect(sp.log.spoken).toEqual([]);
    act(() => screen.getByRole('button', { name: 'Play' }).click()); // no timers advanced
    expect(sp.log.spoken.length).toBeGreaterThan(0);
    expect((sp.log.spoken[0].voice as any).voiceURI).toBe('dan');
  });

  it('choosing the voice that is already in effect does not restart the scene', async () => {
    const sp = installSpeech(VOICES);
    const { user } = setup();
    await user.click(toggle()); // Automatic = Serena
    advance(0);
    const n = sp.log.spoken.length;
    const c = sp.log.cancels;
    choose('ser');
    advance(0);
    expect(sp.log.cancels).toBe(c);
    expect(sp.log.spoken.length).toBe(n);
    expect(localStorage.getItem('simulations.voice')).toBe('ser');
  });

  it('speaks in the chosen voice\'s own language (normalised)', async () => {
    const sp = installSpeech([{ lang: 'en_AU', name: 'Karen', voiceURI: 'k' }, { lang: 'en_US', name: 'Sam', voiceURI: 's' }]);
    const { user } = setup();
    await user.click(toggle());
    expect(sp.log.spoken[0].lang).toBe('en-AU'); // the first voice wins; no en-GB one exists
  });

  it('retries a scene once with the best local voice when a network voice fails', async () => {
    const sp = installSpeech([
      { lang: 'en-GB', name: 'Libby Online (Natural)', voiceURI: 'net', localService: false },
      { lang: 'en-GB', name: 'Daniel', voiceURI: 'dan', localService: true },
    ]);
    const { user } = setup();
    await user.click(toggle());
    expect((sp.log.spoken[0].voice as any).voiceURI).toBe('net');
    const n = sp.log.spoken.length;
    act(() => sp.log.spoken[0].onerror?.({ error: 'network' }));
    advance(0);
    expect(sp.texts().slice(n)).toEqual(['2026, World.', 'First narration.']);
    expect(sp.log.spoken.slice(n).every((u) => (u.voice as any).voiceURI === 'dan')).toBe(true);
    // A second failure counts as done, as before: the scene ends at its time.
    act(() => sp.log.spoken[n].onerror?.({ error: 'synthesis-failed' }));
    advance(0);
    expect(sp.log.spoken.length).toBe(n + 2);
    advance(10_500);
    expect(caption()).toHaveTextContent('2030 · World');
  });

  it('does not retry for an error that is not a network failure, or for a local voice', async () => {
    const sp = installSpeech([
      { lang: 'en-GB', name: 'Libby Online (Natural)', voiceURI: 'net', localService: false },
      { lang: 'en-GB', name: 'Daniel', voiceURI: 'dan', localService: true },
    ]);
    const { user } = setup();
    await user.click(toggle());
    const n = sp.log.spoken.length;
    act(() => sp.log.spoken[0].onerror?.({ error: 'not-allowed' }));
    advance(0);
    expect(sp.log.spoken.length).toBe(n);
  });

  it('does not retry when the failing voice is a local one', async () => {
    const sp = installSpeech([
      { lang: 'en-GB', name: 'Libby Online (Natural)', voiceURI: 'net', localService: false },
      { lang: 'en-GB', name: 'Daniel', voiceURI: 'dan', localService: true },
    ]);
    const { user } = setup();
    await user.click(toggle());
    act(() => void fireEvent.change(screen.getByRole('combobox', { name: 'Voice' }), { target: { value: 'dan' } }));
    advance(0);
    const n = sp.log.spoken.length;
    act(() => sp.log.spoken[n - 1].onerror?.({ error: 'network' }));
    advance(0);
    expect(sp.log.spoken.length).toBe(n);
  });

  it('after a network voice failed, later scenes go straight to a local voice until voices change or the network is back', async () => {
    const sp = installSpeech([
      { lang: 'en-GB', name: 'Libby Online (Natural)', voiceURI: 'net', localService: false },
      { lang: 'en-GB', name: 'Daniel', voiceURI: 'dan', localService: true },
    ]);
    const { user } = setup();
    await user.click(toggle());
    act(() => sp.log.spoken[0].onerror?.({ error: 'network' }));
    advance(0);
    await user.click(screen.getByRole('button', { name: 'Next scene' }));
    advance(0);
    const second = sp.log.spoken.filter((u) => u.text === 'Second narration.');
    expect(second).toHaveLength(1); // spoken once, not tried with the network voice first
    expect((second[0].voice as any).voiceURI).toBe('dan');
    // The network is back: the network voice is tried again.
    act(() => void window.dispatchEvent(new Event('online')));
    await user.click(screen.getByRole('button', { name: 'Next scene' }));
    advance(0);
    const third = sp.log.spoken.filter((u) => u.text === 'Third narration.');
    expect((third[0].voice as any).voiceURI).toBe('net');
  });

  it('a changed voice list also makes it try the network voice again, and the online listener goes on unmount', async () => {
    const sp = installSpeech([
      { lang: 'en-GB', name: 'Libby Online (Natural)', voiceURI: 'net', localService: false },
      { lang: 'en-GB', name: 'Daniel', voiceURI: 'dan', localService: true },
    ]);
    const remove = vi.spyOn(window, 'removeEventListener');
    const { user, unmount } = setup();
    await user.click(toggle());
    act(() => sp.log.spoken[0].onerror?.({ error: 'synthesis-failed' }));
    advance(0);
    act(() => sp.log.listeners.voiceschanged());
    await user.click(screen.getByRole('button', { name: 'Next scene' }));
    advance(0);
    expect((sp.log.spoken.find((u) => u.text === 'Second narration.')!.voice as any).voiceURI).toBe('net');
    unmount();
    expect(remove.mock.calls.some(([n]) => n === 'online')).toBe(true);
  });

  it('compares a new choice with the voice actually speaking, not with the list: voices that arrive late', async () => {
    const voices: typeof VOICES = [];
    const sp = installSpeech(voices);
    const { user } = setup();
    await user.click(toggle()); // spoken with the default voice, as there were no voices
    advance(0);
    const n = sp.log.spoken.length;
    voices.push(...VOICES);
    act(() => sp.log.listeners.voiceschanged());
    choose('ser'); // the top voice: same as "Automatic" would now pick, but not what is speaking
    advance(0);
    expect(sp.texts().slice(n)).toEqual(['2026, World.', 'First narration.']);
    expect(sp.log.spoken.slice(n).every((u) => (u.voice as any).voiceURI === 'ser')).toBe(true);
  });
  it('changing the voice while paused is silent until Play', async () => {
    const sp = installSpeech(VOICES);
    const { user } = setup();
    await user.click(toggle());
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    const n = sp.log.spoken.length;
    choose('dan');
    advance(100);
    expect(sp.log.spoken.length).toBe(n);
    await user.click(screen.getByRole('button', { name: 'Play' }));
    advance(0);
    expect((sp.log.spoken[sp.log.spoken.length - 1].voice as any).voiceURI).toBe('dan');
  });

  it('a voice list that arrives late fills the picker and honours a saved voice', async () => {
    localStorage.setItem('simulations.voice', 'dan');
    const voices: typeof VOICES = [];
    const sp = installSpeech(voices);
    const { user } = setup();
    await user.click(toggle());
    expect(screen.queryByRole('combobox', { name: 'Voice' })).not.toBeInTheDocument();
    voices.push(...VOICES);
    act(() => sp.log.listeners.voiceschanged());
    expect(optionTexts()).toHaveLength(4);
    expect(picker().value).toBe('dan');
    await user.click(screen.getByRole('button', { name: 'Next scene' }));
    expect((sp.log.spoken[sp.log.spoken.length - 1].voice as any).voiceURI).toBe('dan');
  });
});

describe('StoryPlayer end panel', () => {
  it('"Why these likelihoods?" ends with a link to how this works, hidden until opened', async () => {
    const { user } = setup();
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'Next scene' }));
    const link = screen.getByRole('link', { name: 'More on how this works', hidden: true });
    expect(link).toHaveAttribute('href', '/sim/mini/about');
    expect(link).not.toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Why these likelihoods?' }));
    expect(link).toBeVisible();
  });
});

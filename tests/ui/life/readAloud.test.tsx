import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { clearSimulationCache } from '../../../src/data/load';
import type { FutureId } from '../../../src/data/schema';
import { liveTo } from '../../../src/life/engine';
import { beginLife, clearSession, getSession, updateSession, type LifeSession } from '../../../src/life/session';
import type { Life } from '../../../src/life/types';
import { LifeScreen } from '../../../src/ui/life/LifeScreen';
import { PLAY_MS } from '../../../src/ui/life/YearScreen';
import { splitSentences } from '../../../src/ui/narration';
import { STALL_MS, STALL_MS_PER_LETTER } from '../../../src/ui/useReadAloud';
import { person, testContext } from '../../life/testNumbers';
import { DEVICE, DEVICE_2, ONLINE, installSpeech } from '../fakeSpeech';
import { serveFiles } from './fromDisk';

const ID = 'mankind-2040';
const FUTURE: FutureId = 'fractured';
const ctx = testContext(FUTURE);
const hide = (hidden: boolean) => {
  Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
  act(() => void document.dispatchEvent(new Event('visibilitychange')));
};

beforeEach(() => {
  clearSession(ID);
  clearSimulationCache();
  serveFiles();
  localStorage.clear();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => {
  if (vi.isFakeTimers()) act(() => void vi.runOnlyPendingTimers());
  vi.useRealTimers();
  cleanup();
  vi.unstubAllGlobals();
  Object.defineProperty(document, 'hidden', { configurable: true, value: false });
});

async function live(session: Partial<LifeSession> = {}, seed = 'abc') {
  const life: Life = { character: person(), seed };
  beginLife(ID, life, FUTURE);
  updateSession(ID, session);
  const shown = render(
    <MemoryRouter initialEntries={[`/sim/${ID}/you`]}>
      <Routes>
        <Route path="/sim/:id/you" element={<LifeScreen />} />
      </Routes>
    </MemoryRouter>,
  );
  // 2040 is another page, without the panel of a year.
  if (session.stage !== 'end') await screen.findByRole('group', { name: /Map of/ }, { timeout: 5000 });
  else await screen.findByText('What matters to you', {}, { timeout: 5000 });
  return { life, ...shown };
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const toggle = () => button('Read aloud');
/** A life in which the mother of 100 needs help from the start. */
function seedWithNeed() {
  for (let k = 0; ; k++) {
    const [first] = liveTo({ character: person({ parents: { mother: 100 } }), seed: `n${k}` }, ctx, {}, 2026);
    if (first.events.length > 0) return `n${k}`;
  }
}
const wait = (ms = 0) => act(() => void vi.advanceTimersByTime(ms));
const lit = () => [...document.querySelectorAll('.sentence--lit')].map((e) => e.textContent);
const now = () => getSession(ID).year;
/** The status line that says each new year. */
const announcement = () => screen.getAllByRole('status').find((e) => /^\d{4}\./.test(e.textContent!))!;
const happened = (year: number, life: Life) => liveTo(life, ctx, {}, 2040)[year - 2026].events.map((e) => e.text);
/** A life with no turning point for a few years, so that Play goes on, and with one before 2040. */
const turn = (seed: string) =>
  liveTo({ character: person(), seed }, ctx, {}, 2040).find((r) => r.view.year > 2026 && r.events.some((e) => e.turning))?.view.year ?? 2040;
function quiet() {
  for (let k = 0; ; k++) if (turn(`r${k}`) > 2031 && turn(`r${k}`) < 2040) return `r${k}`;
}

describe('read aloud in the game', () => {
  it('has no button when the browser cannot speak', async () => {
    await live({ year: 2028 });
    expect(screen.queryByRole('button', { name: 'Read aloud' })).not.toBeInTheDocument();
  });

  it('reads the year and then what happened, one utterance for each sentence, and nothing else', async () => {
    const sp = installSpeech();
    const { life } = await live({ year: 2028 });
    vi.useFakeTimers();
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    expect(sp.log.spoken).toEqual([]);
    press('Read aloud');
    // Inside the click itself: iOS speaks only inside a gesture.
    expect(sp.queued()).toEqual(['2028.', ...happened(2028, life).flatMap(splitSentences)]);
    expect(sp.log.spoken.every((u) => u.voice === DEVICE)).toBe(true);
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
  });

  it('lights the sentence being read, on the page', async () => {
    const sp = installSpeech();
    const { life } = await live({ year: 2028 });
    vi.useFakeTimers();
    press('Read aloud');
    sp.start(0);
    expect(lit()).toEqual([]);
    const sentences = happened(2028, life).flatMap(splitSentences);
    for (let i = 0; i < sentences.length; i++) {
      sp.start(i + 1);
      expect(lit()).toEqual([sentences[i]]);
    }
  });

  it('reads who you are in 2026, the change and its result, and the reader\'s own words', async () => {
    const sp = installSpeech();
    await live({ year: 2026 });
    vi.useFakeTimers();
    press('Read aloud');
    expect(sp.queued()[0]).toBe('2026.');
    expect(sp.queued()[1]).toMatch(/^You are 35,/);
    expect(sp.queued().slice(2)).toEqual(['Each year, change something or press Play.']);
    press('Read aloud');
    act(() => void updateSession(ID, { year: 2027, choices: { 2026: 'raise' }, notes: { 2026: 'adopt a cat' } }));
    press('Read aloud');
    const said = sp.queued();
    expect(said[1]).toMatch(/^Your change in 2026: .+\.$/);
    expect(said[2]).toMatch(/^(It worked|Done|It did not work|Not possible)\.$/);
    expect(said.slice(3, 5)).toEqual(['In 2026 you wrote: adopt a cat.', 'The numbers stay as they are.']);
    sp.start(3);
    expect(lit()).toEqual(['In 2026 you wrote: adopt a cat.']);
  });

  it('keeps the year announcement quiet while it is on, and only then', async () => {
    installSpeech();
    await live({ year: 2028 });
    vi.useFakeTimers();
    expect(announcement()).not.toHaveAttribute('aria-live');
    press('Read aloud');
    expect(announcement()).toHaveAttribute('aria-live', 'off');
    press('Read aloud');
    expect(announcement()).not.toHaveAttribute('aria-live');
  });

  it('reads the name of who the sentence is about, but never with a voice that works online', async () => {
    const sp = installSpeech([DEVICE, ONLINE]);
    // 2026 itself holds news here: a parent of 100 who already needs help.
    const life = { character: person({ parents: { mother: 100 } }), seed: seedWithNeed() };
    beginLife(ID, life, FUTURE);
    updateSession(ID, { names: { mother: 'Ileana' } });
    render(
      <MemoryRouter initialEntries={[`/sim/${ID}/you`]}>
        <Routes>
          <Route path="/sim/:id/you" element={<LifeScreen />} />
        </Routes>
      </MemoryRouter>,
    );
    await screen.findByRole('group', { name: /Map of/ }, { timeout: 5000 });
    // On a phone the card has room for the news, and who you are stands under "More about"; what is read is what is shown.
    expect(screen.queryByText(/^You are 35/)).toBeNull();
    expect(screen.getByText('Each year, change something or press Play.')).toBeInTheDocument();
    vi.useFakeTimers();
    press('Read aloud');
    const said = sp.queued();
    const at = said.indexOf('Ileana.');
    expect(said[at + 1]).toBe('In this life your mother already needs help every day.');
    expect(said.at(-1)).toBe('Each year, change something or press Play.');
    sp.start(at);
    expect(lit()).toEqual(['Ileana']);
    fireEvent.change(screen.getByRole('combobox', { name: 'Voice', hidden: true }), { target: { value: ONLINE.voiceURI } });
    wait();
    expect(sp.log.queue.every((u) => u.voice === ONLINE)).toBe(true);
    expect(sp.queued().join(' ')).not.toContain('Ileana');
    expect(sp.queued()).toContain('In this life your mother already needs help every day.');
    // On the page the name stays.
    expect(screen.getByText('Ileana', { selector: '.event__who' })).toBeInTheDocument();
  });

  it("reads the reader's own words never with a voice that works online, in a year and in 2040", async () => {
    localStorage.setItem('simulations.voice.life', 'google-uk');
    const sp = installSpeech([DEVICE, ONLINE]);
    const one = await live({ year: 2028, choices: { 2027: 'check' }, notes: { 2027: 'adopt a cat', 2039: 'adopt a cat' } });
    vi.useFakeTimers();
    press('Read aloud');
    expect(sp.log.queue.length).toBeGreaterThan(3);
    expect(sp.log.queue.every((u) => u.voice === ONLINE)).toBe(true);
    expect(sp.queued().join(' ')).not.toMatch(/cat|you wrote|numbers stay/);
    // They stay on the page, and what is lit is what is read.
    expect(screen.getByText('adopt a cat')).toBeInTheDocument();
    for (let i = 1; i < sp.queued().length; i++) {
      sp.start(i);
      expect(lit()).toEqual([sp.queued()[i]]);
    }
    press('Read aloud');
    vi.useRealTimers();
    one.unmount();
    clearSession(ID);
    await live({ year: 2040, stage: 'end', notes: { 2039: 'adopt a cat' } });
    vi.useFakeTimers();
    sp.log.spoken.length = 0;
    press('Read aloud');
    expect(sp.queued()[0]).toBe('2040.');
    expect(sp.queued().join(' ')).not.toContain('cat');
    fireEvent.change(screen.getByRole('combobox', { name: 'Voice', hidden: true }), { target: { value: DEVICE.voiceURI } });
    wait();
    expect(sp.queued()).toContain('In 2039 you wrote: adopt a cat.');
  });

  it('does not start with sentences prepared for another voice, and prepares them again', async () => {
    localStorage.setItem('simulations.voice.life', 'google-uk');
    const sp = installSpeech([DEVICE, ONLINE]);
    await live({ year: 2028, notes: { 2027: 'adopt a cat' } });
    vi.useFakeTimers();
    press('Read aloud');
    // The online voice fails: the device's own takes over, and may read the reader's words.
    act(() => sp.log.queue[0].onerror?.({ error: 'network' }));
    sp.log.spoken.length = 0;
    // The network is back before it has started, and before the page has drawn again.
    act(() => {
      window.dispatchEvent(new Event('online'));
      vi.advanceTimersByTime(0);
    });
    wait();
    expect(sp.log.spoken.length).toBeGreaterThan(0);
    for (const u of sp.log.spoken) if (u.voice !== DEVICE) expect(u.text).not.toMatch(/cat/);
    expect(sp.log.queue.every((u) => u.voice === ONLINE)).toBe(true);
    expect(sp.queued()[0]).toBe('2028.');
  });

  it('turned off, stops at once', async () => {
    const sp = installSpeech();
    await live({ year: 2028 });
    vi.useFakeTimers();
    press('Read aloud');
    sp.start(1);
    press('Read aloud');
    expect(sp.queued()).toEqual([]);
    expect(lit()).toEqual([]);
  });

  it('reads each new year by itself, stopping the old one at once', async () => {
    const sp = installSpeech();
    const { life } = await live({ year: 2028 });
    vi.useFakeTimers();
    press('Read aloud');
    sp.start(1);
    const cancels = sp.log.cancels;
    press('Next year');
    expect(sp.log.cancels).toBeGreaterThan(cancels);
    expect(sp.queued()).toEqual([]);
    expect(lit()).toEqual([]);
    wait();
    expect(sp.queued()).toEqual(['2029.', ...happened(2029, life).flatMap(splitSentences)]);
  });

  it('a look back stops the old year and reads the one looked at', async () => {
    const sp = installSpeech();
    await live({ year: 2030 });
    vi.useFakeTimers();
    press('Read aloud');
    press('Look at 2029');
    expect(sp.queued()).toEqual([]);
    wait();
    expect(sp.queued()[0]).toBe('Looking back. 2029.');
  });

  it('with it off, Play keeps its rhythm', async () => {
    installSpeech();
    await live({ year: 2026 }, quiet());
    vi.useFakeTimers();
    press('Play');
    expect(now()).toBe(2027);
    wait(PLAY_MS);
    expect(now()).toBe(2028);
  });

  it('with it on, Play waits until the year has been read', async () => {
    const sp = installSpeech();
    await live({ year: 2026 }, quiet());
    vi.useFakeTimers();
    press('Read aloud');
    press('Play');
    expect(now()).toBe(2026); // still being read
    wait(PLAY_MS);
    expect(now()).toBe(2026);
    sp.finishAll();
    wait(PLAY_MS);
    expect(now()).toBe(2027);
    wait();
    expect(sp.queued()[0]).toBe('2027.');
    wait(PLAY_MS * 2);
    expect(now()).toBe(2027);
    sp.finishAll();
    wait(PLAY_MS);
    expect(now()).toBe(2028);
  });

  it('turned off while Play waits, Play goes on', async () => {
    installSpeech();
    await live({ year: 2026 }, quiet());
    vi.useFakeTimers();
    press('Read aloud');
    press('Play');
    press('Read aloud');
    wait(PLAY_MS);
    expect(now()).toBe(2027);
  });

  it('Play stops at a turning point, and that year is read', async () => {
    const sp = installSpeech();
    const seed = quiet();
    const first = turn(seed);
    await live({ year: first - 1 }, seed);
    vi.useFakeTimers();
    press('Read aloud');
    sp.finishAll();
    press('Play');
    expect(now()).toBe(first);
    wait();
    expect(sp.queued()[0]).toBe(`${first}.`);
    expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeInTheDocument();
  });

  it('an engine that says nothing does not stop Play for good', async () => {
    const sp = installSpeech();
    await live({ year: 2026 }, quiet());
    vi.useFakeTimers();
    press('Read aloud');
    const letters = sp.queued().join('').length;
    press('Play');
    wait(STALL_MS + letters * STALL_MS_PER_LETTER - 500);
    expect(now()).toBe(2026);
    wait(500);
    wait(PLAY_MS);
    expect(now()).toBe(2027);
  });

  it('gives a slow voice more time with every sign of life', async () => {
    const sp = installSpeech();
    await live({ year: 2028 });
    vi.useFakeTimers();
    press('Read aloud');
    const all = sp.queued().join('').length;
    wait(STALL_MS + all * STALL_MS_PER_LETTER - 100);
    sp.start(1);
    const cancels = sp.log.cancels;
    wait(1000);
    expect(sp.log.cancels).toBe(cancels);
    expect(lit()).toHaveLength(1);
  });

  it('a voice that fails does not stop Play for good', async () => {
    const sp = installSpeech();
    await live({ year: 2026 }, quiet());
    vi.useFakeTimers();
    press('Read aloud');
    act(() => sp.log.queue[0].onerror?.({ error: 'synthesis-failed' }));
    press('Play');
    expect(now()).toBe(2027);
  });

  it('a hidden tab is silent; back again, the unfinished year is read from its start', async () => {
    const sp = installSpeech();
    await live({ year: 2028 });
    vi.useFakeTimers();
    press('Read aloud');
    hide(true);
    expect(sp.queued()).toEqual([]);
    wait(60_000);
    expect(sp.queued()).toEqual([]);
    hide(false);
    wait();
    expect(sp.queued()[0]).toBe('2028.');
  });

  it('stops when the page is left', async () => {
    const sp = installSpeech();
    const { unmount } = await live({ year: 2028 });
    vi.useFakeTimers();
    press('Read aloud');
    unmount();
    expect(sp.queued()).toEqual([]);
  });

  it('stops when the page is closed or reloaded', async () => {
    const sp = installSpeech();
    await live({ year: 2028 });
    vi.useFakeTimers();
    press('Read aloud');
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(sp.queued()).toEqual([]);
  });

  const area = (name: string) => within(screen.getByRole('navigation', { name: 'Your life' })).getByRole('button', { name });
  const meter = () => fireEvent.click(within(screen.getByRole('list', { name: 'What matters to you' })).getByRole('button', { name: /^Money/ }));

  it('goes on in the panel of the year, and pauses under a sheet, an area, the map of the city and the map alone', async () => {
    const sp = installSpeech();
    await live({ year: 2028 });
    vi.useFakeTimers();
    press('Read aloud');
    // The same sentences stand there, so nothing is cut off or begun again.
    const before = sp.queued();
    press('More about 2028');
    wait();
    expect(sp.queued()).toEqual(before);
    expect(button('Read aloud')).toHaveAttribute('aria-pressed', 'true');
    meter();
    expect(sp.queued()).toEqual([]);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
    wait();
    expect(sp.queued()[0]).toBe('2028.');
    // In an area the sentence that is read could not be seen.
    fireEvent.click(area('Home'));
    expect(sp.queued()).toEqual([]);
    press('See the map of Bucharest');
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
    wait();
    expect(sp.queued()).toEqual([]);
    press('Close');
    wait();
    expect(sp.queued()[0]).toBe('2028.');
    press('Map only');
    expect(sp.queued()).toEqual([]);
    press('Back to the game');
    wait();
    expect(sp.queued()[0]).toBe('2028.');
  });

  it('a year read to its end is not read again when a sheet closes', async () => {
    const sp = installSpeech();
    await live({ year: 2028 });
    vi.useFakeTimers();
    press('Read aloud');
    sp.finishAll();
    press('More about 2028');
    meter();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
    wait(1000);
    expect(sp.queued()).toEqual([]);
  });

  it('Start again from a year stops the reading, then reads that year', async () => {
    const sp = installSpeech();
    await live({ year: 2031, looking: 2029 });
    vi.useFakeTimers();
    press('Read aloud');
    press('Start again from 2029');
    expect(sp.queued()).toEqual([]);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Start again from 2029' }));
    wait();
    expect(sp.queued()[0]).toBe('2029.');
  });

  it('goes on to 2040, which has the button too', async () => {
    const sp = installSpeech();
    const { life } = await live({ year: 2039 });
    vi.useFakeTimers();
    press('Read aloud');
    press('Next year');
    wait();
    expect(sp.queued()).toEqual(['2040.', ...happened(2040, life).flatMap(splitSentences)]);
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
    sp.start(1);
    expect(lit()).toEqual([splitSentences(happened(2040, life)[0])[0]]);
    press('Read aloud');
    expect(sp.queued()).toEqual([]);
  });
});

describe('the voices of the game', () => {
  const picker = () => screen.getByRole('combobox', { name: 'Voice' });
  const group = (name: RegExp) => [...picker().querySelectorAll('optgroup')].find((g) => name.test(g.label))!;
  const names = (g: Element) => [...g.querySelectorAll('option')].map((o) => o.textContent);
  const ONLINE_GROUP = /^Works online: the text of your life goes to the browser.s maker$/;

  it('uses a voice on the device, and lists those online apart', async () => {
    const sp = installSpeech([ONLINE, DEVICE, DEVICE_2]);
    await live({ year: 2028 });
    vi.useFakeTimers();
    press('Read aloud');
    expect(sp.log.spoken[0].voice).toBe(DEVICE);
    expect(names(group(/^On this device$/))).toHaveLength(2);
    expect(names(group(ONLINE_GROUP))).toEqual(['Google UK English Female']);
    fireEvent.change(picker(), { target: { value: 'google-uk' } });
    wait();
    expect(sp.log.queue[0].voice).toBe(ONLINE);
    expect(localStorage.getItem('simulations.voice.life')).toBe('google-uk');
    expect(localStorage.getItem('simulations.voice')).toBeNull();
  });

  it('takes over a device voice from Story mode, but not an online one', async () => {
    localStorage.setItem('simulations.voice', 'google-uk');
    const sp = installSpeech([ONLINE, DEVICE, DEVICE_2]);
    const { unmount } = await live({ year: 2028 });
    vi.useFakeTimers();
    press('Read aloud');
    expect(sp.log.spoken[0].voice).toBe(DEVICE);
    unmount();
    vi.useRealTimers();
    localStorage.setItem('simulations.voice', 'samantha');
    await live({ year: 2028 });
    vi.useFakeTimers();
    press('Read aloud');
    expect(sp.log.queue[0].voice).toBe(DEVICE_2);
    expect(picker()).toHaveValue('samantha');
  });

  it('with only online voices, stays off until one is picked, and says why', async () => {
    const sp = installSpeech([ONLINE]);
    await live({ year: 2026 }, quiet());
    vi.useFakeTimers();
    press('Read aloud');
    wait(100);
    expect(sp.log.spoken).toEqual([]);
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText(/all work online/)).toBeInTheDocument();
    expect(announcement()).not.toHaveAttribute('aria-live');
    expect(picker()).toHaveDisplayValue('Choose a voice');
    fireEvent.change(picker(), { target: { value: 'google-uk' } });
    expect(sp.log.queue[0].voice).toBe(ONLINE);
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
    const warnings = screen.getAllByText(/^Works online: the text of your life goes to the browser.s maker\.$/);
    expect(warnings.some((w) => !w.closest('details'))).toBe(true); // in view while that voice reads
  });

  it('with no voice at all, says so, never speaks with the browser\'s default, and leaves Play alone', async () => {
    const sp = installSpeech([]);
    await live({ year: 2026 }, quiet());
    vi.useFakeTimers();
    press('Read aloud');
    wait(100);
    expect(sp.log.spoken).toEqual([]);
    expect(screen.getByText(/No English voice/)).toBeInTheDocument();
    press('Play');
    expect(now()).toBe(2027);
  });

  it('a failed online voice gives way to one on the device', async () => {
    localStorage.setItem('simulations.voice.life', 'google-uk');
    const sp = installSpeech([ONLINE, DEVICE]);
    await live({ year: 2028 });
    vi.useFakeTimers();
    press('Read aloud');
    act(() => sp.log.queue[0].onerror?.({ error: 'network' }));
    wait();
    expect(sp.log.queue[0].voice).toBe(DEVICE);
  });

  it('after a failed online voice, another press tries it again', async () => {
    localStorage.setItem('simulations.voice.life', 'google-uk');
    const sp = installSpeech([ONLINE]);
    await live({ year: 2028 });
    vi.useFakeTimers();
    press('Read aloud');
    act(() => sp.log.queue[0].onerror?.({ error: 'network' }));
    press('Read aloud');
    press('Read aloud');
    expect(sp.queued()[0]).toBe('2028.');
  });

  it('Play pressed while the year is read takes away the line that it stopped there', async () => {
    const seed = quiet();
    const first = turn(seed);
    installSpeech();
    await live({ year: first - 1 }, seed);
    vi.useFakeTimers();
    press('Play');
    expect(screen.getByText(/Play stopped here/)).toBeInTheDocument();
    press('Read aloud');
    press('Play');
    expect(screen.queryByText(/Play stopped here/)).not.toBeInTheDocument();
    expect(now()).toBe(first);
  });

  it('a failed online voice with none on the device stops the reading and frees Play', async () => {
    localStorage.setItem('simulations.voice.life', 'google-uk');
    const sp = installSpeech([ONLINE]);
    await live({ year: 2026 }, quiet());
    vi.useFakeTimers();
    press('Read aloud');
    const tried = sp.log.spoken.length;
    act(() => sp.log.queue[0].onerror?.({ error: 'network' }));
    wait(100);
    expect(sp.log.spoken).toHaveLength(tried);
    expect(screen.getByText(/could not be reached/)).toBeInTheDocument();
    press('Play');
    expect(now()).toBe(2027);
  });
});

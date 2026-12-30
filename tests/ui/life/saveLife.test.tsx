import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSimulation } from '../../../src/data/load';
import { fingerprint, readSaved, rememberNumbers, type Saved } from '../../../src/life/saved';
import { beginLife, clearSession, getSession, keepLife, nextYear, openSaved, updateSession } from '../../../src/life/session';
import { NewLifeSheet } from '../../../src/ui/NewLifeSheet';
import { GoneForGood, NumbersChanged, SaveLife } from '../../../src/ui/life/SaveLife';
import { SimEntry } from '../../../src/ui/SimEntry';
import { person, testContext } from '../../life/testNumbers';
import { liveALife } from '../aLife';
import { makeData } from '../makeData';

vi.mock('../../../src/data/load', () => ({ loadSimulation: vi.fn() }));

const ID = 'mankind-2040';
const KEY = `simulations.life.${ID}`;
const contexts = { 'ai-boom': testContext('ai-boom'), fractured: testContext('fractured'), managed: testContext('managed') };

beforeEach(() => {
  localStorage.clear();
  clearSession(ID);
  rememberNumbers(ID, contexts);
  vi.mocked(loadSimulation).mockImplementation(async () => makeData());
});

/** The line that is read out when saving starts, stops or fails. */
const said = () => document.querySelector<HTMLElement>('[aria-live]')!;
const button = (name: string) => screen.getByRole('button', { name });
const none = (name: string) => expect(screen.queryByRole('button', { name })).toBeNull();
const full = () =>
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
/** A saved life, and no life in memory: as after a reload. */
function leftBehind(year = 2031) {
  liveALife(ID, 'fractured', year);
  if (year === 2040) updateSession(ID, { stage: 'end' });
  updateSession(ID, { choices: { 2027: 'raise' } });
  keepLife(ID);
  clearSession(ID);
}

describe('the save control in the game', () => {
  beforeEach(() => liveALife(ID));

  it('says what is kept before anything is, then saves, and forgets with one press', async () => {
    render(<SaveLife simId={ID} />);
    const save = button('Save this life on this device');
    for (const said of [/answers, including health and family/, /changes and words, names/, /stay in this browser and are sent nowhere/, /Anyone using this browser can open it/]) {
      expect(save).toHaveAccessibleDescription(said);
    }
    expect(said()).toBeEmptyDOMElement();
    expect(localStorage.length).toBe(0);
    await userEvent.click(save);
    expect(said()).toHaveTextContent('Saved on this device');
    expect(readSaved(ID)).toMatchObject({ year: 2031 });
    act(() => nextYear(ID));
    expect(readSaved(ID)).toMatchObject({ year: 2032 });
    const forget = button('Forget the saved life');
    expect(forget).toHaveFocus();
    await userEvent.click(forget);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(localStorage.length).toBe(0);
    expect(said()).toBeEmptyDOMElement();
    expect(button('Save this life on this device')).toHaveFocus();
  });

  it('says that the life is not saved when the browser does not take it', async () => {
    full();
    render(<SaveLife simId={ID} />);
    await userEvent.click(button('Save this life on this device'));
    expect(said()).toHaveTextContent('This life is not saved: the browser did not let the app write it to this device.');
    expect(said()).not.toHaveTextContent('before');
    expect(button('Save this life on this device')).toBeInTheDocument();
  });

  it('says that the older one is still there when a later write fails', async () => {
    render(<SaveLife simId={ID} />);
    await userEvent.click(button('Save this life on this device'));
    full();
    act(() => nextYear(ID));
    expect(said()).toHaveTextContent(/This life is not saved.*What was saved before is still there\./);
  });

  it('says that another tab has changed what was saved, until it is saved again', async () => {
    render(<SaveLife simId={ID} />);
    await userEvent.click(button('Save this life on this device'));
    act(() => {
      localStorage.setItem(KEY, JSON.stringify({ ...(readSaved(ID) as Saved), year: 2035 }));
      window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    });
    const line = 'This life is no longer being saved: the saved life was changed in another tab.';
    expect(said()).toHaveTextContent(line);
    act(() => nextYear(ID));
    expect(said()).toHaveTextContent(line);
    await userEvent.click(button('Save this life on this device'));
    expect(said()).toHaveTextContent(/^Saved on this device$/);
  });

  it('says that saving replaces a life already saved, which can also be forgotten, after a question', async () => {
    keepLife(ID);
    clearSession(ID);
    liveALife(ID, 'managed', 2028);
    render(<SaveLife simId={ID} />);
    expect(screen.getByText('A life is already saved on this device. Saving this one replaces it.')).toBeInTheDocument();
    await userEvent.click(button('Forget the saved life'));
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Forget the saved life?' })).getByRole('button', { name: 'Keep the saved life' }));
    expect(localStorage.length).toBe(1);
    await userEvent.click(button('Forget the saved life'));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Forget the saved life' }));
    expect(localStorage.length).toBe(0);
    none('Forget the saved life');
    await vi.waitFor(() => expect(button('Save this life on this device')).toHaveFocus());
  });
});

describe('a life saved with other numbers', () => {
  const changed = /numbers have changed since this life was saved, so some years may differ/;
  const open = (numbers: string) => {
    liveALife(ID);
    keepLife(ID);
    const saved = { ...(readSaved(ID) as Saved), numbers };
    clearSession(ID);
    openSaved(ID, saved);
    render(<NumbersChanged simId={ID} />);
  };

  it('says so until it goes on', () => {
    open('older');
    expect(screen.getByText(changed)).toBeInTheDocument();
    act(() => nextYear(ID));
    expect(screen.queryByText(changed)).toBeNull();
    expect(readSaved(ID)).toMatchObject({ numbers: fingerprint(contexts.fractured) });
  });

  it('says so again after a reload, when only a name was given', () => {
    open('older');
    act(() => updateSession(ID, { names: { mother: 'Mama' } }));
    const again = readSaved(ID) as Saved;
    act(() => {
      clearSession(ID);
      openSaved(ID, again);
    });
    expect(screen.getByText(changed)).toBeInTheDocument();
    expect(screen.queryByText(/were not kept/)).toBeNull();
  });

  it('says that names of people who came later were not kept', () => {
    liveALife(ID);
    updateSession(ID, { names: { partner2: 'Radu' } });
    keepLife(ID);
    const saved = { ...(readSaved(ID) as Saved), numbers: 'older' };
    clearSession(ID);
    openSaved(ID, saved);
    render(<NumbersChanged simId={ID} />);
    expect(screen.getByText(changed)).toHaveTextContent('The names of people who came into it after 2026 were not kept, because others may have come instead.');
  });

  it('says nothing when they are the same', () => {
    open(fingerprint(contexts.fractured));
    expect(screen.queryByText(changed)).toBeNull();
  });
});

describe('what is said about losing something', () => {
  const sheet = () => render(<NewLifeSheet simId={ID} session={getSession(ID)} onStart={() => {}} onClose={() => {}} />);

  it('a new life, when this one is saved: it stays', () => {
    liveALife(ID);
    keepLife(ID);
    sheet();
    expect(screen.getByRole('dialog')).toHaveTextContent('This life is saved on this device. It stays there, and you can go on with it, until you save another one or forget it.');
    expect(screen.getByRole('dialog')).not.toHaveTextContent(/\blose\b/);
  });

  it('a new life, when another is saved: this one is lost, that one stays', () => {
    leftBehind();
    beginLife(ID, { character: person(), seed: 'n' }, 'managed');
    sheet();
    expect(screen.getByRole('dialog')).toHaveTextContent(/It is not saved anywhere.*The life saved on this device stays there until you save another one or forget it\./);
  });

  it('starting again from a year', () => {
    liveALife(ID);
    const { unmount } = render(<GoneForGood simId={ID} />);
    expect(screen.getByText('It is not saved anywhere, so it cannot be brought back.')).toBeInTheDocument();
    unmount();
    keepLife(ID);
    render(<GoneForGood simId={ID} />);
    expect(screen.getByText('The saved life changes with it, so it cannot be brought back.')).toBeInTheDocument();
  });
});

const entry = () =>
  render(
    <MemoryRouter initialEntries={[`/sim/${ID}`]}>
      <Routes>
        <Route path="/sim/:id" element={<SimEntry />} />
        <Route path="/sim/:id/you" element={<p>The life screen</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe('the entry page with a saved life', () => {
  it('offers to go on, saying only the future and the year', async () => {
    leftBehind();
    entry();
    const go = await screen.findByRole('button', { name: 'Go on with your saved life' });
    expect(go).toHaveAccessibleDescription('You are in 2031, in Fractured title.');
    expect(screen.getByRole('link', { name: 'Live your 2040' })).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/€|health|office|Titan/i);
    await userEvent.click(go);
    expect(screen.getByText('The life screen')).toBeInTheDocument();
    expect(getSession(ID)).toMatchObject({ year: 2031, choices: { 2027: 'raise' } });
  });

  it('says so of a life that reached 2040', async () => {
    leftBehind(2040);
    entry();
    expect(await screen.findByRole('button', { name: 'Go on with your saved life' })).toHaveAccessibleDescription('You reached 2040, in Fractured title.');
  });

  it('forgets only after a question, and leaves the focus on the heading', async () => {
    leftBehind();
    entry();
    await userEvent.click(await screen.findByRole('button', { name: 'Forget the saved life' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Keep the saved life' }));
    expect(localStorage.length).toBe(1);
    await userEvent.click(button('Forget the saved life'));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Forget the saved life' }));
    expect(localStorage.length).toBe(0);
    none('Go on with your saved life');
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });

  it('says when the saved life cannot be read, and offers to forget it', async () => {
    localStorage.setItem(KEY, '{"v":0}');
    entry();
    expect(await screen.findByText('The saved life cannot be read.')).toBeInTheDocument();
    none('Go on with your saved life');
    await userEvent.click(button('Forget the saved life'));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Forget the saved life' }));
    expect(localStorage.length).toBe(0);
  });

  it('follows another tab that forgets it', async () => {
    leftBehind();
    entry();
    await screen.findByRole('button', { name: 'Go on with your saved life' });
    act(() => {
      localStorage.removeItem(KEY);
      window.dispatchEvent(new StorageEvent('storage', { key: KEY, newValue: null }));
    });
    none('Go on with your saved life');
  });

  it('says nothing of it while a life is in memory, or when there is none', async () => {
    entry();
    await screen.findByRole('link', { name: 'Live your 2040' });
    none('Go on with your saved life');
    none('Forget the saved life');
    act(() => {
      liveALife(ID);
      keepLife(ID);
    });
    expect(screen.getByRole('link', { name: 'Back to my life' })).toBeInTheDocument();
    none('Go on with your saved life');
  });
});

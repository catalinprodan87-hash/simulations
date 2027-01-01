/* A turning point on the screen: the card with its answers, Play that stops there, the way on without an answer, and what is told of it later. */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { clearSimulationCache } from '../../../src/data/load';
import type { Year } from '../../../src/data/schema';
import { liveTo } from '../../../src/life/engine';
import { HELP } from '../../../src/life/help';
import { momentOf } from '../../../src/life/moments';
import { beginLife, clearSession, getSession, setAnswer, updateSession, type LifeSession } from '../../../src/life/session';
import type { Ask, Character, Life, YearRecord } from '../../../src/life/types';
import { Events } from '../../../src/ui/life/Events';
import { LifeScreen } from '../../../src/ui/life/LifeScreen';
import { PLAY_MS } from '../../../src/ui/life/YearScreen';
import { TurningPoint } from '../../../src/ui/life/TurningPoint';
import { askLines, askTitle, tellAsk } from '../../../src/ui/life/turningWords';
import { MEMORY } from '../../life/memoryNumbers';
import { person, testContext, testLifeData } from '../../life/testNumbers';
import { serveFiles } from './fromDisk';

vi.mock('../../../src/ui/life/Suggestions', () => ({ Suggestions: () => null, AreaChanges: () => null }));

const ID = 'mankind-2040';
const ctx = testContext('fractured', MEMORY);
const FAMILY: Partial<Character> = { age: 42, partner: true, partnerAge: 43, partnerPay: 1000, children: [10, 13] };

beforeEach(() => {
  clearSession(ID);
  clearSimulationCache();
  serveFiles();
  const files = fetch;
  vi.stubGlobal('fetch', (url: string) => (url.endsWith('/life.json') ? Promise.resolve(new Response(JSON.stringify(testLifeData(MEMORY)), { headers: { 'Content-Type': 'application/json' } })) : files(url)));
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => {
  if (vi.isFakeTimers()) act(() => void vi.runOnlyPendingTimers());
  vi.useRealTimers();
  cleanup();
  vi.unstubAllGlobals();
});

/** The first life in which a year asks what is wanted. */
function find(wanted: (r: YearRecord, all: YearRecord[]) => boolean, over: Partial<Character> = {}): { life: Life; year: Year; record: YearRecord; records: YearRecord[] } {
  for (let k = 0; k < 4000; k++) {
    const life = { character: person({ ...FAMILY, ...over }), seed: `t${k}` };
    const records = liveTo(life, ctx, {}, 2040);
    const record = records.find((r) => wanted(r, records));
    if (record) return { life, year: record.view.year, record, records };
  }
  throw new Error('no such life');
}
const asksFor = (moment: string) => (r: YearRecord) => r.asks?.length === 1 && r.asks[0].moment === moment;

async function live(life: Life, session: Partial<LifeSession>) {
  beginLife(ID, life, 'fractured');
  // As the session keeps it: the answers belong to the life.
  updateSession(ID, { life, ...session });
  render(
    <MemoryRouter initialEntries={[`/sim/${ID}/you`]}>
      <Routes><Route path="/sim/:id/you" element={<LifeScreen />} /></Routes>
    </MemoryRouter>,
  );
  await screen.findByRole('group', { name: /Map of/ }, { timeout: 5000 });
}
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const way = (ask: Ask) => document.querySelector<HTMLElement>(`[data-ask="${ask.key}"]`)!;
const panel = () => screen.queryByTestId('life-sheet');
const year = () => Number(screen.getByRole('heading', { level: 1 }).textContent!.slice(0, 4));

describe('the card', () => {
  it('tells what happened, the question and every answer, none chosen; an answer can be changed and taken back; the focus goes in and back', async () => {
    const { life, year: y, record } = find(asksFor('marksFall'));
    await live(life, { year: y });
    const [ask] = record.asks!;
    expect(way(ask)).toHaveTextContent(`To decide: ${askTitle(ask, record.view.people)}`);
    fireEvent.click(way(ask));
    const card = panel()!;
    await waitFor(() => expect(within(card).getByRole('heading', { level: 2 })).toHaveFocus());
    expect(card).toHaveTextContent(record.events.find((e) => e.moment === 'marksFall')!.text);
    expect(within(card).getByRole('button', { name: /^Why\?/ })).toBeInTheDocument();
    const list = within(within(card).getByRole('list', { name: 'What do you do?' }));
    const answers = momentOf('marksFall').asks!.answers;
    for (const a of answers) expect(list.getByRole('button', { name: a.title })).toHaveAttribute('aria-pressed', 'false');
    expect(list.getAllByRole('button', { name: /^Where does this come from\?/ })).toHaveLength(answers.length);
    expect(card).toHaveTextContent('about €120 a month for a year');

    fireEvent.click(list.getByRole('button', { name: 'Pay for private lessons' }));
    expect(getSession(ID).life!.answers).toEqual({ [y]: { [ask.key]: 'lessons' } });
    expect(list.getByRole('button', { name: 'Pay for private lessons' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(card).getByText(/^You decided: “Pay for private lessons”\./)).toHaveTextContent(`until you go on to ${y + 1}`);
    fireEvent.click(list.getByRole('button', { name: 'Let it be' }));
    expect(getSession(ID).life!.answers).toEqual({ [y]: { [ask.key]: 'letBe' } });
    expect(list.getByRole('button', { name: 'Pay for private lessons' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(list.getByRole('button', { name: 'Let it be' }));
    expect(getSession(ID).life!.answers).toBeUndefined();

    fireEvent.click(list.getByRole('button', { name: 'Talk to the teachers' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(panel()).toBeNull();
    expect(way(ask)).toHaveFocus();
    expect(way(ask)).toHaveTextContent('You decided:');
  });

  it('opens what stands behind an answer', async () => {
    const { life, year: y, record } = find(asksFor('marksFall'));
    await live(life, { year: y });
    fireEvent.click(way(record.asks![0]));
    fireEvent.click(button('Where does this come from? Pay for private lessons'));
    const dialog = screen.getByRole('dialog', { name: 'Where does this come from?' });
    expect(dialog).toHaveTextContent('Trials found a small effect');
    expect(dialog).toHaveTextContent('a month');
  });

  it('shows an answer that is not possible with its reason, and it cannot be pressed', async () => {
    const { life, year: y, record } = find((r) => r.asks?.[0]?.not?.theory !== undefined);
    await live(life, { year: y });
    fireEvent.click(way(record.asks![0]));
    const card = within(panel()!);
    expect(card.queryByRole('button', { name: 'One that leads to university' })).toBeNull();
    expect(panel()).toHaveTextContent(`Not possible: ${record.asks![0].not!.theory}`);
    expect(card.getByRole('button', { name: 'A technical or trade school' })).toBeInTheDocument();
  });

  it('leads from one decision to the other when a year asks two', async () => {
    const { life, year: y, record } = find((r) => r.asks?.length === 2);
    await live(life, { year: y });
    const [one, two] = record.asks!;
    fireEvent.click(way(one));
    fireEvent.click(panel()!.querySelector<HTMLElement>(`[data-ask="${two.key}"]`)!);
    await waitFor(() => expect(within(panel()!).getByRole('heading', { level: 2 })).toHaveFocus());
    expect(within(panel()!).getByRole('heading', { level: 2 })).toHaveTextContent(askTitle(two, record.view.people));
    expect(panel()!.querySelector(`[data-ask="${one.key}"]`)).not.toBeNull();
  });

  it('gives a help line with a number to tap, also where something is only told', async () => {
    const { life, year: y, record } = find(asksFor('usesDrugs'), { children: [15] });
    await live(life, { year: y });
    fireEvent.click(way(record.asks![0]));
    expect(within(panel()!).getByRole('link', { name: /0374 456 444/ })).toHaveAttribute('href', 'tel:0374456444');
    cleanup();
    const low = find((r) => r.events.some((e) => e.moment === 'feelLow'));
    render(<Events record={low.record} />);
    expect(screen.getByRole('link', { name: new RegExp(HELP.mood.number) })).toHaveAttribute('href', 'tel:0374456420');
  });
});

describe('read aloud', () => {
  it.each([['usesDrugs', {}], ['whichSchool', { child1: 'Ana' }]] as const)('%s: each sentence that is read is the one that is lit', (moment, names) => {
    const { record } = find((r) => asksFor(moment)(r) && (moment !== 'whichSchool' || r.asks![0].not !== undefined), { children: [13] });
    const [ask] = record.asks!;
    const lines = askLines(tellAsk(ask, record, ctx), names);
    const bare = (text: string) => text.replace(/\.$/, '');
    lines.forEach((line, i) => {
      const { container, unmount } = render(<TurningPoint simId={ID} ask={ask} record={record} answers={undefined} ctx={ctx} names={names} past={false} onWhere={() => {}} onAsk={() => {}} tools={null} speaking={i} typedAloud />);
      expect([...container.querySelectorAll('.sentence--lit')].map((e) => bare(e.textContent!))).toEqual([bare(line)]);
      unmount();
    });
  });
});

describe('the way on', () => {
  it('says what is still open, is never blocked, and no longer says it once it is decided', async () => {
    const { life, year: y, record } = find(asksFor('marksFall'));
    await live(life, { year: y });
    const open = /^You have not decided about the marks of your child of \d+\.$/;
    expect(screen.getByText(open)).toBeInTheDocument();
    expect(button('Next year')).toHaveAccessibleDescription(open);
    act(() => setAnswer(ID, y, record.asks![0].key, 'talkSchool'));
    expect(screen.queryByText(open)).toBeNull();
    act(() => setAnswer(ID, y, record.asks![0].key));
    fireEvent.click(button('Next year'));
    expect(year()).toBe(y + 1);
  });

  it('by itself stops where a year asks, with the card open', async () => {
    const { life, year: y, record } = find((r, all) => !!r.asks && r.view.year >= 2028 && all.slice(0, r.view.year - 2026).every((x) => !x.events.some((e) => e.turning)) && r.events.every((e) => !e.turning || e.kind === 'moment'));
    await live(life, { year: y - 2 as Year });
    vi.useFakeTimers();
    fireEvent.click(button('Play'));
    act(() => void vi.advanceTimersByTime(PLAY_MS * 4));
    expect(year()).toBe(y);
    expect(screen.getByText('Play stopped here. Press Play to go on.')).toBeInTheDocument();
    expect(way(record.asks![0])).toBeInTheDocument();
  });
});

describe('later', () => {
  it('the next year tells what was decided, looking back shows it and changes nothing, and starting again names it', async () => {
    const { life, year: y, record } = find((r) => asksFor('marksFall')(r) && r.view.year < 2039);
    const [ask] = record.asks!;
    await live({ ...life, answers: { [y]: { [ask.key]: 'lessons' as const } } }, { year: y + 1 as Year });
    const decided = `about ${askTitle(ask, record.view.people).replace(/^T/, 't')}: “Pay for private lessons”`;
    expect(screen.getByText(`In ${y} you decided ${decided}.`)).toBeInTheDocument();
    fireEvent.click(button(`Look at ${y}`));
    fireEvent.click(way(ask));
    expect(within(panel()!).queryByRole('button', { name: 'Let it be' })).toBeNull();
    expect(panel()).toHaveTextContent('You decided this');
    expect(panel()).toHaveTextContent('You are looking back, so nothing can be changed here.');
    fireEvent.click(button(`Start again from ${y}`));
    expect(screen.getByRole('dialog')).toHaveTextContent(`${y}: decided ${decided}`);
  });

  it('the story of 2040 tells the moment and the answer', async () => {
    const { life, year: y, record } = find((r) => asksFor('marksFall')(r) && r.view.year < 2039);
    const [ask] = record.asks!;
    await live({ ...life, answers: { [y]: { [ask.key]: 'lessons' as const } } }, { year: 2040, stage: 'end' });
    const story = screen.getByRole('region', { name: 'Your story' });
    expect(story).toHaveTextContent(record.events.find((e) => e.moment === 'marksFall')!.text);
    expect(story).toHaveTextContent(/You decided about the marks of your child of \d+: “Pay for private lessons”\./);
  });

  it('a life that leaves topics out has nothing of them', () => {
    for (let k = 0; k < 60; k++) {
      const character = person({ ...FAMILY, leaveOut: ['otherPeople', 'lowMood', 'bullying', 'drugs', 'teenParent'] });
      for (const r of liveTo({ character, seed: `o${k}` }, ctx, {}, 2040)) {
        expect(r.view.health.mood).toBeUndefined();
        for (const a of r.asks ?? []) expect(momentOf(a.moment).topic).toBeUndefined();
      }
    }
  });
});

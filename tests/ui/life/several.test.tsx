// More than one change in a year, in the game itself: chosen in any panel, listed beside "Next year", judged one after another, taken back.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { clearSimulationCache } from '../../../src/data/load';
import { chosenIn } from '../../../src/life/choices';
import { liveTo } from '../../../src/life/engine';
import * as lives from '../../../src/life/livesClient';
import { beginLife, clearSession, getSession, updateSession, type LifeSession } from '../../../src/life/session';
import type { ActionId, Character, EachWay, Life, Tally } from '../../../src/life/types';
import { LifeScreen } from '../../../src/ui/life/LifeScreen';
import { person, testContext } from '../../life/testNumbers';
import { serveFiles } from './fromDisk';

const ID = 'mankind-2040';
const ctx = testContext('fractured');
const t = (helped: number, hurt: number): Tally => ({ helped, little: 100 - helped - hurt, hurt });
const each: EachWay = {
  action: 'abroad', lives: 92, middle: { left: [640, 310], owned: [41_000, -2_000] },
  rows: [
    { who: 'you', text: 'You live with a partner in 2040.', with: 34, without: 30, of: 92, refs: [{ number: 'separation.under40' }] },
    { who: 'you', text: 'You have work in 2040.', with: 50, without: 55, of: 80, refs: [{ number: 'jobLoss.base' }] },
    { who: 'child1', text: 'Your child of 9 goes on to study.', with: 40, without: 0, of: 92, refs: [{ number: 'grown.study' }] },
    { who: 'mother', text: 'Your mother is alive in 2040.', with: 60, without: 60, of: 92, refs: [{ number: 'death.woman60to69' }] },
  ],
};

/** What was asked of the 100 lives, and answers of its own kind for each question. */
function fakeClient() {
  const client = {
    suggest: vi.fn(async () => [{ id: 'course', tally: t(58, 17), byMatter: { money: t(40, 20) }, wealth: 0, change: 1 }, { id: 'hobby', tally: t(30, 10), byMatter: { money: t(30, 10) }, wealth: 0, change: 1 }]),
    tryIn: vi.fn(async () => ({ tally: t(3, 61), byMatter: { money: t(3, 61) }, change: -1, wealth: 0 })),
    trySet: vi.fn(async () => ({ tally: t(44, 21), byMatter: { money: t(44, 21) }, change: 1, wealth: 12_000 })),
    eachWay: vi.fn(async () => each),
    andIf: vi.fn(),
    hundred: vi.fn(() => new Promise(() => {})),
    dispose: vi.fn(),
  };
  vi.spyOn(lives, 'createLivesClient').mockReturnValue(client as unknown as lives.LivesClient);
  return client;
}
let client: ReturnType<typeof fakeClient>;

beforeEach(() => {
  clearSession(ID);
  clearSimulationCache();
  serveFiles();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  client = fakeClient();
});
afterEach(() => vi.restoreAllMocks());

async function live(over: Partial<Character> = {}, session: Partial<LifeSession> = {}): Promise<Life> {
  const life = { character: person({ savings: 30_000, ...over }), seed: 'abc' };
  beginLife(ID, life, 'fractured');
  updateSession(ID, { year: 2027, ...session });
  render(
    <MemoryRouter initialEntries={[`/sim/${ID}/you`]}>
      <Routes><Route path="/sim/:id/you" element={<LifeScreen />} /></Routes>
    </MemoryRouter>,
  );
  await screen.findByRole('group', { name: /Map of/ }, { timeout: 5000 });
  return life;
}
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const area = (name: string) => within(screen.getByRole('navigation', { name: 'Your life' })).getByRole('button', { name: new RegExp(`^${name}(,|$)`) });
const card = (id: ActionId) => document.querySelector<HTMLElement>(`[data-change="${id}"]`)!;
const words = (el: Element) => el.textContent!.replace(/\s+/g, ' ');
const chosen = (year = 2027) => chosenIn(getSession(ID).choices, year as 2027);
const list = () => screen.getByRole('region', { name: 'Your changes in 2027' });
const openList = () => press(/^\d changes? in 2027/);

/** Chooses a change in its area. */
async function choose(areaName: string, id: ActionId) {
  if (area(areaName).getAttribute('aria-expanded') !== 'true') fireEvent.click(area(areaName));
  if (!card(id).querySelector('.change__choose')) fireEvent.click(card(id).querySelector('.change__open')!);
  fireEvent.click(await within(card(id)).findByRole('button', { name: /^Choose: / }));
}

describe('choosing', () => {
  it('one change takes as many taps as ever, and the next one is added to it', async () => {
    await live();
    expect(screen.queryByRole('button', { name: /changes? in 2027/ })).toBeNull();
    await choose('You', 'hobby');
    expect(getSession(ID).choices).toEqual({ 2027: 'hobby' });
    expect(button('1 change in 2027')).toHaveTextContent('1 change');
    await choose('Work', 'course');
    expect(chosen()).toEqual(['hobby', 'course']);
    expect(button('2 changes in 2027')).toBeInTheDocument();
    expect(area('You')).toHaveAccessibleName('You, change chosen: Take a hobby course');
    expect(area('Work')).toHaveAccessibleName('Work, change chosen: Take an evening course in digital skills');
    await choose('You', 'check');
    expect(area('You')).toHaveAccessibleName('You, changes chosen: Take a hobby course and Get a full health check');
  });

  it('a chosen card says so and is taken back where it stands; the others stay', async () => {
    await live({}, { choices: { 2027: ['hobby', 'course'] } });
    fireEvent.click(area('You'));
    expect(card('hobby')).toHaveAttribute('data-chosen', 'true');
    expect(words(card('hobby'))).toContain('Starts next year');
    fireEvent.click(card('hobby').querySelector('.change__open')!);
    const back = within(card('hobby')).getByRole('button', { name: 'Chosen: Take a hobby course' });
    expect(back).toHaveAttribute('aria-pressed', 'true');
    expect(words(card('hobby'))).toContain('Press again to take it back.');
    fireEvent.click(back);
    expect(getSession(ID).choices).toEqual({ 2027: 'course' });
    // The card stays open under the finger.
    expect(within(card('hobby')).getByRole('button', { name: 'Choose: Take a hobby course' })).toBeInTheDocument();
    expect(screen.getAllByRole('status').map(words)).toContain('Take a hobby course: taken back.');
  });

  it('"Change nothing" takes all of them back', async () => {
    await live({}, { choices: { 2026: 'save', 2027: ['hobby', 'course'] } });
    press(/^More about 2027$/);
    press('Choose: Change nothing');
    expect(getSession(ID).choices).toEqual({ 2026: 'save' });
  });

  it('every other change is counted beside what is chosen, and its card says so', async () => {
    await live();
    await choose('Work', 'course');
    await choose('You', 'hobby');
    // The result it had was for it alone in the year.
    await waitFor(() => expect(client.tryIn).toHaveBeenCalled());
    const asked = client.tryIn.mock.calls as unknown as Parameters<lives.LivesClient['tryIn']>[];
    expect(asked.filter((c) => c[4] === 'hobby').every((c) => chosenIn(c[2], 2027)[0] === 'course')).toBe(true);
    expect(words(card('hobby'))).toContain('Counted beside “Take an evening course in digital skills”.');
  });

  it('the suggestions stay in their place when one is chosen, and are asked again beside it', async () => {
    await live();
    press(/^More about 2027$/);
    await screen.findByRole('heading', { name: 'Take a hobby course' });
    const order = () => [...document.querySelectorAll('.changes__place [data-change]')].map((e) => e.getAttribute('data-change'));
    expect(order()).toEqual(['course', 'hobby']);
    client.suggest.mockResolvedValue([{ id: 'check', tally: t(20, 5), byMatter: { money: t(20, 5) }, wealth: 0, change: 1 }]);
    const choice = button(/^Choose: Take a hobby course/);
    choice.focus();
    fireEvent.click(choice);
    // Nothing moves while the 100 lives are counted again, and no old result stands for a new one.
    expect(order()).toEqual(['course', 'hobby']);
    expect(words(card('hobby'))).toContain('30 closer');
    expect(words(card('course'))).not.toContain('58 closer');
    await waitFor(() => expect(order()).toEqual(['hobby', 'check']), { timeout: 3000 });
    expect(button(/^Chosen: Take a hobby course/)).toHaveFocus();
  });

  it('what does not go together names the other change, and can take its place with one tap', async () => {
    await live();
    await choose('Home', 'move-obor');
    expect(words(card('move-rahova'))).toContain('Not possible this year: In the same year you chose to move to Obor.');
    fireEvent.click(within(card('move-rahova')).getByRole('button', { name: 'Choose this instead of “Move to Obor”: Move to Rahova' }));
    expect(getSession(ID).choices).toEqual({ 2027: 'move-rahova' });
    // One that would not be possible either way has no such button.
    expect(within(card('sell')).queryByRole('button', { name: /instead/ })).toBeNull();
  });

  it('with the same reason for every move, the other change can be taken back there', async () => {
    await live();
    await choose('Home', 'abroad');
    press('Take back “Move to western Europe”');
    expect(chosen()).toEqual([]);
  });
});

describe('the list beside "Next year"', () => {
  it('holds the changes in their order, what each costs, what is left and the way back', async () => {
    await live({}, { choices: { 2027: ['hobby', 'course'] } });
    const opener = button('2 changes in 2027');
    opener.focus();
    fireEvent.click(opener);
    expect(opener).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('heading', { level: 2, name: 'Your changes in 2027' })).toHaveFocus();
    const items = within(within(list()).getByRole('list', { name: 'In this order' })).getAllByRole('listitem').map(words);
    expect(items[0]).toMatch(/Take a hobby course.*Costs: €450 and 3 free hours a week/);
    expect(items[1]).toMatch(/Take an evening course.*Costs: €900, 6 hours a week for a year/);
    expect(words(list())).toMatch(/Left for more changes this year: about €[\d,]+ and \d+ free hours a week\./);
    press('Take back: Take a hobby course');
    expect(chosen()).toEqual(['course']);
    expect(screen.getByRole('heading', { level: 2, name: 'Your changes in 2027' })).toHaveFocus();
    press('Take back: Take an evening course in digital skills');
    expect(words(list())).toContain('Nothing is chosen for 2027.');
    expect(screen.queryByRole('button', { name: /changes? in 2027/ })).toBeNull();
  });

  it('opens again on a second press, and Escape gives the focus back', async () => {
    await live({}, { choices: { 2027: 'hobby' } });
    button('1 change in 2027').focus();
    openList();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByTestId('life-sheet')).toBeNull();
    expect(button('1 change in 2027')).toHaveFocus();
    openList();
    openList();
    expect(screen.queryByTestId('life-sheet')).toBeNull();
  });

  it('says at once when taking one back makes a later one impossible, on the list and on the button', async () => {
    // The flat is sold first, and the money of the sale pays for the move abroad.
    await live({ home: 'own', savings: 0, pay: 600 }, { choices: { 2027: ['sell', 'abroad'] } });
    openList();
    const before = words(list());
    if (/Not possible/.test(before)) throw new Error(`this pair should go together: ${before}`);
    press('Take back: Sell your flat and rent');
    expect(words(list())).toMatch(/Move to western Europe.*Not possible as things stand: .+Next year it would change nothing\./);
    expect(screen.getAllByRole('status').map(words).join(' ')).toMatch(/Move to western Europe is not possible any more: /);
    expect(button(/^1 change in 2027, 1 not possible$/)).toBeInTheDocument();
    // Its card says the same, and it can still be taken back there.
    fireEvent.click(area('Home'));
    expect(words(card('abroad'))).toContain('Chosen, but not possible as things stand');
    fireEvent.click(card('abroad').querySelector('.change__open')!);
    expect(words(card('abroad'))).toMatch(/Not possible as things stand: It costs .+ Next year it would change nothing\./);
    fireEvent.click(within(card('abroad')).getByRole('button', { name: /^Chosen: / }));
    expect(chosen()).toEqual([]);
  });

  it('tries all of them together, and only where there is more than one', async () => {
    await live({}, { choices: { 2027: 'hobby' } });
    openList();
    expect(client.trySet).not.toHaveBeenCalled();
    act(() => updateSession(ID, { choices: { 2027: ['hobby', 'course'] } }));
    expect(within(list()).getByRole('heading', { name: '100 lives like yours with these 2 changes together' })).toBeInTheDocument();
    await waitFor(() => expect(words(list())).toContain('44 closer35 same21 further'));
    expect(words(list())).toContain('On average about €12,000 more by 2040 in savings and home together, after loans.');
    expect(client.trySet).toHaveBeenCalledTimes(1);
  });

  it('is gone with its year', async () => {
    await live({}, { choices: { 2027: ['hobby', 'course'] } });
    openList();
    press('Next year');
    expect(screen.queryByTestId('life-sheet')).toBeNull();
    expect(screen.queryByRole('button', { name: /changes? in \d{4}/ })).toBeNull();
    press('Look at 2027');
    expect(screen.queryByRole('button', { name: /changes? in \d{4}/ })).toBeNull();
  });
});

describe('a year tells every change', () => {
  const both = { 2027: ['sell', 'check', 'hobby'] } as const;
  /** Each with what became of it, as the engine has it. */
  const became = (life: Life) => {
    const { action, also = [] } = liveTo(life, ctx, both, 2028).at(-1)!;
    const said = { worked: { sell: 'Done', check: 'Done', hobby: 'It worked' }, failed: { hobby: 'It did not work' }, notPossible: { sell: 'Not possible' } } as Record<string, Record<string, string>>;
    return [action!, ...also].map((d) => said[d.result][d.id]);
  };

  it('on the card of the year after, and when looking back', async () => {
    const life = await live({}, { year: 2028, choices: both });
    const [a, b, c] = became(life);
    expect(words(document.querySelector('.events__did')!)).toBe(`Your changes in 2027: Sell your flat and rent. ${a}. Get a full health check. ${b}. Take a hobby course. ${c}.`);
    press('Look at 2027');
    press(/^More about 2027$/);
    expect(words(screen.getByRole('region', { name: 'What you changed in 2027' }))).toContain(`Sell your flat and rent. ${a}. Get a full health check. ${b}. Take a hobby course. ${c}.`);
  });

  it('in the story of 2040, and what the other futures did not allow', async () => {
    const life = { character: person({ savings: 30_000 }), seed: 'abc' };
    beginLife(ID, life, 'fractured');
    updateSession(ID, { year: 2040, stage: 'end', choices: both });
    render(
      <MemoryRouter initialEntries={[`/sim/${ID}/you`]}>
        <Routes><Route path="/sim/:id/you" element={<LifeScreen />} /></Routes>
      </MemoryRouter>,
    );
    const story = await screen.findByRole('region', { name: 'Your story' }, { timeout: 5000 });
    const [a, b, c] = became(life);
    expect(words(story)).toContain(`You chose: Sell your flat and rent. ${a}. Get a full health check. ${b}. Take a hobby course. ${c}.`);
    expect(screen.getByText('In 2027 “Sell your flat and rent” was not possible in any of the three futures, so it changed nothing there.')).toBeInTheDocument();
  });

  it('on the map of the city, where a move is the second change', async () => {
    await live({}, { choices: { 2027: ['hobby', 'move-obor'] } });
    fireEvent.click(area('Home'));
    press('See the map of Bucharest');
    const city = await screen.findByRole('dialog', { name: 'Bucharest in 2027' });
    fireEvent.click(await within(city).findByRole('button', { name: /^Obor/ }));
    expect(within(city).getByText('You chose to move to Obor.')).toBeInTheDocument();
  });
});

describe('100 lives each way', () => {
  it('is offered on the card of a large decision only', async () => {
    await live();
    fireEvent.click(area('You'));
    fireEvent.click(card('hobby').querySelector('.change__open')!);
    expect(within(card('hobby')).queryByRole('button', { name: /each way/ })).toBeNull();
    fireEvent.click(area('Home'));
    fireEvent.click(card('abroad').querySelector('.change__open')!);
    expect(client.eachWay).not.toHaveBeenCalled();
    const opener = within(card('abroad')).getByRole('button', { name: 'See 100 lives each way: Move to western Europe' });
    opener.focus();
    fireEvent.click(opener);
    expect(client.eachWay).toHaveBeenCalledTimes(1);
    const sheet = screen.getByRole('dialog', { name: '100 lives each way' });
    expect(words(sheet)).toContain('Living 100 lives both ways…');
    await within(sheet).findByRole('heading', { name: 'You' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(opener).toHaveFocus();
    // Nothing was chosen by looking.
    expect(chosen()).toEqual([]);
  });

  it('counts person by person, both sides in the same words and order, with a source for each', async () => {
    await live({ children: [9], parents: { mother: 66 } }, { choices: { 2027: 'hobby' }, names: { child1: 'Ana' } });
    fireEvent.click(area('Home'));
    fireEvent.click(card('abroad').querySelector('.change__open')!);
    press('See 100 lives each way: Move to western Europe');
    const sheet = screen.getByRole('dialog', { name: '100 lives each way' });
    await within(sheet).findByRole('heading', { name: 'You' });
    const all = words(sheet);
    expect(all).toContain('Move to western Europe in 2027');
    expect(all).toContain('What else you chose for 2027 is made both ways.');
    expect(all).toContain('92 of the 100 lives reach 2040 both ways. Only these are counted.');
    expect(within(sheet).getAllByRole('heading', { level: 4 }).map(words)).toEqual(['You', 'Ana', 'Your mother', 'Money in 2040']);
    const rows = [...sheet.querySelectorAll('.each__row')].map(words);
    expect(rows[0]).toMatch(/^You live with a partner in 2040\.With it34 of 92 livesWithout it30 of 92 livesWhere does this come from\?/);
    expect(rows[1]).toContain('With it50 of 80 livesWithout it55 of 80 lives');
    expect(rows[2]).toContain('With it40 of 92 livesWithout itnone of 92 lives');
    // Money of the middle life, a debt in words.
    expect(all).toMatch(/Left each monthWith it€640Without it€310/);
    expect(all).toMatch(/Savings and home together, after loansWith it€41,000Without it€2,000 owed/);
    expect(all).toContain('This is a count of what happened in these lives, not advice.');
    expect(all).not.toMatch(/\b(better|worse|should|recommend)\b/i);
    // Both bars look the same; only their length differs.
    const bars = [...sheet.querySelectorAll<HTMLElement>('.each__row')][0].querySelectorAll<HTMLElement>('.each__bar i');
    expect([...bars].map((b) => b.className)).toEqual(['', '']);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Where does this come from? You live with a partner in 2040.' }));
    expect(screen.getByRole('dialog', { name: 'Where does this come from?' })).toHaveTextContent('You live with a partner in 2040.');
  });

  it('says when it could not be counted, and asks again', async () => {
    client.eachWay.mockRejectedValueOnce(new Error('x'));
    await live();
    fireEvent.click(area('Home'));
    fireEvent.click(card('abroad').querySelector('.change__open')!);
    press('See 100 lives each way: Move to western Europe');
    const sheet = screen.getByRole('dialog', { name: '100 lives each way' });
    fireEvent.click(await within(sheet).findByRole('button', { name: 'Try again' }));
    await within(sheet).findByRole('heading', { name: 'You' });
  });
});

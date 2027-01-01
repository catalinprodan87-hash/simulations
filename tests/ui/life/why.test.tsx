// "Why?" and "Your chances this year" on the screen: the dialog, its steps, and what is told beforehand and what is not.
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { liveTo } from '../../../src/life/engine';
import * as engine from '../../../src/life/engine';
import type { Life, LifeEvent, Why, YearRecord } from '../../../src/life/types';
import { AREAS } from '../../../src/life/areas';
import { Chances } from '../../../src/ui/life/Chances';
import { Events, happenedLines } from '../../../src/ui/life/Events';
import { LastYear } from '../../../src/ui/life/LastYear';
import { WhyOfYear } from '../../../src/ui/life/Why';
import { lifePath, seenFrom } from '../../../src/life/worlds';
import { drawnContext, person } from '../../life/testNumbers';
import { realContext } from './realNumbers';

const ctx = realContext('fractured');
const ref = (number: 'jobLoss.base' | 'odds.separate.closeness.tense' | 'jobLoss.unemploymentPass') => ({ number });
const WHY: Why = {
  usual: 1, who: 'couples whose average age is under 40', refs: [ref('jobLoss.base')], chance: 2.4 * 1.2 * 0.8 * 1.001,
  steps: [
    { what: 'unemployment this year', times: 1.2, refs: [ref('jobLoss.unemploymentPass')], from: 'world' },
    { what: 'often argue', times: 2.4, refs: [ref('odds.separate.closeness.tense')], from: 'you' },
    { what: 'a course', times: 0.8, refs: [], from: 'choice' },
    { what: 'sleep six hours or more', times: 1.001, refs: [], from: 'you' },
  ],
};
const event = (kind: LifeEvent['kind'], text: string, why?: Why, who?: LifeEvent['who']): LifeEvent => ({ kind, text, turning: true, refs: [ref('jobLoss.base')], ...(why ? { why } : {}), ...(who ? { who } : {}) });
const SEPARATE = event('separated', 'You and your partner separate.', WHY);
const DIES = event('parentDied', 'Your mother dies.', { ...WHY, who: 'women of 80 to 89' }, ['mother']);
const [today] = liveTo({ character: person(), seed: 'x' }, ctx, {}, 2026);
const record = (...events: LifeEvent[]): YearRecord => ({ view: { ...today.view, year: 2031 }, events });
const where = vi.fn();
beforeEach(() => where.mockReset());

const dialog = () => screen.getByRole('dialog');
const text = (el: Element) => el.textContent!.replace(/\s+/g, ' ');

describe('"Why?"', () => {
  it('stands on what luck decided and on nothing else, and gives the focus back', async () => {
    render(<Events record={record(SEPARATE, event('rentJump', 'Your rent goes up.'))} onWhere={where} />);
    const why = screen.getByRole('button', { name: /^Why\?/ });
    expect(why).toHaveAccessibleName('Why? You and your partner separate.');
    await userEvent.click(why);
    expect(within(dialog()).getByText('Usually about 10 in 1,000 couples whose average age is under 40 in a year.')).toBeInTheDocument();
    expect(within(dialog()).getByText('For couples like you in 2031: about 23 in 1,000.')).toBeInTheDocument();
    expect(within(dialog()).getByText(/^Luck decided: /)).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(why).toHaveFocus();
  });

  it('each step is a sentence under who or what it comes from, and leads to its numbers; one that rounds to 1 is left out', async () => {
    render(<Events record={record(SEPARATE)} onWhere={where} />);
    await userEvent.click(screen.getByRole('button', { name: /^Why\?/ }));
    expect(within(dialog()).getAllByRole('heading', { level: 5 }).map((h) => h.textContent)).toEqual(['What you told', 'The year 2031', 'What you chose']);
    expect(within(dialog()).getAllByRole('listitem').map((l) => text(l))).toEqual([
      'Often argue. More likely: 2.4 times. Where does this come from?',
      'Unemployment this year. More likely: 1.2 times. Where does this come from?',
      'A course. Less likely: 0.8 times. Where does this come from?',
    ]);
    // The same length for the same ratio, on the side of the words.
    const ways = [...dialog().querySelectorAll('[data-way]')].map((i) => i.getAttribute('data-way'));
    expect(ways).toEqual(['up', 'up', 'down']);
    await userEvent.click(within(dialog()).getByRole('button', { name: /^Often argue/ }));
    expect(where).toHaveBeenLastCalledWith({ title: 'The chance of separating. Often argue', refs: [ref('odds.separate.closeness.tense')], lines: ['More likely: 2.4 times.', expect.stringMatching(/compare one group of people with another/)] });
    await userEvent.click(within(dialog()).getByRole('button', { name: /The usual chance$/ }));
    expect(where).toHaveBeenLastCalledWith({ title: 'Usually about 10 in 1,000 couples whose average age is under 40 in a year.', refs: WHY.refs });
  });

  it('of many steps shows the five largest first and the rest behind "Show all"; the product is still of all of them', async () => {
    const times = [1.1, 3, 0.9, 0.25, 1.5, 1.2, 0.5, 1.004];
    const many: Why = { ...WHY, chance: times.reduce((p, t) => p * t, 1), steps: times.map((t, i) => ({ what: `step ${i}`, times: t, refs: [], from: 'you' as const })) };
    render(<Events record={record(event('separated', 'You and your partner separate.', many))} onWhere={where} />);
    await userEvent.click(screen.getByRole('button', { name: /^Why\?/ }));
    const shown = () => within(dialog()).getAllByRole('button').filter((b) => b.className === 'whysheet__step' && !b.closest('details:not([open])'));
    // Largest first: 0.25, 3, 0.5, 1.5, 1.2.
    expect(shown().map((b) => /^Step (\d)/.exec(b.textContent!)![1])).toEqual(['3', '1', '6', '4', '5']);
    expect(within(dialog()).getByText(/^All 7 together: /)).toBeInTheDocument();
    await userEvent.click(within(dialog()).getByText(/^Show all 7/));
    expect(shown()).toHaveLength(7);
    expect(within(dialog()).getByText(/^All 7 together: /)).toBeInTheDocument();
  });

  it('on the card: one button for the year, each thing under its own sentence, and nothing about a death', async () => {
    const { rerender } = render(<WhyOfYear record={record(SEPARATE, event('ill', 'You become ill.', WHY), DIES)} onWhere={where} />);
    await userEvent.click(screen.getByRole('button', { name: 'Why? What luck decided in 2031' }));
    expect([...dialog().querySelectorAll('summary')].map((s) => s.textContent)).toEqual(['You and your partner separate.', 'You become ill.']);
    await userEvent.keyboard('{Escape}');
    rerender(<WhyOfYear record={record(DIES)} onWhere={where} />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('beside a death it asks how likely it was, and says that no choice changed it', async () => {
    render(<Events record={record(DIES)} onWhere={where} />);
    expect(screen.queryByRole('button', { name: /^Why/ })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'How likely was this? Your mother dies.' }));
    expect(within(dialog()).getByText('For people like your mother in 2031: about 23 in 1,000.')).toBeInTheDocument();
    expect(within(dialog()).getByText('When someone dies is chance. Nothing you chose in this life changed it.')).toBeInTheDocument();
    expect(text(dialog())).not.toMatch(/Luck/);
  });

  it('is not read aloud', () => {
    expect(happenedLines({ record: record(SEPARATE) })).toEqual(['You and your partner separate.']);
  });
});

describe('no choice moves a death in the game, as the dialog says', () => {
  it('over many lives', async () => {
    const { anyone, choicesOf } = await import('../../life/anyone');
    let deaths = 0;
    for (let k = 0; k < 150; k++) {
      const life: Life = { character: anyone(`d${k}`), seed: `d${k}` };
      for (const r of liveTo(life, ctx, choicesOf(life, ctx), 2040)) {
        for (const e of r.events) {
          if (e.kind !== 'parentDied' && e.kind !== 'partnerDied') continue;
          deaths++;
          expect(e.why!.steps.filter((s) => s.from === 'choice'), `${k} ${e.text}`).toEqual([]);
        }
      }
    }
    expect(deaths).toBeGreaterThan(30);
  });
});

describe('"Your chances this year"', () => {
  const life: Life = { character: person({ partner: true, partnerPay: 1100, partnerAge: 36, ill: false, start: { closeness: 'tense', contract: 'temporary', smoking: 'daily' } }), seed: 'x' };
  const show = (area: (typeof AREAS)[number], who = life, year = 2026) => render(<Chances area={area} life={who} ctx={ctx} choices={{}} year={year} onWhere={where} />);

  it('stand in the area they belong to, folded, with their names outside', async () => {
    const names: Record<string, string> = {};
    for (const area of AREAS) {
      const { container, unmount } = show(area);
      const fold = container.querySelector('details');
      if (fold) {
        expect(fold.open).toBe(false);
        names[area] = text(fold.querySelector('summary')!);
        expect(names[area]).not.toMatch(/\d/);
      }
      unmount();
    }
    expect(names).toEqual({
      work: 'Your chances this year Losing your job · Your partner losing their job', family: 'Your chances this year Separating', you: 'Your chances this year A long-lasting illness',
    });
  });

  it('tell a group and its usual rate, and the same steps on tap', async () => {
    show('family');
    await userEvent.click(screen.getByText('Your chances this year'));
    expect(screen.getByText(/^For couples like you in the year ahead: about \d+ (of|in) 1?,?\d+\.$/)).toBeVisible();
    expect(screen.getByText(/^Usually about \d+ (of|in) [\d,]+ couples whose average age is under 40 in a year\.$/)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Why? Separating' }));
    expect(within(dialog()).getByRole('button', { name: /^Often argue ?\. ?More likely: / })).toBeInTheDocument();
    expect(within(dialog()).getByText(/^Luck decides: /)).toBeInTheDocument();
  });

  it('are not worked out again when the screen draws itself again', () => {
    const odds = vi.spyOn(engine, 'oddsNow');
    const choices = {};
    const of = { area: 'work' as const, life, ctx, choices, year: 2026, onWhere: where };
    const { rerender } = render(<Chances {...of} />);
    const calls = odds.mock.calls.length;
    rerender(<Chances {...of} onWhere={vi.fn()} />);
    expect(odds.mock.calls.length).toBe(calls);
    odds.mockRestore();
  });

  it('say the same as the meter of work, also in a drawn world, where the screen only knows the years up to now', () => {
    const drawn = drawnContext();
    let seen = 0;
    for (const seed of ['a', 'b', 'c', 'd']) {
      const who = { ...life, seed };
      for (const { view } of liveTo(who, drawn, {}, 2039)) {
        const now = { ...drawn, world: seenFrom(drawn, lifePath(who, drawn)!, view.year - 2026) };
        const own = engine.oddsNow(who, now, {}, view.year).find((o) => o.id === 'loseJob' || o.id === 'findJob');
        if (!own) continue;
        expect(own.why.chance, `${seed} ${view.year}`).toBeCloseTo(own.id === 'loseJob' ? view.work.lossRisk! : view.work.chance!, 9);
        seen++;
      }
    }
    expect(seen).toBeGreaterThan(30);
  });

  it('there are none in 2040, and dying is never among them', () => {
    const { container } = show('you', life, 2040);
    expect(container).toBeEmptyDOMElement();
    for (const area of AREAS) expect(show(area, { ...life, character: { ...life.character, age: 88, work: 'retired', partnerAge: 90 } }).container.textContent).not.toMatch(/dying|die/i);
  });
});

it('what family gave stands with where the money came from, and is explained', () => {
  const flow = { income: 9000, costs: 10_000, oneOff: 0, paidBack: 0, saved: 0, extras: 0, fromSavings: 200, borrowed: 0, without: 0, fromFamily: 800 };
  const { rerender } = render(<LastYear flow={flow} year={2031} />);
  const table = text(screen.getByRole('table'));
  expect(table).toMatch(/Where it came from.*Given by family or friends€800.*Where it went/);
  expect(screen.getByText(/You said family or friends could help in a bad year.*You do not owe it back\.$/)).toBeInTheDocument();
  rerender(<LastYear flow={{ ...flow, income: 9800, fromFamily: undefined }} year={2031} />);
  expect(screen.queryByText(/family or friends/)).toBeNull();
});

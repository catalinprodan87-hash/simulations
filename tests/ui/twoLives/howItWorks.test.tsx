import fs from 'node:fs';
import path from 'node:path';
import { cleanup, screen, within } from '@testing-library/react';
import { vi } from 'vitest';
import { LifeFileSchema, type TwoLivesData } from '../../../src/twoLives/schema';
import { goTo, openGame, playTo, press } from './game';

const root = path.join(__dirname, '../../..');
const read = (file: string) => JSON.parse(fs.readFileSync(path.join(root, 'public/simulations/two-lives', file), 'utf8'));
const real: TwoLivesData = { ...LifeFileSchema.parse(read('life.json')), sources: read('sources.json'), assumptions: read('assumptions.json') };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.location.hash = '';
});

describe('How this works, with the real data', () => {
  it('says what is invented and that nothing here is a forecast', async () => {
    await openGame(real, '/about');
    expect(document.title).toBe('How this works – Two lives');
    expect(screen.getByText(/The village is invented\./)).toBeInTheDocument();
    expect(screen.getByText(/No line is a forecast of your life\./)).toBeInTheDocument();
  });

  it('does not present what we invented or assumed as found by a study', async () => {
    await openGame(real, '/about');
    expect(screen.getByText(/because we invented it with closer neighbours/)).toBeInTheDocument();
    expect(screen.getByText(/How far a good and a bad outcome lie apart, and most of the chances, are assumed/)).toBeInTheDocument();
    expect(screen.queryByText(/size of every effect/)).toBeNull();
    // and it is so
    const chances = real.moments.flatMap((m) => m.options.flatMap((o) => [o.village, o.bucharest])).map((cell) => cell.outcomes.some((o) => o.assumptions.includes('a-spread')));
    expect(chances.filter(Boolean).length).toBeGreaterThan(chances.length / 2);
  });

  it('lists every source as a link and every assumption with its reasoning', async () => {
    await openGame(real, '/about');
    const sources = within(screen.getByRole('region', { name: 'What is sourced' }));
    const links = new Map(sources.getAllByRole('link').map((l) => [l.textContent, l.getAttribute('href')]));
    expect([...links]).toEqual(real.sources.map((s) => [`${s.title} (opens in a new tab)`, s.url]));
    const assumed = within(screen.getByRole('region', { name: 'What is assumed' }));
    for (const a of real.assumptions) {
      expect(assumed.getByText(a.text)).toBeInTheDocument();
      expect(assumed.getByText(a.reasoning)).toBeInTheDocument();
    }
  });

  it('shows how the places compare with equal income and as measured, as the evidence report has them', async () => {
    await openGame(real, '/about');
    const report = fs.readFileSync(path.join(root, 'docs/two-lives/report.md'), 'utf8');
    const averages = (start: string) => report.split('\n').find((l) => l.startsWith(`| ${start} |`))!.split('|').slice(-3, -1).map((c) => c.trim());
    const rows = within(screen.getByRole('table', { name: /average level/i })).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getAllByRole('cell').map((c) => c.textContent))).toEqual([averages('As in the game'), averages('Without closer neighbours in the village'), averages('As measured, without equal income')]);
  });

  it('opens every moment with all its outcomes, their chances, notes and sources', async () => {
    await openGame(real, '/about');
    const list = screen.getByRole('region', { name: 'Every outcome' });
    const boxes = [...list.querySelectorAll('details')];
    expect(boxes).toHaveLength(real.moments.length + 1); // and where both lives start
    real.moments.forEach((m, i) => {
      const text = boxes[i + 1].textContent!;
      for (const option of m.options)
        for (const cell of [option.village, option.bucharest]) {
          expect(text).toContain(cell.note);
          for (const o of cell.outcomes) {
            expect(text).toContain(o.text);
            expect(text).toContain(`${o.chance}%`);
            for (const id of o.sources) expect(text).toContain(real.sources.find((s) => s.id === id)!.title);
            for (const id of o.assumptions) expect(text).toContain(real.assumptions.find((a) => a.id === id)!.text);
          }
        }
    });
  });

  it('names no id of the data', async () => {
    await openGame(real, '/about');
    const text = screen.getByRole('main').textContent!;
    for (const { id } of [...real.sources, ...real.assumptions]) expect(text).not.toContain(id);
  });
});

it('the way back leads to the outcome you left', async () => {
  await openGame();
  playTo('sad');
  press('sad answer 1');
  goTo('#/sim/two-lives/about');
  expect(await screen.findByRole('link', { name: 'Back to your two lives' })).toHaveAttribute('href', '#/sim/two-lives');
});

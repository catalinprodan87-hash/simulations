// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { lifeAverage, lifeLine, playLife, type Answer } from '../../src/twoLives/life';
import { LifeFileSchema, PLACES } from '../../src/twoLives/schema';

const file = LifeFileSchema.parse(JSON.parse(fs.readFileSync(path.join(__dirname, '../../public/simulations/two-lives/life.json'), 'utf8')));
const { moments } = file;
const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const longest = (texts: string[]) => Math.max(...texts.map(words));

describe('what the screens say about every life', () => {
  it('the two places lie almost on top of each other, and at equal income the village is a little ahead', () => {
    const data = { ...file, sources: [], assumptions: [] };
    for (let answers = 0; answers < 2 ** moments.length; answers++) {
      const life = playLife(data, moments.map((_, i) => ((answers >> i) & 1) as Answer), `seed ${answers}`);
      const [village, bucharest] = PLACES.map((p) => lifeLine(data, life, p));
      for (const [i, { value }] of village.entries()) expect(Math.abs(value - bucharest[i].value)).toBeLessThan(1);
      const ahead = lifeAverage(village) - lifeAverage(bucharest);
      expect(ahead).toBeGreaterThan(0);
    }
  });
});

describe('the texts of the eleven moments', () => {
  it('can be read in about four minutes, whatever you answer', () => {
    const total = moments.reduce((sum, m) => {
      const outcomes = m.options.map((o) => PLACES.reduce((s, p) => s + longest(o[p].outcomes.map((x) => x.text)), 0));
      return sum + words(m.title) + words(m.situation) + m.options.reduce((s, o) => s + words(o.label), 0) + Math.max(...outcomes);
    }, 0);
    expect(total).toBeLessThanOrEqual(850);
  });

  it('no moral, no comfort, no praise, no blame', () => {
    const all = moments.flatMap((m) => [m.title, m.situation, ...m.options.flatMap((o) => [o.label, ...PLACES.flatMap((p) => o[p].outcomes.map((x) => x.text))])]);
    for (const text of all) expect(text).not.toMatch(/unfortunately|luckily|finally|at last|should|lesson|!/i);
  });

  it('no two outcomes share a text', () => {
    const all = moments.flatMap((m) => m.options.flatMap((o) => PLACES.flatMap((p) => o[p].outcomes.map((x) => x.text))));
    expect(new Set(all).size).toBe(all.length);
  });

  it('says what to do about chest pain in real life', () => {
    expect(moments.filter((m) => m.care).map((m) => [m.id, m.care])).toEqual([['chest', 'In real life, call 112 straight away.']]);
  });

  it('titles read on after "At 16, ", except the first', () => {
    expect(moments[0].title).toBe('You are born');
    for (const m of moments.slice(1)) expect(m.title).toMatch(/^[a-z]/);
  });
});

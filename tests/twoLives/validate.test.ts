// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { inspectTwoLives } from '../../scripts/validate-two-lives';
import type { TwoLivesData } from '../../src/twoLives/schema';
import { makeTwoLives } from './makeTwoLives';

const tmpDirs: string[] = [];
function write(data: TwoLivesData): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'two-lives-'));
  tmpDirs.push(dir);
  const { sources, assumptions, ...life } = data;
  for (const [file, content] of Object.entries({ 'life.json': life, 'sources.json': sources, 'assumptions.json': assumptions }))
    fs.writeFileSync(path.join(dir, file), JSON.stringify(content));
  return dir;
}
const check = (change?: (d: TwoLivesData) => void) => inspectTwoLives(write(makeTwoLives(change))).errors.join('\n');
const cell = (d: TwoLivesData) => d.moments[2].options[0].village;

afterEach(() => {
  while (tmpDirs.length) fs.rmSync(tmpDirs.pop()!, { recursive: true, force: true });
});

describe('inspectTwoLives', () => {
  it('accepts valid data', () => expect(check()).toBe(''));

  it.each<[string, (d: TwoLivesData) => void, string]>([
    ['an outcome with no source and no assumption', (d) => void Object.assign(cell(d).outcomes[0], { sources: [], assumptions: [] }), 'sad / option 1 / village / outcome 1: no source and no assumption'],
    ['an unknown source', (d) => void (cell(d).outcomes[0].sources = ['nope']), "unknown source 'nope'"],
    ['an unknown assumption', (d) => void (d.start.village.assumptions = ['a-nope']), "start / village: unknown assumption 'a-nope'"],
    ['chances that do not add up', (d) => void (cell(d).outcomes[0].chance = 40), 'chances add up to 90, not 100'],
    ['outcomes that miss the average', (d) => void (cell(d).average = [3, 1, 1]), 'happiness: outcomes average 1, evidence says 3'],
    ['outcomes not from worst to best', (d) => void cell(d).outcomes.reverse(), 'outcomes must go from worst to best'],
    ['a setting that fades', (d) => void (d.moments[0].options[0].village.outcomes[0].stays = 0.5), 'born / option 1 / village / outcome 1: stays must be 1'],
    ['a missing moment', (d) => void d.moments.splice(3, 1), "moment 4 must be 'work' at 26"],
    ['an extra moment', (d) => void d.moments.push(d.moments[10]), 'there are 12 moments, not 11'],
    ['an unsaid moment without says', (d) => void delete d.moments[2].says, 'sad: says which answer?'],
    ['says on another moment', (d) => void (d.moments[1].says = 0), 'afternoon: only unsaid moments have says'],
    ['chest pain without what to do in real life', (d) => void delete d.moments[7].care, 'chest: say what to do in real life'],
    ['a text that is too long', (d) => void (cell(d).outcomes[0].text = 'x'.repeat(161)), '161 characters, at most 160'],
    ['a source nobody cites', (d) => void d.sources.push({ ...d.sources[0], id: 'unused' }), "source 'unused' is not cited"],
    ['an assumption nobody cites', (d) => void d.assumptions.push({ ...d.assumptions[0], id: 'a-unused' }), "assumption 'a-unused' is not cited"],
    ['a source listed twice', (d) => void d.sources.push({ ...d.sources[0] }), "source 'test-source' is there twice"],
    ['an id inside a note', (d) => void (cell(d).note = `see ${d.sources[0].id}`), 'names an id'],
    ['an id inside an assumption', (d) => void (d.assumptions[0].reasoning = 'see test-source'), 'names an id'],
    ['an effect that is not a half point', (d) => void (cell(d).outcomes[0].effects = [-4.2, -4, -4]), 'moments.2.options.0.village.outcomes.0.effects.0'],
  ])('rejects %s', (_, change, message) => expect(check(change)).toContain(message));

  it('a missing file is pending in partial mode and an error in full mode', () => {
    const dir = write(makeTwoLives());
    fs.rmSync(path.join(dir, 'life.json'));
    expect(inspectTwoLives(dir, { full: false })).toEqual({ errors: [], pending: ['life.json'] });
    expect(inspectTwoLives(dir)).toEqual({ errors: ['life.json missing'], pending: [] });
  });

  it('a file that is not JSON is an error, not a crash', () => {
    const dir = write(makeTwoLives());
    fs.writeFileSync(path.join(dir, 'life.json'), '{');
    expect(inspectTwoLives(dir).errors.join('\n')).toContain('life.json: invalid JSON');
  });
});

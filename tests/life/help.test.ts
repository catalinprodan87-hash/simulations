import { describe, expect, it } from 'vitest';
import { HELP } from '../../src/life/help';
import { HELP_IDS, MOMENTS } from '../../src/life/moments';

describe('the help lines', () => {
  it('has one line for each id that a moment can name, and no other', () => {
    expect(Object.keys(HELP).sort()).toEqual([...HELP_IDS].sort());
    for (const m of MOMENTS) if (m.help) expect(HELP[m.help], m.id).toBeDefined();
  });

  it.each(HELP_IDS)('%s: a Romanian number that can be dialled, its hours, and where that was read', (id) => {
    const { name, number, what, hours, source } = HELP[id];
    expect(name.trim()).not.toBe('');
    // 112, a European 116 number, or ten digits beginning with 0.
    expect(number.replace(/ /g, '')).toMatch(/^(112|116\d{3}|0\d{9})$/);
    expect(hours).toMatch(/\d{1,2}:\d{2}|day and night/i);
    expect(what).toMatch(/\.$/);
    expect(source).toMatch(/^https?:\/\/\S+$/);
  });

  it('gives each kind of help a number of its own', () => expect(new Set(HELP_IDS.map((id) => HELP[id].number)).size).toBe(HELP_IDS.length));

  it('says what a line is for in plain words: no gender, no blame, no detail of anything that can hurt', () => {
    for (const id of HELP_IDS) {
      const words = `${HELP[id].name} ${HELP[id].what}`;
      expect(words, id).not.toMatch(/\b(he|she|his|her|him|should|must|fault|addict\w*|overdose|cannabis|pills|suicid\w*|self-harm)\b/i);
      expect(HELP[id].what.length, id).toBeLessThanOrEqual(140);
    }
  });
});

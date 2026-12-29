import { describe, expect, it } from 'vitest';
import { LIFE_NUMBERS } from '../../src/life/numbers';

describe('number labels', () => {
  const labels = Object.values(LIFE_NUMBERS).map((n) => n.what);
  it('each stand alone, as a source panel shows one by itself', () => {
    expect(labels.filter((what) => /^(the same|as above)/i.test(what))).toEqual([]);
    // no "it", "that kind" or "those two" that only the line above explains
    expect(labels.filter((what) => /\b(it takes|finish it|doing it|keeps? it up|that kind's|those two)\b/i.test(what))).toEqual([]);
    expect(new Set(labels).size).toBe(labels.length);
  });
});

describe('labels of actions and worded levels', () => {
  const naming: [prefix: string, words: RegExp][] = [
    ['act.course.', /course/i], ['act.switch.', /another kind of work/i], ['act.raise.', /job|employer/i], ['act.fourday.', /four-day/i],
    ['act.remote.', /from home/i], ['act.smaller.', /flat|house/i], ['act.insulate.', /insulat/i], ['act.together.', /family/i],
    ['act.habit.', /habit/i], ['act.club.', /club/i], ['act.sport.', /running|exercise/i], ['act.check.', /health check/i],
    ['act.save.', /budget/i], ['act.side.', /business/i], ['act.hobby.', /hobby/i], ['act.abroad.', /abroad|western Europe|left behind/i],
    ['act.back.', /back/i], ['jobLoss.', /job/i], ['jobFind.', /work|job/i], ['illness.', /illness/i], ['family.', /family/i],
    ['friends.', /friends/i], ['safety.', /safe/i],
  ];
  it.each(naming)('%s names what it belongs to', (prefix, words) => {
    const own = Object.entries(LIFE_NUMBERS).filter(([id]) => id.startsWith(prefix));
    expect(own.length).toBeGreaterThan(0);
    expect(own.filter(([, n]) => !words.test(n.what)).map(([id, n]) => `${id}: ${n.what}`)).toEqual([]);
  });
});

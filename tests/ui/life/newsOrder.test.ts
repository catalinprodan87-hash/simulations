import { describe, expect, it } from 'vitest';
import { happenedLines, newsOf } from '../../../src/ui/life/Events';
import type { YearRecord } from '../../../src/life/types';

const event = (text: string, turning: boolean) => ({ kind: 'moment' as const, text, turning, refs: [] });
const record = { events: [event('Costs go up.', false), event('Your child is bullied.', true), event('New friends.', false), event('An exam.', true)], view: { year: 2028, people: [] } } as unknown as YearRecord;

describe('the order of the news', () => {
  it('has what turns the life first, each part in its own order, and is read aloud in the same order', () => {
    const order = ['Your child is bullied.', 'An exam.', 'Costs go up.', 'New friends.'];
    expect(newsOf(record).map((e) => e.text)).toEqual(order);
    expect(happenedLines({ record })).toEqual(order);
    expect(record.events[0].text).toBe('Costs go up.');
  });
});

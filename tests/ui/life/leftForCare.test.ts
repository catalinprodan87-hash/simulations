import { expect, it } from 'vitest';
import type { LifeView } from '../../../src/life/types';
import { whoYouAre } from '../../../src/ui/life/lifeWords';

it('someone who left work for a parent is not called ill', () => {
  const who = (chance: number | null) => whoYouAre({ age: 50, abroad: false, work: { status: 'out', chance }, home: { tenure: 'rent', place: 'titan' }, household: { partner: false, children: [] } } as unknown as LifeView);
  expect(who(null)).toContain('not working because of the care for a parent');
  expect(who(0)).toContain('not working because of an illness');
  expect(who(40)).toContain('out of work');
});

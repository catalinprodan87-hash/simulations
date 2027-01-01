import type { Moment } from './types';

export const YOU: readonly Moment[] = [
  {
    id: 'feelLow', about: 'you', topic: 'lowMood',
    how: { kind: 'begins', remembers: 'mood', level: 'low', ends: 'ends.low', chance: 'low' },
    says: 'You have felt low on most days this year.',
    help: 'mood',
  },
  {
    id: 'feelBetter', about: 'you', topic: 'lowMood',
    how: { kind: 'ends', remembers: 'mood', level: 'low', ends: 'ends.low' },
    says: 'You feel better again on most days.',
  },
];

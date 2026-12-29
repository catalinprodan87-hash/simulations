import { beginLife, updateSession } from '../../src/life/session';
import type { Character } from '../../src/life/types';
import type { FutureId, Year } from '../../src/data/schema';

const character: Character = {
  gender: 'woman', age: 34, work: 'office', pay: 1100, partner: false, partnerPay: 0,
  children: [], place: 'titan', home: 'rent', savings: 3000, matters: ['money'],
};

/** A life in memory, reached the way the screens reach it. */
export function liveALife(simId: string, future: FutureId = 'fractured', year: Year = 2031) {
  beginLife(simId, { character, seed: 's' }, future);
  updateSession(simId, { year });
}

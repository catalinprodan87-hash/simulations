/** The numbers the app itself uses, for what a reader sees of them (ranges, rents, prices). */
import { readFileSync } from 'node:fs';
import type { FutureId, LifeData } from '../../../src/data/schema';
import { lifeContext } from '../../../src/life/world';
import { testSim } from '../../life/testNumbers';

const life = JSON.parse(readFileSync('public/simulations/mankind-2040/life.json', 'utf8')) as LifeData;
export const realContext = (future: FutureId = 'managed') => lifeContext(testSim, life, future);

/*
 * Joins the research files (docs/mankind-2040/life-numbers/) into the app's data: life.json, and the sources and
 * assumptions they need. Run it after a change in the research, then `npm run validate:data`:
 *   npx tsx scripts/build-life.ts
 * It can run again and again: life assumptions (a-life-…) and sources that nothing cites any more are taken out.
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Assumption, LifeData, Source } from '../src/data/schema';
import { ACTION_IDS, LIFE_NUMBER_IDS } from '../src/life/numbers';

type Part = { numbers: LifeData['numbers']; droppedActions: { id: string; reason: string }[]; sources: Source[]; assumptions: Assumption[] };

const sim = 'public/simulations/mankind-2040';
const read = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const write = (path: string, data: unknown) => writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);

const parts = ['money', 'people', 'levels', 'places', 'health', 'family', 'help', 'odds-work', 'odds-couple', 'odds-health', 'world', 'moments-couple', 'moments-child', 'moments-answers'].map((p) => read<Part>(`docs/mankind-2040/life-numbers/${p}.json`));

const numbers = parts.flatMap((p) => p.numbers).sort((a, b) => LIFE_NUMBER_IDS.indexOf(a.id as never) - LIFE_NUMBER_IDS.indexOf(b.id as never));
// Actions the research dropped before the game knew them are no longer in the game at all.
const droppedActions = parts.flatMap((p) => p.droppedActions).filter((d) => (ACTION_IDS as readonly string[]).includes(d.id));
write(`${sim}/life.json`, { numbers, droppedActions });

const assumptions = [...read<Assumption[]>(`${sim}/assumptions.json`).filter((a) => !a.id.startsWith('a-life-')), ...parts.flatMap((p) => p.assumptions)];
write(`${sim}/assumptions.json`, assumptions);

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const path = join(dir, f);
    return statSync(path).isDirectory() ? files(path) : path.endsWith('.json') && f !== 'sources.json' ? [path] : [];
  });
const cited = files(sim).map((f) => readFileSync(f, 'utf8')).join('\n');
const byId = new Map(read<Source[]>(`${sim}/sources.json`).map((s) => [s.id, s]));
const clash = new Map<string, string>();
for (const s of parts.flatMap((p) => p.sources)) {
  const other = clash.get(s.id);
  if (other && other !== JSON.stringify(s)) throw new Error(`source '${s.id}' is described in two different ways`);
  clash.set(s.id, JSON.stringify(s));
  byId.set(s.id, s);
}
const isCited = (id: string) => new RegExp(`(?<![\\w-])${id}(?![\\w-])`).test(cited);
const sources = [...byId.values()].filter((s) => isCited(s.id));
// One line for each source, as the file has always been.
const line = (s: Source) => `  { ${Object.entries(s).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(', ')} }`;
writeFileSync(`${sim}/sources.json`, `[\n${sources.map(line).join(',\n')}\n]\n`);
console.log(`life.json: ${numbers.length} numbers; ${assumptions.length} assumptions; ${sources.length} sources (${byId.size - sources.length} uncited taken out)`);

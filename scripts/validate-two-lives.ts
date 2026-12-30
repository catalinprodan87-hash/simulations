/* Checks on the data of Two lives (public/simulations/two-lives/), called by validate-data.ts. */
import fs from 'node:fs';
import path from 'node:path';
import type { z } from 'zod';
import { describeIssues } from '../src/data/schema';
import { MAX_TEXT_CHARS, MEASURES, MOMENTS, PLACES, TWO_LIVES_FILES, type Cell, type Refs } from '../src/twoLives/schema';
import type { Inspection, ValidateOptions } from './validate-data';

/** How far the outcomes of a cell may average from what the evidence says, on each measure. */
export const AVERAGE_TOLERANCE = 0.5;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const round = (n: number) => Math.round(n * 100) / 100;

export function inspectTwoLives(dir: string, options: ValidateOptions = {}): Inspection {
  const errors: string[] = [];
  const pending: string[] = [];

  function read<S extends z.ZodTypeAny>({ path: file, schema }: { path: string; schema: S }): z.infer<S> | undefined {
    const full = path.join(dir, file);
    if (!fs.existsSync(full)) {
      if (options.full ?? true) errors.push(`${file} missing`);
      else pending.push(file);
      return undefined;
    }
    try {
      const parsed = schema.safeParse(JSON.parse(fs.readFileSync(full, 'utf8')));
      if (parsed.success) return parsed.data;
      errors.push(...describeIssues(file, parsed.error));
    } catch (e) {
      errors.push(`${file}: invalid JSON (${(e as Error).message})`);
    }
    return undefined;
  }

  const life = read(TWO_LIVES_FILES.life);
  const sources = read(TWO_LIVES_FILES.sources);
  const assumptions = read(TWO_LIVES_FILES.assumptions);
  if (!life || !sources || !assumptions) return { errors, pending };

  const known = { source: new Set(sources.map((s) => s.id)), assumption: new Set(assumptions.map((a) => a.id)) };
  const cited = { source: new Set<string>(), assumption: new Set<string>() };
  const ids = [...known.source, ...known.assumption];

  const checkNoIds = (where: string, text: string) => {
    for (const id of ids)
      if (new RegExp(`(?<![\\w-])${escapeRe(id)}(?![\\w-])`, 'i').test(text)) errors.push(`${where}: names an id ('${id}'); say it in plain words`);
  };
  const checkRefs = (where: string, refs: Refs) => {
    if (refs.sources.length + refs.assumptions.length === 0) errors.push(`${where}: no source and no assumption`);
    for (const [kind, list] of [['source', refs.sources], ['assumption', refs.assumptions]] as const)
      for (const id of list) {
        cited[kind].add(id);
        if (!known[kind].has(id)) errors.push(`${where}: unknown ${kind} '${id}'`);
      }
  };
  const checkCell = (where: string, cell: Cell, isSetting: boolean) => {
    checkNoIds(where, cell.note);
    const total = sum(cell.outcomes.map((o) => o.chance));
    if (total !== 100) errors.push(`${where}: chances add up to ${total}, not 100`);
    else
      MEASURES.forEach((measure, m) => {
        const average = sum(cell.outcomes.map((o) => (o.chance * o.effects[m]) / 100));
        if (Math.abs(average - cell.average[m]) > AVERAGE_TOLERANCE + 1e-9)
          errors.push(`${where}: ${measure}: outcomes average ${round(average)}, evidence says ${cell.average[m]}`);
      });
    const totals = cell.outcomes.map((o) => sum(o.effects));
    if (totals.some((t, i) => i > 0 && t < totals[i - 1])) errors.push(`${where}: outcomes must go from worst to best`);
    cell.outcomes.forEach((o, i) => {
      const at = `${where} / outcome ${i + 1}`;
      checkRefs(at, o);
      if (isSetting && o.stays !== 1) errors.push(`${at}: stays must be 1, a setting holds until the next one`);
      if (o.text.length > MAX_TEXT_CHARS) errors.push(`${at}: ${o.text.length} characters, at most ${MAX_TEXT_CHARS}`);
    });
  };

  for (const place of PLACES) {
    checkRefs(`start / ${place}`, life.start[place]);
    checkNoIds(`start / ${place}`, life.start[place].note);
  }
  if (life.moments.length > MOMENTS.length) errors.push(`there are ${life.moments.length} moments, not ${MOMENTS.length}`);
  MOMENTS.forEach(([id, age, kind], i) => {
    const m = life.moments[i];
    if (m?.id !== id || m.age !== age || m.kind !== kind) errors.push(`moment ${i + 1} must be '${id}' at ${age}, a ${kind}`);
  });
  for (const m of life.moments) {
    if (m.kind === 'unsaid' && m.says === undefined) errors.push(`${m.id}: says which answer?`);
    if (m.kind !== 'unsaid' && m.says !== undefined) errors.push(`${m.id}: only unsaid moments have says`);
    if (m.id === 'chest' && !m.care) errors.push('chest: say what to do in real life');
    m.options.forEach((option, i) => {
      for (const place of PLACES) checkCell(`${m.id} / option ${i + 1} / ${place}`, option[place], m.kind === 'setting');
    });
  }
  for (const a of assumptions) checkNoIds(a.id, `${a.text} ${a.reasoning}`);
  for (const [kind, list] of [['source', sources], ['assumption', assumptions]] as const) {
    const seen = new Set<string>();
    for (const { id } of list) {
      if (seen.has(id)) errors.push(`${kind} '${id}' is there twice`);
      seen.add(id);
      if (!cited[kind].has(id)) errors.push(`${kind} '${id}' is not cited`);
    }
  }
  return { errors, pending };
}

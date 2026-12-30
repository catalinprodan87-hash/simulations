/*
 * Validates simulation data (spec §8 and §13; plan Task 2).
 *
 *   npm run validate:data                      every simulation under public/simulations/
 *   npm run validate:data -- <dir> [--partial]  one folder; --partial skips full-data-only rules
 *
 * Content is written in stages (baseline, then futures, then characters, stories...). In --partial mode a file that
 * does not exist yet is *pending* and is listed, not failed; in full mode (the default) it is an error. A file that exists but breaks a rule
 * is an *error*, and the script exits 1. Rules that compare futures wait until the file exists in
 * all three futures, so one agent finishing first never fails on another agent's missing file.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { z } from 'zod';
import {
  AGE_BANDS,
  FIRST_YEAR,
  FUTURE_FILES,
  FUTURE_IDS,
  JOB_FAMILIES,
  KEY_INDICATORS,
  LAST_YEAR,
  LEVELS,
  LIFE_FILES,
  RegistrySchema,
  SIM_FILES,
  YEARS,
  describeIssues,
  futureFilePath,
  type AgeBand,
  type Archetype,
  type Baseline,
  type Character,
  type FutureId,
  type Headline,
  type IndicatorPoint,
  type IndicatorSeries,
  type Manifest,
  type PopulationMix,
  type RealityRow,
  type Story,
} from '../src/data/schema';
import { levelForZoom } from '../src/sim/level';
import { PLACE_IDS } from '../src/life/numbers';
import { checkCity, checkLife, checkPlace, checkThings } from './validate-life';
import { inspectTwoLives } from './validate-two-lives';
import { MOOD_LABELS, POP_AGE_LABELS, POP_JOB_LABELS } from '../src/ui/labels';

export const MAX_UPDATE_CHARS = 280;
export const MAX_NARRATION_CHARS = 240;
export const CHARACTERS_PER_LEVEL = 10;
export const MAX_PATH_CHARS = 200;
export const MAX_SNAPSHOT_CHARS = 100;
export const ARCHETYPES_PER_CELL = 2;
export const STORY_SCENES = { min: 12, max: 18 } as const;
export const STORY_MS = { min: 150_000, max: 210_000 } as const;
export const SHARE_TOLERANCE = 0.5;
export const MIN_SPREAD = 0.1;
export const MIN_DISTINCT_KEY_INDICATORS = 4;
export const SCENE_INDICATORS = { min: 1, max: 3 } as const;
export const SCENE_CHARACTERS = { min: 1, max: 2 } as const;
export const MIN_RECURRING_CHARACTERS = 3;

export type ValidateOptions = {
  /** Full-data mode: also apply rules that only make sense on the finished dataset (10 characters per level). */
  full?: boolean;
};

export type Inspection = { errors: string[]; pending: string[] };

type Loaded<T> = { status: 'absent' } | { status: 'invalid' } | { status: 'ok'; data: T };

/** Read and parse one file; record schema or JSON errors; `absent` when the file isn't there yet. */
function readFile<S extends z.ZodTypeAny>(dir: string, rel: string, schema: S, errors: string[]): Loaded<z.infer<S>> {
  const file = path.join(dir, rel);
  if (!fs.existsSync(file)) return { status: 'absent' };
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    errors.push(`${rel}: invalid JSON (${(e as Error).message})`);
    return { status: 'invalid' };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    errors.push(...describeIssues(rel, parsed.error));
    return { status: 'invalid' };
  }
  return { status: 'ok', data: parsed.data };
}

const ok = <T>(l: Loaded<T>): T | undefined => (l.status === 'ok' ? l.data : undefined);

/** Every year 2026–2040 present, and no others. */
function checkYears(file: string, label: string, record: Record<string, unknown>, errors: string[]) {
  for (const y of YEARS) if (!(String(y) in record)) errors.push(`${file}: ${label} missing year ${y}`);
  for (const key of Object.keys(record)) {
    const y = Number(key);
    if (!Number.isInteger(y) || y < FIRST_YEAR || y > LAST_YEAR) errors.push(`${file}: ${label} unexpected year ${key}`);
  }
}

function checkYearInRange(file: string, label: string, year: number, errors: string[]) {
  if (year < FIRST_YEAR || year > LAST_YEAR) errors.push(`${file}: ${label} unexpected year ${year}`);
}

/** For the baseline year, a reality row is the baseline itself: actual = baseline value, simulated = each future's value. */
function checkRealityAgainstData(
  rows: RealityRow[],
  baseline: Baseline | undefined,
  indicators: Record<FutureId, IndicatorSeries[] | undefined>,
  errors: string[],
) {
  const file = SIM_FILES.realityCheck.path;
  for (const row of rows) {
    if (row.year !== FIRST_YEAR) continue;
    const label = `${seriesKey(row)} ${row.year}`;
    const base = baseline?.values.find((v) => v.level === row.level && v.indicator === row.indicator);
    if (baseline && !base) errors.push(`${file}: ${label} has no matching value in ${SIM_FILES.baseline.path}`);
    else if (base && base.value !== row.actual)
      errors.push(`${file}: ${label} actual ${row.actual} differs from ${SIM_FILES.baseline.path} value ${base.value}`);
    if (base)
      for (const k of ['confidence', 'source', 'note'] as const)
        if (row[k] !== base[k]) errors.push(`${file}: ${label} ${k} differs from ${SIM_FILES.baseline.path} (same number, same label)`);
    for (const f of FUTURE_IDS) {
      const series = indicators[f];
      if (!series) continue;
      const rel = futureFilePath(f, FUTURE_FILES.indicators.file);
      const point = series.find((x) => x.level === row.level && x.indicator === row.indicator)?.values[String(row.year)];
      if (!point) errors.push(`${file}: ${label} has no matching value in ${rel}`);
      else if (point.value !== row.simulated[f])
        errors.push(`${file}: ${label} simulated[${f}] ${row.simulated[f]} differs from ${rel} value ${point.value}`);
    }
  }
}

const escapeRe = (id: string) => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A whole-word mention of an id: not inside a longer id ("x-abc", "abc_2", "abc.2", "abc-2"), but a full stop ending a sentence is fine. */
const idPattern = (id: string) => new RegExp(`(?<![\\w.-])${escapeRe(id)}(?![\\w-])(?!\\.[\\w-])`, 'i');
const SOURCE_PAREN = /\(source ([\w.-]+)\)/g;
/** Things that look like source ids inside "(source x)" and "[x]": lowercase letters, digits and hyphens only, so ordinary bracketed prose is left alone. */
const TOKENS = /\(source ([^)\s]+)\)|\[((?=[a-z0-9]*-)(?=[a-z0-9-]*[a-z])[a-z0-9][a-z0-9-]*)\]/g;

/** Every string under the given keys, anywhere in the doc. */
function textsUnder(doc: unknown, keys: string[]): string[] {
  const out: string[] = [];
  const walk = (node: unknown, key?: string) => {
    if (typeof node === 'string') {
      if (key && keys.includes(key)) out.push(node);
    } else if (Array.isArray(node)) node.forEach((n) => walk(n, key));
    else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) walk(v, k);
  };
  walk(doc);
  return out;
}

const unknownTokens = (text: string, sourceIds: Set<string>) =>
  [...text.matchAll(TOKENS)].map((m) => m[1] ?? m[2]).filter((id) => !sourceIds.has(id));

/**
 * Notes may cite a source only as "(source id)", may not print an assumption id, and may not use an unknown token.
 * A raw id would reach the reader as plain text.
 */
export function noteProblems(file: string, doc: unknown, sourceIds: string[], assumptionIds: string[]): string[] {
  const out: string[] = [];
  const known = new Set(sourceIds);
  for (const note of textsUnder(doc, ['note'])) {
    const snippet = `"${note.slice(0, 80)}…"`;
    const rest = note.replace(SOURCE_PAREN, '');
    for (const id of sourceIds)
      if (idPattern(id).test(rest)) out.push(`${file}: note mentions source '${id}' outside the "(source ${id})" form: ${snippet}`);
    for (const id of assumptionIds)
      if (idPattern(id).test(note)) out.push(`${file}: note mentions assumption '${id}' (say it in plain words): ${snippet}`);
    for (const id of unknownTokens(note, known)) out.push(`${file}: unknown source token '${id}' in a note: ${snippet}`);
  }
  return out;
}

/** Assumption text and reasoning may cite a source as "[id]" or "(source id)" only, and the id must exist. */
export function assumptionTextProblems(
  file: string,
  assumptions: { id: string; text: string; reasoning: string }[],
  sourceIds: string[],
): string[] {
  const out: string[] = [];
  const known = new Set(sourceIds);
  for (const a of assumptions) {
    for (const field of ['text', 'reasoning'] as const) {
      const rest = a[field].replace(SOURCE_PAREN, '').replace(/\[[^\]\s]+\]/g, '');
      for (const id of sourceIds)
        if (idPattern(id).test(rest)) out.push(`${file}: assumption ${a.id} ${field} mentions source '${id}' outside "[${id}]" or "(source ${id})"`);
      for (const other of assumptions)
        if (idPattern(other.id).test(a[field])) out.push(`${file}: assumption ${a.id} ${field} mentions assumption '${other.id}' (say it in plain words)`);
      for (const id of unknownTokens(a[field], known)) out.push(`${file}: unknown source token '${id}' in assumption ${a.id} ${field}`);
    }
  }
  return out;
}

/** Every future repeats the baseline's first-year values exactly; a copy that drifted would be counted and shown twice differently. */
function checkFuturesStartAtBaseline(
  baseline: Baseline,
  indicators: Record<FutureId, IndicatorSeries[] | undefined>,
  errors: string[],
) {
  const first = String(FIRST_YEAR);
  const basePath = SIM_FILES.baseline.path;
  const fields = ['value', 'confidence', 'source', 'assumption', 'note'] as const;
  for (const f of FUTURE_IDS) {
    const series = indicators[f];
    if (!series) continue;
    const rel = futureFilePath(f, FUTURE_FILES.indicators.file);
    for (const base of baseline.values) {
      const point = series.find((x) => x.level === base.level && x.indicator === base.indicator)?.values[first];
      if (!point) {
        errors.push(`${rel}: ${seriesKey(base)} has no ${FIRST_YEAR} point but ${basePath} has one`);
        continue;
      }
      const differing = fields.filter((k) => point[k] !== base[k]);
      if (differing.length) errors.push(`${rel}: ${seriesKey(base)} ${FIRST_YEAR} differs from ${basePath} (${differing.join(', ')})`);
    }
    for (const s of series)
      if (s.values[first] && !baseline.values.some((b) => b.level === s.level && b.indicator === s.indicator))
        errors.push(`${rel}: ${seriesKey(s)} has a ${FIRST_YEAR} point that ${basePath} lacks`);
  }
}

/**
 * Which of the given source ids are cited anywhere in the data: a `source` field, "(source id)" in a note or
 * "[id]" in reasoning. Any whole-word mention of the id in a text value counts.
 */
export function citedSourceIds(docs: unknown[], ids: string[]): Set<string> {
  const texts: string[] = [];
  const walk = (node: unknown) => {
    if (typeof node === 'string') texts.push(node);
    else if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === 'object') Object.values(node).forEach(walk);
  };
  docs.forEach(walk);
  const all = texts.join('\n');
  return new Set(ids.filter((id) => idPattern(id).test(all)));
}

type Refs = { sources: Set<string>; assumptions: Set<string> };

/** Every number needs a source id or an assumption id, and the id must exist. */
function checkPoint(file: string, label: string, point: IndicatorPoint, refs: Refs, errors: string[]) {
  if (!point.source && !point.assumption) errors.push(`${file}: ${label} has no source or assumption`);
  if (point.source && !refs.sources.has(point.source)) errors.push(`${file}: ${label} unknown source '${point.source}'`);
  if (point.assumption && !refs.assumptions.has(point.assumption))
    errors.push(`${file}: ${label} unknown assumption '${point.assumption}'`);
}

const seriesKey = (s: { level: string; indicator: string }) => `${s.level}/${s.indicator}`;

function checkIndicators(file: string, series: IndicatorSeries[], manifest: Manifest, refs: Refs, errors: string[]) {
  const known = new Set(manifest.indicators.map((i) => i.id));
  const seen = new Set<string>();
  for (const s of series) {
    const key = seriesKey(s);
    if (seen.has(key)) errors.push(`${file}: duplicate series ${key}`);
    seen.add(key);
    if (!known.has(s.indicator)) errors.push(`${file}: unknown indicator '${s.indicator}' (not in manifest.json indicators)`);
    checkYears(file, key, s.values, errors);
    for (const [year, point] of Object.entries(s.values)) checkPoint(file, `${key} ${year}`, point, refs, errors);
  }
  checkPopulationOrder(file, series, errors);
}

/** Each future's likelihood is a labelled judgement; together they cover 100% (± the share tolerance). */
function checkLikelihoods(manifest: Manifest, refs: Refs | undefined, errors: string[]) {
  const file = SIM_FILES.manifest.path;
  // The assumption ids can only be checked once assumptions.json exists (it may still be pending).
  for (const f of manifest.futures)
    if (refs && !refs.assumptions.has(f.likelihood.assumption))
      errors.push(`${file}: ${f.id} likelihood unknown assumption '${f.likelihood.assumption}'`);
  const sum = manifest.futures.reduce((a, f) => a + f.likelihood.percent, 0);
  if (Math.abs(sum - 100) > SHARE_TOLERANCE)
    errors.push(`${file}: future likelihoods sum to ${+sum.toFixed(2)}, expected 100 ± ${SHARE_TOLERANCE}`);
}

/** Population totals must nest: Bucharest < Romania < World, every year (spec §13 "population totals"). */
function checkPopulationOrder(file: string, series: IndicatorSeries[], errors: string[]) {
  const pop = (level: string) => series.find((s) => s.level === level && s.indicator === 'population')?.values;
  const [world, romania, bucharest] = [pop('world'), pop('romania'), pop('bucharest')];
  for (const y of YEARS) {
    const w = world?.[y]?.value;
    const r = romania?.[y]?.value;
    const b = bucharest?.[y]?.value;
    if ((b !== undefined && r !== undefined && b >= r) || (r !== undefined && w !== undefined && r >= w))
      errors.push(`${file}: population order broken in ${y} (needs Bucharest < Romania < World)`);
  }
}

function checkCharacters(file: string, characters: Character[], full: boolean, errors: string[]) {
  for (const c of characters) {
    checkYears(file, `character ${c.id}`, c.years, errors);
    for (const [year, text] of Object.entries(c.years))
      if (text.length > MAX_UPDATE_CHARS)
        errors.push(`${file}: character ${c.id} ${year} update too long (${text.length} > ${MAX_UPDATE_CHARS} characters)`);
  }
  if (full)
    for (const level of LEVELS) {
      const n = characters.filter((c) => c.level === level).length;
      if (n !== CHARACTERS_PER_LEVEL) errors.push(`${file}: expected ${CHARACTERS_PER_LEVEL} characters at ${level}, found ${n}`);
    }
}

/** The archetype age band of someone this old in the first year. */
const ageBandOf = (age: number): AgeBand => (age < 30 ? '18-29' : age < 45 ? '30-44' : age < 60 ? '45-59' : '60+');

function checkArchetypes(file: string, archetypes: Archetype[], full: boolean, errors: string[]) {
  const seen = new Set<string>();
  for (const a of archetypes) {
    const want = `${a.place}-${a.ageBand}-${a.jobFamily}`;
    if (a.id !== want) errors.push(`${file}: archetype '${a.id}' should be '${want}' (place-ageBand-jobFamily)`);
    if (seen.has(a.id)) errors.push(`${file}: duplicate archetype '${a.id}'`);
    seen.add(a.id);
    for (const f of FUTURE_IDS) {
      const { snapshot, path } = a.futures[f];
      const at = `${a.id} ${f}`;
      for (const [field, value] of Object.entries(snapshot))
        if (typeof value === 'string' && value.length > MAX_SNAPSHOT_CHARS)
          errors.push(`${file}: ${at} snapshot ${field} too long (${value.length} > ${MAX_SNAPSHOT_CHARS} characters)`);
      if (path.length < 4 || path.length > 5) errors.push(`${file}: ${at} path needs 4–5 points, found ${path.length}`);
      path.forEach((p, i) => {
        if (p.year < FIRST_YEAR + 1 || p.year > LAST_YEAR)
          errors.push(`${file}: ${at} path year ${p.year} is outside ${FIRST_YEAR + 1}–${LAST_YEAR}`);
        if (i > 0 && p.year <= path[i - 1].year) errors.push(`${file}: ${at} path years must rise (${path[i - 1].year} then ${p.year})`);
        if (p.text.length > MAX_PATH_CHARS)
          errors.push(`${file}: ${at} path ${p.year} text too long (${p.text.length} > ${MAX_PATH_CHARS} characters)`);
      });
      if (path.at(-1)?.year !== LAST_YEAR) errors.push(`${file}: ${at} path must end in ${LAST_YEAR}`);
    }
  }
  if (!full) return;
  for (const place of LEVELS) {
    for (const band of AGE_BANDS) {
      const n = archetypes.filter((a) => a.place === place && a.ageBand === band).length;
      if (n < ARCHETYPES_PER_CELL)
        errors.push(`${file}: ${place} ${band} has ${n} archetype${n === 1 ? '' : 's'}, needs at least ${ARCHETYPES_PER_CELL}`);
    }
    for (const family of JOB_FAMILIES)
      if (!archetypes.some((a) => a.place === place && a.jobFamily === family)) errors.push(`${file}: no archetype for ${place} ${family}`);
  }
}

function checkPopulationMix(file: string, mixes: PopulationMix[], errors: string[]) {
  for (const mix of mixes) {
    checkYears(file, `population mix ${mix.level}`, mix.years, errors);
    for (const [year, dists] of Object.entries(mix.years))
      for (const [name, shares] of Object.entries(dists)) {
        const labels = name === 'ageBands' ? POP_AGE_LABELS : name === 'jobFamilies' ? POP_JOB_LABELS : MOOD_LABELS;
        const noun = name === 'ageBands' ? 'age band' : name === 'jobFamilies' ? 'job' : 'mood';
        for (const key of Object.keys(shares))
          if (!(key in labels)) errors.push(`${file}: ${mix.level} ${year} ${noun} '${key}' has no label (add it to src/ui/labels.ts)`);
        const sum = Object.values(shares).reduce((a, b) => a + b, 0);
        if (Math.abs(sum - 100) > SHARE_TOLERANCE)
          errors.push(`${file}: ${mix.level} ${year} ${name} shares sum to ${+sum.toFixed(2)}, expected 100 ± ${SHARE_TOLERANCE}`);
      }
  }
}

/** What a story's scenes are checked against; absent while that future's other files are still pending. */
export type StoryContext = { manifest?: Manifest; indicators?: IndicatorSeries[]; characters?: Character[] };

export function checkStory(file: string, story: Story, ctx: StoryContext, errors: string[]) {
  const n = story.scenes.length;
  const ms = story.scenes.reduce((a, s) => a + s.durationMs, 0);
  if (n < STORY_SCENES.min || n > STORY_SCENES.max || ms < STORY_MS.min || ms > STORY_MS.max)
    errors.push(
      `${file}: story length is ${n} scenes and ${ms / 1000} s; expected ${STORY_SCENES.min}–${STORY_SCENES.max} scenes and ${
        STORY_MS.min / 1000
      }–${STORY_MS.max / 1000} s`,
    );
  story.scenes.forEach((s, i) => {
    const at = `scene ${i + 1}`;
    checkYearInRange(file, at, s.year, errors);
    if (s.narration.length > MAX_NARRATION_CHARS)
      errors.push(`${file}: ${at} narration too long (${s.narration.length} > ${MAX_NARRATION_CHARS} characters)`);

    // Years only move forward.
    const prev = story.scenes[i - 1];
    if (prev && s.year < prev.year) errors.push(`${file}: ${at} year ${s.year} goes back (the scene before is ${prev.year})`);

    // The camera must sit in the zoom band of the scene's level, or the map would change the level on its own.
    const band = levelForZoom(s.camera.zoom);
    if (band !== s.level) errors.push(`${file}: ${at} camera zoom ${s.camera.zoom} is in the ${band} band, not ${s.level}`);

    if (s.focusIndicators.length < SCENE_INDICATORS.min || s.focusIndicators.length > SCENE_INDICATORS.max)
      errors.push(
        `${file}: ${at} focusIndicators has ${s.focusIndicators.length}, expected ${SCENE_INDICATORS.min}–${SCENE_INDICATORS.max}`,
      );
    for (const id of s.focusIndicators) {
      if (ctx.manifest && !ctx.manifest.indicators.some((x) => x.id === id))
        errors.push(`${file}: ${at} focus indicator '${id}' is not in ${SIM_FILES.manifest.path}`);
      else if (ctx.indicators && !ctx.indicators.some((x) => x.level === s.level && x.indicator === id && String(s.year) in x.values))
        errors.push(`${file}: ${at} focus indicator '${id}' has no data at ${s.level} in ${s.year}`);
    }

    if (s.focusCharacters.length < SCENE_CHARACTERS.min || s.focusCharacters.length > SCENE_CHARACTERS.max)
      errors.push(
        `${file}: ${at} focusCharacters has ${s.focusCharacters.length}, expected ${SCENE_CHARACTERS.min}–${SCENE_CHARACTERS.max}`,
      );
    // A character lives at one level and the map only shows people of the level in view, so a scene follows people of its own level.
    for (const id of s.focusCharacters) {
      if (!ctx.characters) continue;
      const c = ctx.characters.find((x) => x.id === id);
      if (!c) errors.push(`${file}: ${at} focus character '${id}' is not in ${file.replace('story.json', 'characters.json')}`);
      else if (c.level !== s.level) errors.push(`${file}: ${at} focus character '${id}' lives at ${c.level}, not ${s.level}`);
      else if (c.diedYear !== undefined && s.year >= c.diedYear)
        errors.push(`${file}: ${at} focus character '${id}' died in ${c.diedYear}; a scene cannot follow them after that`);
    }
  });

  const first = story.scenes[0];
  const last = story.scenes[n - 1];
  if (first && first.year !== FIRST_YEAR) errors.push(`${file}: first scene is ${first.year}, expected ${FIRST_YEAR}`);
  if (last && last.year !== LAST_YEAR) errors.push(`${file}: last scene is ${last.year}, expected ${LAST_YEAR}`);
}

/** At least 3 named characters must appear in every future's story, so viewers see the same people live different lives. */
function checkStoriesAcrossFutures(per: Record<FutureId, Story>, errors: string[]) {
  const sets = FUTURE_IDS.map((f) => new Set(per[f].scenes.flatMap((s) => s.focusCharacters)));
  const shared = [...sets[0]].filter((id) => sets.every((set) => set.has(id)));
  if (shared.length < MIN_RECURRING_CHARACTERS)
    errors.push(
      `stories: only ${shared.length} recurring characters appear in all three stories, need ${MIN_RECURRING_CHARACTERS}${
        shared.length ? ` (${shared.sort().join(', ')})` : ''
      }`,
    );
}

/** Run a cross-future rule only once the file exists (and parses) in all three futures. */
function allFutures<T>(per: Record<FutureId, T | undefined>): Record<FutureId, T> | undefined {
  return FUTURE_IDS.every((f) => per[f] !== undefined) ? (per as Record<FutureId, T>) : undefined;
}

function checkCharactersAcrossFutures(per: Record<FutureId, Character[]>, errors: string[]) {
  const ids = new Set(FUTURE_IDS.flatMap((f) => per[f].map((c) => c.id)));
  for (const id of ids) {
    for (const f of FUTURE_IDS)
      if (!per[f].some((c) => c.id === id)) errors.push(`futures/${f}/characters.json: character ${id} missing in ${f}`);
    const starts = new Set(FUTURE_IDS.map((f) => per[f].find((c) => c.id === id)?.years[FIRST_YEAR]).filter((t) => t !== undefined));
    if (starts.size > 1) errors.push(`characters: 2026 differs between futures for character ${id}`);
  }
}

function checkIndicatorsAcrossFutures(per: Record<FutureId, IndicatorSeries[]>, errors: string[]) {
  const keys = new Set(FUTURE_IDS.flatMap((f) => per[f].map(seriesKey)));
  for (const key of keys) {
    const starts = FUTURE_IDS.map((f) => per[f].find((s) => seriesKey(s) === key)?.values[FIRST_YEAR]?.value);
    if (starts.every((v) => v !== undefined) && new Set(starts).size > 1)
      errors.push(`indicators: 2026 differs between futures for ${key} (${starts.join(' / ')})`);
  }

  // Futures must feel clearly different (spec anti-goal): key indicators at world level in 2040.
  const missing: string[] = [];
  const flat: string[] = [];
  let distinct = 0;
  for (const id of KEY_INDICATORS) {
    const vals = FUTURE_IDS.map((f) => per[f].find((s) => s.level === 'world' && s.indicator === id)?.values[LAST_YEAR]?.value);
    if (vals.some((v) => v === undefined)) {
      missing.push(id);
      continue;
    }
    const nums = vals as number[];
    const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
    const spread = Math.abs(mean) < 1e-9 ? 0 : (Math.max(...nums) - Math.min(...nums)) / Math.abs(mean);
    if (spread >= MIN_SPREAD - 1e-9) distinct++;
    else flat.push(`${id} ${(spread * 100).toFixed(1)}%`);
  }
  if (distinct < MIN_DISTINCT_KEY_INDICATORS) {
    const detail = [
      flat.length ? `below 10%: ${flat.sort().join(', ')}` : '',
      missing.length ? `missing: ${missing.sort().join(', ')}` : '',
    ]
      .filter(Boolean)
      .join('; ');
    errors.push(
      `indicators: futures too similar: only ${distinct} of ${KEY_INDICATORS.length} key indicators differ by ≥10% at world level in ${LAST_YEAR}, need ${MIN_DISTINCT_KEY_INDICATORS} (${detail})`,
    );
  }
}

function checkHeadlinesAcrossFutures(per: Record<FutureId, Headline[]>, errors: string[]) {
  const opening = (hs: Headline[]) =>
    JSON.stringify(
      hs
        .filter((h) => h.year === FIRST_YEAR)
        .map((h) => [h.level, h.theme, h.title, h.blurb])
        .sort(),
    );
  if (new Set(FUTURE_IDS.map((f) => opening(per[f]))).size > 1)
    errors.push('headlines: 2026 differs between futures (2026 headlines are real events and must be identical)');
}

/** Validate one simulation folder. Returns the errors and the files not written yet. */
export function inspectSimulation(dir: string, options: ValidateOptions = {}): Inspection {
  const full = options.full ?? true;
  const errors: string[] = [];
  const pending: string[] = [];
  const track = <T>(rel: string, l: Loaded<T>) => {
    if (l.status === 'absent') {
      if (full) errors.push(`${rel} missing`);
      else pending.push(rel);
    }
    return ok(l);
  };

  const manifestFile = readFile(dir, SIM_FILES.manifest.path, SIM_FILES.manifest.schema, errors);
  if (manifestFile.status === 'absent') return { errors: [`${SIM_FILES.manifest.path} missing`], pending };
  const manifest = ok(manifestFile);

  const sources = track(SIM_FILES.sources.path, readFile(dir, SIM_FILES.sources.path, SIM_FILES.sources.schema, errors));
  const assumptions = track(
    SIM_FILES.assumptions.path,
    readFile(dir, SIM_FILES.assumptions.path, SIM_FILES.assumptions.schema, errors),
  );
  const refs: Refs = {
    sources: new Set((sources ?? []).map((s) => s.id)),
    assumptions: new Set((assumptions ?? []).map((a) => a.id)),
  };

  if (manifest) checkLikelihoods(manifest, assumptions ? refs : undefined, errors);

  const baseline = track(SIM_FILES.baseline.path, readFile(dir, SIM_FILES.baseline.path, SIM_FILES.baseline.schema, errors));
  baseline?.values.forEach((v) => checkPoint(SIM_FILES.baseline.path, `${seriesKey(v)}`, v, refs, errors));

  const archetypes = track(SIM_FILES.archetypes.path, readFile(dir, SIM_FILES.archetypes.path, SIM_FILES.archetypes.schema, errors));
  if (archetypes) checkArchetypes(SIM_FILES.archetypes.path, archetypes, full, errors);
  const reality = track(
    SIM_FILES.realityCheck.path,
    readFile(dir, SIM_FILES.realityCheck.path, SIM_FILES.realityCheck.schema, errors),
  );
  reality?.forEach((row) => {
    checkYearInRange(SIM_FILES.realityCheck.path, `${seriesKey(row)} ${row.year}`, row.year, errors);
    if (manifest && !manifest.indicators.some((i) => i.id === row.indicator))
      errors.push(`${SIM_FILES.realityCheck.path}: unknown indicator '${row.indicator}' (not in manifest.json indicators)`);
    if (!refs.sources.has(row.source))
      errors.push(`${SIM_FILES.realityCheck.path}: ${seriesKey(row)} ${row.year} unknown source '${row.source}'`);
  });
  const seenRows = new Set<string>();
  reality?.forEach((row) => {
    const key = `${seriesKey(row)} ${row.year}`;
    if (seenRows.has(key)) errors.push(`${SIM_FILES.realityCheck.path}: duplicate row ${key}`);
    seenRows.add(key);
  });

  const indicators = {} as Record<FutureId, IndicatorSeries[] | undefined>;
  const headlines = {} as Record<FutureId, Headline[] | undefined>;
  const characters = {} as Record<FutureId, Character[] | undefined>;
  const stories = {} as Record<FutureId, Story | undefined>;

  for (const f of FUTURE_IDS) {
    const rel = (file: string) => futureFilePath(f, file);
    const read = <K extends keyof typeof FUTURE_FILES>(key: K) =>
      track(rel(FUTURE_FILES[key].file), readFile(dir, rel(FUTURE_FILES[key].file), FUTURE_FILES[key].schema, errors));

    indicators[f] = read('indicators') as IndicatorSeries[] | undefined;
    if (indicators[f] && manifest) checkIndicators(rel(FUTURE_FILES.indicators.file), indicators[f]!, manifest, refs, errors);

    headlines[f] = read('headlines') as Headline[] | undefined;
    headlines[f]?.forEach((h, i) => checkYearInRange(rel(FUTURE_FILES.headlines.file), `headline ${i + 1}`, h.year, errors));

    characters[f] = read('characters') as Character[] | undefined;
    if (characters[f]) checkCharacters(rel(FUTURE_FILES.characters.file), characters[f]!, full, errors);
    if (archetypes)
      for (const c of characters[f] ?? []) {
        const a = archetypes.find((x) => x.id === c.archetype);
        const band = ageBandOf(c.age2026);
        if (!a)
          errors.push(`${rel(FUTURE_FILES.characters.file)}: character ${c.id} archetype '${c.archetype}' is not in ${SIM_FILES.archetypes.path}`);
        else if (a.place !== c.level || a.ageBand !== band)
          errors.push(
            `${rel(FUTURE_FILES.characters.file)}: character ${c.id} (${c.level}, ${band} in ${FIRST_YEAR}) has archetype '${a.id}', not one for ${c.level} ${band}`,
          );
      }

    const mix = read('populationMix') as PopulationMix[] | undefined;
    if (mix) checkPopulationMix(rel(FUTURE_FILES.populationMix.file), mix, errors);

    stories[f] = read('story') as Story | undefined;
  }

  // Stories are checked once their future's indicators and characters have been read.
  for (const f of FUTURE_IDS)
    if (stories[f])
      checkStory(futureFilePath(f, FUTURE_FILES.story.file), stories[f]!, { manifest, indicators: indicators[f], characters: characters[f] }, errors);

  // A calculated life is optional for a simulation. Once one of its files is there, the others are listed as not written yet.
  const lifePaths = [LIFE_FILES.life.path, LIFE_FILES.things.path, LIFE_FILES.city.path, ...PLACE_IDS.map(LIFE_FILES.place.path)];
  const hasLife = lifePaths.some((p) => fs.existsSync(path.join(dir, p)));
  const optional = <T>(rel: string, l: Loaded<T>) => {
    if (hasLife && l.status === 'absent') pending.push(rel);
    return ok(l);
  };
  const life = optional(LIFE_FILES.life.path, readFile(dir, LIFE_FILES.life.path, LIFE_FILES.life.schema, errors));
  if (life) checkLife(life, refs, errors);
  const things = optional(LIFE_FILES.things.path, readFile(dir, LIFE_FILES.things.path, LIFE_FILES.things.schema, errors));
  if (things) checkThings(things, headlines, errors);
  const places = PLACE_IDS.flatMap((id) => {
    const file = LIFE_FILES.place.path(id);
    const place = optional(file, readFile(dir, file, LIFE_FILES.place.schema, errors));
    if (place) checkPlace(id, place, errors);
    return place ?? [];
  });
  const city = optional(LIFE_FILES.city.path, readFile(dir, LIFE_FILES.city.path, LIFE_FILES.city.schema, errors));
  if (city) checkCity(city, headlines, places, errors);

  if (sources) {
    const cited = citedSourceIds([manifest, baseline, assumptions, life, reality, ...FUTURE_IDS.flatMap((f) => [indicators[f], headlines[f]])], sources.map((x) => x.id));
    for (const src of sources)
      if (!cited.has(src.id)) errors.push(`${SIM_FILES.sources.path}: source '${src.id}' is not cited by any number, note or reasoning`);
  }

  if (sources) {
    const ids = sources.map((x) => x.id);
    const asmIds = (assumptions ?? []).map((x) => x.id);
    const files: [string, unknown][] = [
      [SIM_FILES.baseline.path, baseline],
      [SIM_FILES.realityCheck.path, reality],
      [LIFE_FILES.life.path, life],
      ...FUTURE_IDS.map((f): [string, unknown] => [futureFilePath(f, FUTURE_FILES.indicators.file), indicators[f]]),
    ];
    for (const [file, doc] of files) errors.push(...noteProblems(file, doc, ids, asmIds));
    if (assumptions) errors.push(...assumptionTextProblems(SIM_FILES.assumptions.path, assumptions, ids));
  }

  if (baseline) checkFuturesStartAtBaseline(baseline, indicators, errors);

  if (reality) checkRealityAgainstData(reality, baseline, indicators, errors);

  const allIndicators = allFutures(indicators);
  if (allIndicators) checkIndicatorsAcrossFutures(allIndicators, errors);
  const allHeadlines = allFutures(headlines);
  if (allHeadlines) checkHeadlinesAcrossFutures(allHeadlines, errors);
  const allCharacters = allFutures(characters);
  if (allCharacters) checkCharactersAcrossFutures(allCharacters, errors);

  const allStories = allFutures(stories);
  if (allStories) checkStoriesAcrossFutures(allStories, errors);

  return { errors, pending };
}

/** Errors only; an empty list means valid (files not yet written are not errors). */
export function validateSimulation(dir: string, options: ValidateOptions = {}): string[] {
  return inspectSimulation(dir, options).errors;
}

// ---------------------------------------------------------------- CLI

const SIMULATIONS_ROOT = path.join(process.cwd(), 'public', 'simulations');

function report(label: string, { errors, pending }: Inspection): void {
  console.log(`\n${label}`);
  if (errors.length === 0) console.log('  ✓ no errors');
  for (const e of errors) console.log(`  ✗ ${e}`);
  if (pending.length) console.log(`  … ${pending.length} file(s) not written yet: ${pending.join(', ')}`);
}

/** Check <root>/registry.json: it parses, ids are unique, and (full mode) every live entry has its data folder. */
export function checkRegistry(root: string, options: ValidateOptions = {}): string[] {
  const full = options.full ?? true;
  const file = path.join(root, 'registry.json');
  if (!fs.existsSync(file)) return full ? ['registry.json missing'] : [];
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    return [`registry.json: invalid JSON (${(e as Error).message})`];
  }
  const parsed = RegistrySchema.safeParse(raw);
  if (!parsed.success) return describeIssues('registry.json', parsed.error);
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const entry of parsed.data) {
    if (seen.has(entry.id)) errors.push(`registry.json: duplicate id "${entry.id}"`);
    seen.add(entry.id);
    if (full && entry.status === 'live' && !fs.existsSync(path.join(root, entry.id)))
      errors.push(`registry.json: live simulation "${entry.id}" has no data folder (public/simulations/${entry.id}/)`);
  }
  return errors;
}

/** Two lives has its own files and rules; every other folder is a simulation of three futures. */
export function inspectFolder(dir: string, options: ValidateOptions = {}): Inspection {
  return path.basename(path.resolve(dir)) === 'two-lives' ? inspectTwoLives(dir, options) : inspectSimulation(dir, options);
}

function main(argv: string[]): number {
  const full = !argv.includes('--partial');
  const dirs = argv.filter((a) => !a.startsWith('--'));
  let errorCount = 0;

  if (dirs.length > 0) {
    for (const d of dirs) {
      const result = inspectFolder(path.resolve(d), { full });
      report(`${d} (${full ? 'full' : 'partial'} mode)`, result);
      errorCount += result.errors.length;
    }
  } else {
    const registryErrors = checkRegistry(SIMULATIONS_ROOT, { full });
    report('registry.json', { errors: registryErrors, pending: [] });
    errorCount += registryErrors.length;
    const folders = fs.existsSync(SIMULATIONS_ROOT)
      ? fs.readdirSync(SIMULATIONS_ROOT).filter((e) => fs.statSync(path.join(SIMULATIONS_ROOT, e)).isDirectory())
      : [];
    for (const folder of folders) {
      const result = inspectFolder(path.join(SIMULATIONS_ROOT, folder), { full });
      report(`${folder} (${full ? 'full' : 'partial'} mode)`, result);
      errorCount += result.errors.length;
    }
  }

  console.log(errorCount === 0 ? '\nvalidate:data passed' : `\nvalidate:data failed with ${errorCount} error(s)`);
  return errorCount === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv.slice(2)));
}

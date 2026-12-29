import { z } from 'zod';
import { ACTION_IDS, PLACE_IDS, THING_KINDS, type LifeNumberId, type PlaceId } from '../life/numbers';
import { FIRST_YEAR, FUTURE_IDS, LAST_YEAR, YEARS, type FutureId, type Year } from './years';

/*
 * Data shapes for a simulation in the Simulations shell (spec §8).
 * Records keyed by year use string keys ("2026"…"2040") because that is what JSON gives us;
 * the validator, not zod, checks that every year is present so its messages stay specific.
 */

export { FIRST_YEAR, FUTURE_IDS, LAST_YEAR, YEARS, type FutureId, type Year };

export const LEVELS = ['world', 'romania', 'bucharest'] as const;
export const CONFIDENCE = ['projection', 'estimate', 'speculative'] as const;

/** The six indicators the "futures too similar" rule compares at world level in 2040. */
export const KEY_INDICATORS = [
  'happiness',
  'gdpPerPerson',
  'unemployment',
  'tasksAutomatedShare',
  'birthsPerWoman',
  'conflictIntensity',
] as const;

export type Level = (typeof LEVELS)[number];
export type Confidence = (typeof CONFIDENCE)[number];

const futureId = z.enum(FUTURE_IDS);
const level = z.enum(LEVELS);
const lngLat = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);
const nonEmpty = z.string().min(1);
/** A record keyed by year string; completeness is checked by the validator. */
const byYear = <T extends z.ZodTypeAny>(value: T) => z.record(z.string(), value);

export const IndicatorDefSchema = z.object({
  id: nonEmpty,
  label: nonEmpty,
  unit: z.string(),
  theme: nonEmpty,
  description: z.string().optional(),
});

export const ManifestSchema = z.object({
  id: nonEmpty,
  title: nonEmpty,
  description: z.string(),
  firstYear: z.literal(FIRST_YEAR),
  lastYear: z.literal(LAST_YEAR),
  levels: z.array(level).min(1),
  futures: z
    .array(
      z.object({
        id: futureId,
        title: nonEmpty,
        /** Short name for the split bar. */
        shortTitle: z.string().min(1).max(12),
        /** One line for the future's band; only restates the summary. */
        tagline: z.string().min(1).max(60),
        summary: z.string(),
        /**
         * Rough chance (%) that this future is the closest match to what actually happens.
         * The three sum to 100. A judgement, so it always points to an assumption that explains it.
         */
        likelihood: z.object({
          percent: z.number().min(0).max(100),
          confidence: z.literal('speculative'),
          assumption: nonEmpty,
        }),
      }),
    )
    .length(3),
  themes: z.array(nonEmpty),
  indicators: z.array(IndicatorDefSchema),
});

export const SourceSchema = z.object({
  id: nonEmpty,
  title: nonEmpty,
  publisher: nonEmpty,
  year: z.number().int(),
  url: z.url(),
});

export const AssumptionSchema = z.object({
  id: nonEmpty,
  theme: nonEmpty,
  futures: z.array(futureId).min(1),
  text: nonEmpty,
  reasoning: nonEmpty,
});

/** One value with its honesty labels: a confidence and a source id or an assumption id. */
export const IndicatorPointSchema = z.object({
  value: z.number().finite(),
  confidence: z.enum(CONFIDENCE),
  source: z.string().optional(),
  assumption: z.string().optional(),
  note: z.string().optional(),
});

export const BaselineSchema = z.object({
  year: z.literal(FIRST_YEAR),
  values: z.array(
    IndicatorPointSchema.extend({
      level,
      indicator: nonEmpty,
      unit: z.string(),
    }),
  ),
});

export const IndicatorSeriesSchema = z.object({
  level,
  indicator: nonEmpty,
  unit: z.string(),
  values: byYear(IndicatorPointSchema),
});

export const HeadlineSchema = z.object({
  year: z.number().int(),
  level,
  theme: nonEmpty,
  title: nonEmpty,
  blurb: z.string(),
});

export const CharacterSchema = z.object({
  id: nonEmpty,
  name: nonEmpty,
  age2026: z.number().int().min(0).max(110),
  level,
  home: lngLat,
  profile: z.object({
    sex: nonEmpty,
    job: nonEmpty,
    family: nonEmpty,
    bio: z.string(),
  }),
  archetype: nonEmpty,
  /** The year this person dies in this future, when the life plan's base-rate draws say so; updates after it are written from the family's view. */
  diedYear: z.number().int().min(2027).max(2040).optional(),
  years: byYear(z.string()),
});

/** Shares in percent; each distribution sums to 100 ± 0.5 (checked by the validator). */
const shares = z.record(z.string(), z.number().min(0));

export const PopulationMixSchema = z.object({
  level,
  years: byYear(
    z.object({
      ageBands: shares,
      jobFamilies: shares,
      moods: shares,
    }),
  ),
});

export const StorySceneSchema = z.object({
  year: z.number().int(),
  level,
  camera: z.object({ center: lngLat, zoom: z.number().min(0).max(22) }),
  narration: nonEmpty,
  focusIndicators: z.array(z.string()),
  focusCharacters: z.array(z.string()),
  durationMs: z.number().int().positive(),
});

export const StorySchema = z.object({
  future: futureId,
  title: z.string(),
  scenes: z.array(StorySceneSchema),
});

/** "Your 2040": age bands are a person's age in 2026, so a 2040 snapshot describes someone 14 years older. */
export const AGE_BANDS = ['18-29', '30-44', '45-59', '60+'] as const;
export const JOB_FAMILIES = [
  'office',
  'tech',
  'trades',
  'transport',
  'care',
  'education',
  'services',
  'public',
  'farming',
  'student',
  'retired',
] as const;
export const INCOME_BANDS = ['low', 'lower-middle', 'middle', 'upper-middle', 'high'] as const;

const ArchetypeFutureSchema = z.object({
  snapshot: z.object({
    job: nonEmpty,
    incomeBand: z.enum(INCOME_BANDS),
    home: nonEmpty,
    family: nonEmpty,
    health: nonEmpty,
    happiness: z.number().min(0).max(10),
  }),
  path: z.array(z.object({ year: z.number().int(), text: nonEmpty })).min(1),
});

export const ArchetypeSchema = z.object({
  id: nonEmpty,
  ageBand: z.enum(AGE_BANDS),
  jobFamily: z.enum(JOB_FAMILIES),
  place: level,
  label: nonEmpty,
  futures: z.object({
    'ai-boom': ArchetypeFutureSchema,
    fractured: ArchetypeFutureSchema,
    managed: ArchetypeFutureSchema,
  }),
});


/** One reality-check row: what each future simulated for a past year next to what actually happened. */
export const RealityRowSchema = z.object({
  year: z.number().int(),
  level,
  indicator: nonEmpty,
  simulated: z.object({ 'ai-boom': z.number(), fractured: z.number(), managed: z.number() }),
  actual: z.number(),
  /** How solid the published figure itself is: a 2026 'actual' can be a projection or an estimate. */
  confidence: z.enum(CONFIDENCE),
  source: nonEmpty,
  note: z.string().optional(),
});

export type IndicatorDef = z.infer<typeof IndicatorDefSchema>;
export type Manifest = z.infer<typeof ManifestSchema>;
export type Source = z.infer<typeof SourceSchema>;
export type Assumption = z.infer<typeof AssumptionSchema>;
export type IndicatorPoint = z.infer<typeof IndicatorPointSchema>;
export type Baseline = z.infer<typeof BaselineSchema>;
export type IndicatorSeries = z.infer<typeof IndicatorSeriesSchema>;
export type Headline = z.infer<typeof HeadlineSchema>;
export type Character = z.infer<typeof CharacterSchema>;
export type PopulationMix = z.infer<typeof PopulationMixSchema>;
export type StoryScene = z.infer<typeof StorySceneSchema>;
export type Story = z.infer<typeof StorySchema>;
export type AgeBand = (typeof AGE_BANDS)[number];
export type JobFamily = (typeof JOB_FAMILIES)[number];
export type IncomeBand = (typeof INCOME_BANDS)[number];
export type Archetype = z.infer<typeof ArchetypeSchema>;
export type RealityRow = z.infer<typeof RealityRowSchema>;

export type FutureData = {
  indicators: IndicatorSeries[];
  headlines: Headline[];
  characters: Character[];
  populationMix: PopulationMix[];
  story?: Story;
};

export type SimulationData = {
  manifest: Manifest;
  baseline?: Baseline;
  sources: Source[];
  assumptions: Assumption[];
  futures: Record<FutureId, FutureData>;
  archetypes: Archetype[];
  realityCheck: RealityRow[];
};

/**
 * Every data file of a simulation, relative to its folder, with the schema that parses it.
 * The validator and the loader both walk this list, so they never disagree about the layout.
 */
export const SIM_FILES = {
  manifest: { path: 'manifest.json', schema: ManifestSchema },
  baseline: { path: 'baseline-2026.json', schema: BaselineSchema },
  sources: { path: 'sources.json', schema: z.array(SourceSchema) },
  assumptions: { path: 'assumptions.json', schema: z.array(AssumptionSchema) },
  archetypes: { path: 'archetypes.json', schema: z.array(ArchetypeSchema) },
  realityCheck: { path: 'reality-check.json', schema: z.array(RealityRowSchema) },
} as const;

export const FUTURE_FILES = {
  indicators: { file: 'indicators.json', schema: z.array(IndicatorSeriesSchema) },
  headlines: { file: 'headlines.json', schema: z.array(HeadlineSchema) },
  characters: { file: 'characters.json', schema: z.array(CharacterSchema) },
  populationMix: { file: 'population-mix.json', schema: z.array(PopulationMixSchema) },
  story: { file: 'story.json', schema: StorySchema },
} as const;

/** One personal number of the life model: its range, label and where it comes from. */
export const LifeNumberSchema = z.object({
  id: nonEmpty,
  low: z.number().finite(),
  mid: z.number().finite(),
  high: z.number().finite(),
  confidence: z.enum(CONFIDENCE),
  source: z.string().optional(),
  assumption: z.string().optional(),
  /** How the value follows from the source, in one or two sentences. */
  note: nonEmpty,
});
export type LifeNumber = Omit<z.infer<typeof LifeNumberSchema>, 'id'> & { id: LifeNumberId };

/** life.json: every number in src/life/numbers.ts, and the actions the research could not support. */
export const LifeDataSchema = z.object({
  numbers: z.array(LifeNumberSchema),
  droppedActions: z.array(z.object({ id: z.enum(ACTION_IDS), reason: nonEmpty })),
});
export type LifeData = z.infer<typeof LifeDataSchema>;

/** city-things.json: objects on the neighbourhood map, each tied to one Bucharest headline of its future. */
export const CityThingDefSchema = z.object({
  id: nonEmpty,
  kind: z.enum(THING_KINDS),
  future: futureId,
  label: z.string().min(1).max(30),
  /** First and (optional) last year it stands there. */
  from: z.number().int().min(FIRST_YEAR).max(LAST_YEAR),
  to: z.number().int().min(FIRST_YEAR).max(LAST_YEAR).optional(),
  /** Exact title of the headline; its year is `from`. */
  headline: nonEmpty,
  /** The neighbourhoods it stands in. Left out: in all of them. */
  places: z.array(z.enum(PLACE_IDS)).min(1).optional(),
});
export type CityThingDef = z.infer<typeof CityThingDefSchema>;

const metres = z.tuple([z.number().finite(), z.number().finite()]);
const sector = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)]);
const stopKind = z.enum(['metro', 'tram']);
/** places/<id>.json: a neighbourhood prepared from OpenStreetMap, in metres from its centre (x east, y north). */
export const PlaceSchema = z.object({
  id: z.enum(PLACE_IDS),
  name: nonEmpty,
  /** The sector of Bucharest it is in. */
  sector,
  attribution: nonEmpty,
  centre: lngLat,
  buildings: z.array(z.object({ ring: z.array(metres).min(3), height: z.number().positive() })),
  roads: z.array(z.object({ line: z.array(metres).min(2), width: z.number().positive() })),
  parks: z.array(z.array(metres).min(3)),
  water: z.array(z.array(metres).min(3)),
  /** Index of the example building for each home spot. */
  homes: z.object({ start: z.number().int().min(0), cheaper: z.number().int().min(0), bought: z.number().int().min(0) }),
  /** The nearest public transport in the picture. Not every neighbourhood has a metro. */
  stop: z.object({ kind: stopKind, name: nonEmpty, at: metres }),
});
export type Place = z.infer<typeof PlaceSchema>;

/** One metro line, or a section of one that opens later, as drawn on the city view. */
export const CityLineSchema = z.object({
  id: nonEmpty,
  /** What is on the sign: M1, M6. A later section has the name of its line. */
  name: nonEmpty,
  colour: z.string().regex(/^#[0-9a-f]{6}$/),
  /** Track two lines share is the same list of points in both. */
  paths: z.array(z.array(metres).min(2)).min(1),
  /** In the order trains stop; a branch comes last. A later section starts at the station it grows from. */
  stations: z.array(z.object({ name: nonEmpty, at: metres })).min(2),
  /** Left out for what is running in 2026. Otherwise the futures in which it opens; in any other it never does. */
  opens: z.array(z.object({ future: futureId, year: z.number().int().min(FIRST_YEAR).max(LAST_YEAR), /** Exact title of a Bucharest headline of that year. */ headline: nonEmpty })).min(1).optional(),
  /** Drawn by hand from published station lists, because it is not built yet: the way it runs is not exact. */
  approximate: z.literal(true).optional(),
});
/** city.json: Bucharest from above, in metres from `centre` (x east, y north). */
export const CitySchema = z.object({
  attribution: nonEmpty,
  centre: lngLat,
  /** Lakes and wide water, as shapes; the Dâmbovița, as lines. */
  water: z.array(z.array(metres).min(3)),
  river: z.array(z.array(metres).min(2)),
  lines: z.array(CityLineSchema),
  /** The six neighbourhoods, as in their own files. */
  places: z.array(z.object({ id: z.enum(PLACE_IDS), name: nonEmpty, sector, at: metres, stop: z.object({ kind: stopKind, name: nonEmpty }) })),
});
export type CityLine = z.infer<typeof CityLineSchema>;
export type City = z.infer<typeof CitySchema>;

/** Data of a calculated life. Loaded only by the screens that need it. */
export const LIFE_FILES = {
  life: { path: 'life.json', schema: LifeDataSchema },
  things: { path: 'city-things.json', schema: z.array(CityThingDefSchema) },
  city: { path: 'city.json', schema: CitySchema },
  /** One file for each neighbourhood; only the one on show is downloaded. */
  place: { path: (id: PlaceId) => `places/${id}.json`, schema: PlaceSchema },
} as const;

export const futureFilePath = (future: FutureId, file: string) => `futures/${future}/${file}`;

/** Turn zod issues into one readable line per problem, prefixed with the file name. */
/** The list of simulations on the home page (public/simulations/registry.json). */
export const RegistryEntrySchema = z.object({
  id: nonEmpty,
  title: nonEmpty,
  tagline: nonEmpty,
  status: z.enum(['live', 'soon']),
});
export const RegistrySchema = z.array(RegistryEntrySchema);
export type RegistryEntry = z.infer<typeof RegistryEntrySchema>;

export function describeIssues(file: string, error: z.ZodError): string[] {
  return error.issues.map((issue) => `${file}: ${issue.path.join('.') || '(root)'}: ${issue.message}`);
}

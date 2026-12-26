import { z } from 'zod';

/*
 * Data shapes for a simulation in the Simulations shell (spec §8).
 * Records keyed by year use string keys ("2026"…"2040") because that is what JSON gives us;
 * the validator, not zod, checks that every year is present so its messages stay specific.
 */

export const FIRST_YEAR = 2026;
export const LAST_YEAR = 2040;
export const YEARS: readonly number[] = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i);

export const FUTURE_IDS = ['ai-boom', 'fractured', 'managed'] as const;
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

export type FutureId = (typeof FUTURE_IDS)[number];
export type Level = (typeof LEVELS)[number];
export type Confidence = (typeof CONFIDENCE)[number];
/** A simulated year, 2026–2040. */
export type Year = number;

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

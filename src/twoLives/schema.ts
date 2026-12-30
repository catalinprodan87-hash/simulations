/* Two lives: data shapes and vocabulary. The data is public/simulations/two-lives/. */
import { z } from 'zod';
import { CONFIDENCE, SourceSchema, type Source } from '../data/schema';

export const PLACES = ['village', 'bucharest'] as const;
export const MEASURES = ['happiness', 'calm', 'belonging'] as const;
/** The moments of a life, in order: id, age, kind. A setting holds until the next one replaces it; an unsaid moment also asks for a wish. */
export const MOMENTS = [
  ['born', 0, 'setting'], ['afternoon', 7, 'choice'], ['sad', 16, 'unsaid'], ['work', 26, 'choice'],
  ['love', 29, 'unsaid'], ['child', 33, 'choice'], ['now', 40, 'setting'], ['chest', 42, 'choice'],
  ['father', 47, 'unsaid'], ['friend', 51, 'unsaid'], ['partner', 68, 'choice'],
] as const;
export const LAST_AGE = 80;
/** What the bars show: three standard deviations to each side of the average adult in Romania (50). */
export const SCALE = { min: 20, max: 80 } as const;
export const MAX_TEXT_CHARS = 160;

const nonEmpty = z.string().min(1);
const half = z.number().multipleOf(0.5);
export const LevelsSchema = z.tuple([half, half, half]);
export const RefsSchema = z.object({ confidence: z.enum(CONFIDENCE), sources: z.array(nonEmpty), assumptions: z.array(nonEmpty) });
export const OutcomeSchema = RefsSchema.extend({
  chance: z.number().int().min(1).max(99),
  effects: LevelsSchema,
  stays: z.number().min(0).max(1),
  text: nonEmpty,
});
export const CellSchema = z.object({ average: LevelsSchema, note: nonEmpty, outcomes: z.array(OutcomeSchema).min(2).max(3) });
export const OptionSchema = z.object({ label: nonEmpty, village: CellSchema, bucharest: CellSchema });
export const MomentSchema = z.object({
  id: z.enum(MOMENTS.map(([id]) => id)),
  age: z.number().int(),
  kind: z.enum(['setting', 'choice', 'unsaid']),
  title: nonEmpty,
  situation: nonEmpty,
  /** What to do when this happens in real life, shown under every outcome. */
  care: nonEmpty.optional(),
  /** Unsaid moments only: which answer says it. */
  says: z.union([z.literal(0), z.literal(1)]).optional(),
  options: z.tuple([OptionSchema, OptionSchema]),
});
export const TwoLivesAssumptionSchema = z.object({ id: nonEmpty, text: nonEmpty, reasoning: nonEmpty });
const StartSchema = RefsSchema.extend({ levels: LevelsSchema, note: nonEmpty });
export const LifeFileSchema = z.object({
  start: z.object({ village: StartSchema, bucharest: StartSchema }),
  moments: z.array(MomentSchema),
});

export type PlaceKey = (typeof PLACES)[number];
export type Measure = (typeof MEASURES)[number];
export type MomentId = (typeof MOMENTS)[number][0];
/** In the order of MEASURES. */
export type Levels = z.infer<typeof LevelsSchema>;
export type Refs = z.infer<typeof RefsSchema>;
export type Outcome = z.infer<typeof OutcomeSchema>;
export type Cell = z.infer<typeof CellSchema>;
export type Option = z.infer<typeof OptionSchema>;
export type Moment = z.infer<typeof MomentSchema>;
export type TwoLivesAssumption = z.infer<typeof TwoLivesAssumptionSchema>;
export type TwoLivesData = z.infer<typeof LifeFileSchema> & { sources: Source[]; assumptions: TwoLivesAssumption[] };

export const TWO_LIVES_FILES = {
  life: { path: 'life.json', schema: LifeFileSchema },
  sources: { path: 'sources.json', schema: z.array(SourceSchema) },
  assumptions: { path: 'assumptions.json', schema: z.array(TwoLivesAssumptionSchema) },
} as const;

import type { Character, FutureId, Headline, IndicatorPoint, SimulationData } from '../../src/data/schema';
import { FUTURE_IDS, YEARS } from '../../src/data/schema';

type Pt = Partial<IndicatorPoint> & { value: number };
const series = (level: 'world' | 'romania' | 'bucharest', indicator: string, unit: string, byYear: (y: number) => Pt | undefined) => ({
  level,
  indicator,
  unit,
  values: Object.fromEntries(
    YEARS.flatMap((y) => {
      const p = byYear(y);
      return p ? [[String(y), { confidence: 'projection' as const, ...p }]] : [];
    }),
  ),
});

const headline = (future: string, level: Headline['level'], year: number, n: number): Headline => ({
  year,
  level,
  theme: 'work',
  title: `${future} ${level} ${year} headline ${n}`,
  blurb: 'blurb',
});

const maria: Character = {
  id: 'maria',
  name: 'Maria Ionescu',
  age2026: 40,
  level: 'world',
  home: [26, 44],
  profile: { sex: 'F', job: 'Nurse', family: 'Two children', bio: 'Works night shifts.' },
  archetype: 'nurse',
  years: Object.fromEntries(YEARS.map((y) => [String(y), `Maria in ${y}: story`])),
};

/** The same simulation with its futures listed the other way round in the manifest: Managed, Fractured, Boom. */
export function makeReversedData(): SimulationData {
  const data = makeData();
  data.manifest.futures.reverse();
  return data;
}

/** A small hand-built simulation: happiness (all futures), gdp (a gap in 2030, absent in managed), metro (Bucharest only), jobs (trend cases). */
export function makeData(): SimulationData {
  const futures = Object.fromEntries(
    FUTURE_IDS.map((f, i) => {
      const indicators = [
        series('world', 'happiness', '/10', (y) => ({ value: 5 + i + (y - 2026) * 0.1, source: 's1' })),
        ...(f === 'managed'
          ? []
          : [
              series('world', 'gdp', 'k$', (y) =>
                y === 2030 && f === 'ai-boom' ? undefined : { value: 10 + i + (y - 2026), confidence: 'speculative', assumption: 'a1' },
              ),
            ]),
        series('bucharest', 'metro', 'km', (y) => ({ value: 100 + y - 2026 })),
        series('world', 'jobs', '%', (y) => ({ value: { 2026: 100, 2027: 100.5, 2028: 110, 2029: 90 }[y] ?? 90 })),
      ];
      const headlines = [
        ...[1, 2, 3].map((n) => headline(f, 'world', 2030, n)),
        headline(f, 'world', 2031, 1),
        headline(f, 'bucharest', 2030, 1),
      ];
      return [f, { indicators, headlines, characters: [maria], populationMix: [] }];
    }),
  ) as unknown as SimulationData['futures'];

  return {
    manifest: {
      id: 'mini',
      title: 'Mini',
      description: '',
      firstYear: 2026,
      lastYear: 2040,
      levels: ['world', 'romania', 'bucharest'],
      futures: FUTURE_IDS.map((id, i) => ({
        id: id as FutureId,
        title: ['Boom title', 'Fractured title', 'Managed title'][i],
        shortTitle: ['Boom', 'Fractured', 'Managed'][i],
        tagline: ['Boom tagline', 'Fractured tagline', 'Managed tagline'][i],
        summary: ['Boom summary', 'Fractured summary', 'Managed summary'][i],
        likelihood: { percent: [40, 35, 25][i], confidence: 'speculative' as const, assumption: 'a-like' },
      })),
      themes: ['work'],
      indicators: [
        { id: 'happiness', label: 'Happiness', unit: '/10', theme: 'society' },
        { id: 'gdp', label: 'GDP per person', unit: 'k$', theme: 'economy' },
        { id: 'jobs', label: 'Jobs index', unit: '%', theme: 'economy' },
        { id: 'metro', label: 'Metro network', unit: 'km', theme: 'city' },
      ],
    },
    sources: [{ id: 's1', title: 'World Happiness Report', publisher: 'WHR', year: 2024, url: 'https://example.org' }],
    assumptions: [
      { id: 'a1', theme: 'economy', futures: ['ai-boom'], text: 'Growth stays strong', reasoning: 'because' },
      { id: 'a-like', theme: 'meta', futures: ['ai-boom'], text: 'Likelihood guess', reasoning: 'Plain-English reasoning for odds' },
    ],
    futures,
    archetypes: [],
    realityCheck: [],
  };
}

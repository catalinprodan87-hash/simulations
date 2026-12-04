import type { Level, PopulationMix, Year } from '../data/schema';

/** One background figure on the map: a generated example, never a real person. */
export type Figure = { id: string; lngLat: [number, number]; ageBand: string; jobFamily: string; mood: string };

type Bounds = [[number, number], [number, number]];

/** [[west, south], [east, north]] for each level. Figures never leave these. */
export const LEVEL_BOUNDS: Record<Level, Bounds> = {
  world: [[-170, -50], [175, 70]],
  romania: [[20.3, 43.65], [29.65, 48.25]],
  bucharest: [[25.97, 44.34], [26.23, 44.53]],
};

/** Where people live: [lng, lat, weight, spread in degrees]. A rough map of population, not data. */
const ANCHORS: Record<Level, [number, number, number, number][]> = {
  world: [
    [77.2, 28.6, 9, 4], [72.9, 19.1, 7, 4], [88.4, 22.6, 6, 3], [80.3, 13.1, 4, 3], [90.4, 23.8, 5, 2],
    [121.5, 31.2, 7, 3], [116.4, 39.9, 6, 3], [113.3, 23.1, 6, 3], [104.1, 30.7, 5, 3], [139.7, 35.7, 4, 2],
    [127, 37.6, 2, 1.5], [106.8, -6.2, 5, 4], [120.98, 14.6, 3, 2], [100.5, 13.8, 3, 3], [105.8, 21, 3, 2],
    [67, 24.9, 4, 3], [74.3, 31.5, 3, 2], [51.4, 35.7, 2, 3], [31.2, 30, 3, 2], [3.4, 6.5, 5, 4],
    [7.5, 9.1, 3, 4], [36.8, -1.3, 3, 4], [38.7, 9, 3, 3], [28, -26.2, 2, 3], [15.3, -4.3, 3, 4],
    [2.35, 48.86, 3, 4], [13.4, 52.5, 3, 4], [-0.1, 51.5, 2, 3], [37.6, 55.8, 2, 4], [28.9, 41, 2, 3],
    [-74, 40.7, 3, 4], [-118.2, 34, 2, 4], [-87.6, 41.9, 2, 4], [-99.1, 19.4, 4, 3], [-46.6, -23.5, 4, 4],
    [-43.2, -22.9, 2, 3], [-58.4, -34.6, 2, 3], [-77, -12, 2, 3], [-74.1, 4.7, 2, 3], [151.2, -33.9, 1, 3],
  ],
  romania: [
    [26.1, 44.43, 6, 0.25], [23.6, 46.77, 2, 0.35], [27.6, 47.16, 2, 0.35], [21.23, 45.75, 2, 0.35],
    [28.63, 44.18, 2, 0.3], [23.8, 44.32, 1.5, 0.35], [25.6, 45.65, 1.5, 0.3], [28.05, 45.43, 1.2, 0.3],
    [26.02, 44.94, 1.2, 0.25], [21.92, 47.05, 1, 0.3], [26.91, 46.57, 1, 0.3], [24.15, 45.79, 1, 0.3],
    [24.87, 44.86, 1, 0.3], [26.25, 47.65, 1, 0.35], [24.56, 46.54, 1, 0.3], [23.58, 47.66, 0.8, 0.3],
  ],
  bucharest: [
    [26.07, 44.47, 2, 0.025], [26.14, 44.45, 2, 0.025], [26.15, 44.42, 2, 0.025], [26.12, 44.39, 2, 0.025],
    [26.06, 44.4, 2, 0.025], [26.02, 44.43, 2, 0.025], [26.1, 44.435, 2, 0.02],
  ],
};

/** mulberry32: a small, fast, seeded random generator, so the same seed always draws the same crowd. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Pick a key with probability proportional to its share. */
function pick(r: () => number, shares: [string, number][]): string {
  const total = shares.reduce((s, [, v]) => s + v, 0);
  let x = r() * total;
  for (const [k, v] of shares) {
    x -= v;
    if (x < 0) return k;
  }
  return shares[shares.length - 1][0];
}

/** Exactly `count` labels split by share (largest remainder), so the crowd matches the mix. */
function quota(shares: Record<string, number>, count: number): string[] {
  const entries = Object.entries(shares);
  const total = entries.reduce((s, [, v]) => s + v, 0) || 1;
  const raw = entries.map(([k, v]) => ({ k, exact: (v / total) * count }));
  const out = raw.map((e) => ({ k: e.k, n: Math.floor(e.exact), rest: e.exact - Math.floor(e.exact) }));
  let missing = count - out.reduce((s, e) => s + e.n, 0);
  for (const e of [...out].sort((a, b) => b.rest - a.rest)) {
    if (missing-- <= 0) break;
    e.n += 1;
  }
  return out.flatMap((e) => Array<string>(e.n).fill(e.k));
}

function shuffle<T>(items: T[], r: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** Phones (below 768 px) get at most 2,000 dots; larger screens get 3,500. */
export function figureCount(viewportWidth: number): number {
  return viewportWidth < 768 ? 2000 : 3500;
}

/** Jobs that belong to an age: handed to these bands first, in this order, before anyone else gets them. */
const AGE_FIRST: Record<string, string[]> = {
  retired: ['60+', '45-59'],
  student: ['18-29', '30-44'],
};

/**
 * Jobs for the adults, so that both the age mix and the job mix match the data:
 * exact counts per job (quota), "retired" and "student" placed in the ages they belong to, the rest spread at random.
 */
function assignJobs(ages: string[], jobShares: Record<string, number>, r: () => number): string[] {
  const jobs: string[] = ages.map((a) => (a === '0-17' ? 'child' : ''));
  const adults = shuffle(ages.flatMap((a, i) => (a === '0-17' ? [] : [i])), r);
  const adultShares = Object.fromEntries(Object.entries(jobShares).filter(([k]) => k !== 'child'));
  const labels = quota(adultShares, adults.length);
  const remaining = new Map<string, number>();
  for (const l of labels) remaining.set(l, (remaining.get(l) ?? 0) + 1);

  for (const [job, bands] of Object.entries(AGE_FIRST)) {
    for (const band of bands) {
      for (const i of adults) {
        if ((remaining.get(job) ?? 0) === 0) break;
        if (jobs[i] === '' && ages[i] === band) {
          jobs[i] = job;
          remaining.set(job, remaining.get(job)! - 1);
        }
      }
    }
  }
  // Whatever is left of those two (only if their bands are too small) joins the general pool.
  const rest = shuffle(
    [...remaining].flatMap(([job, n]) => Array<string>(n).fill(job)),
    r,
  );
  for (const i of adults) if (jobs[i] === '') jobs[i] = rest.pop() ?? 'home';
  return jobs;
}

/**
 * The crowd for one level and year, built from that year's population mix.
 * Positions depend only on the seed, so the crowd stays in place while who they are changes year to year.
 */
export function generateFigures(mix: PopulationMix[], level: Level, year: Year, count: number, seed: number): Figure[] {
  const shares = mix.find((m) => m.level === level)?.years[String(year)];
  if (!shares || count <= 0) return [];

  const place = rng(seed);
  const anchors = ANCHORS[level];
  const weights = anchors.map((a, i) => [String(i), a[2]] as [string, number]);
  const [[w, s], [e, n]] = LEVEL_BOUNDS[level];
  const positions = Array.from({ length: count }, (): [number, number] => {
    const [lng, lat, , spread] = anchors[Number(pick(place, weights))];
    return [clamp(lng + gauss(place) * spread, w, e), clamp(lat + gauss(place) * spread * 0.75, s, n)];
  });

  const who = rng(seed * 31 + year);
  const ages = shuffle(quota(shares.ageBands, count), who);
  const jobs = assignJobs(ages, shares.jobFamilies, who);
  const moods = Object.entries(shares.moods);

  return positions.map((lngLat, i) => ({ id: `f${i}`, lngLat, ageBand: ages[i], jobFamily: jobs[i], mood: pick(who, moods) }));
}

/** A gentle wander around a home point; each figure has its own rhythm. Never further than `amp`. */
export function drift(home: [number, number], index: number, t: number, amp: number): [number, number] {
  const phase = index * 2.399963; // golden angle, so neighbours do not move in step
  const speed = 0.00025 + (index % 7) * 0.00003;
  return [
    home[0] + amp * Math.sin(t * speed + phase) * 0.7071,
    home[1] + amp * Math.cos(t * speed * 0.8 + phase) * 0.7071,
  ];
}

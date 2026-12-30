import type { z } from 'zod';
import { simulationBaseUrl } from '../data/load';
import { describeIssues } from '../data/schema';
import { TWO_LIVES_FILES, type TwoLivesData } from './schema';

async function fetchFile<S extends z.ZodTypeAny>({ path, schema }: { path: string; schema: S }): Promise<z.infer<S>> {
  const res = await fetch(simulationBaseUrl('two-lives') + path);
  if (!res.ok) throw new Error(`${path}: the server answered ${res.status}`);
  const parsed = schema.safeParse(await res.json());
  if (!parsed.success) throw new Error(describeIssues(path, parsed.error).join('\n'));
  return parsed.data;
}

let cache: Promise<TwoLivesData> | undefined;

/** The data of Two lives, fetched once. A failed load is forgotten, so it can be tried again. */
export function loadTwoLives(): Promise<TwoLivesData> {
  cache ??= Promise.all([fetchFile(TWO_LIVES_FILES.life), fetchFile(TWO_LIVES_FILES.sources), fetchFile(TWO_LIVES_FILES.assumptions)])
    .then(([life, sources, assumptions]) => ({ ...life, sources, assumptions }))
    .catch((error: unknown) => {
      cache = undefined;
      throw error;
    });
  return cache;
}

/** For tests. */
export const clearTwoLivesCache = (): void => {
  cache = undefined;
};

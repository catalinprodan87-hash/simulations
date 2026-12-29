import { existsSync, readFileSync } from 'node:fs';
import { testLifeData } from '../../life/testNumbers';

const TEST_ASSUMPTION = { id: 'a-life-test', theme: 'jobs', futures: ['managed'], text: 'A value for tests only.', reasoning: 'Not researched.' };

/** The app's real files, with test numbers for the life model. A path that ends with one of `gone` is missing. */
export function serveFiles(...gone: string[]) {
  vi.stubGlobal('fetch', async (url: string) => {
    const rel = url.slice(url.indexOf('/simulations/', 5) >= 0 ? url.lastIndexOf('simulations/') : 0);
    const file = `public/${rel}`;
    const answer = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
    if (gone.some((g) => rel.endsWith(g))) return new Response('', { status: 404 });
    if (rel.endsWith('/life.json')) return answer(testLifeData());
    if (!existsSync(file)) return new Response('', { status: 404 });
    const body = JSON.parse(readFileSync(file, 'utf8'));
    return answer(rel.endsWith('/assumptions.json') ? [...body, TEST_ASSUMPTION] : body);
  });
}

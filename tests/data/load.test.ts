import fs from 'node:fs';
import path from 'node:path';
import { vi } from 'vitest';
import { loadFailure } from '../../src/ui/LoadError';
import { clearSimulationCache, loadCity, loadLife, loadPlace, loadSimulation, SimulationNotFoundError } from '../../src/data/load';

const FIXTURE = path.join(__dirname, 'fixtures', 'mini-sim');
const PREFIX = `${import.meta.env.BASE_URL}simulations/mini-sim/`;

/** Serve the fixture through a mocked fetch; `skip` paths answer like a dev server's HTML fallback or a 404. */
function serveFixture(skip: Record<string, 'html' | 404 | 500 | 'badjson'> = {}) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    const rel = url.startsWith(PREFIX) ? url.slice(PREFIX.length) : url;
    if (skip[rel] === 404) return new Response('Not found', { status: 404 });
    if (skip[rel] === 500) return new Response('Server error', { status: 500 });
    if (skip[rel] === 'badjson')
      return new Response('{ not json', { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (skip[rel] === 'html')
      return new Response('<!doctype html><html></html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
    const file = path.join(FIXTURE, rel);
    if (!fs.existsSync(file)) return new Response('Not found', { status: 404 });
    return new Response(fs.readFileSync(file, 'utf8'), { status: 200, headers: { 'Content-Type': 'application/json' } });
  });
}

describe('loadSimulation', () => {
  beforeEach(() => clearSimulationCache());

  it('loads and parses every file of a complete simulation', async () => {
    serveFixture();
    const data = await loadSimulation('mini-sim');
    expect(data.manifest.title).toBe('Mini simulation');
    expect(data.manifest.futures.map((f) => f.likelihood.percent)).toEqual([40, 35, 25]);
    expect(data.sources.map((s) => s.id)).toEqual(['wpp2024']);
    expect(Object.keys(data.futures).sort()).toEqual(['ai-boom', 'fractured', 'managed']);
    expect(data.futures.fractured.indicators.length).toBeGreaterThan(0);
    expect(data.futures.managed.characters[0].years['2030']).toContain('2030');
    expect(data.futures['ai-boom'].story?.scenes).toHaveLength(12);
    expect(data.archetypes).toHaveLength(3);
    expect(data.realityCheck).toHaveLength(1);
  });

  it('treats a missing optional file (404 or an HTML fallback) as absent, not as a failure', async () => {
    serveFixture({ 'futures/ai-boom/story.json': 'html', 'archetypes.json': 404 });
    const data = await loadSimulation('mini-sim');
    expect(data.futures['ai-boom'].story).toBeUndefined();
    expect(data.futures.fractured.story?.scenes).toHaveLength(12);
    expect(data.archetypes).toEqual([]);
  });

  it('rejects when the manifest is missing', async () => {
    serveFixture({ 'manifest.json': 404 });
    await expect(loadSimulation('mini-sim')).rejects.toBeInstanceOf(SimulationNotFoundError);
  });

  it('rejects with the file name when a present file fails its schema', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const rel = String(input).slice(PREFIX.length);
      if (rel === 'sources.json')
        return new Response(JSON.stringify([{ id: 1 }]), { headers: { 'Content-Type': 'application/json' } });
      const file = path.join(FIXTURE, rel);
      return fs.existsSync(file)
        ? new Response(fs.readFileSync(file, 'utf8'), { headers: { 'Content-Type': 'application/json' } })
        : new Response('', { status: 404 });
    });
    await expect(loadSimulation('mini-sim')).rejects.toThrow(/sources\.json/);
  });

  it('caches per id: two calls fetch each file once', async () => {
    const spy = serveFixture();
    const [a, b] = [await loadSimulation('mini-sim'), await loadSimulation('mini-sim')];
    expect(b).toBe(a);
    const urls = spy.mock.calls.map((c) => String(c[0]));
    expect(new Set(urls).size).toBe(urls.length);
  });

  it('evicts a rejected load so the next call retries', async () => {
    serveFixture({ 'manifest.json': 404 });
    await expect(loadSimulation('mini-sim')).rejects.toThrow(/manifest/);
    vi.restoreAllMocks();
    serveFixture();
    expect((await loadSimulation('mini-sim')).manifest.title).toBe('Mini simulation');
  });

  it('a 500 on the manifest is a failed load, not "not found"', async () => {
    serveFixture({ 'manifest.json': 500 });
    const error = await loadSimulation('mini-sim').then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(SimulationNotFoundError);
    expect(loadFailure(error)).toBe('failed');
  });

  it('a 500 on one future file rejects the load, and the next call retries', async () => {
    serveFixture({ 'futures/managed/indicators.json': 500 });
    await expect(loadSimulation('mini-sim')).rejects.toThrow(/indicators\.json/);
    vi.restoreAllMocks();
    serveFixture();
    expect((await loadSimulation('mini-sim')).futures.managed.indicators.length).toBeGreaterThan(0);
  });

  it('a JSON content-type with a body that is not JSON rejects', async () => {
    serveFixture({ 'futures/fractured/headlines.json': 'badjson' });
    await expect(loadSimulation('mini-sim')).rejects.toThrow(/headlines\.json/);
  });
});

describe('the files of a calculated life', () => {
  const REAL = path.join(process.cwd(), 'public', 'simulations', 'mankind-2040');
  const asked: string[] = [];
  /** The app's own files; a path in `fail` answers with that status. */
  const serve = (fail: Record<string, number> = {}, swap: Record<string, string> = {}) => {
    asked.length = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const rel = String(input).split('/mankind-2040/')[1];
      asked.push(rel);
      if (fail[rel]) return new Response('', { status: fail[rel] });
      return new Response(fs.readFileSync(path.join(REAL, swap[rel] ?? rel), 'utf8'), { headers: { 'Content-Type': 'application/json' } });
    });
  };
  beforeEach(() => clearSimulationCache());

  it('loads the life without any map', async () => {
    serve();
    const life = await loadLife('mankind-2040');
    expect(life.life.numbers.length).toBeGreaterThan(50);
    expect(asked.sort()).toEqual(['city-things.json', 'life.json']);
  });
  it('downloads only the neighbourhood asked for, and only once', async () => {
    serve();
    const [a, b] = [await loadPlace('mankind-2040', 'rahova'), await loadPlace('mankind-2040', 'rahova')];
    expect(a).toBe(b);
    expect(a.stop.kind).toBe('tram');
    expect(asked).toEqual(['places/rahova.json']);
    expect((await loadPlace('mankind-2040', 'obor')).name).toBe('Obor');
  });
  it('tries a failed neighbourhood again, and leaves the others alone', async () => {
    serve({ 'places/obor.json': 500 });
    await expect(loadPlace('mankind-2040', 'obor')).rejects.toThrow(/obor\.json/);
    await loadPlace('mankind-2040', 'titan');
    serve();
    expect((await loadPlace('mankind-2040', 'obor')).id).toBe('obor');
    await loadPlace('mankind-2040', 'titan');
    expect(asked).toEqual(['places/obor.json']);
  });
  it('rejects a missing neighbourhood and a file that holds another one', async () => {
    serve({ 'places/obor.json': 404 }, { 'places/berceni.json': 'places/titan.json' });
    await expect(loadPlace('mankind-2040', 'obor')).rejects.toThrow(/missing/);
    await expect(loadPlace('mankind-2040', 'berceni')).rejects.toThrow(/holds "titan"/);
  });
  it('loads the city once, and again after a failure', async () => {
    serve({ 'city.json': 500 });
    await expect(loadCity('mankind-2040')).rejects.toThrow(/city\.json/);
    serve();
    const city = await loadCity('mankind-2040');
    expect(city.places).toHaveLength(6);
    expect(await loadCity('mankind-2040')).toBe(city);
    expect(asked).toEqual(['city.json']);
  });
});

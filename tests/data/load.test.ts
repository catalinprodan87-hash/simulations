import fs from 'node:fs';
import path from 'node:path';
import { vi } from 'vitest';
import { loadSimulation } from '../../src/data/load';

const FIXTURE = path.join(__dirname, 'fixtures', 'mini-sim');
const PREFIX = `${import.meta.env.BASE_URL}simulations/mini-sim/`;

/** Serve the fixture through a mocked fetch; `skip` paths answer like a dev server's HTML fallback or a 404. */
function serveFixture(skip: Record<string, 'html' | 404> = {}) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    const rel = url.startsWith(PREFIX) ? url.slice(PREFIX.length) : url;
    if (skip[rel] === 404) return new Response('Not found', { status: 404 });
    if (skip[rel] === 'html')
      return new Response('<!doctype html><html></html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
    const file = path.join(FIXTURE, rel);
    if (!fs.existsSync(file)) return new Response('Not found', { status: 404 });
    return new Response(fs.readFileSync(file, 'utf8'), { status: 200, headers: { 'Content-Type': 'application/json' } });
  });
}

describe('loadSimulation', () => {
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
    expect(data.archetypes).toHaveLength(1);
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
    await expect(loadSimulation('mini-sim')).rejects.toThrow(/manifest/);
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
});

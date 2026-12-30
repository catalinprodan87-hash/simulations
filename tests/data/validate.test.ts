// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkRegistry, inspectFolder, inspectSimulation, validateSimulation } from '../../scripts/validate-data';
import { RegistrySchema } from '../../src/data/schema';

const FIXTURE = path.join(__dirname, 'fixtures', 'mini-sim');
const tmpDirs: string[] = [];

/** A fresh, writable copy of the mini-sim fixture. */
function copyFixture(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mini-sim-'));
  fs.cpSync(FIXTURE, dir, { recursive: true });
  tmpDirs.push(dir);
  return dir;
}

/** Read a JSON file of the copy, let `fn` change it in place, write it back. */
function mutate(dir: string, rel: string, fn: (data: any) => void) {
  const file = path.join(dir, rel);
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  fn(data);
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

const FUTURES = ['ai-boom', 'fractured', 'managed'] as const;
const series = (data: any[], level: string, indicator: string) =>
  data.find((s) => s.level === level && s.indicator === indicator);

function errorsFor(dir: string, full = false) {
  return validateSimulation(dir, { full });
}

afterEach(() => {
  while (tmpDirs.length) fs.rmSync(tmpDirs.pop()!, { recursive: true, force: true });
});

describe('validateSimulation', () => {
  it('fixture valid → []', () => {
    expect(errorsFor(copyFixture())).toEqual([]);
  });

  it('year gap → "missing year 2031"', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/ai-boom/indicators.json', (d) => {
      delete series(d, 'world', 'happiness').values['2031'];
    });
    expect(errorsFor(dir).join('\n')).toContain('missing year 2031');
  });

  it('a year outside 2026–2040 → "unexpected year 2041"', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/managed/characters.json', (d) => {
      d[0].years['2041'] = 'Too late.';
    });
    expect(errorsFor(dir).join('\n')).toContain('unexpected year 2041');
  });

  it('value without a source or assumption → "no source or assumption"', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/fractured/indicators.json', (d) => {
      const v = series(d, 'world', 'gdpPerPerson').values['2035'];
      delete v.assumption;
      delete v.source;
    });
    expect(errorsFor(dir).join('\n')).toContain('no source or assumption');
  });

  it('baseline value without a source or assumption → "no source or assumption"', () => {
    const dir = copyFixture();
    mutate(dir, 'baseline-2026.json', (d) => {
      delete d.values[0].source;
    });
    expect(errorsFor(dir).join('\n')).toContain('no source or assumption');
  });

  it('source id not in sources.json → "unknown source"', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/managed/indicators.json', (d) => {
      series(d, 'world', 'happiness').values['2026'].source = 'made-up';
    });
    expect(errorsFor(dir).join('\n')).toContain('unknown source');
  });

  it('assumption id not in assumptions.json → "unknown assumption"', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/managed/indicators.json', (d) => {
      series(d, 'world', 'happiness').values['2030'].assumption = 'a-nope';
    });
    expect(errorsFor(dir).join('\n')).toContain('unknown assumption');
  });

  it('a confidence label outside the three allowed → schema error naming "confidence"', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/ai-boom/indicators.json', (d) => {
      series(d, 'world', 'happiness').values['2030'].confidence = 'guess';
    });
    expect(errorsFor(dir).join('\n')).toMatch(/indicators\.json.*confidence/);
  });

  it('character update > 280 chars → "update too long"', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/ai-boom/characters.json', (d) => {
      d[1].years['2033'] = 'x'.repeat(281);
    });
    expect(errorsFor(dir).join('\n')).toContain('update too long');
  });

  it('character missing from one future → "character c01 missing in fractured"', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/fractured/characters.json', (d) => {
      d.splice(
        d.findIndex((c: any) => c.id === 'c01'),
        1,
      );
    });
    expect(errorsFor(dir).join('\n')).toContain('character c01 missing in fractured');
  });

  it('character count ≠ 10 per level (full-data mode only) → "expected 10 characters at romania"', () => {
    const dir = copyFixture();
    expect(errorsFor(dir, true).join('\n')).toContain('expected 10 characters at romania');
    expect(errorsFor(dir, false).join('\n')).not.toContain('expected 10 characters');
  });

  it('population shares not summing to 100 ± 0.5 → "shares sum"', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/ai-boom/population-mix.json', (d) => {
      d[0].years['2036'].moods.good = 31; // 101
    });
    expect(errorsFor(dir).join('\n')).toContain('shares sum');
  });

  it('shares within ± 0.5 of 100 are accepted', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/ai-boom/population-mix.json', (d) => {
      d[0].years['2036'].moods.good = 30.4;
    });
    expect(errorsFor(dir)).toEqual([]);
  });

  it('story with fewer than 12 scenes → "story length"', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/managed/story.json', (d) => {
      d.scenes = d.scenes.slice(0, 11);
      d.scenes.forEach((s: any) => (s.durationMs = 16000)); // 176 s, inside the time window
    });
    expect(errorsFor(dir).join('\n')).toContain('story length');
  });

  it('story total duration outside 150,000–210,000 ms → "story length"', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/managed/story.json', (d) => {
      d.scenes.forEach((s: any) => (s.durationMs = 18000)); // 12 × 18 s = 216 s
    });
    expect(errorsFor(dir).join('\n')).toContain('story length');
  });

  it('story caption > 240 chars → "narration too long"', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/ai-boom/story.json', (d) => {
      d.scenes[3].narration = 'y'.repeat(241);
    });
    expect(errorsFor(dir).join('\n')).toContain('narration too long');
  });

  describe('story focus, camera and years', () => {
    const story = (_dir: string, f = 'ai-boom') => `futures/${f}/story.json`;

    it('a scene with no focus indicator → "focusIndicators"', () => {
      const dir = copyFixture();
      mutate(dir, story(dir), (d) => (d.scenes[0].focusIndicators = []));
      expect(errorsFor(dir).join('\n')).toContain('scene 1 focusIndicators');
    });

    it('a scene with more than 3 focus indicators → "focusIndicators"', () => {
      const dir = copyFixture();
      mutate(dir, story(dir), (d) => (d.scenes[0].focusIndicators = ['happiness', 'gdpPerPerson', 'unemployment', 'conflictIntensity']));
      expect(errorsFor(dir).join('\n')).toContain('scene 1 focusIndicators');
    });

    it('a focus indicator that is not in the manifest → "unknown indicator"', () => {
      const dir = copyFixture();
      mutate(dir, story(dir), (d) => (d.scenes[0].focusIndicators = ['nope']));
      expect(errorsFor(dir).join('\n')).toContain("scene 1 focus indicator 'nope' is not in manifest.json");
    });

    it('a focus indicator with no data at the scene level → "no data at"', () => {
      const dir = copyFixture();
      // happiness exists only at world level in the fixture; scene 2 is at Romania.
      mutate(dir, story(dir), (d) => (d.scenes[1].focusIndicators = ['happiness']));
      expect(errorsFor(dir).join('\n')).toContain("scene 2 focus indicator 'happiness' has no data at romania");
    });

    it('a scene with no focus character → "focusCharacters"', () => {
      const dir = copyFixture();
      mutate(dir, story(dir), (d) => (d.scenes[0].focusCharacters = []));
      expect(errorsFor(dir).join('\n')).toContain('scene 1 focusCharacters');
    });

    it('a scene with more than 2 focus characters → "focusCharacters"', () => {
      const dir = copyFixture();
      mutate(dir, story(dir), (d) => (d.scenes[0].focusCharacters = ['c01', 'c02', 'c03']));
      expect(errorsFor(dir).join('\n')).toContain('scene 1 focusCharacters');
    });

    it('a focus character that does not exist in that future → "unknown character"', () => {
      const dir = copyFixture();
      mutate(dir, story(dir), (d) => (d.scenes[0].focusCharacters = ['zz']));
      expect(errorsFor(dir).join('\n')).toContain("scene 1 focus character 'zz' is not in futures/ai-boom/characters.json");
    });

    it('a focus character who lives at another level than the scene → "lives at"', () => {
      const dir = copyFixture();
      // c01 lives at world level; scene 2 is at Romania, where the map would not show them.
      mutate(dir, story(dir), (d) => (d.scenes[1].focusCharacters = ['c01']));
      expect(errorsFor(dir).join('\n')).toContain("scene 2 focus character 'c01' lives at world, not romania");
    });

    it('a focus character who has already died by the scene year → "died in"', () => {
      const dir = copyFixture();
      // Scene 4 (2029, world) follows c01; c01 dies in 2028 in this copy.
      mutate(dir, 'futures/ai-boom/characters.json', (d) => (d.find((c: any) => c.id === 'c01').diedYear = 2028));
      expect(errorsFor(dir).join('\n')).toContain("scene 4 focus character 'c01' died in 2028");
    });

    it('a death year outside 2027–2040 → schema error naming "diedYear"', () => {
      const dir = copyFixture();
      mutate(dir, 'futures/ai-boom/characters.json', (d) => (d[0].diedYear = 2026));
      expect(errorsFor(dir).join('\n')).toContain('diedYear');
    });

    it('a camera zoom outside the scene level band → "camera zoom"', () => {
      const dir = copyFixture();
      mutate(dir, story(dir), (d) => (d.scenes[0].camera.zoom = 7)); // a world scene zoomed to the Romania band
      expect(errorsFor(dir).join('\n')).toContain('scene 1 camera zoom 7 is in the romania band, not world');
    });

    it('years going backwards → "goes back"', () => {
      const dir = copyFixture();
      mutate(dir, story(dir), (d) => (d.scenes[4].year = 2027));
      expect(errorsFor(dir).join('\n')).toContain('scene 5 year 2027 goes back');
    });

    it('a story that does not start in 2026 → "first scene"', () => {
      const dir = copyFixture();
      mutate(dir, story(dir), (d) => (d.scenes[0].year = 2027));
      expect(errorsFor(dir).join('\n')).toContain('first scene is 2027, expected 2026');
    });

    it('a story that does not end in 2040 → "last scene"', () => {
      const dir = copyFixture();
      mutate(dir, story(dir), (d) => (d.scenes[d.scenes.length - 1].year = 2039));
      expect(errorsFor(dir).join('\n')).toContain('last scene is 2039, expected 2040');
    });

    it('fewer than 3 characters in every story → "recurring"', () => {
      const dir = copyFixture();
      // Only c01 is followed in managed, so c02 and c03 no longer appear in all three stories.
      mutate(dir, story(dir, 'managed'), (d) => d.scenes.forEach((s: any) => (s.focusCharacters = s.focusCharacters.filter((c: string) => c === 'c01'))));
      expect(errorsFor(dir).join('\n')).toMatch(/stories: only \d recurring characters/);
    });

    it('the recurrence rule waits until all three stories exist', () => {
      const dir = copyFixture();
      fs.rmSync(path.join(dir, 'futures/managed/story.json'));
      mutate(dir, story(dir), (d) => d.scenes.forEach((s: any) => (s.focusCharacters = s.focusCharacters.slice(0, 1))));
      expect(errorsFor(dir).join('\n')).not.toContain('recurring');
    });
  });

  it('futures too similar: fewer than 4 of the 6 key indicators spread ≥ 10% at world level in 2040 → "futures too similar"', () => {
    const dir = copyFixture();
    for (const f of FUTURES) {
      mutate(dir, `futures/${f}/indicators.json`, (d) => {
        series(d, 'world', 'gdpPerPerson').values['2040'].value = 30000;
        series(d, 'world', 'unemployment').values['2040'].value = 6;
        series(d, 'world', 'happiness').values['2040'].value = 5.5;
      });
    }
    expect(errorsFor(dir).join('\n')).toContain('futures too similar');
  });

  it('a key indicator missing from a future is named as missing, not as too similar', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/fractured/indicators.json', (d) => {
      const i = d.findIndex((s: any) => s.level === 'world' && s.indicator === 'conflictIntensity');
      d.splice(i, 1);
    });
    const errors = errorsFor(dir).join('\n');
    expect(errors).not.toContain('futures too similar'); // still 4 of 6 differ
    const dir2 = copyFixture();
    for (const f of FUTURES) {
      mutate(dir2, `futures/${f}/indicators.json`, (d) => {
        for (const id of ['conflictIntensity', 'tasksAutomatedShare', 'unemployment']) {
          d.splice(
            d.findIndex((s: any) => s.level === 'world' && s.indicator === id),
            1,
          );
        }
      });
    }
    const errors2 = errorsFor(dir2).join('\n');
    expect(errors2).toContain('futures too similar');
    expect(errors2).toContain('missing: conflictIntensity, tasksAutomatedShare, unemployment');
  });

  it('an indicator id not in the manifest catalog → "unknown indicator" (catches gdp_per_person vs gdpPerPerson)', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/ai-boom/indicators.json', (d) => {
      series(d, 'world', 'gdpPerPerson').indicator = 'gdp_per_person';
    });
    expect(errorsFor(dir).join('\n')).toContain("unknown indicator 'gdp_per_person'");
  });

  it('the same level and indicator twice in one file → "duplicate series"', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/managed/indicators.json', (d) => {
      d.push(structuredClone(series(d, 'world', 'happiness')));
    });
    expect(errorsFor(dir).join('\n')).toContain('duplicate series world/happiness');
  });

  it('future likelihoods not summing to 100 ± 0.5 → "likelihoods sum"', () => {
    const dir = copyFixture();
    mutate(dir, 'manifest.json', (d) => {
      d.futures[2].likelihood.percent = 30; // 40 + 35 + 30 = 105
    });
    expect(errorsFor(dir).join('\n')).toContain('likelihoods sum to 105');
  });

  it('a future likelihood without a known assumption → "unknown assumption"', () => {
    const dir = copyFixture();
    mutate(dir, 'manifest.json', (d) => {
      d.futures[0].likelihood.assumption = 'a-nope';
    });
    expect(errorsFor(dir).join('\n')).toMatch(/manifest\.json: ai-boom likelihood unknown assumption 'a-nope'/);
  });

  it('a future likelihood not labelled speculative → schema error naming "likelihood.confidence"', () => {
    const dir = copyFixture();
    mutate(dir, 'manifest.json', (d) => {
      d.futures[0].likelihood.confidence = 'projection';
    });
    expect(errorsFor(dir).join('\n')).toMatch(/manifest\.json: futures\.0\.likelihood\.confidence/);
  });

  it('a future without a likelihood → schema error naming "likelihood"', () => {
    const dir = copyFixture();
    mutate(dir, 'manifest.json', (d) => {
      delete d.futures[1].likelihood;
    });
    expect(errorsFor(dir).join('\n')).toMatch(/manifest\.json: futures\.1\.likelihood/);
  });

  it('a future without a tagline → schema error naming "futures.1.tagline"', () => {
    const dir = copyFixture();
    mutate(dir, 'manifest.json', (d) => {
      delete d.futures[1].tagline;
    });
    expect(errorsFor(dir).join('\n')).toContain('futures.1.tagline');
  });

  it('a shortTitle over 12 characters is rejected; exactly 12 passes', () => {
    const dir = copyFixture();
    mutate(dir, 'manifest.json', (d) => {
      d.futures[0].shortTitle = 'x'.repeat(13);
    });
    expect(errorsFor(dir).join('\n')).toContain('futures.0.shortTitle');
    mutate(dir, 'manifest.json', (d) => {
      d.futures[0].shortTitle = 'x'.repeat(12);
    });
    expect(errorsFor(dir).join('\n')).not.toContain('futures.0.shortTitle');
  });

  it('a tagline over 60 characters is rejected; exactly 60 passes', () => {
    const dir = copyFixture();
    mutate(dir, 'manifest.json', (d) => {
      d.futures[0].tagline = 'x'.repeat(61);
    });
    expect(errorsFor(dir).join('\n')).toContain('futures.0.tagline');
    mutate(dir, 'manifest.json', (d) => {
      d.futures[0].tagline = 'x'.repeat(60);
    });
    expect(errorsFor(dir).join('\n')).not.toContain('futures.0.tagline');
  });

  it('2026 values differ between futures → "2026 differs between futures"', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/fractured/indicators.json', (d) => {
      series(d, 'world', 'happiness').values['2026'].value = 5.7;
    });
    expect(errorsFor(dir).join('\n')).toContain('2026 differs between futures');
  });

  it('2026 headlines differ between futures → "2026 differs between futures"', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/managed/headlines.json', (d) => {
      d[0].title = 'A different 2026';
    });
    expect(errorsFor(dir).join('\n')).toContain('2026 differs between futures');
  });

  it('a character 2026 update that differs between futures → "2026 differs between futures"', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/ai-boom/characters.json', (d) => {
      d[2].years['2026'] = 'A different start.';
    });
    expect(errorsFor(dir).join('\n')).toContain('2026 differs between futures');
  });

  it('population totals out of order (Bucharest ≥ Romania) → "population order"', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/ai-boom/indicators.json', (d) => {
      series(d, 'bucharest', 'population').values['2034'].value = 3e7;
    });
    expect(errorsFor(dir).join('\n')).toContain('population order');
  });
});

describe('every source is cited somewhere', () => {
  const extra = { id: 'unused-src', title: 'Unused', publisher: 'Nobody', year: 2020, url: 'https://example.org/unused' };
  const withExtra = () => {
    const dir = copyFixture();
    mutate(dir, 'sources.json', (d) => d.push(extra));
    return dir;
  };

  it('a source that nothing references → "source \'unused-src\' is not cited"', () => {
    expect(errorsFor(withExtra()).join('\n')).toContain("sources.json: source 'unused-src' is not cited");
  });
  it('a "(source id)" in a note counts as a citation', () => {
    const dir = withExtra();
    const note = 'Read from the report (source unused-src) as published.';
    const first = (d: any) => d.values[0];
    mutate(dir, 'baseline-2026.json', (d) => {
      first(d).note = note;
    });
    // The futures repeat the baseline's 2026 point exactly, so the note changes there too.
    const base = JSON.parse(fs.readFileSync(path.join(dir, 'baseline-2026.json'), 'utf8')).values[0];
    for (const f of FUTURES)
      mutate(dir, `futures/${f}/indicators.json`, (d) => {
        series(d, base.level, base.indicator).values['2026'].note = note;
      });
    expect(errorsFor(dir)).toEqual([]);
  });
  it('a [id] in assumption reasoning counts as a citation', () => {
    const dir = withExtra();
    mutate(dir, 'assumptions.json', (d) => {
      d[0].reasoning += ' See [unused-src].';
    });
    expect(errorsFor(dir)).toEqual([]);
  });
  it('an id inside a longer id does not count as cited (abc vs abc-2)', () => {
    const dir = copyFixture();
    mutate(dir, 'sources.json', (d) => d.push({ ...extra, id: 'abc' }, { ...extra, id: 'abc-2' }));
    mutate(dir, 'baseline-2026.json', (d) => {
      d.values[0].note = 'Read from the report (source abc-2) as published.';
    });
    const text = errorsFor(dir).join('\n');
    expect(text).toContain("source 'abc' is not cited");
    expect(text).not.toContain("source 'abc-2' is not cited");
  });
  it('a source field counts as a citation', () => {
    const dir = withExtra();
    mutate(dir, 'reality-check.json', (d) => {
      d.push({ ...d[0], year: 2027, source: 'unused-src' });
    });
    expect(errorsFor(dir)).toEqual([]);
  });
});

describe('inspectSimulation: data arrives in stages', () => {
  it('a directory with only a manifest has no errors and lists every other file as pending (partial mode)', () => {
    const dir = copyFixture();
    for (const entry of fs.readdirSync(dir)) if (entry !== 'manifest.json') fs.rmSync(path.join(dir, entry), { recursive: true });
    const { errors, pending } = inspectSimulation(dir, { full: false });
    expect(errors).toEqual([]);
    expect(pending).toContain('sources.json');
    expect(pending).toContain('futures/fractured/characters.json');
    expect(pending).toContain('futures/managed/story.json');
  });

  it('characters written for one future only: no cross-future errors yet', () => {
    const dir = copyFixture();
    fs.rmSync(path.join(dir, 'futures/fractured/characters.json'));
    fs.rmSync(path.join(dir, 'futures/managed/characters.json'));
    const { errors, pending } = inspectSimulation(dir, { full: false });
    expect(errors).toEqual([]);
    expect(pending).toEqual(['futures/fractured/characters.json', 'futures/managed/characters.json']);
  });

  it('full mode: a missing file is an error ("<file> missing"); partial mode only lists it as pending', () => {
    const dir = copyFixture();
    fs.rmSync(path.join(dir, 'futures/fractured/characters.json'));
    const full = inspectSimulation(dir, { full: true });
    expect(full.errors).toContain('futures/fractured/characters.json missing');
    const partial = inspectSimulation(dir, { full: false });
    expect(partial.errors.join('\n')).not.toContain('missing');
    expect(partial.pending).toContain('futures/fractured/characters.json');
  });

  it('full mode: a missing top-level file is an error too', () => {
    const dir = copyFixture();
    fs.rmSync(path.join(dir, 'sources.json'));
    expect(inspectSimulation(dir, { full: true }).errors).toContain('sources.json missing');
  });

  it('indicators written for one future only: the "futures too similar" rule waits', () => {
    const dir = copyFixture();
    fs.rmSync(path.join(dir, 'futures/managed/indicators.json'));
    for (const f of ['ai-boom', 'fractured']) {
      mutate(dir, `futures/${f}/indicators.json`, (d) => {
        for (const s of d) if (s.level === 'world') s.values['2040'].value = 1;
      });
    }
    expect(inspectSimulation(dir, { full: false }).errors.join('\n')).not.toContain('futures too similar');
  });

  it('a missing manifest is an error', () => {
    const dir = copyFixture();
    fs.rmSync(path.join(dir, 'manifest.json'));
    expect(inspectSimulation(dir, { full: false }).errors.join('\n')).toContain('manifest.json missing');
  });

  it('invalid JSON is an error that names the file', () => {
    const dir = copyFixture();
    fs.writeFileSync(path.join(dir, 'sources.json'), '{ not json');
    expect(inspectSimulation(dir, { full: false }).errors.join('\n')).toContain('sources.json: invalid JSON');
  });
});

describe('archetypes.json', () => {
  const ARCH = 'archetypes.json';
  const text = (dir: string, full = false) => errorsFor(dir, full).join('\n');

  it('an id that does not spell its place, age band and job family → "should be"', () => {
    const dir = copyFixture();
    mutate(dir, ARCH, (d) => {
      d[0].id = 'nurse';
    });
    for (const f of FUTURES) mutate(dir, `futures/${f}/characters.json`, (d) => d.forEach((c: any) => (c.archetype = 'nurse')));
    expect(text(dir)).toContain("archetype 'nurse' should be 'world-30-44-care'");
  });

  it('the same archetype twice → "duplicate archetype"', () => {
    const dir = copyFixture();
    mutate(dir, ARCH, (d) => d.push(structuredClone(d[0])));
    expect(text(dir)).toContain("duplicate archetype 'world-30-44-care'");
  });

  it('a job family outside the list → schema error naming "jobFamily"', () => {
    const dir = copyFixture();
    mutate(dir, ARCH, (d) => {
      d[0].jobFamily = 'astronaut';
    });
    const t = text(dir);
    expect(t).toContain('archetypes.json: 0.jobFamily:');
    expect(t).not.toContain('should be');
  });

  it('an income band outside the list → schema error naming "incomeBand"', () => {
    const dir = copyFixture();
    mutate(dir, ARCH, (d) => {
      d[0].futures.managed.snapshot.incomeBand = 'rich';
    });
    expect(text(dir)).toContain('archetypes.json: 0.futures.managed.snapshot.incomeBand:');
  });

  it('a path of 3 points → "path needs 4–5 points"', () => {
    const dir = copyFixture();
    mutate(dir, ARCH, (d) => d[0].futures['ai-boom'].path.splice(0, 1));
    expect(text(dir)).toContain('world-30-44-care ai-boom path needs 4–5 points, found 3');
  });

  it('a path whose years do not rise → "path years must rise"', () => {
    const dir = copyFixture();
    mutate(dir, ARCH, (d) => {
      d[0].futures.fractured.path[1].year = 2028;
    });
    expect(text(dir)).toContain('world-30-44-care fractured path years must rise');
  });

  it('a path that does not end in 2040, or starts before 2027 → named', () => {
    const dir = copyFixture();
    mutate(dir, ARCH, (d) => {
      d[0].futures.managed.path[0].year = 2026;
      d[0].futures.managed.path[3].year = 2039;
    });
    const t = text(dir);
    expect(t).toContain('world-30-44-care managed path must end in 2040');
    expect(t).toContain('world-30-44-care managed path year 2026 is outside 2027–2040');
  });

  it('a path year after 2040 → "outside 2027–2040"', () => {
    const dir = copyFixture();
    mutate(dir, ARCH, (d) => d[0].futures.managed.path.push({ year: 2041, text: 'Later' }));
    expect(text(dir)).toContain('world-30-44-care managed path year 2041 is outside 2027–2040');
  });

  it("a character whose archetype is for another place or age band → named", () => {
    const dir = copyFixture();
    mutate(dir, 'futures/ai-boom/characters.json', (d) => {
      d[1].archetype = 'world-30-44-care';
    });
    expect(text(dir)).toContain(
      "futures/ai-boom/characters.json: character c02 (romania, 45-59 in 2026) has archetype 'world-30-44-care', not one for romania 45-59",
    );
  });

  it('a path point over 200 characters → "path 2032 text too long"', () => {
    const dir = copyFixture();
    mutate(dir, ARCH, (d) => {
      d[0].futures['ai-boom'].path[1].text = 'x'.repeat(201);
    });
    expect(text(dir)).toContain('world-30-44-care ai-boom path 2032 text too long (201 > 200 characters)');
  });

  it('a snapshot field over 100 characters → "snapshot job too long"', () => {
    const dir = copyFixture();
    mutate(dir, ARCH, (d) => {
      d[0].futures['ai-boom'].snapshot.job = 'x'.repeat(101);
    });
    expect(text(dir)).toContain('world-30-44-care ai-boom snapshot job too long (101 > 100 characters)');
  });

  it("a character whose archetype is not in archetypes.json → named", () => {
    const dir = copyFixture();
    mutate(dir, 'futures/ai-boom/characters.json', (d) => {
      d[0].archetype = 'world-18-29-tech';
    });
    expect(text(dir)).toContain("futures/ai-boom/characters.json: character c01 archetype 'world-18-29-tech' is not in archetypes.json");
  });

  it('full-data mode: every place and age band needs 2 archetypes, every place and job family 1', () => {
    const t = text(copyFixture(), true);
    expect(t).toContain('archetypes.json: romania 18-29 has 0 archetypes, needs at least 2');
    expect(t).toContain('archetypes.json: world 30-44 has 1 archetype, needs at least 2');
    expect(t).toContain('archetypes.json: no archetype for bucharest office');
    expect(t).not.toContain('no archetype for world care');
  });
});

describe('reality-check.json', () => {
  it('rejects an unknown source, an unknown indicator and an out-of-range year', () => {
    const dir = copyFixture();
    mutate(dir, 'reality-check.json', (rows) => {
      rows[0].source = 'nope';
      rows[0].indicator = 'ghost';
      rows[0].year = 2050;
    });
    const errors = errorsFor(dir).join('\n');
    expect(errors).toMatch(/unknown source 'nope'/);
    expect(errors).toMatch(/unknown indicator 'ghost'/);
    expect(errors).toMatch(/unexpected year 2050/);
  });

  it('a row without a valid confidence fails', () => {
    const dir = copyFixture();
    mutate(dir, 'reality-check.json', (rows) => delete rows[0].confidence);
    expect(errorsFor(dir).join('\n')).toMatch(/reality-check\.json.*confidence/);
    mutate(dir, 'reality-check.json', (rows) => (rows[0].confidence = 'certain'));
    expect(errorsFor(dir).join('\n')).toMatch(/reality-check\.json.*confidence/);
  });

  it('rejects duplicate level/indicator/year rows', () => {
    const dir = copyFixture();
    mutate(dir, 'reality-check.json', (rows) => rows.push({ ...rows[0] }));
    expect(errorsFor(dir).join('\n')).toMatch(/duplicate row world\/happiness 2026/);
  });

  it('a 2026 actual must equal the baseline value', () => {
    const dir = copyFixture();
    mutate(dir, 'reality-check.json', (rows) => (rows[0].actual = 9.9));
    expect(errorsFor(dir).join('\n')).toMatch(/world\/happiness 2026 actual 9\.9 differs from baseline-2026\.json value 5\.6/);
  });

  it('a 2026 simulated value must equal that future\'s indicators.json value', () => {
    const dir = copyFixture();
    mutate(dir, 'reality-check.json', (rows) => (rows[0].simulated.fractured = 4));
    expect(errorsFor(dir).join('\n')).toMatch(/world\/happiness 2026 simulated\[fractured\] 4 differs from futures\/fractured\/indicators\.json value 5\.6/);
  });
});

describe('registry.json', () => {
  const entry = { id: 'mankind-2040', title: 'Mankind 2040', tagline: 'How the world could look', status: 'live' };
  function root(registry: unknown, folders: string[] = ['mankind-2040']) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'registry-'));
    tmpDirs.push(dir);
    if (registry !== undefined) fs.writeFileSync(path.join(dir, 'registry.json'), JSON.stringify(registry));
    for (const f of folders) fs.mkdirSync(path.join(dir, f));
    return dir;
  }

  it('schema accepts a good entry and rejects a bad status or missing title', () => {
    expect(RegistrySchema.safeParse([entry]).success).toBe(true);
    expect(RegistrySchema.safeParse([{ ...entry, status: 'beta' }]).success).toBe(false);
    expect(RegistrySchema.safeParse([{ ...entry, title: undefined }]).success).toBe(false);
  });

  it('a valid registry with its folder → no errors', () => {
    expect(checkRegistry(root([entry]), { full: true })).toEqual([]);
  });

  it('a registry that breaks the schema is an error naming registry.json', () => {
    expect(checkRegistry(root([{ ...entry, status: 'beta' }]), { full: true }).join('\n')).toContain('registry.json');
  });

  it('a live entry without a data folder is an error in full mode only', () => {
    const dir = root([entry], []);
    expect(checkRegistry(dir, { full: true }).join('\n')).toContain('live simulation "mankind-2040" has no data folder');
    expect(checkRegistry(dir, { full: false })).toEqual([]);
  });

  it('a "soon" entry needs no folder; duplicate ids are an error', () => {
    expect(checkRegistry(root([{ ...entry, status: 'soon' }], []), { full: true })).toEqual([]);
    expect(checkRegistry(root([entry, entry]), { full: true }).join('\n')).toContain('duplicate id');
  });

  it('a missing registry.json is an error in full mode', () => {
    expect(checkRegistry(root(undefined), { full: true })).toContain('registry.json missing');
  });
});

describe('population mix keys', () => {
  it('an age band, job or mood key with no label is an error', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/ai-boom/population-mix.json', (d) => {
      const y = d[0].years['2026'];
      y.jobFamilies.astronaut = y.jobFamilies[Object.keys(y.jobFamilies)[0]];
      y.ageBands['99+'] = 0;
      y.moods.ecstatic = 0;
    });
    const text = errorsFor(dir).join('\n');
    expect(text).toContain("job 'astronaut' has no label");
    expect(text).toContain("age band '99+' has no label");
    expect(text).toContain("mood 'ecstatic' has no label");
  });
});

describe('futures start at the baseline', () => {
  it('a future whose first-year note differs from the baseline fails', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/fractured/indicators.json', (d) => {
      series(d, 'world', 'happiness').values['2026'].note = 'A different note';
    });
    expect(errorsFor(dir).join('\n')).toMatch(/futures\/fractured\/indicators.json: .*world.*happiness.* 2026 differs from baseline-2026.json \(note\)/);
  });
  it('a future missing a point the baseline has fails', () => {
    const dir = copyFixture();
    mutate(dir, 'futures/managed/indicators.json', (d) => {
      delete series(d, 'world', 'happiness').values['2026'];
    });
    expect(errorsFor(dir).join('\n')).toMatch(/futures\/managed\/indicators.json: .*happiness.* has no 2026 point but baseline-2026.json has one/);
  });
  it('a future with a first-year point the baseline lacks fails', () => {
    const dir = copyFixture();
    mutate(dir, 'baseline-2026.json', (d) => {
      d.values = d.values.filter((v: any) => !(v.level === 'world' && v.indicator === 'happiness'));
    });
    expect(errorsFor(dir).join('\n')).toMatch(/futures\/ai-boom\/indicators.json: .*happiness.* has a 2026 point that baseline-2026.json lacks/);
  });
});

describe('whole-word source ids', () => {
  it.each([['abc_2'], ['abc.2'], ['x-abc'], ['abc-2']])('an id inside "%s" does not count as citing abc', (longer) => {
    const dir = copyFixture();
    mutate(dir, 'sources.json', (d) => d.push({ id: 'abc', title: 'T', publisher: 'P', year: 2020, url: 'https://example.org/abc' }));
    mutate(dir, 'baseline-2026.json', (d) => {
      d.values[0].note = `Read from the report (source ${longer}) as published.`;
    });
    expect(errorsFor(dir).join('\n')).toContain("source 'abc' is not cited");
  });
});

describe('notes cite sources only as "(source id)"', () => {
  const withSource = () => {
    const dir = copyFixture();
    mutate(dir, 'sources.json', (d) => d.push({ id: 'abc', title: 'T', publisher: 'P', year: 2020, url: 'https://example.org/abc' }));
    mutate(dir, 'assumptions.json', (d) => {
      d[0].reasoning += ' See [abc].';
    });
    return dir;
  };
  /** Set the same note on the baseline's first value and on each future's matching 2026 point (the futures must repeat it). */
  const setNote = (dir: string, note: string) => {
    mutate(dir, 'baseline-2026.json', (d) => {
      d.values[0].note = note;
    });
    const base = JSON.parse(fs.readFileSync(path.join(dir, 'baseline-2026.json'), 'utf8')).values[0];
    for (const f of FUTURES)
      mutate(dir, `futures/${f}/indicators.json`, (d) => {
        series(d, base.level, base.indicator).values['2026'].note = note;
      });
  };

  it('the exact "(source abc)" form is fine', () => {
    const dir = withSource();
    setNote(dir, 'Read from the report (source abc) as published.');
    expect(errorsFor(dir)).toEqual([]);
  });
  it.each([
    ['(also abc)'],
    ['(source abc for the series)'],
    ['(source abc / def)'],
    ['(the report, source abc)'],
    ['from abc directly'],
    ['see [abc]'],
  ])('a raw id in a note, as in "%s", is an error', (form) => {
    const dir = withSource();
    setNote(dir, `Read ${form} as published.`);
    expect(errorsFor(dir).join('\n')).toContain("note mentions source 'abc' outside the \"(source abc)\" form");
  });
  it('a longer id that merely contains the id is not a mention', () => {
    const dir = withSource();
    setNote(dir, 'Read (source abc) and the abc-2 series as published.');
    expect(errorsFor(dir)).toEqual([]);
  });
});

describe('round 4 rules', () => {
  const addSource = (dir: string, id = 'abc') =>
    mutate(dir, 'sources.json', (d) => d.push({ id, title: 'T', publisher: 'P', year: 2020, url: `https://example.org/${id}` }));
  const setNote = (dir: string, note: string) => {
    mutate(dir, 'baseline-2026.json', (d) => {
      d.values[0].note = note;
    });
    const base = JSON.parse(fs.readFileSync(path.join(dir, 'baseline-2026.json'), 'utf8')).values[0];
    for (const f of FUTURES)
      mutate(dir, `futures/${f}/indicators.json`, (d) => {
        series(d, base.level, base.indicator).values['2026'].note = note;
      });
  };
  const text = (dir: string) => errorsFor(dir).join('\n');

  describe('an id at the end of a sentence', () => {
    it('"see abc." in a note is a raw mention', () => {
      const dir = copyFixture();
      addSource(dir);
      setNote(dir, 'Carried over, see abc. More text.');
      expect(text(dir)).toContain("note mentions source 'abc'");
    });
    it('"see abc." in reasoning counts as citing abc (it is then reported as raw, not as uncited)', () => {
      const dir = copyFixture();
      addSource(dir);
      mutate(dir, 'assumptions.json', (d) => {
        d[0].reasoning += ' See abc.';
      });
      expect(text(dir)).not.toContain("source 'abc' is not cited");
      expect(text(dir)).toContain("reasoning mentions source 'abc'");
    });
    it('"see abc.2" is neither', () => {
      const dir = copyFixture();
      addSource(dir);
      setNote(dir, 'Carried over, see abc.2 more.');
      expect(text(dir)).not.toContain("note mentions source 'abc'");
      expect(text(dir)).toContain("source 'abc' is not cited");
    });
  });

  describe('assumption text and reasoning', () => {
    it('allow [id] and (source id), and a raw id is an error', () => {
      const dir = copyFixture();
      addSource(dir);
      mutate(dir, 'assumptions.json', (d) => {
        d[0].text += ' Read (source abc).';
        d[0].reasoning += ' And [abc].';
      });
      expect(text(dir)).toEqual('');
      mutate(dir, 'assumptions.json', (d) => {
        d[0].reasoning += ' Also (abc) is raw.';
      });
      expect(text(dir)).toContain("assumptions.json: assumption a-ai-speed reasoning mentions source 'abc'");
    });
    it('a raw id in the text is an error too', () => {
      const dir = copyFixture();
      addSource(dir);
      mutate(dir, 'assumptions.json', (d) => {
        d[0].reasoning += ' [abc]';
        d[0].text += ' (source ids in brackets) abc';
      });
      expect(text(dir)).toContain("mentions source 'abc'");
    });
  });

  describe('assumption ids in notes', () => {
    it('a note may not print an assumption id', () => {
      const dir = copyFixture();
      setNote(dir, 'Same model as in a-ai-speed for all.');
      expect(text(dir)).toContain("note mentions assumption 'a-ai-speed'");
    });
  });

  describe('assumption ids in assumption text and reasoning', () => {
    it('are flagged, in the text and in the reasoning', () => {
      const dir = copyFixture();
      mutate(dir, 'assumptions.json', (d) => {
        d[1].reasoning += ' The full chain is in a-ai-speed.';
        d[1].text += ' See a-ai-speed too.';
      });
      const out = text(dir);
      expect(out).toContain("assumption a-likelihood reasoning mentions assumption 'a-ai-speed'");
      expect(out).toContain("assumption a-likelihood text mentions assumption 'a-ai-speed'");
    });
  });

  describe('token shapes', () => {
    it('"(source Foo.Bar)" is reported as an unknown token', () => {
      const dir = copyFixture();
      setNote(dir, 'Read (source Foo.Bar) as published.');
      expect(text(dir)).toContain("unknown source token 'Foo.Bar'");
    });
    it('"[sic]" and "[ed]" in prose are left alone, a hyphenated [ghost-id] is not', () => {
      const dir = copyFixture();
      mutate(dir, 'assumptions.json', (d) => {
        d[0].reasoning += ' He wrote [sic] and [ed] and [1] here.';
      });
      expect(text(dir)).toEqual('');
      mutate(dir, 'assumptions.json', (d) => {
        d[0].reasoning += ' But [ghost-id] is a token.';
      });
      expect(text(dir)).toContain("unknown source token 'ghost-id'");
    });
  });

  describe('unknown tokens', () => {
    it.each([['(source ghost)'], ['[ghost-id]']])('%s in a note is an unknown source token', (token) => {
      const dir = copyFixture();
      setNote(dir, `Read ${token} as published.`);
      expect(text(dir)).toContain("unknown source token 'ghost");
    });
    it('in assumption text or reasoning too, but ordinary brackets are left alone', () => {
      const dir = copyFixture();
      mutate(dir, 'assumptions.json', (d) => {
        d[0].reasoning += ' Odd [Ghost Words] and [1] fine, but [ghost-id] and (source ghost2) are not.';
      });
      const out = text(dir);
      expect(out).toContain("unknown source token 'ghost-id'");
      expect(out).toContain("unknown source token 'ghost2'");
      expect(out).not.toContain('Ghost Words');
      expect(out).not.toContain("token '1'");
    });
  });

  describe('first-year reality rows equal the baseline', () => {
    it.each([
      ['confidence', 'speculative'],
      ['source', 'other-src'],
      ['note', 'A different note'],
    ])('a different %s fails', (field, value) => {
      const dir = copyFixture();
      addSource(dir, 'other-src');
      mutate(dir, 'reality-check.json', (d) => {
        d[0][field] = value;
      });
      expect(text(dir)).toMatch(new RegExp(`reality-check.json: world/happiness 2026 ${field} .*differs from baseline-2026.json`));
    });
  });
});

describe('source id case', () => {
  it('a lowercase id that is not in sources.json is an unknown token, e.g. after a rename', () => {
    const dir = copyFixture();
    mutate(dir, 'assumptions.json', (d) => {
      d[0].reasoning += ' See [poppyramid-world-2025].';
    });
    expect(errorsFor(dir).join('\n')).toContain("unknown source token 'poppyramid-world-2025'");
  });
  it('no real source id has a capital letter', () => {
    const sources = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'simulations', 'mankind-2040', 'sources.json'), 'utf8'));
    expect(sources.map((s: { id: string }) => s.id).filter((id: string) => /[A-Z]/.test(id))).toEqual([]);
  });
});

describe('inspectFolder', () => {
  it('checks a folder named two-lives by its own rules', () => {
    const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'folder-')), 'two-lives');
    fs.mkdirSync(dir);
    tmpDirs.push(path.dirname(dir));
    const errors = inspectFolder(dir).errors.join('\n');
    expect(errors).toContain('life.json missing');
    expect(errors).not.toContain('manifest.json');
  });

  it('checks any other folder as a simulation of futures', () => {
    expect(inspectFolder(FIXTURE, { full: false })).toEqual(inspectSimulation(FIXTURE, { full: false }));
  });

  it('the data of Two lives has no errors', () => {
    expect(inspectFolder(path.join(__dirname, '../../public/simulations/two-lives'))).toEqual({ errors: [], pending: [] });
  });
});

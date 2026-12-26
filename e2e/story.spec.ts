import { expect, test, type Page } from '@playwright/test';
import { StorySchema, type Character, type IndicatorSeries, type Manifest } from '../src/data/schema';
import { checkStory } from '../scripts/validate-data';
import { doubleText, expectApart, expectNoHorizontalScroll, expectNoTextCutOff, expectTouchTargets, mapReady, settled, snapshot, watchErrors } from './checks';
import { useRealFonts } from './realFonts';

/* Story mode, with the real app and real data. The test serves its own ai-boom story (12 scenes, the longest captions
 * the rules allow), built from the REAL manifest, indicators and characters, so every id in it is valid. */

const LEVELS = ['world', 'romania', 'bucharest'] as const;
const CAMERAS = {
  world: { center: [15, 25], zoom: 1.6 },
  romania: { center: [25, 45.9], zoom: 6 },
  bucharest: { center: [26.1, 44.435], zoom: 10.6 },
};
const SCENES = 12;
const SCENE_MS = 12_500; // 12 x 12.5 s = 150 s

type Series = { level: string; indicator: string; values: Record<string, unknown> };
type Person = { id: string; level: string; name: string };

async function buildStory(page: Page, baseURL: string) {
  const get = async (rel: string) => (await page.request.get(`${baseURL}simulations/mankind-2040/${rel}`)).json();
  const [indicators, characters, manifest] = (await Promise.all([
    get('futures/ai-boom/indicators.json'),
    get('futures/ai-boom/characters.json'),
    get('manifest.json'),
  ])) as [Series[] & IndicatorSeries[], Person[] & Character[], Manifest];
  const scenes = Array.from({ length: SCENES }, (_, i) => {
    const level = LEVELS[i % 3];
    const year = 2026 + Math.round((i * 14) / (SCENES - 1));
    const here = indicators.filter((s) => s.level === level && String(year) in s.values).slice(0, 2);
    const person = characters.find((c) => c.level === level)!;
    return {
      year,
      level,
      camera: CAMERAS[level],
      // The longest caption the rules allow, so the phone layout is tested at its tightest.
      narration: `Scene ${i + 1}: ${year} at ${level} level. ${person.name} is in focus. `.padEnd(240, 'The story goes on. ').slice(0, 240),
      focusIndicators: here.map((s) => s.indicator),
      focusCharacters: [person.id],
      durationMs: SCENE_MS,
    };
  });
  const story = StorySchema.parse({ future: 'ai-boom', title: 'E2E story: the boom', scenes });
  // The mock must obey the same rules as real stories, so it cannot drift from them.
  const errors: string[] = [];
  checkStory('story.json', story, { manifest, indicators, characters }, errors);
  expect(errors).toEqual([]);
  expect(story.scenes.every((s) => s.narration.length === 240)).toBe(true);
  return story;
}

type Box = { x: number; y: number; width: number; height: number };
const overlap = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The year and place, the caption and every control are on the first screen, with no scrolling. */
async function expectFirstScreen(page: Page) {
  const view = page.viewportSize()!;
  for (const target of [page.locator('.story__when'), page.locator('.story__narration'), page.getByRole('button', { name: 'Previous scene' }), page.getByRole('button', { name: /Pause|Play/ }), page.getByRole('button', { name: 'Next scene' }), page.getByRole('link', { name: 'Jump into Explore here' })]) {
    const box = (await target.boundingBox())!;
    expect(box.y + box.height, 'inside the first screen').toBeLessThanOrEqual(view.height);
    expect(box.x + box.width).toBeLessThanOrEqual(view.width);
  }
}

/** The big year straddles the map's lower edge, and the map's licence credit stays clear of it and tappable. */
async function expectYearOverMap(page: Page) {
  const map = (await page.locator('.map__canvas').boundingBox())!;
  const year = (await page.locator('.story__year').boundingBox())!;
  const edge = map.y + map.height;
  expect(year.y, 'the year starts over the map').toBeLessThan(edge);
  expect(year.y + year.height, 'and ends below it').toBeGreaterThan(edge);
  expect(year.x + year.width, 'the year is cut off').toBeLessThanOrEqual(page.viewportSize()!.width);
  const place = (await page.locator('.story__place').boundingBox())!;
  expect(overlap(place, (await page.locator('.map__bar').boundingBox())!), 'the place covers the map hint').toBe(false);
  expect(place.y, 'the place sits wholly below the map').toBeGreaterThanOrEqual(edge - 0.5);
  const credit = page.locator('.maplibregl-ctrl-attrib');
  expect(overlap((await credit.boundingBox())!, place), 'the place covers the map credit').toBe(false);
  expect(overlap((await credit.boundingBox())!, year), 'the year covers the map credit').toBe(false);
  await page.getByRole('link', { name: 'OpenStreetMap' }).click({ trial: true }); // nothing on top of it
}

/**
 * The story plays by itself from the start, so on a slow map it would move on while the test waits. Pause it first, then
 * wait for the map: the story stays on the scene it was on. Tests about playing press Play again.
 */
async function pauseThenMap(page: Page) {
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  await mapReady(page);
}
const play = (page: Page) => page.getByRole('button', { name: 'Play' }).click();

test.beforeEach(async ({ page, baseURL }) => {
  const story = await buildStory(page, baseURL!);
  await page.route('**/futures/ai-boom/story.json', (route) => route.fulfill({ json: story }));
});

test('story mode: the first screen fits, Next and Previous step, Pause stops and Play goes on', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  const phone = testInfo.project.name === 'phone';
  await page.goto('./#/sim/mankind-2040/story/ai-boom');

  await expect(page.getByRole('heading', { level: 1, name: 'E2E story: the boom' })).toBeVisible();
  await expect(page.getByRole('link', { name: /home$/ })).toBeVisible();
  await expect(page.getByText('Scene 1 of 12')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible(); // it plays by itself
  await pauseThenMap(page);
  const when = page.locator('.story__when');
  await expect(when).toContainText('2026 · World');
  await expect(page.locator('.story__narration')).toContainText('Scene 1:');

  // On a phone the caption and every control fit on the first screen, with no scrolling.
  const view = page.viewportSize()!;
  await expectFirstScreen(page);
  if (phone) {
    const map = (await page.getByLabel('Living map').boundingBox())!;
    expect(map.height).toBeGreaterThanOrEqual(280);
    expect(map.y + map.height).toBeLessThan(view.height * 0.7);
    // The map credit sits at the map's bottom edge, not floating over its middle.
    const credit = (await page.locator('.maplibregl-ctrl-attrib').boundingBox())!;
    expect(credit.y).toBeGreaterThan(map.y + map.height * 0.6);
    expect(credit.y + credit.height).toBeLessThanOrEqual(map.y + map.height + 1);
  } else {
    const map = (await page.getByLabel('Living map').boundingBox())!;
    const caption = (await page.locator('.story__narration').boundingBox())!;
    expect(caption.x).toBeGreaterThan(map.x + map.width - 1); // side by side
  }
  await expectYearOverMap(page);

  // Next and Previous.
  await page.getByRole('button', { name: 'Next scene' }).click();
  await expect(page.getByText('Scene 2 of 12')).toBeVisible();
  await expect(when).toContainText('· Romania');
  await expect(page.locator('.story__narration')).toContainText('Scene 2:');
  await page.getByRole('button', { name: 'Next scene' }).click();
  await expect(when).toContainText('· Bucharest');
  await page.getByRole('button', { name: 'Previous scene' }).click();
  await expect(page.getByText('Scene 2 of 12')).toBeVisible();

  // The camera followed: the map is now in the Romania band.
  await expect.poll(() => page.evaluate(() => (window as any).__map.getZoom()), { timeout: 10_000 }).toBeGreaterThan(5);

  // Pause stops the progress bar; Play starts it again.
  const bar = page.getByRole('progressbar', { name: 'Story progress' });
  await play(page);
  await page.getByRole('button', { name: 'Pause' }).click();
  const paused = await bar.getAttribute('aria-valuenow');
  await page.waitForTimeout(1500);
  expect(await bar.getAttribute('aria-valuenow')).toBe(paused);
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('story mode: cards and charts hold the story, and Explore opens at the scene', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/story/ai-boom');
  await pauseThenMap(page);
  await page.getByRole('button', { name: 'Next scene' }).click();
  await expect(page.getByText('Scene 2 of 12')).toBeVisible();
  await play(page); // a playing story is what a card must hold
  const when = page.locator('.story__when');
  const bar = page.getByRole('progressbar', { name: 'Story progress' });

  // A focus person opens a card; a focus number opens a chart with its confidence.
  // (The main button sits behind the modal sheet, so it is found by its class, not by its role.)
  const mainButton = page.locator('.story__ctl--main');
  await page.locator('.person').first().scrollIntoViewIfNeeded();
  await page.locator('.person').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(mainButton).toHaveText(/Play/); // held while the card is open
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(mainButton).toHaveText(/Pause/); // the card closed and the story plays on
  await page.locator('.story__indicator').first().click();
  await expect(page.getByRole('dialog')).toContainText(/Projection|Estimate|Speculative/);
  // A chart opened mid-story holds it (the main button says Play), and closing the chart lets it play on.
  await expect(mainButton).toHaveText(/Play/);
  const held = Number(await bar.getAttribute('aria-valuenow'));
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(mainButton).toHaveText(/Pause/);
  await expect.poll(async () => Number(await bar.getAttribute('aria-valuenow')), { timeout: 10_000 }).toBeGreaterThan(held);

  await page.getByRole('button', { name: 'Pause' }).click(); // the scene must not change between reading it and the jump
  await page.evaluate(() => window.scrollTo(0, 0));
  await settled(page);
  await expectNoHorizontalScroll(page);
  await expectTouchTargets(page);
  await snapshot(page, testInfo, 'story-mid');

  // Jump into Explore keeps the scene's year and level.
  const year = (await when.textContent())!.match(/(\d{4})/)![1];
  const levelName = (await when.textContent())!.split('· ')[1];
  await page.getByRole('link', { name: 'Jump into Explore here' }).click();
  await expect(page).toHaveURL(new RegExp(`explore\\?future=ai-boom&year=${year}&level=${levelName.toLowerCase()}`));
  await expect(page.getByRole('slider', { name: 'Year' })).toHaveValue(year);
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'E2E story: the boom' })).toBeVisible();
  await expect(page.getByText('Scene 1 of 12')).toBeVisible(); // a fresh visit starts again
  expect(errors).toEqual([]);
});

test('story mode: ends with choices, and Watch again starts over', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/story/ai-boom');
  await pauseThenMap(page);
  // Step through to the end: the end panel.
  for (let i = 0; i < SCENES; i++) await page.getByRole('button', { name: 'Next scene' }).click();
  await expect(page.getByRole('heading', { name: 'End of this future' })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Watch / })).toHaveCount(2);
  await expect(page.getByRole('link', { name: 'Compare the futures in 2040' })).toHaveAttribute('href', /compare\?year=2040&level=world/);
  await expect(page.getByRole('link', { name: 'Explore freely' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Watch again' })).toBeVisible();
  await settled(page); // let the last camera flight finish before the screenshot
  await page.waitForTimeout(1500); // and the tiles load
  await expectNoHorizontalScroll(page);
  await expectTouchTargets(page);
  await snapshot(page, testInfo, 'story-end');

  await page.getByRole('button', { name: 'Watch again' }).click();
  await expect(page.getByText('Scene 1 of 12')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();

  expect(errors).toEqual([]);
});

test('without Google Fonts the first screen still holds and nothing scrolls sideways', async ({ page }, testInfo) => {
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) => route.abort());
  await page.goto('./#/sim/mankind-2040/story/ai-boom');
  await pauseThenMap(page);
  // World, Romania and Bucharest: the longest place name is the tightest beside the year.
  for (let i = 1; i <= 3; i++) {
    await expect(page.getByText(`Scene ${i} of 12`)).toBeVisible();
    await expectFirstScreen(page);
    await expectYearOverMap(page);
    await expectNoHorizontalScroll(page);
    if (i < 3) await page.getByRole('button', { name: 'Next scene' }).click();
  }
  await snapshot(page, testInfo, 'story-no-fonts');
});

test('a phone held sideways and a short phone keep the year, the place and the credit apart', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'sets its own sizes');
  for (const size of [{ width: 844, height: 390 }, { width: 667, height: 375 }]) {
    await page.setViewportSize(size);
    await page.goto('./#/sim/mankind-2040/story/ai-boom');
    await page.reload();
    await pauseThenMap(page);
    await expectYearOverMap(page);
    await expectNoHorizontalScroll(page);
  }
});

test('each control keeps its word on one line at every width, also at a doubled text size', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'sets its own sizes');
  await page.goto('./#/sim/mankind-2040/story/ai-boom');
  await pauseThenMap(page);
  await play(page); // "Pause" is the wider of the main button's two words
  for (const [width, height, root] of [[320, 568, '16px'], [320, 568, '32px'], [768, 1024, '16px'], [844, 390, '16px'], [1280, 800, '32px']] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate((size) => (document.documentElement.style.fontSize = size), root);
    for (const ctl of await page.locator('.story__ctl').all()) {
      const { lines, fits } = await ctl.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const line = parseFloat(getComputedStyle(el).fontSize);
        return { lines: range.getBoundingClientRect().height / line, fits: el.scrollWidth <= el.clientWidth };
      });
      expect(lines, `on one line at ${width}, ${root}`).toBeLessThan(2);
      expect(fits, 'inside its button').toBe(true);
      const box = (await ctl.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.height).toBeGreaterThanOrEqual(43.5);
    }
    await expectTouchTargets(page);
    await expectNoHorizontalScroll(page);
  }
});

/** The phones every story scene must work on. */
const PHONES = [[390, 844], [360, 640], [320, 568]] as const;

/** Next until the story is on scene n, then wait for its camera. */
async function goToScene(page: Page, n: number) {
  for (;;) {
    const at = Number(/Scene (\d+)/.exec((await page.locator('.story__count').textContent())!)![1]);
    if (at >= n) break;
    await page.getByRole('button', { name: 'Next scene' }).click();
    await expect(page.locator('.story__count')).toHaveText(new RegExp(`^Scene ${at + 1} of`));
  }
  await settled(page);
}

/** Tap where a person of the real ai-boom story is drawn on the map: their card must open. */
async function tapPeople(page: Page, baseURL: string, ids: string[]) {
  const people = (await (await page.request.get(`${baseURL}simulations/mankind-2040/futures/ai-boom/characters.json`)).json()) as Character[];
  await page.evaluate(() => window.scrollTo(0, 0)); // on a short screen the Next button scrolled the map away
  for (const id of ids) {
    const person = people.find((c) => c.id === id)!;
    const at = await page.evaluate((home) => {
      const m = (window as any).__map;
      const box = m.getCanvas().getBoundingClientRect();
      const p = m.project(home);
      return { x: box.left + p.x, y: box.top + p.y };
    }, person.home as [number, number]);
    await page.touchscreen.tap(at.x, at.y);
    await expect(page.getByRole('dialog', { name: person.name }), `${person.name} can be tapped`).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();
  }
}

for (const [width, height] of PHONES) {
  test(`at ${width}x${height} the caption stays put from scene to scene`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'phone', 'phone layout');
    await page.setViewportSize({ width, height });
    await page.goto('./#/sim/mankind-2040/story/ai-boom');
    await pauseThenMap(page);
    const tops: number[] = [];
    for (const place of ['World', 'Romania', 'Bucharest']) {
      await expect(page.locator('.story__place')).toHaveText(place);
      tops.push((await page.locator('.story__narration').boundingBox())!.y);
      await page.getByRole('button', { name: 'Next scene' }).click();
    }
    expect(tops).toEqual([tops[0], tops[0], tops[0]]);
  });

  test(`at ${width}x${height} the people in focus can be tapped on the map, and the dot key is clear of the credit and the year`, async ({ page, baseURL }, testInfo) => {
    test.skip(testInfo.project.name !== 'phone', 'phone layout');
    await page.unroute('**/futures/ai-boom/story.json'); // the real story: scene 11 has two people far apart
    await page.setViewportSize({ width, height });
    await page.goto('./#/sim/mankind-2040/story/ai-boom');
    await pauseThenMap(page);
    await settled(page);
    await tapPeople(page, baseURL!, ['w01']); // the first scene is aimed before the map is drawn
    await goToScene(page, 11);
    await tapPeople(page, baseURL!, ['w04', 'w01']);
    // Scene 11 is after a death, so the key has its fifth row: it wraps instead of making the key wide.
    await expect(page.locator('.map__key li')).toHaveCount(5);
    expect((await page.locator('.map__key').boundingBox())!.width).toBeLessThanOrEqual(137);
    await expectApart(page, ['.map__meet', '.map__key', '.maplibregl-ctrl-attrib', '.maplibregl-ctrl-top-right .maplibregl-ctrl', '.story__year', '.story__place']);
    await page.screenshot({ path: testInfo.outputPath(`story-11-${width}.png`) });
  });

  test(`at 200% text and ${width}x${height} nothing in the story is cut off, overlaps or scrolls sideways`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'phone', 'phone layout');
    await page.unroute('**/futures/ai-boom/story.json');
    await useRealFonts(page);
    await page.setViewportSize({ width, height });
    await page.goto('./#/sim/mankind-2040/story/ai-boom');
    await pauseThenMap(page);
    await doubleText(page);
    for (const n of [1, 11]) { // four rows in the dot key, then five
      await goToScene(page, n);
      await expectApart(page, ['.story__back', '.story__count', '.story__title', '.map__canvas']);
      await expectApart(page, ['.map__meet', '.map__key', '.maplibregl-ctrl-attrib', '.maplibregl-ctrl-top-right .maplibregl-ctrl', '.story__year', '.story__place']);
      await expectNoTextCutOff(page);
      await expectNoHorizontalScroll(page);
      await expectTouchTargets(page);
      await page.screenshot({ path: testInfo.outputPath(`story-200-${n}-${width}.png`), fullPage: true });
    }
  });
}

for (const [width, height] of [[844, 390], [1280, 800]] as const) {
  test(`at ${width}x${height} the people in focus are on the map, clear of the credit and the year`, async ({ page, baseURL }, testInfo) => {
    test.skip(testInfo.project.name !== (width === 1280 ? 'desktop' : 'phone'), 'one size per project');
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' }); // each scene is in place at once
    // The first scene, and one whose camera leaves a person outside the map.
    await page.goto('./#/sim/mankind-2040/story/fractured');
    await pauseThenMap(page);
    const get = async (file: string) => (await page.request.get(`${baseURL}simulations/mankind-2040/futures/fractured/${file}.json`)).json();
    const [people, story] = [(await get('characters')) as Character[], (await get('story')) as { scenes: { focusCharacters: string[] }[] }];
    for (const n of [1, 12]) {
      await goToScene(page, n);
      for (const id of story.scenes[n - 1].focusCharacters) {
        const person = people.find((c) => c.id === id)!;
        const over = await page.evaluate((home) => {
          const m = (window as any).__map;
          const box = m.getCanvas().getBoundingClientRect();
          const p = m.project(home);
          const at = { x: box.left + p.x, y: box.top + p.y };
          const inside = (r: DOMRect) => at.x > r.left && at.x < r.right && at.y > r.top && at.y < r.bottom;
          return { onMap: inside(box), under: ['.maplibregl-ctrl-attrib', '.story__year', '.maplibregl-ctrl-top-right .maplibregl-ctrl'].filter((q) => inside(document.querySelector(q)!.getBoundingClientRect())) };
        }, person.home as [number, number]);
        expect(over, `${person.name} in scene ${n}`).toEqual({ onMap: true, under: [] });
      }
    }
  });
}

for (const [from, to] of [[{ width: 640, height: 360 }, { width: 360, height: 640 }], [{ width: 844, height: 390 }, { width: 390, height: 844 }]] as const) {
  test(`turning a phone from ${from.width}x${from.height} aims the scene again, unless the visitor moved the map`, async ({ page, baseURL }, testInfo) => {
    test.skip(testInfo.project.name !== 'phone', 'sets its own sizes');
    await page.unroute('**/futures/ai-boom/story.json');
    await page.setViewportSize(from);
    await page.goto('./#/sim/mankind-2040/story/ai-boom');
    await pauseThenMap(page);
    await goToScene(page, 11);
    const view = () => page.evaluate(() => { const m = (window as any).__map; return { ...m.getCenter(), zoom: m.getZoom(), width: m.getCanvas().clientWidth }; });
    const turned = (width: number) => expect.poll(async () => (await view()).width).toBeLessThanOrEqual(width);
    await page.setViewportSize(to);
    await turned(to.width);
    await tapPeople(page, baseURL!, ['w04', 'w01']);

    await page.getByRole('button', { name: 'Zoom in' }).click();
    await settled(page);
    const mine = await view();
    await page.setViewportSize({ width: to.width - 30, height: to.height });
    await turned(to.width - 30);
    const after = await view();
    expect(after.zoom).toBeCloseTo(mine.zoom, 3);
    expect(after.lng).toBeCloseTo(mine.lng, 3);
  });
}

test('when the map tiles cannot load, the story captions and controls still work', async ({ page }, testInfo) => {
  // Review Focus 4: no map is no reason to stop the story.
  await page.route('https://tiles.openfreemap.org/**', (route) => route.abort());
  await page.goto('./#/sim/mankind-2040/story/ai-boom');
  await expect(page.getByText('Map unavailable', { exact: false })).toBeVisible();
  await expect(page.getByText('Scene 1 of 12')).toBeVisible();
  await expect(page.locator('.story__narration')).toContainText('Scene 1:');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible(); // it plays, though the map failed
  await page.getByRole('button', { name: 'Pause' }).click();
  await expectFirstScreen(page);
  if (testInfo.project.name === 'phone') {
    // Short phones too: no empty space where the map would be.
    const normal = page.viewportSize()!;
    for (const size of [{ width: 390, height: 664 }, { width: 360, height: 640 }]) {
      await page.setViewportSize(size);
      await expectFirstScreen(page);
    }
    await page.setViewportSize(normal);
  }
  await page.getByRole('button', { name: 'Next scene' }).click();
  await expect(page.getByText('Scene 2 of 12')).toBeVisible();
  await expect(page.locator('.story__when')).toContainText('· Romania');
  await expect(page.locator('.story__narration')).toContainText('Scene 2:');
  await page.getByRole('button', { name: 'Previous scene' }).click();
  await expect(page.getByText('Scene 1 of 12')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Jump into Explore here' })).toHaveAttribute('href', /explore\?future=ai-boom&year=2026&level=world/);
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'story-map-unavailable');
});

test('without a story file the page stays "coming soon"', async ({ page }) => {
  await page.unroute('**/futures/ai-boom/story.json');
  await page.route('**/futures/ai-boom/story.json', (route) => route.fulfill({ status: 404, body: '' }));
  await page.goto('./#/sim/mankind-2040/story/ai-boom');
  await expect(page.getByText('Story mode is coming soon.')).toBeVisible();
});

test('read aloud: speaks each scene of the real ai-boom story, at both sizes', async ({ page }, testInfo) => {
  // The real story, not the mock above.
  await page.unroute('**/futures/ai-boom/story.json');
  await page.addInitScript(() => {
    const spoken: string[] = [];
    (window as any).__spoken = spoken;
    class FakeUtterance {
      lang = '';
      rate = 1;
      voice = null;
      onend: (() => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      constructor(public text: string) {}
    }
    let timers: number[] = [];
    (window as any).SpeechSynthesisUtterance = FakeUtterance;
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => [],
        speak(u: FakeUtterance) {
          spoken.push(u.text);
          timers.push(window.setTimeout(() => u.onend?.(), 50));
        },
        cancel() {
          timers.forEach((t) => clearTimeout(t));
          timers = [];
        },
      },
    });
  });
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/story/ai-boom');
  await expect(page.getByText(/^Scene 1 of \d+$/)).toBeVisible();
  await pauseThenMap(page);
  const spoken = () => page.evaluate(() => (window as any).__spoken as string[]);

  const toggle = page.getByRole('button', { name: 'Read aloud' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  expect(await spoken()).toEqual([]);
  await play(page); // a paused story is silent
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  const narration = (await page.locator('.story__narration').textContent())!.replace(/^\d{4}, \w+\.\s*/, '');
  const when = (await page.locator('.story__when').textContent())!.split(' · ');
  await expect.poll(spoken).toContain(`${when[0]}, ${when[1]}.`);
  const first = (await spoken()).join(' ');
  expect(first).toContain(narration.split(/(?<=[.!?])\s+/)[0]);
  await expect(page.locator('.story__narration')).toHaveAttribute('aria-live', 'off');
  await expect(page.locator('.story__narration')).toBeVisible();

  // Next speaks scene 2.
  const before = (await spoken()).length;
  await page.getByRole('button', { name: 'Next scene' }).click();
  await expect(page.getByText(/^Scene 2 of \d+$/)).toBeVisible();
  const when2 = (await page.locator('.story__when').textContent())!.split(' · ');
  await expect.poll(async () => (await spoken()).slice(before)).toContain(`${when2[0]}, ${when2[1]}.`);

  // Layout: still one screen on a phone, targets big enough.
  const view = page.viewportSize()!;
  for (const target of [toggle, page.getByRole('button', { name: 'Next scene' }), page.getByRole('link', { name: 'Jump into Explore here' })]) {
    const box = (await target.boundingBox())!;
    expect(box.y + box.height, 'inside the first screen').toBeLessThanOrEqual(view.height);
    expect(box.x + box.width).toBeLessThanOrEqual(view.width);
  }
  await expectNoHorizontalScroll(page);
  await expectTouchTargets(page);
  await snapshot(page, testInfo, 'story-read-aloud');

  // Off again: the caption goes back to polite.
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.story__narration')).toHaveAttribute('aria-live', 'polite');
  expect(errors).toEqual([]);
});

test('read aloud: the voice picker lists the device voices, looks right and remembers the choice', async ({ page }, testInfo) => {
  await page.unroute('**/futures/ai-boom/story.json');
  await page.addInitScript(() => {
    class FakeUtterance {
      lang = '';
      rate = 1;
      voice: unknown = null;
      onend: (() => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      constructor(public text: string) {}
    }
    const voices = [
      { name: 'Samantha', lang: 'en-US', voiceURI: 'sam', localService: true },
      { name: 'Daniel', lang: 'en-GB', voiceURI: 'dan', localService: true },
      { name: 'Microsoft Sonia Online (Natural) - English (United Kingdom)', lang: 'en-GB', voiceURI: 'sonia', localService: false },
      { name: 'Amelie', lang: 'fr-CA', voiceURI: 'ame', localService: true },
    ];
    (window as any).SpeechSynthesisUtterance = FakeUtterance;
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { getVoices: () => voices, speak() {}, cancel() {}, resume() {} },
    });
  });
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/story/ai-boom');
  await pauseThenMap(page);
  await play(page); // the choice is made while the voice is live
  await expect(page.getByLabel('Voice')).toHaveCount(0);
  await page.getByRole('button', { name: 'Read aloud' }).click();

  const select = page.getByLabel('Voice');
  await expect(select).toBeVisible();
  await expect(page.getByText('Voice', { exact: true })).toBeVisible();
  await expect(select.locator('option')).toHaveText(['Automatic (best available)', 'Sonia (natural, UK)', 'Daniel (UK)', 'Samantha (US)']);
  const box = (await select.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(43.5);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await expectNoHorizontalScroll(page);
  await expectTouchTargets(page);
  await snapshot(page, testInfo, 'story-voice-picker');

  await select.selectOption({ label: 'Daniel (UK)' });
  await expect.poll(() => page.evaluate(() => localStorage.getItem('simulations.voice'))).toBe('dan');
  await page.reload();
  await pauseThenMap(page);
  await play(page);
  await page.getByRole('button', { name: 'Read aloud' }).click();
  await expect(page.getByLabel('Voice')).toHaveValue('dan');

  await page.getByLabel('Voice').selectOption({ label: 'Automatic (best available)' });
  await expect.poll(() => page.evaluate(() => localStorage.getItem('simulations.voice'))).toBeNull();
  expect(errors).toEqual([]);
});

test('read aloud: the lit sentence follows the voice', async ({ page }, testInfo) => {
  await page.unroute('**/futures/ai-boom/story.json');
  await page.addInitScript(() => {
    class FakeUtterance {
      lang = '';
      rate = 1;
      voice = null;
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      constructor(public text: string) {}
    }
    // The queue stays on window, so the test says when each chunk starts.
    (window as any).__queue = [];
    (window as any).SpeechSynthesisUtterance = FakeUtterance;
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => [],
        speak: (u: FakeUtterance) => (window as any).__queue.push(u),
        cancel: () => ((window as any).__queue = []),
      },
    });
  });
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040/story/ai-boom');
  await pauseThenMap(page);
  await play(page); // a paused story is silent
  await page.getByRole('button', { name: 'Read aloud' }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__queue.length)).toBeGreaterThan(2);
  const start = (i: number) => page.evaluate((n) => (window as any).__queue[n].onstart(), i);
  const sentences = await page.locator('.story__narration .sentence').allTextContents();
  const lit = page.locator('.sentence--lit');
  await expect(lit).toHaveCount(0);

  await start(1); // chunk 0 is the year and place
  await expect(lit).toHaveText([sentences[0]]);
  await start(2);
  await expect(lit).toHaveText([sentences[1]]);
  await expect(page.locator('.sentence--past')).toHaveText([sentences[0]]);
  // It is really painted: a missing colour token would drop the underlay without an error.
  await expect(lit).not.toHaveCSS('box-shadow', 'none');
  await expect(lit).toHaveCSS('text-decoration-line', 'underline');
  await expect(lit).toHaveCSS('text-decoration-thickness', '2px');
  await expectNoHorizontalScroll(page);
  await page.waitForTimeout(300); // the fade is over
  await snapshot(page, testInfo, 'story-lit-sentence');

  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(lit).toHaveCount(0);
  await expect(page.locator('.sentence--past')).toHaveCount(0);
  expect(errors).toEqual([]);
});

import { expect, test, type Page } from '@playwright/test';
import { expectNoHorizontalScroll, expectTouchTargets, mapReady, settled, snapshot, watchErrors } from './checks';

/* Story mode, with the real app and real data. The real data has no stories yet, so the test serves one for ai-boom,
 * built from the REAL manifest, indicators and characters, so every id in it is valid. */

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
  const [indicators, characters] = (await Promise.all([get('futures/ai-boom/indicators.json'), get('futures/ai-boom/characters.json')])) as [Series[], Person[]];
  const scenes = Array.from({ length: SCENES }, (_, i) => {
    const level = LEVELS[i % 3];
    const year = 2026 + Math.round((i * 14) / (SCENES - 1));
    const here = indicators.filter((s) => s.level === level && String(year) in s.values).slice(0, 2);
    const person = characters.find((c) => c.level === level)!;
    return {
      year,
      level,
      camera: CAMERAS[level],
      narration: `Scene ${i + 1}: ${year} at ${level} level. ${person.name} is in focus.`,
      focusIndicators: here.map((s) => s.indicator),
      focusCharacters: [person.id],
      durationMs: SCENE_MS,
    };
  });
  return { future: 'ai-boom', title: 'E2E story: the boom', scenes };
}

test.beforeEach(async ({ page, baseURL }) => {
  const story = await buildStory(page, baseURL!);
  await page.route('**/futures/ai-boom/story.json', (route) => route.fulfill({ json: story }));
});

test('story mode: plays, steps, pauses, jumps into Explore and ends with choices', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  const phone = testInfo.project.name === 'phone';
  await page.goto('./#/sim/mankind-2040/story/ai-boom');

  await expect(page.getByRole('heading', { level: 1, name: 'E2E story: the boom' })).toBeVisible();
  await expect(page.getByRole('link', { name: /home$/ })).toBeVisible();
  await expect(page.getByText('Scene 1 of 12')).toBeVisible();
  await mapReady(page);
  const when = page.locator('.story__when');
  await expect(when).toContainText('2026 · World');
  await expect(page.locator('.story__narration')).toContainText('Scene 1:');

  // On a phone the caption and every control fit on the first screen, with no scrolling.
  const view = page.viewportSize()!;
  for (const target of [when, page.locator('.story__narration'), page.getByRole('button', { name: 'Previous scene' }), page.getByRole('button', { name: /Pause|Play/ }), page.getByRole('button', { name: 'Next scene' }), page.getByRole('link', { name: 'Jump into Explore here' })]) {
    const box = (await target.boundingBox())!;
    expect(box.y + box.height, 'inside the first screen').toBeLessThanOrEqual(view.height);
    expect(box.x + box.width).toBeLessThanOrEqual(view.width);
  }
  if (phone) {
    const map = (await page.getByLabel('Living map').boundingBox())!;
    expect(map.height).toBeGreaterThanOrEqual(280);
    expect(map.y + map.height).toBeLessThan(view.height * 0.7);
  } else {
    const map = (await page.getByLabel('Living map').boundingBox())!;
    const card = (await when.boundingBox())!;
    expect(card.x).toBeGreaterThan(map.x + map.width - 1); // side by side
  }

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
  await page.getByRole('button', { name: 'Pause' }).click();
  const paused = await bar.getAttribute('aria-valuenow');
  await page.waitForTimeout(1500);
  expect(await bar.getAttribute('aria-valuenow')).toBe(paused);
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();

  // A focus person opens a card; a focus number opens a chart with its confidence.
  await page.locator('.person').first().scrollIntoViewIfNeeded();
  await page.locator('.person').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();
  await page.locator('.story__indicator').first().click();
  await expect(page.getByRole('dialog')).toContainText(/Projection|Estimate|Speculative/);
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Pause' }).or(page.getByRole('button', { name: 'Play' })).first().waitFor();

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

  // Step through to the end: the end panel.
  await expect(page.getByText('Scene 1 of 12')).toBeVisible(); // a fresh visit starts again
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

test('without a story file the page stays "coming soon"', async ({ page }) => {
  await page.unroute('**/futures/ai-boom/story.json');
  await page.goto('./#/sim/mankind-2040/story/ai-boom');
  await expect(page.getByText('Story mode is coming soon.')).toBeVisible();
});

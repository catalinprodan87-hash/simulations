import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, expectTouchTargets, openPanel, snapshot, watchErrors } from './checks';
import { useRealFonts } from './realFonts';
import { liveALife } from './life-session';

test('entry screen: the life, three bands with likelihoods, explore opens', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040');

  await expect(page.getByRole('heading', { level: 1, name: 'Mankind 2040' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Explore freely/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Live your 2040' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Sample lives/ })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Explore the world' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Compare the futures' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Reality check' })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'entry');

  await expect(page.getByRole('heading', { level: 3, name: 'Watch a future' })).toBeVisible();
  const choices = page.locator('.band');
  await expect(choices).toHaveCount(3);
  for (let i = 0; i < 3; i++) {
    await expect(choices.nth(i)).toContainText(/\d+% likely/);
  }
  await expect(page.locator('.entry__watch .chip')).toHaveText('Speculative');
  await expect(page.getByRole('button', { name: /Why these likelihoods/ })).toHaveCount(1);
  await page.getByRole('button', { name: /Why these likelihoods/ }).click();
  await expect(page.locator('#why-shared')).toBeVisible();
  await expect(page.locator('#why-shared')).not.toBeEmpty();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'entry-futures');

  await page.getByRole('link', { name: /Explore freely/ }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/explore\?future=ai-boom&year=2026&level=world$/);
  await openPanel(page); // phone: the panel starts at peek
  await expect(page.getByRole('heading', { level: 2, name: '2026: World' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a band starts its future\'s story, and Jump into Explore here selects its future', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040');
  await page.locator('.band__link').nth(1).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/story\/fractured$/);
  await expect(page.getByText(/Scene 1 of \d+/)).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'entry-story');

  await page.getByRole('link', { name: 'Jump into Explore here' }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/explore\?future=fractured&year=2026&level=world$/);
  await openPanel(page); // phone: the panel starts at peek
  await expect(page.getByRole('button', { name: /Fractured/ })).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

test('Live your 2040, Sample lives, Compare, Reality check and unknown pages do not crash', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/mankind-2040');
  await page.getByRole('link', { name: 'Live your 2040' }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/you$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Your 2040' })).toBeVisible();
  await page.goto('./#/sim/mankind-2040/samples');
  await expect(page.getByRole('heading', { level: 1, name: 'Sample lives' })).toBeVisible();
  await page.goto('./#/sim/mankind-2040/compare');
  await expect(page.getByRole('heading', { level: 1, name: 'Compare futures' })).toBeVisible();
  await page.goto('./#/sim/mankind-2040/reality');
  await expect(page.getByRole('heading', { level: 1, name: 'Reality check' })).toBeVisible();
  await page.goto('./#/sim/mankind-2040/nothing-here');
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  await page.getByRole('link', { name: 'Simulation home' }).click();
  await expect(page.getByRole('heading', { level: 3, name: 'Watch a future' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('coming-soon and not-found screens fit the screen and lead somewhere real', async ({ page }, testInfo) => {
  const errors = watchErrors(page);

  // A future without a story file, and a simulation without archetypes.json, fall back to coming soon. The dev server
  // answers a missing file with its HTML fallback (story.spec.ts covers a real 404). Both are routed before the first
  // load, because the app keeps the loaded data for the rest of the visit.
  const fallback = { status: 200, contentType: 'text/html', body: '<!doctype html><title>fallback</title>' };
  await page.route('**/futures/ai-boom/story.json', (route) => route.fulfill(fallback));
  await page.route('**/mankind-2040/archetypes.json', (route) => route.fulfill(fallback));
  await page.goto('./#/sim/mankind-2040/story/ai-boom');
  await expect(page.getByText('Story mode is coming soon.')).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'story-ai-boom');
  await page.getByRole('link', { name: 'Explore this future instead' }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/explore\?future=ai-boom&year=2026&level=world$/);
  await openPanel(page); // phone: the panel starts at peek
  await expect(page.getByRole('button', { name: /AI Boom/ })).toHaveAttribute('aria-pressed', 'true');

  await page.goto('./#/sim/mankind-2040/samples');
  await expect(page.getByText('Sample lives are coming soon.')).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'samples');
  await page.getByRole('link', { name: 'Explore the futures instead' }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/explore\?future=ai-boom&year=2026&level=world$/);
  await openPanel(page); // phone: the panel starts at peek
  await expect(page.getByRole('heading', { level: 2, name: '2026: World' })).toBeVisible();

  await page.goto('./#/sim/mankind-2040/nothing-here');
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'not-found-sim');

  // A story address with a future that does not exist says so and leads back to the simulation.
  await page.goto('./#/sim/mankind-2040/story/nope');
  await expect(page.getByText('Unknown future.')).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'story-unknown-future');
  await page.getByRole('link', { name: 'Simulation home' }).click();
  await expect(page.getByRole('heading', { level: 3, name: 'Watch a future' })).toBeVisible();

  // An unknown address outside any simulation must not be a blank page.
  await page.goto('./#/nothing-here');
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'not-found');
  await page.getByRole('link', { name: 'Back to all simulations' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Simulations' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a mistyped simulation address explains itself in plain words and leads home', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await page.goto('./#/sim/no-such-sim');
  await expect(page.getByRole('heading', { level: 1, name: 'Simulation not found' })).toBeVisible();
  const alert = page.getByRole('alert');
  await expect(alert).toContainText("We couldn't find this simulation. Check the link");
  await expect(alert).not.toContainText(/manifest|json/i);
  await expectNoHorizontalScroll(page);
  await snapshot(page, testInfo, 'unknown-simulation');
  await alert.getByRole('link', { name: 'go back to all simulations' }).click();
  await expect(page).toHaveURL(/#\/$/);
  expect(errors).toEqual([]);
});

for (const width of [320, 360, 390]) {
  test(`at ${width}px the band heights follow the likelihoods, 40 : 35 : 25`, async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) >= 768, 'phone only');
    await useRealFonts(page);
    await page.setViewportSize({ width, height: 844 });
    await page.goto('./#/sim/mankind-2040');
    await expect(page.locator('.band__link')).toHaveCount(3);
    await page.evaluate(() => document.fonts.ready);
    const h = await page.locator('.band__link').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    const total = h[0] + h[1] + h[2];
    [0.4, 0.35, 0.25].forEach((share, i) => expect(Math.abs(h[i] / total / share - 1), `band ${i}: ${h}`).toBeLessThan(0.03));
  });
}

for (const width of [320, 390]) {
  test(`at 200% text and ${width}px nothing scrolls sideways and the band text stays inside its band`, async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) >= 768, 'phone only');
    await useRealFonts(page);
    await page.setViewportSize({ width, height: 844 });
    await page.goto('./#/sim/mankind-2040');
    await expect(page.locator('.band__link')).toHaveCount(3);
    await page.addStyleTag({ content: 'html { font-size: 32px; }' });
    await page.evaluate(() => document.fonts.ready);
    await expectNoHorizontalScroll(page);
    const outside = await page.evaluate(() => {
      const bad: string[] = [];
      for (const link of document.querySelectorAll('.band__link')) {
        const box = link.getBoundingClientRect();
        for (const el of link.querySelectorAll('.band__title, .band__desc, .band__pct, .band__likely')) {
          const r = el.getBoundingClientRect();
          if (r.left < box.left - 0.5 || r.right > box.right + 0.5 || r.top < box.top - 0.5 || r.bottom > box.bottom + 0.5) bad.push(el.className);
        }
      }
      return bad;
    });
    expect(outside).toEqual([]);
  });
}

test('uneven likelihoods keep every band 100px or more, text inside, no sideways scroll', async ({ page }) => {
  await useRealFonts(page);
  // Routed before the first load: the app keeps loaded data for the rest of the visit.
  await page.route('**/mankind-2040/manifest.json', async (route) => {
    const res = await route.fetch();
    const m = await res.json();
    [90, 7, 3].forEach((p, i) => (m.futures[i].likelihood.percent = p));
    await route.fulfill({ response: res, json: m });
  });
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('./#/sim/mankind-2040');
  await expect(page.locator('.band__link')).toHaveCount(3);
  await expect(page.locator('.band__pct').first()).toContainText('90');
  await page.evaluate(() => document.fonts.ready);
  const boxes = await page.evaluate(() =>
    [...document.querySelectorAll('.band__link')].map((link) => {
      const r = (el: Element) => el.getBoundingClientRect().toJSON();
      return { box: r(link), title: r(link.querySelector('.band__title')!), pct: r(link.querySelector('.band__pct')!) };
    }),
  );
  for (const { box, title, pct } of boxes) {
    expect(box.height).toBeGreaterThanOrEqual(99.5);
    for (const inner of [title, pct]) {
      expect(inner.left).toBeGreaterThanOrEqual(box.left - 0.5);
      expect(inner.right).toBeLessThanOrEqual(box.right + 0.5);
      expect(inner.top).toBeGreaterThanOrEqual(box.top - 0.5);
      expect(inner.bottom).toBeLessThanOrEqual(box.bottom + 0.5);
    }
  }
  await expectNoHorizontalScroll(page);
});

test('"Live your 2040" is first and clearly the largest thing, at every width, light and dark', async ({ page }, testInfo) => {
  await useRealFonts(page);
  const phone = testInfo.project.name === 'phone';
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const width of phone ? [320, 390] : [1280]) {
      await page.setViewportSize({ width, height: phone ? 844 : 800 });
      await page.goto('./#/sim/mankind-2040');
      await expect(page.locator('.band__link')).toHaveCount(3);
      await page.evaluate(() => document.fonts.ready);
      const size = (q: string) => page.locator(q).first().evaluate((el) => ({ font: parseFloat(getComputedStyle(el).fontSize), ...el.getBoundingClientRect().toJSON() }));
      const live = await size('.entry__live');
      const year = await size('.entry__live-year');
      const title = await size('.entry__title');
      const band = await size('.band__link');
      expect(year.font).toBeGreaterThan(title.font * 1.5);
      expect(live.height).toBeGreaterThan(band.height * 1.4);
      expect(live.top, 'on the first screen').toBeLessThan(phone ? 400 : 420);
      await expectNoHorizontalScroll(page);
      await expectTouchTargets(page);
      await page.screenshot({ path: testInfo.outputPath(`entry-${width}-${scheme}.png`), fullPage: true });
    }
  }
});

test('with a life in memory the entry page and the screens it links to lead back to it', async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  await useRealFonts(page);
  await page.goto('./#/sim/mankind-2040');
  await expect(page.locator('.band__link')).toHaveCount(3);
  await liveALife(page);
  const back = page.getByRole('link', { name: 'Back to my life' });
  await expect(back).toHaveAccessibleDescription('You are in 2031, in Fractured World.');
  await expectNoHorizontalScroll(page);
  await expectTouchTargets(page);
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.screenshot({ path: testInfo.outputPath(`entry-life-${scheme}.png`), fullPage: true });
  }

  for (const [link, h1, shot] of [
    [/Explore freely/, 'Mankind 2040', 'explore'],
    [/Compare the futures/, 'Compare futures', 'compare'],
    [/How this works: sources/, 'How this works', 'about'],
  ] as const) {
    await page.getByRole('link', { name: link }).click();
    await expect(page.getByRole('heading', { level: 1, name: h1 })).toBeVisible();
    await expect(back).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectTouchTargets(page);
    await page.screenshot({ path: testInfo.outputPath(`life-${shot}.png`) });
    await page.getByRole('link', { name: 'Mankind 2040 home' }).click();
  }

  await page.getByRole('button', { name: 'Start a new life' }).click();
  const ask = page.getByRole('dialog', { name: 'Start a new life?' });
  await expectTouchTargets(page);
  await ask.getByRole('button', { name: 'Keep my life as it is' }).click();
  await expect(page.getByRole('button', { name: 'Start a new life' })).toBeFocused();
  await page.getByRole('button', { name: 'Start a new life' }).click();
  await ask.getByRole('button', { name: 'Start a new life' }).click();
  await expect(page).toHaveURL(/#\/sim\/mankind-2040\/you$/);
  await page.goBack();
  await expect(page.getByRole('link', { name: 'Live your 2040' })).toBeVisible();
  expect(errors).toEqual([]);
});

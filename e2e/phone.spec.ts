import { expect, test, type Page } from '@playwright/test';
import { doubleText, expectApart, expectNoHorizontalScroll, expectNoTextCutOff, expectTouchTargets, mapReady, openPanel, pointOf, settledSheet, watchErrors } from './checks';
import { useRealFonts } from './realFonts';

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 768;
const URL = './#/sim/mankind-2040/explore';

const sheet = (page: Page) => page.getByTestId('bottom-sheet');
const handle = (page: Page) => page.getByRole('button', { name: /^Show (more|less)$/ });

/** Drag the handle by dy px (negative = up) with real pointer events. */
async function dragHandle(page: Page, dy: number, steps = 12) {
  await settledSheet(page);
  const box = (await handle(page).boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + dy, { steps });
  await page.mouse.up();
}

const sheetHeight = async (page: Page) => (await sheet(page).boundingBox())!.height;

test.describe('phone layout', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) >= 768, 'phone only');

  test('the map is above the fold, the sheet stays inside the screen, nothing scrolls sideways', async ({ page }, testInfo) => {
    const errors = watchErrors(page);
    await page.goto(URL);
    const map = page.locator('.map__canvas');
    await expect(map).toBeVisible();
    const box = (await map.boundingBox())!;
    expect(box.y).toBeLessThan(120);
    expect(box.height).toBeGreaterThanOrEqual(320);
    // No page scroll is needed to reach the map.
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
    await expectNoHorizontalScroll(page);
    await expectTouchTargets(page);
    await expect(sheet(page)).toHaveAttribute('data-snap', 'peek'); // the map comes first
    await page.screenshot({ path: testInfo.outputPath('explore-peek-load-phone.png') });
    await openPanel(page, 'half');
    await expectTouchTargets(page);
    await page.screenshot({ path: testInfo.outputPath('explore-half-phone.png') });
    await openPanel(page, 'full');
    await expectTouchTargets(page);
    expect(errors).toEqual([]);
  });

  test('peek shows Play and the year only; the handle cycles peek, half, full, peek with a label naming the next action', async ({ page }, testInfo) => {
    await page.goto(URL);
    await expect(sheet(page)).toHaveAttribute('data-snap', 'peek'); // starts at peek
    await expect(handle(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(handle(page)).toHaveAccessibleName('Show more');
    await settledSheet(page);
    expect(await sheetHeight(page)).toBeGreaterThanOrEqual(140);
    expect(await sheetHeight(page)).toBeLessThanOrEqual(170);
    await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
    await expect(page.locator('.scrub__year')).toBeVisible();
    await expect(page.getByLabel('Year')).toBeVisible();
    // The big year box, Play and the slider lie fully inside the sheet.
    const inside = (await sheet(page).boundingBox())!;
    for (const loc of [page.locator('.scrub__year'), page.getByRole('button', { name: 'Play' }), page.getByLabel('Year')]) {
      const b = (await loc.boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(inside.x);
      expect(b.x + b.width).toBeLessThanOrEqual(inside.x + inside.width + 0.5);
      expect(b.y).toBeGreaterThanOrEqual(inside.y);
      expect(b.y + b.height).toBeLessThanOrEqual(inside.y + inside.height + 0.5);
    }
    await expect(page.getByRole('list', { name: 'Headlines' })).toBeHidden();
    await expectTouchTargets(page);
    await page.screenshot({ path: testInfo.outputPath('explore-peek-phone.png') });
    await handle(page).click(); // peek -> half
    await expect(sheet(page)).toHaveAttribute('data-snap', 'half');
    await expect(handle(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(handle(page)).toHaveAccessibleName('Show more');
    await settledSheet(page);
    expect(await sheetHeight(page)).toBeGreaterThan(400);
    await handle(page).click(); // half -> full
    await expect(sheet(page)).toHaveAttribute('data-snap', 'full');
    await expect(handle(page)).toHaveAccessibleName('Show less');
    await settledSheet(page);
    await page.screenshot({ path: testInfo.outputPath('explore-full-phone.png') });
    await handle(page).click(); // full -> peek
    await expect(sheet(page)).toHaveAttribute('data-snap', 'peek');
    await expect(handle(page)).toHaveAccessibleName('Show more');
  });

  test('dragging the handle up reaches half or full, dragging down returns to peek, and the map keeps its pan', async ({ page }) => {
    await page.goto(URL);
    await expect(sheet(page)).toHaveAttribute('data-snap', 'peek');
    await dragHandle(page, -260);
    await expect(sheet(page)).not.toHaveAttribute('data-snap', 'peek');
    await expect(page.getByRole('list', { name: 'Headlines' })).toBeVisible();
    await dragHandle(page, -500);
    await expect(sheet(page)).toHaveAttribute('data-snap', 'full');
    await dragHandle(page, 700);
    await expect(sheet(page)).toHaveAttribute('data-snap', 'peek');
    // The handle owns touches; the map above must not.
    expect(await handle(page).evaluate((el) => getComputedStyle(el).touchAction)).toBe('none');
    expect(await page.locator('.map__canvas').evaluate((el) => getComputedStyle(el).touchAction)).not.toBe('none');
  });

  test('the map credit shows at load, folds after a map drag, and (i) opens it again, above the sheet', async ({ page }, testInfo) => {
    await page.goto(URL);
    const credit = page.getByRole('link', { name: 'OpenStreetMap' });
    await expect(credit).toBeVisible();
    await mapReady(page);
    await page.screenshot({ path: testInfo.outputPath('explore-credit-phone.png') });
    await expect(credit).toBeInViewport();
    const link = (await credit.boundingBox())!;
    expect(link.y + link.height).toBeLessThan((await sheet(page).boundingBox())!.y);
    // MapLibre folds the credit on the first drag of the map.
    const map = (await page.locator('.map__canvas').boundingBox())!;
    await page.mouse.move(map.x + 150, map.y + 300);
    await page.mouse.down();
    await page.mouse.move(map.x + 220, map.y + 340, { steps: 6 });
    await page.mouse.up();
    await expect(credit).toBeHidden();
    await page.locator('.maplibregl-ctrl-attrib-button').click();
    await expect(credit).toBeVisible();
  });

  for (const [width, height] of [[667, 375], [640, 360], [568, 320]] as const) {
    test(`on a phone held sideways at ${width}x${height} the map credit and the whole key are in view above the sheet, clear of the rest`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('./#/sim/mankind-2040/explore?future=fractured&year=2035&level=bucharest'); // after a death: the longest key
      await mapReady(page);
      const link = page.getByRole('link', { name: 'OpenStreetMap' });
      await expect(link).toBeVisible();
      const credit = (await page.locator('.maplibregl-ctrl-attrib').boundingBox())!;
      const sheet = (await page.getByTestId('bottom-sheet').boundingBox())!;
      expect(credit.y + credit.height, 'the sheet covers the credit').toBeLessThanOrEqual(sheet.y);
      const key = (await page.locator('.map__key').boundingBox())!;
      expect(key.y + key.height, 'the sheet covers the key').toBeLessThanOrEqual(sheet.y);
      await expectApart(page, ['.map__meet', '.map__key', '.maplibregl-ctrl-top-right .maplibregl-ctrl', '.maplibregl-ctrl-attrib']);
    });
  }

  for (const width of [390, 740]) {
    test(`at ${width}px the fully open sheet covers the map's controls, and Tab skips them until it is lowered`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(URL);
      await mapReady(page);
      /** Where each Tab lands, from the Compare link to the sheet's handle. */
      const walk = async () => {
        await page.getByRole('link', { name: 'Compare futures' }).focus();
        const stops: string[] = [];
        for (let i = 0; i < 12; i++) {
          await page.keyboard.press('Tab');
          const at = await page.evaluate(() => {
            const el = document.activeElement!;
            return el.classList.contains('bsheet__handle') ? 'handle' : el.closest('.map') ? 'map' : `other: ${el.tagName}`;
          });
          stops.push(at);
          if (at === 'handle') break;
        }
        return stops;
      };
      await openPanel(page, 'half');
      expect((await walk()).filter((s) => s === 'map').length, 'the map is reachable at half').toBeGreaterThan(3);

      await openPanel(page, 'full');
      await settledSheet(page);
      expect(await walk()).toEqual(['handle']);
      const showing = await page.evaluate(() => {
        const sheet = document.querySelector('.bsheet')!.getBoundingClientRect();
        return [...document.querySelectorAll('.map button, .map a')]
          .map((el) => ({ name: el.getAttribute('aria-label') ?? el.textContent, r: el.getBoundingClientRect() }))
          .filter(({ r }) => r.width > 0 && (r.top < sheet.top - 2 || r.left < sheet.left || r.right > sheet.right)) // 2px: the meet button's top border
          .map(({ name }) => name);
      });
      expect(showing, 'controls that show beside the sheet but cannot be used').toEqual([]);

      await handle(page).click(); // back to peek
      await expect(sheet(page)).toHaveAttribute('data-snap', 'peek');
      expect((await walk()).filter((s) => s === 'map').length, 'the map is back').toBeGreaterThan(3);
    });
  }

  test('the credit never covers the key, even at a larger text size', async ({ page }) => {
    await page.goto(URL);
    const credit = page.locator('.maplibregl-ctrl-attrib');
    await expect(page.getByRole('link', { name: 'OpenStreetMap' })).toBeVisible();
    for (const px of ['16px', '20px', '24px']) {
      await page.evaluate((size) => (document.documentElement.style.fontSize = size), px);
      await page.waitForTimeout(200);
      const key = (await page.locator('.map__key').boundingBox())!;
      const c = (await credit.boundingBox())!;
      const apart = c.y >= key.y + key.height || c.y + c.height <= key.y || c.x >= key.x + key.width || c.x + c.width <= key.x;
      expect(apart, `credit overlaps the key at root font size ${px}`).toBe(true);
    }
  });

  test('openPanel reaches half or full from any snap, cycling through peek when it is already past', async ({ page }) => {
    await page.goto(URL);
    await openPanel(page, 'full');
    await expect(sheet(page)).toHaveAttribute('data-snap', 'full');
    await openPanel(page, 'half'); // full -> peek -> half
    await expect(sheet(page)).toHaveAttribute('data-snap', 'half');
    await openPanel(page, 'half'); // already there: no-op
    await expect(sheet(page)).toHaveAttribute('data-snap', 'half');
  });

  test('the panel content is reachable inside the sheet: headlines, indicators, people, the chart', async ({ page }) => {
    await page.goto(URL);
    await openPanel(page, 'half');
    await expect(page.getByRole('heading', { level: 2, name: '2026: World' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Headlines' }).getByRole('listitem')).toHaveCount(3);
    const chart = page.getByRole('button', { name: /open chart/i }).first();
    await chart.scrollIntoViewIfNeeded();
    await chart.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog')).toBeInViewport();
    await expectTouchTargets(page); // with the dialog open
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    // A named person from the panel opens their card above the sheet.
    const person = page.locator('.people').getByRole('button').first();
    await person.scrollIntoViewIfNeeded();
    await person.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog')).toBeInViewport();
    await expectTouchTargets(page);
    await expectNoHorizontalScroll(page);
  });

  test('a character dialog opened from the map while the sheet is at peek is visible and closes cleanly', async ({ page }, testInfo) => {
    await page.goto(URL);
    await mapReady(page);
    await expect(sheet(page)).toHaveAttribute('data-snap', 'peek');
    await page.waitForFunction(() => (window as any).__map.queryRenderedFeatures({ layers: ['characters'] }).length > 0);
    const person = await pointOf(page, 'characters');
    expect(person).not.toBeNull();
    await page.mouse.click(person!.x, person!.y);
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toBeInViewport();
    await expect(sheet(page)).toHaveAttribute('data-snap', 'peek');
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');
    await expectTouchTargets(page);
    await page.screenshot({ path: testInfo.outputPath('explore-dialog-from-peek-phone.png') });
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();
    expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
  });

  test('on a 320px screen no tile is wider than its cell, and tapping one opens its chart', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(URL);
    await openPanel(page, 'full');
    const tiles = page.locator('.tiles .tile');
    await expect(tiles.first()).toBeVisible();
    const over = await tiles.evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth).map((el) => `${el.textContent} ${el.scrollWidth}>${el.clientWidth}`));
    expect(over).toEqual([]);
    await tiles.first().scrollIntoViewIfNeeded();
    await tiles.first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  for (const [width, height] of [[320, 568], [360, 640], [390, 844]] as const) {
    test(`at 200% text and ${width}px nothing in Explore is cut off, overlaps or scrolls sideways`, async ({ page }, testInfo) => {
      await useRealFonts(page);
      await page.setViewportSize({ width, height });
      await page.goto(URL);
      await mapReady(page);
      await doubleText(page);
      await expect(page.locator('.maplibregl-ctrl-attrib')).toBeVisible();
      await expect.poll(() => page.evaluate(() => {
        const box = (q: string) => document.querySelector(q)!.getBoundingClientRect();
        return box('.maplibregl-ctrl-attrib').top >= box('.map__key').bottom; // the credit follows the key's new size
      })).toBe(true);
      await expectApart(page, ['.explore__back', '.explore__compare', '.explore__title', '.map__canvas']);
      await expectApart(page, ['.map__meet', '.map__key', '.maplibregl-ctrl-top-right .maplibregl-ctrl', '.maplibregl-ctrl-attrib']);
      await expectNoTextCutOff(page);
      await expectNoHorizontalScroll(page);
      await expectTouchTargets(page);
      await page.getByRole('button', { name: 'Play' }).click(); // "Pause" is the wider word: the slider keeps its room beside it
      await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
      await expectTouchTargets(page);
      await page.getByRole('button', { name: 'Pause' }).click();
      await page.screenshot({ path: testInfo.outputPath(`explore-200-${width}.png`) });
      await openPanel(page, 'full');
      await expectNoTextCutOff(page);
      await expectNoHorizontalScroll(page);
      const wide = await page.locator('.tiles .tile').evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent));
      expect(wide, 'tiles wider than their cell').toEqual([]);
      // The text is really doubled, not held at its old size in px.
      for (const [part, px] of [['.tile__label', '28px'], ['.tile__unit', '26px'], ['.split__odds', '26px']]) {
        await expect(page.locator(part).first()).toHaveCSS('font-size', px);
      }
      await page.screenshot({ path: testInfo.outputPath(`explore-200-panel-${width}.png`) });
    });
  }

  test('the indicator chart opens above the sheet at half too', async ({ page }) => {
    await page.goto(URL);
    await openPanel(page, 'half');
    await page.getByRole('button', { name: /open chart/i }).first().click();
    await expect(page.getByRole('dialog')).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
  });
});

test.describe('desktop layout', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 768, 'desktop only');

  test('no bottom sheet: controls above the map, the panel below it in the page', async ({ page }) => {
    await page.goto(URL);
    await expect(page.getByRole('heading', { level: 2, name: '2026: World' })).toBeVisible();
    await expect(page.getByTestId('bottom-sheet')).toHaveCount(0);
    await expect(handle(page)).toHaveCount(0);
    const controls = (await page.locator('.controls').boundingBox())!;
    const map = (await page.locator('.map__canvas').boundingBox())!;
    const panel = (await page.locator('.panel').boundingBox())!;
    expect(controls.y + controls.height).toBeLessThanOrEqual(map.y + 1);
    expect(map.y + map.height).toBeLessThanOrEqual(panel.y + 1);
    expect(map.height).toBeLessThanOrEqual(460);
    expect(await page.locator('.explore').evaluate((el) => getComputedStyle(el).maxWidth)).not.toBe('none');
  });
});

test('the split bar switches the future', async ({ page }) => {
  await page.goto(URL);
  await openPanel(page, 'half');
  await page.getByLabel('Year').fill('2033');
  const fractured = page.getByRole('button', { name: /Fractured/ });
  await fractured.click();
  await expect(fractured).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Year')).toHaveValue('2033');
  await expect(page.locator('.scrub__year')).toHaveText('2033');
  await expect(page.locator('.scrub__year')).toHaveCSS('background-color', 'rgb(199, 64, 31)');
});

/** Explore with other likelihoods (and short titles) in the manifest: every segment keeps its name and percentage inside. */
async function expectSegmentsHold(page: Page, width: number, percents: number[], titles?: string[], fonts: 'real' | 'blocked' = 'real') {
  if (fonts === 'real') await useRealFonts(page);
  else await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());
  await page.setViewportSize({ width, height: 700 });
  await page.route('**/mankind-2040/manifest.json', async (route) => {
    const res = await route.fetch();
    const m = await res.json();
    percents.forEach((percent, i) => (m.futures[i].likelihood.percent = percent));
    titles?.forEach((t, i) => (m.futures[i].shortTitle = t));
    await route.fulfill({ response: res, json: m });
  });
  await page.goto(URL);
  await openPanel(page, 'half');
  const segs = page.locator('.split__seg');
  await expect(segs).toHaveCount(3);
  await page.evaluate(() => document.fonts.ready);
  const boxes = await segs.evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      const inner = ['.split__title', '.split__odds'].map((q) => el.querySelector(q)!.getBoundingClientRect());
      return { l: r.left, r: r.right, w: r.width, h: r.height, inner: inner.map((i) => ({ l: i.left, r: i.right })) };
    }),
  );
  boxes.forEach((b, i) => {
    expect(b.w).toBeGreaterThanOrEqual(44);
    expect(b.h).toBeGreaterThanOrEqual(44);
    for (const inn of b.inner) {
      expect(inn.l).toBeGreaterThanOrEqual(b.l - 0.5);
      expect(inn.r).toBeLessThanOrEqual(b.r + 0.5);
    }
    if (i > 0) expect(b.l).toBeGreaterThanOrEqual(boxes[i - 1].r - 0.5);
  });
  // Explore clips what runs off its side, so the page never scrolls for it: the bar itself must hold its segments.
  const bar = (await page.locator('.split').boundingBox())!;
  expect(boxes[2].r).toBeLessThanOrEqual(bar.x + bar.width + 0.5);
  await expectNoHorizontalScroll(page);
}

for (const longTitles of [false, true]) {
  for (const width of [320, 360, 390, 1280]) {
    test(`uneven likelihoods (90 / 7 / 3) at ${width}px${longTitles ? ' with 12-character titles' : ''}: names and percentages stay inside their segment`, async ({ page }) => {
      await expectSegmentsHold(page, width, [90, 7, 3], longTitles ? ['Uncontrolled', 'Fragmentedly', 'Managedwisel'] : undefined);
    });
  }
}

for (const width of [320, 360]) {
  test(`uneven likelihoods (90 / 7 / 3) at ${width}px with 12-character titles, web fonts blocked: names and percentages stay inside their segment`, async ({ page }) => {
    await expectSegmentsHold(page, width, [90, 7, 3], ['Uncontrolled', 'Fragmentedly', 'Managedwisel'], 'blocked');
  });
}

for (const fonts of ['real', 'blocked'] as const) {
  for (const width of [320, 360]) {
    test(`20 / 20 / 60 with three 9-character titles at ${width}px, web fonts ${fonts}: names and percentages stay inside their segment`, async ({ page }) => {
      await expectSegmentsHold(page, width, [20, 20, 60], ['Downwards', 'Meltdowns', 'Framework'], fonts);
    });
  }
}

test('the selected future: its mark sits 3px under the segment, and the focus ring is drawn inside it, whole', async ({ page }) => {
  await page.goto(URL);
  await openPanel(page, 'half');
  const seg = page.locator(".split__seg[aria-pressed='true']");
  await page.getByRole('button', { name: /Fractured/ }).click();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab'); // back by keyboard, so the ring shows
  await expect(seg).toBeFocused();
  const look = await seg.evaluate((el) => {
    const mark = getComputedStyle(el, '::after');
    const ring = getComputedStyle(el);
    return {
      gap: -parseFloat(mark.bottom) - parseFloat(mark.height),
      ring: ring.outlineStyle,
      colour: ring.outlineColor,
      ringOuterEdge: parseFloat(ring.outlineOffset) + parseFloat(ring.outlineWidth),
    };
  });
  expect(look.gap).toBe(3);
  expect(look.ring).toBe('solid');
  expect(look.colour).toBe('rgb(255, 255, 255)');
  // Outside the segment the mark and the next segment would cover part of the ring.
  expect(look.ringOuterEdge).toBeLessThanOrEqual(0);
});

test('hovering a pressed button rings it in --mute, a colour that can be seen', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'hover needs a mouse');
  await page.goto(URL);
  const pressed = page.getByRole('button', { name: 'World', exact: true });
  await expect(pressed).toHaveAttribute('aria-pressed', 'true');
  await pressed.hover();
  await expect(pressed).toHaveCSS('box-shadow', 'rgb(87, 89, 127) 0px 0px 0px 3px');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(pressed).toHaveCSS('box-shadow', 'rgb(174, 176, 210) 0px 0px 0px 3px');
});

test('phone is the only size with the sheet (sanity)', async ({ page }) => {
  await page.goto(URL);
  await expect(page.getByTestId('bottom-sheet')).toHaveCount(isPhone(page) ? 1 : 0);
});

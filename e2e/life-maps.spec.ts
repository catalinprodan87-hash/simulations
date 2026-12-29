import { expect, test, type Page } from '@playwright/test';
import { FUTURE_IDS, type FutureId } from '../src/data/years';
import { PLACE_IDS, PLACE_NAMES, type PlaceId } from '../src/life/numbers';
import { watchErrors } from './checks';
import { begin, live, without3d } from './life-session';
import { useRealFonts } from './realFonts';

/* Each of the six neighbourhoods in each of the three futures, drawn for real: in 3D and flat, on the real files. */

/** What stands in the picture itself, with everything that lies over it out of sight. */
async function picture(page: Page) {
  const png = await page.locator('.lifemap__picture').screenshot({ style: '.maplabels, .hud, .lsheet, .game > :not(.game__map) { visibility: hidden !important }' });
  return page.evaluate(async (url) => {
    const image = await createImageBitmap(await (await fetch(url)).blob());
    const pen = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
    pen.drawImage(image, 0, 0);
    const { data } = pen.getImageData(0, 0, image.width, image.height);
    const colours = new Set<number>();
    let yellow = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      colours.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4));
      if (r > 190 && g > 130 && b < 110 && r - b > 110) yellow++;
    }
    return { colours: colours.size, yellow };
  }, `data:image/png;base64,${png.toString('base64')}`);
}

const map = (page: Page, name: string) => page.getByRole('group', { name: `Map of ${name}`, exact: true });

/** The map of this neighbourhood is there in the look of this future, and its picture has a town and the yellow home in it. */
async function drawn(page: Page, place: PlaceId, future: FutureId, canvases: 0 | 1) {
  const here = map(page, PLACE_NAMES[place]);
  await expect(here).toHaveAttribute('data-tone', String(FUTURE_IDS.indexOf(future) + 1), { timeout: 30_000 });
  await expect(here.locator('canvas')).toHaveCount(canvases);
  await expect(here.locator('.maplabel[data-kind=home]')).toBeVisible();
  await expect(here).toContainText(place === 'rahova' ? 'by tram' : 'by metro');
  // An empty picture has a handful of colours and no yellow.
  await expect.poll(async () => {
    const { colours, yellow } = await picture(page);
    return colours > 60 && yellow > 100;
  }, `${place} in ${future} is drawn`).toBe(true);
}

/** Everything a map says when it goes wrong: errors, and the warning with which the 3D map gives way to the flat one. */
function watchMaps(page: Page) {
  const said = watchErrors(page);
  page.on('console', (m) => m.type() === 'warning' && /3D map cannot be shown/.test(m.text()) && said.push(m.text()));
  return said;
}

test.beforeEach(async ({ page }) => {
  await useRealFonts(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('3D: a file that fails is tried again, every neighbourhood is drawn in every future, and a lost picture comes back', async ({ page }) => {
  test.setTimeout(120_000);
  const phone = page.viewportSize()!.width < 768;
  // The software 3D of a test machine is slow in proportion to the picture.
  await page.setViewportSize(phone ? { width: 390, height: 560 } : { width: 900, height: 500 });
  const said = watchMaps(page);
  let down = true;
  await page.route('**/places/aviatiei.json', (route) => (down ? route.fulfill({ status: 404 }) : route.continue()));
  await live(page, { year: 2036 });
  await drawn(page, 'titan', 'fractured', 1);
  await begin(page, { year: 2036 }, 'abc', { place: 'aviatiei' }, 'ai-boom');
  await expect(page.getByText('The map of Aviației did not load.')).toBeVisible();
  // The map before it is kept for later, and out of sight.
  await expect(map(page, 'Titan')).toHaveCount(0);
  await expect(page.locator('.lifemap canvas')).toBeHidden();
  await expect(page.locator('.maplabel').filter({ visible: true })).toHaveCount(0);
  down = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await drawn(page, 'aviatiei', 'ai-boom', 1);
  expect(said.splice(0).filter((e) => !/404/.test(e))).toEqual([]);

  for (const [i, place] of PLACE_IDS.entries()) {
    // All eighteen on the phone; a wide screen has the same scene, so each neighbourhood and each future once is enough.
    for (const future of phone ? FUTURE_IDS : [FUTURE_IDS[i % 3]]) {
      await begin(page, { year: 2036 }, 'abc', { place }, future);
      await drawn(page, place, future, 1);
    }
  }
  expect(said).toEqual([]);

  const last = phone ? 'managed' : FUTURE_IDS[5 % 3];
  const lose = () => page.locator('.lifemap canvas').evaluate(async (canvas: HTMLCanvasElement) => {
    const way = canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    const lost = new Promise((go) => canvas.addEventListener('webglcontextlost', go, { once: true }));
    way.loseContext();
    await lost;
    setTimeout(() => way.restoreContext());
    return new Promise<void>((go) => {
      const watch = () => (canvas.isConnected ? requestAnimationFrame(watch) : go());
      watch();
    });
  });
  await lose();
  await drawn(page, 'drumul-taberei', last, 1);
  // Taken away again and again, it gives way to the flat map.
  await lose();
  await drawn(page, 'drumul-taberei', last, 1);
  await lose();
  await drawn(page, 'drumul-taberei', last, 0);
});

test('flat: every neighbourhood is drawn in every future', async ({ page }) => {
  test.setTimeout(60_000);
  const said = watchMaps(page);
  await without3d(page);
  await live(page);
  for (const place of PLACE_IDS) {
    for (const future of FUTURE_IDS) {
      await begin(page, { year: 2036 }, 'abc', { place }, future);
      await drawn(page, place, future, 0);
    }
  }
  expect(said).toEqual([]);
});

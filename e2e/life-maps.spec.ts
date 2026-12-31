import { expect, test, type Page } from '@playwright/test';
import { FUTURE_IDS, type FutureId } from '../src/data/years';
import { PLACE_IDS, PLACE_NAMES, type PlaceId } from '../src/life/numbers';
import { watchErrors } from './checks';
import { begin, closePanel, live, openArea, panel, without3d } from './life-session';
import { useRealFonts } from './realFonts';

/* Each of the six neighbourhoods in each of the three futures, drawn for real: in 3D and flat, on the real files. */

/** What stands in the picture itself, with everything that lies over it out of sight. */
async function picture(page: Page) {
  const png = await page.locator('.lifemap__picture').screenshot({ style: '.maplabels, .game > :not(.game__map) { visibility: hidden !important }' });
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

const FAMILY = { children: [4, 9, 17] };
const NAMES = { child2: 'Ana' };
const EVERYONE = ['Ana', 'Your child, 17', 'Your child, 4', 'Your partner'];
const SENTENCE = 'You live with your partner, Ana and your children (17 and 4).';

/** Everyone at home by the button that can be pressed: on the map, or in the list of what had no room. */
async function peopleOnMap(page: Page) {
  const people = page.locator('.maplabel[data-kind=person]').filter({ visible: true });
  // The labels are placed once the words have their font: wait until each one is on the map or counted in the list.
  await expect.poll(async () => (await people.count()) + Number(/\d+/.exec((await page.locator('.maplabels__more:not([data-empty])').allTextContents()).join(''))?.[0] ?? 0)).toBe(EVERYONE.length);
  const shown = await people.allTextContents();
  const more = page.locator('.maplabels__more:not([data-empty])');
  if (!(await more.count())) return shown.sort();
  await more.press('Enter');
  const listed = await page.getByRole('group', { name: 'More on the map' }).getByRole('button').allTextContents();
  await page.keyboard.press('Escape');
  await expect(more).toBeFocused();
  return [...shown, ...listed.filter((t) => t !== 'Close')].sort();
}

for (const flat of [false, true]) {
  test(`${flat ? 'flat' : '3D'}: a family of five beside the home, each with a label and a card, in every neighbourhood`, async ({ page }) => {
    test.setTimeout(120_000);
    const said = watchMaps(page);
    if (flat) await without3d(page);
    await live(page, { year: 2026, names: NAMES }, 'abc', FAMILY);
    for (const [i, place] of PLACE_IDS.entries()) {
      await begin(page, { year: 2026, names: NAMES }, 'abc', { ...FAMILY, place }, FUTURE_IDS[i % 3]);
      await drawn(page, place, FUTURE_IDS[i % 3], flat ? 0 : 1);
      await expect(map(page, PLACE_NAMES[place])).toContainText(SENTENCE);
      expect(await peopleOnMap(page), place).toEqual(EVERYONE);
    }

    // With the keyboard, from the label or the list.
    const card = page.locator('.mapcard');
    const label = page.locator('.maplabel[data-kind=person]').filter({ visible: true, hasText: 'Ana' }).getByRole('button');
    if (await label.count()) await label.press('Enter');
    else {
      await page.locator('.maplabels__more').press('Enter');
      await page.getByRole('group', { name: 'More on the map' }).getByRole('button', { name: 'Ana' }).press('Enter');
    }
    await expect(card.getByRole('heading', { name: 'Ana' })).toBeVisible();
    await closePanel(page);
    await expect(card).toHaveCount(0);

    // A tap on a figure itself. In 3D the line from a label ends at the head.
    let at: { x: number; y: number };
    let name: RegExp;
    if (flat) {
      const dot = (await page.locator('[data-figure=person-child3]').boundingBox())!;
      at = { x: dot.x + dot.width / 2, y: dot.y + dot.height / 2 };
      name = /^Your child, 4$/;
    } else {
      // A phone has little room for labels beside the sheet; a wider window shows the line of everyone.
      await page.setViewportSize({ width: 1000, height: 700 });
      const partner = page.locator('.maplabel[data-kind=person][data-line]').filter({ visible: true, hasText: 'Your partner' });
      await expect(partner).toBeVisible();
      const head = () => partner.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const n = (key: string) => parseFloat(getComputedStyle(el).getPropertyValue(key));
        const turn = (n('--line-turn') * Math.PI) / 180;
        return { x: box.left + n('--line-x') + Math.cos(turn) * n('--line-long'), y: box.top + n('--line-y') + Math.sin(turn) * n('--line-long') + 5 };
      });
      // The page takes its wide shape in steps, and the camera follows: click once the head stands still.
      at = await head();
      await expect.poll(async () => {
        const before = at;
        await page.waitForTimeout(150);
        at = await head();
        return Math.hypot(at.x - before.x, at.y - before.y);
      }).toBeLessThan(1);
      name = /^Your partner$/;
    }
    await page.mouse.click(at.x, at.y);
    await expect(card.getByRole('heading', { name })).toBeVisible();
    expect(said).toEqual([]);
  });
}

test('flat: after a move abroad nobody stands beside the home that was left', async ({ page }) => {
  await without3d(page);
  await live(page, { year: 2028, choices: { 2026: 'abroad' } }, 'abc', FAMILY);
  await expect(page.locator('.lifemap--flat')).toContainText('You live abroad.');
  await expect(page.locator('[data-figure], .maplabel[data-kind=person]')).toHaveCount(0);
});

test('flat: the list of what had no room shows a family of five whole, without scrolling', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'A wide map has room for the labels.');
  await without3d(page);
  await live(page, { year: 2026 }, 'abc', FAMILY);
  // On a small phone over half a sheet the map is at its smallest, so most have no room.
  await page.setViewportSize({ width: 360, height: 640 });
  await openArea(page, 'Work');
  await expect.poll(async () => Number(/\d+/.exec((await page.locator('.maplabels__more').textContent()) ?? '')?.[0] ?? 0)).toBeGreaterThanOrEqual(4);
  await page.locator('.maplabels__more:not([data-empty])').click();
  const list = page.getByRole('group', { name: 'More on the map' });
  expect(await list.getByRole('button').count()).toBeGreaterThanOrEqual(4);
  const box = (await list.boundingBox())!;
  for (const b of await list.getByRole('button').all()) {
    const at = (await b.boundingBox())!;
    expect(at.height).toBeGreaterThanOrEqual(44);
    expect(at.y).toBeGreaterThanOrEqual(box.y);
    expect(at.y + at.height).toBeLessThanOrEqual(box.y + box.height);
  }
  expect(await list.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
});

test('3D: a click anywhere on the building of the home opens it, and one on another building does not', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'On a phone the labels cover most of the building.');
  await live(page, { year: 2026 }, 'abc', FAMILY);
  await drawn(page, 'titan', 'fractured', 1);
  const label = (await page.locator('.maplabel[data-kind=home]').boundingBox())!;
  const [x, foot] = [label.x + label.width / 2, label.y + label.height];
  const heading = panel(page).getByRole('heading', { name: 'Your home in Titan' });
  for (const [dx, dy] of [[0, 60], [0, 95], [-35, 100], [35, 90]]) {
    await page.mouse.click(x + dx, foot + dy);
    await expect(heading, `${dx}, ${dy} from the label`).toBeVisible();
    await closePanel(page);
    await expect(heading).toHaveCount(0);
  }
  // The block to the left of it.
  await page.mouse.click(x - 140, foot + 60);
  await expect(panel(page)).toHaveCount(0);
});

import { expect, test, type Page } from '@playwright/test';
import { expectNoHorizontalScroll, expectTouchTargets, mapReady, openPanel, settled } from './checks';
import { useRealFonts } from './realFonts';

/* The Almanac look on every screen: page colours, title face, tap targets and fit, in light and dark, with a screenshot of each. */

const SIM = './#/sim/mankind-2040';

/** Styles that must hold in [light, dark], picked so that a missing token changes them. */
type Style = [selector: string, property: 'color' | 'backgroundColor' | 'borderTopColor' | 'borderLeftColor' | 'borderLeftWidth', light: string, dark: string];
const ink = ['rgb(26, 24, 68)', 'rgb(236, 235, 247)'] as const;
const mute = ['rgb(87, 89, 127)', 'rgb(174, 176, 210)'] as const;
const surface = ['rgb(255, 255, 255)', 'rgb(30, 29, 64)'] as const;
/** A 2px ink edge. The width is what catches a missing --ink: the border goes, and its colour falls back to the text's, which is ink too. */
const inkEdge = (selector: string): Style[] => [[selector, 'borderLeftWidth', '2px', '2px'], [selector, 'borderLeftColor', ...ink]];
const danger = ['rgb(163, 38, 27)', 'rgb(255, 138, 125)'] as const;
const WHITE = 'rgb(255, 255, 255)';
/** The yellow for "you" and the dark text on it are the same in both modes. */
const you = ['rgb(255, 178, 26)', 'rgb(255, 178, 26)'] as const;
const onYou = ['rgb(26, 24, 68)', 'rgb(26, 24, 68)'] as const;
/** The dot key keeps its light panel in dark mode, like the map: its dots are drawn for a light ground. */
const keyPanel = ['rgba(247, 247, 251, 0.92)', 'rgba(247, 247, 251, 0.92)'] as const;
/** The fills of futures 1 to 3 are the same in both modes. */
const fill = (n: 1 | 2 | 3) => [['rgb(66, 70, 216)', 'rgb(199, 64, 31)', 'rgb(13, 127, 105)'][n - 1], ['rgb(66, 70, 216)', 'rgb(199, 64, 31)', 'rgb(13, 127, 105)'][n - 1]] as const;

type Screen = { name: string; url: string; h1: string; styles: Style[]; pageTitle?: boolean; before?: (page: Page) => Promise<void>; ready?: (page: Page) => Promise<void> };

const SCREENS: Screen[] = [
  {
    name: 'home',
    url: './',
    h1: 'Simulations',
    styles: [['.home__card--live', 'backgroundColor', ...surface], ...inkEdge('.home__card--live')],
    ready: async (page) => {
      const cards = page.locator('.home__card--live');
      await expect(cards).toHaveCount(2);
      const list = (await page.locator('.home__cards').boundingBox())!;
      const phone = (page.viewportSize()?.width ?? 0) < 768;
      // Under each other on a phone; side by side and equally wide on a computer.
      for (const card of await cards.all()) expect((await card.boundingBox())!.width).toBeGreaterThan(list.width * (phone ? 0.99 : 0.48));
    },
  },
  { name: 'entry', url: SIM, h1: 'Mankind 2040', styles: [[".band__link[data-tone='1']", 'backgroundColor', ...fill(1)], ['.entry__lede', 'color', ...mute], ['.entry__live', 'backgroundColor', ...you], ['.entry__live', 'color', ...onYou]], ready: (page) => expect(page.locator('.band__link')).toHaveCount(3) },
  {
    name: 'story',
    url: `${SIM}/story/ai-boom`,
    h1: 'AI Boom, Uneven Gains',
    styles: [['.story__ctl--main', 'backgroundColor', ...ink], ['.story__count', 'color', ...mute]],
    ready: async (page) => {
      await page.getByRole('button', { name: 'Pause', exact: true }).click(); // the scene stays put while we measure
      await mapReady(page);
      await settled(page);
    },
  },
  {
    name: 'explore',
    url: `${SIM}/explore?future=fractured&year=2033&level=romania`,
    h1: 'Mankind 2040',
    styles: [[".split__seg[data-tone='2']", 'backgroundColor', ...fill(2)], ['.scrub__year', 'backgroundColor', ...fill(2)], ['.scrub__year', 'color', WHITE, WHITE], ['.map__key', 'backgroundColor', ...keyPanel], ['.map__key', 'color', ink[0], ink[0]]],
    ready: async (page) => {
      await mapReady(page);
      await settled(page);
      await openPanel(page, 'half');
    },
  },
  { name: 'compare', url: `${SIM}/compare`, h1: 'Compare futures', styles: [['.scrub__year', 'backgroundColor', ...ink], ['.scrub__year', 'color', 'rgb(247, 247, 251)', 'rgb(20, 19, 46)'], ['.compare__col', 'backgroundColor', ...surface], ...inkEdge('.compare__col'), [".compare__col[data-tone='3']", 'borderTopColor', ...fill(3)]], ready: (page) => expect(page.getByRole('region')).toHaveCount(3) },
  { name: 'reality', url: `${SIM}/reality`, h1: 'Reality check', styles: [['.reality__row', 'backgroundColor', ...surface], ...inkEdge('.reality__row'), [".reality__future[data-tone='2']", 'borderTopColor', ...fill(2)]], ready: (page) => expect(page.getByRole('listitem').first()).toBeVisible() },
  {
    name: 'samples',
    url: `${SIM}/samples`,
    h1: 'Sample lives',
    styles: [['.you__col', 'backgroundColor', ...surface], ...inkEdge('.you__col'), [".you__col[data-tone='3']", 'borderTopColor', ...fill(3)]],
    ready: async (page) => {
      for (const [group, choice] of [['Your age today', '30–44'], ['Your work', 'Office and admin'], ['Where you live', 'Bucharest']]) {
        await page.getByRole('group', { name: group }).getByText(choice, { exact: true }).click();
      }
      await page.getByRole('button', { name: 'Show my 2040' }).click();
      await expect(page.locator('.you__col')).toHaveCount(3);
    },
  },
  { name: 'about', url: `${SIM}/about`, h1: 'How this works', styles: [['.about__theme', 'backgroundColor', ...surface], ...inkEdge('.about__theme'), ['.about__count', 'color', ...mute]], ready: (page) => expect(page.getByRole('list', { name: 'Sources used' })).toBeVisible() },
  { name: 'not-found', url: `${SIM}/nothing-here`, h1: 'Page not found', pageTitle: true, styles: [['.entry__lede', 'color', ...mute]] },
  // Every screen that loads a simulation shows the same load error.
  ...['', '/explore', '/story/ai-boom', '/compare', '/reality', '/samples', '/about'].map(
    (path): Screen => ({
      name: `load-error-${path.split('/')[1] || 'entry'}`,
      url: SIM + path,
      h1: 'Could not load the simulation',
      pageTitle: true,
      styles: [['.explore__status--error', 'color', ...danger]],
      before: async (page) => {
        await page.route('**/mankind-2040/manifest.json', (route) => route.fulfill({ status: 500, body: '' }));
      },
      ready: async (page) => {
        const alert = page.getByRole('alert');
        await expect(alert).toHaveCSS('font-size', '20px');
        expect((await alert.boundingBox())!.x).toBe((await page.getByRole('heading', { level: 1 }).boundingBox())!.x);
      },
    }),
  ),
  {
    // The last resort when a screen throws while rendering: here the browser's own matchMedia fails under Explore.
    name: 'crash',
    url: `${SIM}/explore`,
    h1: 'Something went wrong',
    pageTitle: true,
    styles: [['.explore__status--error', 'color', ...danger]],
    before: (page) =>
      page.addInitScript(() => {
        window.matchMedia = () => {
          throw new Error('matchMedia failed (test)');
        };
      }).then(() => undefined),
    ready: (page) => expect(page.getByRole('alert')).toContainText('Reload the page'),
  },
];

const MODES = [
  ['light', 'rgb(247, 247, 251)', 'rgb(255, 255, 255)', 'rgb(26, 24, 68)'],
  ['dark', 'rgb(20, 19, 46)', 'rgb(30, 29, 64)', 'rgb(236, 235, 247)'],
] as const;

/** Not found, load error and crash look alike: the same distances around the title, whichever screen shows them. */
async function expectMessageSpacing(page: Page) {
  const gaps = await page.evaluate(() => {
    const box = (q: string) => document.querySelector(q)?.getBoundingClientRect();
    const h1 = box('h1')!;
    const back = box('main a.entry__back, main a.explore__back');
    return { above: back && Math.round(h1.top - back.bottom), below: Math.round(box('main p')!.top - h1.bottom) };
  });
  expect(gaps.below, 'between the title and the message').toBe(12);
  if (gaps.above !== undefined) expect(gaps.above, 'between the link back and the title').toBe(8);
}

/** The real title face has loaded, so what follows measures it and not a fallback. */
async function fontsReady(page: Page) {
  await page.waitForFunction(() => document.fonts.ready.then(() => [...document.fonts].some((f) => f.family.includes('Big Shoulders') && f.status === 'loaded')));
}

for (const screen of SCREENS) {
  test(`${screen.name}: the Almanac look in light and dark, nothing cut off or too small to tap`, async ({ page }, testInfo) => {
    await useRealFonts(page);
    await screen.before?.(page);
    await page.goto(screen.url);
    const h1 = page.getByRole('heading', { level: 1, name: screen.h1 });
    await expect(h1).toBeVisible();
    await screen.ready?.(page);
    await fontsReady(page);

    const size = page.viewportSize()!;
    const phone = size.width < 768;
    for (const [i, [mode, paper]] of MODES.entries()) {
      await page.emulateMedia({ colorScheme: mode });
      await expect(page.locator('body')).toHaveCSS('background-color', paper);
      expect(await h1.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/^"Big Shoulders Display"/);
      for (const [selector, property, ...want] of screen.styles) {
        expect(await page.locator(selector).first().evaluate((el, p) => getComputedStyle(el)[p], property), `${selector} ${property}, ${mode}`).toBe(want[i]);
      }
      for (const at of phone ? [size, { width: 320, height: 700 }] : [size]) {
        await page.setViewportSize(at);
        await expectNoHorizontalScroll(page);
        await expectTouchTargets(page);
        // Not found and load error share one title scale: 56 to 96px, following the screen.
        if (screen.pageTitle) {
          expect(parseFloat(await h1.evaluate((el) => getComputedStyle(el).fontSize))).toBeCloseTo(Math.min(Math.max(56, at.width * 0.16), 96, at.width * 0.18), 0);
          await expectMessageSpacing(page);
        }
        const small = at === size ? '' : '-320';
        await page.screenshot({ path: testInfo.outputPath(`${screen.name}-${mode}${small}-${testInfo.project.name}.png`), fullPage: true });
      }
      await page.setViewportSize(size);
    }
  });
}

test('sheets: surface, ink edge and a title in the display face, in light and dark', async ({ page }, testInfo) => {
  await useRealFonts(page);
  await page.goto(`${SIM}/explore?future=managed&year=2033&level=romania`);
  await openPanel(page, 'half');
  await fontsReady(page);
  const sub = page.locator('.panel__sub').first();
  await expect(sub).toHaveCSS('text-transform', 'none');
  await expect(sub).toHaveCSS('letter-spacing', 'normal');
  for (const [name, opener] of [
    ['chart', page.getByRole('button', { name: /open chart/i }).first()],
    ['person', page.locator('.person').first()],
  ] as const) {
    await opener.click();
    const sheet = page.getByRole('dialog');
    await expect(sheet).toBeVisible();
    for (const [mode, , surface, ink] of MODES) {
      await page.emulateMedia({ colorScheme: mode });
      await expect(sheet).toHaveCSS('background-color', surface);
      await expect(sheet).toHaveCSS('border-top', `2px solid ${ink}`);
      const title = sheet.locator('.sheet__title');
      await expect(title).toHaveCSS('font-family', /^"Big Shoulders Display"/);
      await expect(title).toHaveCSS('font-weight', '800');
      await expectNoHorizontalScroll(page);
      await expectTouchTargets(page);
      await page.screenshot({ path: testInfo.outputPath(`sheet-${name}-${mode}-${testInfo.project.name}.png`) });
    }
    await sheet.getByRole('button', { name: 'Close' }).click();
  }
});

test('on the map, which stays light, the focus ring stays dark in dark mode', async ({ page }) => {
  const dark = 'rgb(26, 24, 68)';
  const phone = (page.viewportSize()?.width ?? 0) < 768;
  await page.emulateMedia({ colorScheme: 'dark' });
  for (const url of [`${SIM}/explore`, `${SIM}/story/ai-boom`]) {
    await page.goto(url);
    await mapReady(page);
    await page.keyboard.press('Tab'); // the ring shows for keyboard focus
    const ringOf = async (part: ReturnType<Page['locator']>) => {
      await part.focus();
      await expect(part).toHaveCSS('outline-style', 'solid');
      return part.evaluate((el) => getComputedStyle(el).outlineColor);
    };
    expect(await ringOf(page.getByRole('link', { name: 'OpenStreetMap' })), 'credit link').toBe(dark);
    // The map itself takes focus too (arrow keys move it): its ring is inside, since the map's box clips what is outside.
    const canvas = page.locator('.maplibregl-canvas');
    expect(await ringOf(canvas), 'the map').toBe(dark);
    expect(await canvas.evaluate((el) => parseFloat(getComputedStyle(el).outlineOffset) + parseFloat(getComputedStyle(el).outlineWidth))).toBeLessThanOrEqual(0);
    // On a desktop the button sits under the map, on the dark page: there the ring is light.
    expect(await ringOf(page.getByRole('button', { name: 'Meet someone in the crowd' })), 'meet button').toBe(phone ? dark : 'rgb(236, 235, 247)');
  }
});

test("the map's own buttons show the focus ring, also in forced colours", async ({ page }) => {
  await page.goto(`${SIM}/explore`);
  await mapReady(page);
  for (const forcedColors of ['none', 'active'] as const) {
    await page.emulateMedia({ forcedColors });
    await page.locator('.maplibregl-canvas').focus();
    for (const part of ['.maplibregl-ctrl-zoom-in', '.maplibregl-ctrl-zoom-out', '.maplibregl-ctrl-attrib-button']) {
      await page.keyboard.press('Tab');
      await expect(page.locator(part)).toBeFocused();
      await expect(page.locator(part), `${part}, forced colours ${forcedColors}`).toHaveCSS('outline-style', 'solid');
      await expect(page.locator(part)).toHaveCSS('outline-width', '3px');
    }
  }
});

test('forced colours keep the shapes: bands, split bar, selected and pressed marks, story progress', async ({ page }, testInfo) => {
  await page.emulateMedia({ forcedColors: 'active' });
  const look = (selector: string, pseudo?: string) =>
    page.locator(selector).first().evaluate((el, p) => {
      const s = getComputedStyle(el, p);
      return { bg: s.backgroundColor, border: s.borderTopStyle === 'none' ? 0 : parseFloat(s.borderTopWidth) };
    }, pseudo);
  const shot = (name: string) => page.screenshot({ path: testInfo.outputPath(`forced-${name}-${testInfo.project.name}.png`) });

  await page.goto(SIM);
  await expect(page.locator('.band__link')).toHaveCount(3);
  expect((await look('.band__link')).border).toBeGreaterThanOrEqual(1);
  await shot('entry');

  await page.goto(`${SIM}/explore`);
  await mapReady(page);
  await openPanel(page, 'half');
  const canvas = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect((await look('.split__seg')).border).toBeGreaterThanOrEqual(1);
  expect((await look(".split__seg[aria-pressed='true']", '::after')).bg, 'the selected mark').not.toBe(canvas);
  const level = (pressed: boolean) => look(`.levels .btn[aria-pressed='${pressed}']`);
  expect((await level(true)).bg, 'pressed and not pressed look different').not.toBe((await level(false)).bg);
  await shot('explore');

  await page.goto(`${SIM}/story/ai-boom`);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await mapReady(page);
  await page.getByRole('button', { name: 'Next scene' }).click(); // the first segment is full now
  expect((await look('.story__seg')).border).toBeGreaterThanOrEqual(1);
  expect((await look('.story__seg-fill')).bg, 'the progress fill').not.toBe(canvas);
  const onTop = await page.locator('.story__seg').first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  });
  expect(onTop, 'the progress is not under the year').toBe(true);
  await shot('story');
});

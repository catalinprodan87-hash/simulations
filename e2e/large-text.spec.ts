import { expect, test, type Page } from '@playwright/test';
import { doubleText, expectNoHorizontalScroll, expectNoTextCutOff, expectTouchTargets, openPanel } from './checks';
import { useRealFonts } from './realFonts';

/* Text at 200% on every screen that phone.spec (Explore) and story.spec (the story) do not cover, with the sheets open. */

const SIM = './#/sim/mankind-2040';
const why = (page: Page) => page.getByRole('button', { name: 'Why these likelihoods?' }).click();

const SCREENS: { name: string; url: string; open?: (page: Page) => Promise<void> }[] = [
  { name: 'home', url: './' },
  { name: 'entry', url: SIM, open: why },
  { name: 'compare', url: `${SIM}/compare?year=2036&level=bucharest`, open: why },
  {
    name: 'samples',
    url: `${SIM}/samples`,
    open: async (page) => {
      for (const [group, choice] of [['Your age today', '60+'], ['Your work', 'Skilled trades and factory'], ['Where you live', 'Romania, outside Bucharest']]) {
        await page.getByRole('group', { name: group }).getByText(choice, { exact: true }).click();
      }
      await page.getByRole('button', { name: 'Show my 2040' }).click();
      await expect(page.locator('.you__col')).toHaveCount(3);
    },
  },
  { name: 'reality', url: `${SIM}/reality`, open: (page) => expect(page.locator('.reality__row').first()).toBeVisible() },
  { name: 'about', url: `${SIM}/about`, open: (page) => expect(page.getByRole('list', { name: 'Sources used' })).toBeVisible() },
  { name: 'not-found', url: `${SIM}/nothing-here` },
  {
    name: 'chart sheet',
    url: `${SIM}/explore?year=2031`,
    open: async (page) => {
      await openPanel(page, 'half');
      await page.getByRole('button', { name: /^Deaths in organised violence.*open chart/ }).click();
    },
  },
  {
    name: 'person sheet',
    url: `${SIM}/explore?year=2031&level=romania`,
    open: async (page) => {
      await openPanel(page, 'half');
      await page.locator('.person').first().click();
    },
  },
];

for (const { name, url, open } of SCREENS) {
  test(`${name}: at 200% text nothing is cut off, broken inside a word or scrolls sideways`, async ({ page }, testInfo) => {
    await useRealFonts(page);
    await page.goto(url);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await open?.(page);
    await doubleText(page);
    const phone = testInfo.project.name === 'phone';
    for (const size of phone ? [{ width: 390, height: 844 }, { width: 320, height: 568 }] : [{ width: 1280, height: 800 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(size);
      await expectNoHorizontalScroll(page);
      await expectNoTextCutOff(page, name.endsWith('sheet') ? '[role="dialog"]' : 'main');
      await expectTouchTargets(page);
      // Titles wrap between words, never inside one.
      const broken = await page.locator('h1, .band__title, .sheet__title, .compare__title').evaluateAll((els) =>
        els.flatMap((el) => {
          const text = el.firstChild;
          if (!(text instanceof Text)) return [];
          return [...text.data.matchAll(/\S+/g)].filter((word) => {
            const range = document.createRange();
            range.setStart(text, word.index);
            range.setEnd(text, word.index + word[0].length);
            return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1;
          }).map((word) => word[0]);
        }),
      );
      expect(broken, `words broken at ${size.width}px`).toEqual([]);
      await page.screenshot({ path: testInfo.outputPath(`${name.replace(' ', '-')}-200-${size.width}.png`), fullPage: !name.endsWith('sheet') });
    }
  });
}

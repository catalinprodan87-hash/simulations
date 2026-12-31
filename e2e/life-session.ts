import { expect, type Page } from '@playwright/test';

/**
 * Put a life in memory the way the life screens do, without playing to it. The dev server hands the page the same
 * module the app itself uses, so the screen on show follows at once.
 */
export async function liveALife(page: Page, year = 2031, future = 'fractured') {
  await page.evaluate(
    async ({ year, future }) => {
      const url = '/simulations/src/life/session.ts';
      const session = await import(/* @vite-ignore */ url);
      const character = {
        gender: 'woman', age: 34, work: 'office', pay: 1100, partner: false, partnerPay: 0,
        children: [], place: 'titan', home: 'rent', savings: 3000, matters: ['money'],
      };
      session.beginLife('mankind-2040', { character, seed: 's' }, future);
      session.updateSession('mankind-2040', { year });
    },
    { year, future },
  );
}

/** Without 3D the flat map stands in, which is quick everywhere. The first test below uses the 3D one. */
export const without3d = (page: Page) =>
  page.addInitScript(() => void delete (window as { WebGL2RenderingContext?: unknown }).WebGL2RenderingContext);

/** A life under way, put in memory through the module the page itself uses. */
export async function live(page: Page, session: object = {}, seed = 'abc', who: object = {}) {
  await page.goto('./#/sim/mankind-2040/you');
  await expect(page.getByRole('button', { name: 'Create your character' })).toBeVisible();
  await begin(page, session, seed, who);
}

/** Another life in place of the one on the page, without loading the page again. */
export async function begin(page: Page, session: object = {}, seed = 'abc', who: object = {}, future = 'fractured') {
  await page.evaluate(
    async ({ session, seed, who, future }) => {
      const s = await import(/* @vite-ignore */ '/simulations/src/life/session.ts' as string);
      const character = {
        gender: 'woman', age: 34, work: 'office', pay: 1500, partner: true, partnerPay: 1000, children: [4, 7], parents: { mother: 'unknown', father: 'unknown' },
        place: 'titan', home: 'rent', savings: 6000, matters: ['money', 'work', 'family', 'health'], ...who,
      };
      s.beginLife('mankind-2040', { character, seed }, future);
      s.updateSession('mankind-2040', session);
    },
    { session, seed, who, future },
  );
}

/** Open one of the screens at the start by its name in STEPS: a question, or a chapter's page. */
export async function openStep(page: Page, id: string, session: object = {}) {
  await page.evaluate(
    async ({ id, session }) => {
      const s = await import(/* @vite-ignore */ '/simulations/src/life/session.ts' as string);
      const { STEPS } = await import(/* @vite-ignore */ '/simulations/src/ui/life/questions.ts' as string);
      s.updateSession('mankind-2040', { stage: 'questions', question: STEPS.indexOf(id), ...session });
    },
    { id, session },
  );
}

/* The two ways on from a chapter's page. */
export const START = 'Start this chapter';
export const SKIP = 'Skip this chapter';

/* The screen of a year: the map, a card, five areas and the way on. Everything else stands in a panel that is asked for. */

export type AreaName = 'Money' | 'Work' | 'Family' | 'Home' | 'You';
export const AREA_LABELS: AreaName[] = ['Money', 'Work', 'Family', 'Home', 'You'];
export const areaButton = (page: Page, area: AreaName) => page.getByRole('navigation', { name: 'Your life' }).getByRole('button', { name: new RegExp(`^${area}(,|$)`) });
export const panel = (page: Page) => page.getByTestId('life-sheet');
/** The changes of the area that is open. */
export const areaChanges = (page: Page) => panel(page).getByRole('region', { name: 'What you can change' });

/** Everything about the year: what happened, the meters, the suggestions, own words, "And if?", news and saving. */
export async function openYear(page: Page) {
  await page.getByRole('button', { name: /^More about \d{4}$/ }).click();
  await expect(panel(page).getByRole('heading', { name: 'What matters to you' })).toBeAttached();
}

export async function openArea(page: Page, area: AreaName) {
  const button = areaButton(page, area);
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
  await expect(panel(page).getByRole('heading', { level: 2, name: area, exact: true })).toBeAttached();
}

export async function closePanel(page: Page) {
  await panel(page).getByRole('button', { name: 'Close', exact: true }).click();
  await expect(panel(page)).toHaveCount(0);
}

/** The suggestions of the year have come. The panel of the year has to be open. */
export const suggested = (page: Page) => expect(page.locator('.changes__place')).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });

/** How much of the screen shows the map, with nothing of the game over it: tried at points all over it. */
export const freeMap = (page: Page) =>
  page.evaluate(() => {
    let [free, all] = [0, 0];
    for (let y = 4; y < innerHeight; y += 8) {
      for (let x = 4; x < innerWidth; x += 8) {
        all++;
        const over = document.elementsFromPoint(x, y).some((e) => e.closest('.hud, .game__over > *, .areabar'));
        if (!over) free++;
      }
    }
    return free / all;
  });

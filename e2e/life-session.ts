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

import type { Page } from '@playwright/test';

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
        children: [], home: 'rent', savings: 3000, matters: ['money'],
      };
      session.beginLife('mankind-2040', { character, seed: 's' }, future);
      session.updateSession('mankind-2040', { year });
    },
    { year, future },
  );
}

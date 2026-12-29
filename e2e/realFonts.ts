import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';

const dir = new URL('./fonts/', import.meta.url);
const BIG = 'https://fonts.gstatic.com/fonts/big-shoulders-display-latin.woff2';
const SANS = 'https://fonts.gstatic.com/fonts/public-sans-latin.woff2';

/** Serve the real web fonts from e2e/fonts for the Google Fonts requests, so sizes are measured with the true faces. Call before the first load. `until` holds the faces back, as on a slow connection. */
export async function useRealFonts(page: Page, until?: Promise<void>) {
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({
      contentType: 'text/css',
      body: `@font-face { font-family: 'Big Shoulders Display'; font-weight: 700 900; font-display: swap; src: url(${BIG}) format('woff2'); }
@font-face { font-family: 'Public Sans'; font-weight: 400 700; font-display: swap; src: url(${SANS}) format('woff2'); }`,
    }),
  );
  await page.route('https://fonts.gstatic.com/**', async (route) => {
    await until;
    const file = route.request().url().endsWith('public-sans-latin.woff2') ? 'public-sans-latin.woff2' : 'big-shoulders-display-latin.woff2';
    return route.fulfill({ contentType: 'font/woff2', body: readFileSync(new URL(file, dir)) });
  });
}

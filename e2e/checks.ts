import { expect, type Page, type TestInfo } from '@playwright/test';

/** Collect console errors and uncaught page errors for the rest of the test. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

/** The page must never scroll sideways (spec: smooth on a phone). */
export async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, 'page is wider than the viewport').toBeLessThanOrEqual(0);
}

/** Full-page screenshot in test-results/, named by viewport, for a human look. */
export async function snapshot(page: Page, testInfo: TestInfo, name: string) {
  await page.screenshot({ path: testInfo.outputPath(`${name}-${testInfo.project.name}.png`), fullPage: true });
}

/**
 * Every visible button, link, input, select and summary must be at least 44×44 px on a phone (spec §5).
 * Links inside running text (a paragraph) are exempt: the WCAG 2.5.8 inline exception. Does nothing at desktop size.
 */
export async function expectTouchTargets(page: Page) {
  if ((page.viewportSize()?.width ?? 0) >= 768) return;
  const small = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('button, a[href], input, select, summary, [role="button"]')) {
      if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      if (el.closest('[inert]')) continue;
      // Inline links in running text (a paragraph, or the map's attribution sentence) are exempt.
      if (el.tagName === 'A' && el.closest('p, .maplibregl-ctrl-attrib-inner')) continue;
      if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.width < 43.5 || r.height < 43.5) {
        out.push(`${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40)}" ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
    }
    return out;
  });
  expect(small, 'touch targets smaller than 44×44 px').toEqual([]);
}

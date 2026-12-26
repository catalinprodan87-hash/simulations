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
      // Inline links in running text are exempt (WCAG 2.5.8): a link inside a paragraph that has other words around it,
      // or inside the map's attribution sentence. A paragraph that is only a link is a button in disguise and is measured.
      if (el.tagName === 'A') {
        if (el.closest('.maplibregl-ctrl-attrib-inner')) continue;
        const p = el.closest('p');
        if (p && (p.textContent ?? '').trim().length > (el.textContent ?? '').trim().length) continue;
      }
      if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'hidden') continue;
      // A checkbox or radio inside its label is tapped through the whole label, so the label is the target.
      const label = el.tagName === 'INPUT' && /^(radio|checkbox)$/.test((el as HTMLInputElement).type) ? el.closest('label') : null;
      const r = (label ?? el).getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.width < 43.5 || r.height < 43.5) {
        out.push(`${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40)}" ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
    }
    return out;
  });
  expect(small, 'touch targets smaller than 44×44 px').toEqual([]);
}

/** Wait for the bottom sheet's snap animation to finish (its height stops changing). */
export async function settledSheet(page: Page) {
  const sheet = page.getByTestId('bottom-sheet');
  let last = -1;
  await expect.poll(async () => {
    const h = (await sheet.boundingBox())!.height;
    const done = h === last;
    last = h;
    return done;
  }, { intervals: [120] }).toBe(true);
}

/**
 * On a phone the Explore panel is a bottom sheet that starts at peek: open it to half or full to reach its content.
 * Does nothing at desktop size (no sheet there). If the sheet is already past the target it cycles on through peek
 * (full -> peek -> half), so the target is always reached; it throws if it still is not.
 */
export async function openPanel(page: Page, to: 'half' | 'full' = 'half') {
  if ((page.viewportSize()?.width ?? 0) >= 768) return;
  const sheet = page.getByTestId('bottom-sheet');
  const handle = page.getByRole('button', { name: /^Show (more|less)$/ });
  await expect(handle).toBeVisible();
  for (let i = 0; i < 4 && (await sheet.getAttribute('data-snap')) !== to; i++) {
    const before = await sheet.getAttribute('data-snap');
    await handle.click();
    await expect(sheet).not.toHaveAttribute('data-snap', before ?? '');
  }
  const at = await sheet.getAttribute('data-snap');
  if (at !== to) throw new Error(`openPanel: wanted the sheet at "${to}" but it is at "${at}"`);
  await settledSheet(page);
}

/** The dev build exposes the map as window.__map so a test can find where a person or a dot is drawn. */
export async function mapReady(page: Page) {
  await expect(page.locator('.map__canvas canvas')).toBeVisible();
  await page.waitForFunction(() => {
    const m = (window as unknown as { __map?: { loaded(): boolean; getSource(id: string): unknown } }).__map;
    return !!m && m.loaded() && !!m.getSource('figures');
  });
}

export const settled = (page: Page) => page.waitForFunction(() => !(window as any).__map.isMoving());

/** Screen point (relative to the page) of the first rendered feature on a layer. */
export async function pointOf(page: Page, layer: string) {
  return page.evaluate((layerId) => {
    type F = { geometry: { coordinates: [number, number] }; properties: Record<string, unknown> };
    const m = (window as unknown as {
      __map: { queryRenderedFeatures(o: { layers: string[] }): F[]; project(c: [number, number]): { x: number; y: number }; getCanvas(): HTMLCanvasElement };
    }).__map;
    const rect = m.getCanvas().getBoundingClientRect();
    const inside = m
      .queryRenderedFeatures({ layers: [layerId] })
      .map((f) => ({ f, p: m.project(f.geometry.coordinates) }))
      .find(({ p }) => {
        if (!(p.x > 30 && p.y > 30 && p.x < rect.width - 60 && p.y < rect.height - 30)) return false;
        // On a phone the bottom sheet covers the lower part of the map: only use points the finger can actually reach.
        const top = document.elementFromPoint(rect.left + p.x, rect.top + p.y);
        return !!top && m.getCanvas().parentElement!.contains(top);
      });
    return inside ? { x: rect.left + inside.p.x, y: rect.top + inside.p.y, props: inside.f.properties } : null;
  }, layer);
}

/** Double the reader's text size, the way browsers' own text-size settings reach rem units. */
export async function doubleText(page: Page) {
  await page.addStyleTag({ content: 'html { font-size: 32px !important; }' });
  await page.evaluate(() => document.fonts.ready);
}

/** Text that is on the page but cut off: outside the screen's sides, or wider than a box that hides or clips it. */
export async function expectNoTextCutOff(page: Page, root = 'main') {
  const cut = await page.evaluate((rootSelector) => {
    const out: string[] = [];
    const walk = document.createTreeWalker(document.querySelector(rootSelector)!, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const el = node.parentElement!;
      if (!node.textContent!.trim() || !el.checkVisibility({ visibilityProperty: true })) continue;
      if (el.closest('.visually-hidden, .map__hint, .split__likely, [inert], .maplibregl-map')) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const r = range.getBoundingClientRect();
      let left = 0;
      let right = document.documentElement.clientWidth;
      for (let up: HTMLElement | null = el; up; up = up.parentElement) {
        if (getComputedStyle(up).overflowX === 'visible') continue;
        const b = up.getBoundingClientRect();
        left = Math.max(left, b.left);
        right = Math.min(right, b.right);
      }
      if (r.left < left - 0.5 || r.right > right + 0.5) out.push(`"${node.textContent!.trim().slice(0, 40)}" ${Math.round(r.left)}..${Math.round(r.right)} in ${Math.round(left)}..${Math.round(right)}`);
    }
    return out;
  }, root);
  expect(cut, 'text cut off').toEqual([]);
}

/** None of these parts lies over another one. */
export async function expectApart(page: Page, selectors: string[]) {
  const over = await page.evaluate((all) => {
    const boxes = all.map((q) => ({ q, r: document.querySelector(q)!.getBoundingClientRect() }));
    return boxes.flatMap((a, i) =>
      boxes.slice(i + 1)
        .filter((b) => a.r.left < b.r.right - 0.5 && b.r.left < a.r.right - 0.5 && a.r.top < b.r.bottom - 0.5 && b.r.top < a.r.bottom - 0.5)
        .map((b) => `${a.q} and ${b.q}`),
    );
  }, selectors);
  expect(over, 'parts that overlap').toEqual([]);
}

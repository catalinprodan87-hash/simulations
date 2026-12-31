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
    const clippedToADot = (el: HTMLElement) => {
      for (let up: HTMLElement | null = el; up; up = up.parentElement) {
        if (up.offsetWidth <= 1 && up.offsetHeight <= 1 && getComputedStyle(up).position === 'absolute' && getComputedStyle(up).clipPath !== 'none') return true;
      }
      return false;
    };
    const walk = document.createTreeWalker(document.querySelector(rootSelector)!, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const el = node.parentElement!;
      if (!node.textContent!.trim() || !el.checkVisibility({ visibilityProperty: true })) continue;
      if (el.closest('.visually-hidden, .map__hint, .split__likely, [inert], .maplibregl-map')) continue;
      // Kept for a screen reader by a rule for small screens, in the way .visually-hidden does it.
      if (clippedToADot(el)) continue;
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

/** Every button and link that is in view can be pressed in its middle: nothing lies over it. */
export async function expectNothingCovered(page: Page) {
  const covered = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('button, a[href], input, summary')) {
      if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || el.closest('[inert]') || (el as HTMLButtonElement).disabled) continue;
      const r = el.getBoundingClientRect();
      const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
      // Scrolled away inside its own box is not covered.
      let away = !r.width || x < 0 || y < 0 || x >= innerWidth || y >= innerHeight;
      for (let up = el.parentElement; up && !away; up = up.parentElement) {
        const s = getComputedStyle(up);
        if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
        const b = up.getBoundingClientRect();
        away = x < b.left || x > b.right || y < b.top || y > b.bottom;
      }
      if (away) continue;
      const top = document.elementFromPoint(x, y);
      if (top && !el.contains(top) && !top.contains(el)) out.push(`"${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40)}" under ${top.tagName} ${top.className}`);
    }
    return out;
  });
  expect(covered, 'controls that something lies over').toEqual([]);
}

/** One h1, and no heading more than one level below the one before it. */
export async function expectHeadingsInOrder(page: Page, root = 'body') {
  const levels = await page.locator(root).evaluate((el) =>
    [...el.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6')].filter((h) => h.checkVisibility({ visibilityProperty: true })).map((h) => ({ level: Number(h.tagName[1]), text: h.textContent!.trim().slice(0, 40) })),
  );
  if (root === 'body') expect(levels.filter((h) => h.level === 1).length, 'h1 on the page').toBe(1);
  expect(levels.filter((h, i) => i > 0 && h.level > levels[i - 1].level + 1), 'headings that skip a level').toEqual([]);
}

/** Text against what is painted behind it: 4.5 to 1, or 3 to 1 for large text (WCAG AA). Text over a picture is left out. */
export async function expectContrast(page: Page) {
  const poor = await page.evaluate(() => {
    const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const read = (colour: string) => {
      pen.clearRect(0, 0, 1, 1);
      pen.fillStyle = colour;
      pen.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
      return { rgb: [r, g, b], a: a / 255 };
    };
    const light = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const over = (top: { rgb: number[]; a: number }, below: number[]) => below.map((v, i) => top.rgb[i] * top.a + v * (1 - top.a));
    const out = new Set<string>();
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const el = node.parentElement!;
      if (!node.textContent!.trim() || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      if (el.closest('.visually-hidden, :disabled, [aria-disabled="true"], script, style')) continue;
      const fills = [];
      let solid = false;
      for (let up: HTMLElement | null = el; up && !solid; up = up.parentElement) {
        const fill = read(getComputedStyle(up).backgroundColor);
        if (fill.a > 0) fills.push(fill);
        solid = fill.a === 1;
      }
      if (!solid) continue;
      const behind = fills.reduceRight((below, fill) => over(fill, below), [255, 255, 255]);
      const style = getComputedStyle(el);
      const [hi, lo] = [light(over(read(style.color), behind)), light(behind)].sort((a, b) => b - a);
      const ratio = (hi + 0.05) / (lo + 0.05);
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) out.add(`${ratio.toFixed(2)} "${node.textContent!.trim().slice(0, 40)}"`);
    }
    return [...out];
  });
  expect(poor, 'text with too little contrast').toEqual([]);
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

/** Tab until the focus is on something with this name. */
export async function tabTo(page: Page, name: RegExp) {
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press('Tab');
    const at = await page.evaluate(() => (document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent) ?? '');
    if (name.test(at.trim())) return;
  }
  throw new Error(`Tab never reached ${name}`);
}

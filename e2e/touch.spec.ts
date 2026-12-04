import { expect, test } from '@playwright/test';
import { expectTouchTargets } from './checks';

const SCREENS: [string, string, string | RegExp][] = [
  ['home', './', 'Mankind 2040'],
  ['entry', './#/sim/mankind-2040', 'Mankind 2040'],
  ['explore', './#/sim/mankind-2040/explore', /Play/],
  ['compare', './#/sim/mankind-2040/compare', 'Mankind 2040'],
  ['reality', './#/sim/mankind-2040/reality', 'Mankind 2040'],
  ['coming-soon story', './#/sim/mankind-2040/story/ai-boom', /coming soon/i],
  ['coming-soon your 2040', './#/sim/mankind-2040/you', /coming soon/i],
  ['not-found', './#/sim/mankind-2040/nothing-here', /./],
];

for (const [name, url, text] of SCREENS) {
  test(`touch targets are at least 44×44 px on ${name}`, async ({ page }) => {
    await page.goto(url);
    await expect(page.getByText(text).first()).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expectTouchTargets(page);
  });
}

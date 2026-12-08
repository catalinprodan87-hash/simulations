import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, expectTouchTargets, snapshot, watchErrors } from './checks';

/* Every real story, every scene, at both sizes: the shipped content (not a mock) renders as the story file says, fits the
 * screen, and every focus number and person has something to show. */

const FUTURES = ['ai-boom', 'fractured', 'managed'] as const;
const LEVEL_NAMES = { world: 'World', romania: 'Romania', bucharest: 'Bucharest' } as const;
// Camera flights are covered in story.spec.ts; here the camera jumps (the app's reduced-motion path), so a sweep of up to
// 18 scenes stays well inside the test budget.
test.use({ reducedMotion: 'reduce' });

type Scene = { year: number; level: keyof typeof LEVEL_NAMES; narration: string; focusIndicators: string[]; focusCharacters: string[] };

for (const future of FUTURES) {
  test(`the real ${future} story shows every scene as written and fits the screen`, async ({ page, baseURL }, testInfo) => {
    const story = (await (await page.request.get(`${baseURL}simulations/mankind-2040/futures/${future}/story.json`)).json()) as {
      title: string;
      scenes: Scene[];
    };
    const n = story.scenes.length;
    const errors = watchErrors(page);
    await page.goto(`./#/sim/mankind-2040/story/${future}`);
    await expect(page.getByRole('heading', { level: 1, name: story.title })).toBeVisible();

    // Stop the clock so each scene stays put while it is checked, then go back to scene 1 if it had already moved on.
    await page.getByRole('button', { name: 'Pause' }).click();
    await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
    const counter = page.getByText(new RegExp(`^Scene \\d+ of ${n}$`));
    const at = Number((await counter.textContent())!.match(/\d+/)![0]);
    for (let i = 1; i < at; i++) await page.getByRole('button', { name: 'Previous scene' }).click();

    const view = page.viewportSize()!;
    for (const [i, scene] of story.scenes.entries()) {
      await expect(page.getByText(`Scene ${i + 1} of ${n}`)).toBeVisible();
      await expect(page.locator('.story__when')).toHaveText(`${scene.year} · ${LEVEL_NAMES[scene.level]}`);
      await expect(page.locator('.story__narration')).toContainText(scene.narration);
      await expect(page.getByRole('link', { name: 'Jump into Explore here' })).toHaveAttribute(
        'href',
        new RegExp(`explore\\?future=${future}&year=${scene.year}&level=${scene.level}$`),
      );
      // Every focus number and person in the file is shown, each with a value or an update for this year.
      await expect(page.locator('.story__indicator')).toHaveCount(scene.focusIndicators.length);
      await expect(page.locator('.story__focus .person')).toHaveCount(scene.focusCharacters.length);
      await expect(page.locator('.story__focus')).not.toContainText('No update this year.');
      await expect(page.locator('.story__focus')).not.toContainText('no data');
      // The caption and the controls stay on the first screen, and nothing scrolls sideways.
      for (const target of [page.locator('.story__narration'), page.getByRole('button', { name: 'Next scene' })]) {
        const box = (await target.boundingBox())!;
        expect(box.y + box.height, `scene ${i + 1}: inside the first screen`).toBeLessThanOrEqual(view.height);
      }
      await expectNoHorizontalScroll(page);
      if (i === 0) {
        await expectTouchTargets(page);
        await snapshot(page, testInfo, `story-${future}-first`);
      }
      await page.getByRole('button', { name: 'Next scene' }).click();
    }
    await expect(page.getByRole('heading', { name: 'End of this future' })).toBeVisible();
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });
}

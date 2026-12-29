import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { testLifeData } from '../tests/life/testNumbers';

/** The numbers of a life are test values here, so the texts of a run do not move with the research. */
export async function useTestLife(page: Page) {
  await page.route('**/mankind-2040/life.json', (route) => route.fulfill({ json: testLifeData() }));
  await page.route('**/mankind-2040/assumptions.json', (route) =>
    route.fulfill({
      json: [
        ...JSON.parse(readFileSync('public/simulations/mankind-2040/assumptions.json', 'utf8')),
        { id: 'a-life-test', theme: 'jobs', futures: ['ai-boom', 'fractured', 'managed'], text: 'A value for tests only.', reasoning: 'It is not researched and never shown to readers.' },
      ],
    }),
  );
}

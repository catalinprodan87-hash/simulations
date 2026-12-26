import { defineConfig, devices } from '@playwright/test';

/*
 * Browser checks at the two sizes every screen must pass: phone 390×844 and desktop 1280×800.
 * Chromium lives inside node_modules (PLAYWRIGHT_BROWSERS_PATH=0), so nothing is installed outside the repo.
 * Run: npm run test:e2e   (first time / after a clean install: npm run e2e:install)
 */
// Same port as .claude/launch.json: Vite allows one dev server per project, so reuse it when it is already running.
// Checkouts built side by side set E2E_PORT, so each one tests its own server and never another checkout's.
const PORT = Number(process.env.E2E_PORT ?? 5180);

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}/simulations/`,
    trace: 'retain-on-failure',
    // Cloud sessions have a preinstalled Chromium instead of the one in node_modules: point PW_CHROMIUM at it.
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  projects: [
    {
      name: 'phone',
      use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/simulations/`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});

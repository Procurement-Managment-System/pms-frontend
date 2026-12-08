import { defineConfig, devices } from '@playwright/test';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const port = Number(process.env.PLAYWRIGHT_PORT || 5173);
const projectRoot = dirname(fileURLToPath(import.meta.url));
const browserTestBuild = 'node_modules/.playwright-build';
process.env.PLAYWRIGHT_BROWSERS_PATH ??= join(projectRoot, 'node_modules', '.playwright-browsers');

// End-to-end tests for the few journeys that must never break.
// Locally: `npm run test:e2e:install` once, then `npm run test:e2e`.
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 30_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        channel: process.env.PLAYWRIGHT_CHANNEL,
        // Use an installed Chrome instead of Playwright's download, e.g. where downloads are blocked.
        launchOptions: process.env.PLAYWRIGHT_CHROME_PATH
          ? { executablePath: process.env.PLAYWRIGHT_CHROME_PATH }
          : {},
      },
    },
  ],
  webServer: {
    // Serve a stable build so dependency optimization cannot reload an active browser session.
    command: `node node_modules/vite/bin/vite.js build --outDir ${browserTestBuild} && node node_modules/vite/bin/vite.js preview --outDir ${browserTestBuild} --strictPort --port ${port}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});

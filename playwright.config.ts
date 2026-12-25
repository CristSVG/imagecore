import { defineConfig } from '@playwright/test';

/** Chromium unless asked otherwise: TEST_BROWSER=firefox or TEST_BROWSER=webkit. */
const browserName = (process.env.TEST_BROWSER ?? 'chromium') as 'chromium' | 'firefox' | 'webkit';
const launchOptions = {
  chromium: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  firefox: { headless: !process.env.HEADED, firefoxUserPrefs: { 'webgl.force-enabled': true } },
  webkit: {},
}[browserName];

export default defineConfig({
  testDir: 'tests/browser',
  fullyParallel: true,
  // Without a graphics card, as on GitHub's machines, the app draws several times slower.
  timeout: 90_000,
  use: {
    baseURL: 'http://localhost:5188',
    browserName,
    launchOptions,
  },
  webServer: { command: 'npx vite --port 5188 --strictPort', url: 'http://localhost:5188', reuseExistingServer: !process.env.CI },
});

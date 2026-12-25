import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/browser',
  fullyParallel: true,
  // Without a graphics card, as on GitHub's machines, the app draws several times slower.
  timeout: 90_000,
  use: {
    baseURL: 'http://localhost:5188',
    launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  webServer: { command: 'npx vite --port 5188 --strictPort', url: 'http://localhost:5188', reuseExistingServer: !process.env.CI },
});

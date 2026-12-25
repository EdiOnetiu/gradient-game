import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173/gradient-game/';

export default defineConfig({
  testDir: './e2e',
  forbidOnly: true,
  use: { baseURL, timezoneId: 'UTC' },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: baseURL,
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
    { name: 'mobile', use: { ...devices['iPhone 13'] } },
    { name: 'pixel', use: { ...devices['Pixel 7'] } },
  ],
});

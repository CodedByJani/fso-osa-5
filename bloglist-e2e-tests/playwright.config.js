// playwright.config.js
// Peruskonfiguraatio, jossa timeoutit ja testien sijainti määritelty

import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30000,
  expect: {
    timeout: 5000
  },
  reporter: 'list',
  use: {
    browserName: 'chromium',
    headless: true,
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry'
  }
});

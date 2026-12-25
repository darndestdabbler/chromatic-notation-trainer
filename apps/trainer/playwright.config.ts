import { defineConfig } from '@playwright/test';

/** The port the exported files are served on, clear of the dev server's 8081 and serve-packs.mjs's 8080. */
const PORT = 8097;

/** The suite app-web-uat: the web export in Chromium, in a phone-sized window. `npm run uat` exports first. */
export default defineConfig({
  testDir: 'web-uat',
  outputDir: '.expo/web-uat',
  timeout: 60_000,
  globalTimeout: 8 * 60_000,
  forbidOnly: true,
  reporter: 'list',
  use: {
    browserName: 'chromium',
    baseURL: `http://127.0.0.1:${PORT}`,
    viewport: { width: 412, height: 915 },
    hasTouch: true,
    actionTimeout: 10_000,
    // The screen sounds before any gesture of the test's: a pass is timed on the audio clock.
    launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] },
  },
  webServer: {
    command: `node web-uat/serve.mjs ${PORT}`,
    port: PORT,
    timeout: 10_000,
    reuseExistingServer: false,
  },
});

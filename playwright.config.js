import { defineConfig } from '@playwright/test';

// Its own port, away from the common dev-server ports, and never a server that is already running:
// another project's page on the same port would otherwise be tested instead.
const PORT = 4273,
  desktop = { width: 1280, height: 800 },
  channel = process.env.CI ? undefined : 'chrome',
  phone = { width: 390, height: 780 };

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  webServer: {
    // Test the deployable artifact (versioned URLs, generated service worker), not the sources.
    command: `node scripts/build.mjs && python3 -m http.server ${PORT} --directory public`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
  use: {
    serviceWorkers: 'block',
    baseURL: `http://localhost:${PORT}`,
  },
  projects: [
    { name: 'desktop', use: { channel, viewport: desktop } },
    { name: 'mobile', use: { channel, viewport: phone } },
    // The engine of Safari on iPhone, and Firefox: `npm run e2e:all`.
    ...(process.env.ALL_BROWSERS
      ? [
          { name: 'webkit', use: { browserName: 'webkit', viewport: phone, hasTouch: true } },
          { name: 'firefox', use: { browserName: 'firefox', viewport: desktop } },
        ]
      : []),
  ],
});

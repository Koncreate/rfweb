// ---------------------------------------------------------------------------
// Playwright config for the e2e/ squash-guard suite.
// ---------------------------------------------------------------------------
// Single project (chromium) — firefox/webkit omitted for small CI image.
// webServer boots `bun tests/e2e/serve.ts` to serve the static build
// output under test/, baseURL is http://localhost:8789/.
// Use `bun run test:e2e` to launch.

import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  // Match the spec files: *.spec.ts
  testMatch: /.*\.spec\.ts$/,
  // Output reporter — list format shows one line per test, easy to skim.
  reporter: [["list"]],
  // Single browser to keep install size + CI time minimal.
  projects: [
    {
      name: "chromium",
      use: {
        // Channel-stable hardware acceleration stays off in CI/test.
        launchOptions: {
          args: ["--no-sandbox"],
        },
      },
    },
  ],
  use: {
    baseURL: "http://127.0.0.1:8789",
    headless: true,
    // Default viewport — overridden per-test via page.setViewportSize.
    viewport: { width: 1280, height: 800 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  fullyParallel: false, // static server doesn't share state cleanly yet
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  // Boot the Bun static server alongside the test run.
  webServer: {
    command: "bun run tests/e2e/serve.ts",
    url: "http://127.0.0.1:8789",
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});

import { defineConfig, devices } from "@playwright/test";

// Override with PORT to run several checkouts in parallel.
const PORT = process.env.PORT || 8767;

/*
 * Tests run against dist/ (what is published), not the source files.
 * Run `npm run build` first; CI does it automatically.
 */
export default defineConfig({
  testDir: "tests",
  timeout: 60_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }], ["json", { outputFile: "test-results/results.json" }]] : [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    ...devices["Desktop Chrome"],
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node scripts/serve.mjs",
    url: `http://localhost:${PORT}/tests/harness/index.html`,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: "loader", testMatch: /loader\.spec\.js/ },
    // The language and accessibility checks render every card too, so they run with the render tests.
    { name: "render", testMatch: /(render|alerts|alarm|i18n|a11y|settings|bms|migrator|radar|safety|water|meter|appliance|air|tank|room|control|cover|badge|swipe|ev|view|device|fridge|vacuum|cost|climate)\.spec\.js/ },
    { name: "security", testMatch: /security\.spec\.js/ },
    // CPU measurements run serially so that they do not interfere with each other.
    { name: "performance", testMatch: /performance\.spec\.js/, fullyParallel: false, workers: 1 },
  ],
});

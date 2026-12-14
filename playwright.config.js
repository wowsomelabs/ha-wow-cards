import { defineConfig, devices } from "@playwright/test";

/*
 * Las pruebas se hacen sobre dist/ (lo que se publica), no sobre el código fuente.
 * Ejecuta `npm run build` antes; en CI lo hace la pipeline.
 */
export default defineConfig({
  testDir: "tests",
  timeout: 60_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }], ["json", { outputFile: "test-results/results.json" }]] : [["list"]],
  use: {
    baseURL: "http://localhost:8767",
    ...devices["Desktop Chrome"],
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node scripts/serve.mjs",
    url: "http://localhost:8767/tests/harness/index.html",
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: "loader", testMatch: /loader\.spec\.js/ },
    { name: "render", testMatch: /render\.spec\.js/ },
    { name: "security", testMatch: /security\.spec\.js/ },
    // CPU: de una en una, para que las medidas no se pisen.
    { name: "performance", testMatch: /performance\.spec\.js/, fullyParallel: false, workers: 1 },
  ],
});

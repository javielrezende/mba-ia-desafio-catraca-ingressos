import { defineConfig, devices } from "@playwright/test";

// Os testes E2E rodam contra o produto já no ar (`npm run up`).
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${process.env.APP_PORT ?? "3000"}`;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});

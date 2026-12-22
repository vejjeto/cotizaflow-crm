import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  use: {
    baseURL: "http://localhost:3013",
    headless: true,
  },
  webServer: {
    command: "pnpm start",
    url: "http://localhost:3013/api/health",
    reuseExistingServer: true,
    timeout: 30_000,
  },
});

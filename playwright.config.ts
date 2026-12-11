import { defineConfig } from "@playwright/test";
const port = process.env.PAPERPILOT_TEST_PORT || "18443";
const baseURL = `https://127.0.0.1:${port}`;
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 60000,
  use: {
    channel: "chrome",
    baseURL,
    ignoreHTTPSErrors: true,
    viewport: { width: 1360, height: 900 },
  },
  webServer: {
    command: "uv run --locked python -m tests.e2e.server",
    url: baseURL + "/api/v1/health",
    ignoreHTTPSErrors: true,
  },
});

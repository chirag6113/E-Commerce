import { defineConfig, devices } from "@playwright/test";
import { config } from "dotenv";

const e2eEnv = config({ path: ".env.e2e", processEnv: {}, quiet: true }).parsed ?? {};

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3100", trace: "off" },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"] }, testIgnore: /admin\.spec\.ts/ },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testMatch: /admin\.spec\.ts/ },
  ],
  webServer: {
    command: "ENV_FILE=.env.e2e npm run -s db:migrate && npx next build && npx next start -p 3100",
    url: "http://localhost:3100/track",
    timeout: 240_000,
    reuseExistingServer: false,
    env: e2eEnv,
  },
});

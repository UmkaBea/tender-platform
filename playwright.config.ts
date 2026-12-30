import { defineConfig } from "@playwright/test";

const port = 3107;
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  workers: 1,
  use: {
    baseURL: `http://localhost:${port}`,
    viewport: { width: 1440, height: 900 },
    launchOptions: { executablePath: process.env.CHROME_PATH || undefined },
  },
  webServer: {
    command: `npm run reset && npm run build && npm start -- -p ${port}`,
    url: `http://localhost:${port}/login`,
    timeout: 180_000,
    env: { DATABASE_PATH: "data/e2e.db" },
  },
});

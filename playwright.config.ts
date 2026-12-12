import { defineConfig } from '@playwright/test';
import path from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH ||= path.resolve('.test-data/browsers');
const apiPort = process.env.API_PORT || '3001';
const webPort = process.env.WEB_PORT || '5173';
const baseURL = `http://127.0.0.1:${webPort}`;
export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL,
    headless: true,
    viewport: { width: 1440, height: 1000 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: process.env.RUNNER_MANAGED_SERVERS
    ? []
    : [
        {
          command: 'node --import tsx apps/api/src/server.ts',
          url: `http://127.0.0.1:${apiPort}/api/health`,
          reuseExistingServer: false,
        },
        {
          command: `node ../../node_modules/vite/bin/vite.js --host 127.0.0.1 --port ${webPort} --strictPort`,
          cwd: './apps/web',
          url: baseURL,
          reuseExistingServer: false,
        },
      ],
});

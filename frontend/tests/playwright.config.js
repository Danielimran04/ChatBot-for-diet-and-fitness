import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

// Run with `npm run test:browser` from the project root.
const root = fileURLToPath(new URL('../..', import.meta.url));
const url = 'http://127.0.0.1:3100';
export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.js',
  outputDir: './results',
  use: { baseURL: url, browserName: 'firefox' },
  // Empty values stop .env from pointing tests at the real database or Gmail account.
  webServer: { command: 'node backend/scripts/dev.mjs', cwd: root, url, env: { PORT: '3100', LOCAL_DB: 'memory://', DATABASE_URL: '', GMAIL_USER: '' } },
  reporter: 'list'
});

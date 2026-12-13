import { defineConfig } from '@playwright/test';

const url = 'http://127.0.0.1:3100';
export default defineConfig({
  testDir: './tests/browser',
  use: { baseURL: url, browserName: 'firefox' },
  // Empty values stop .env from pointing tests at the real database or Gmail account.
  webServer: { command: 'node scripts/dev.mjs', url, env: { PORT: '3100', LOCAL_DB: 'memory://', DATABASE_URL: '', GMAIL_USER: '' } },
  reporter: 'list'
});

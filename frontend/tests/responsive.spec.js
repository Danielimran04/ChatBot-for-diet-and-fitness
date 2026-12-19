import { test, expect } from '@playwright/test';

// Every page is opened at phone, tablet, laptop and PC sizes. For each one we check that
// nothing makes the page scroll sideways and that the main controls are on screen, and we save a
// screenshot (frontend/tests/results/) so the layout can be looked at.
const SIZES = [
  ['phone-360', 360, 740],
  ['iphone-se', 375, 667],
  ['iphone-15', 393, 852],
  ['iphone-max', 430, 932],
  ['ipad-portrait', 768, 1024],
  ['ipad-air', 820, 1180],
  ['ipad-landscape', 1024, 768],
  ['ipad-pro', 1024, 1366],
  ['laptop', 1280, 720],
  ['laptop-hd', 1440, 900],
  ['pc-full-hd', 1920, 1080]
];

const noSideScroll = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const shot = (page, name, page_) => page.screenshot({ path: `frontend/tests/results/${page_}-${name}.png`, fullPage: page_ === 'landing' || page_ === 'login' || page_ === 'signup' });

async function chatMocks(context, page) {
  await context.addCookies([{ name: 'gofit_session', value: 'a'.repeat(64), domain: '127.0.0.1', path: '/' }]);
  await page.route('**/api/me', route => route.fulfill({ json: { username: 'Test Athlete', email: 'athlete@example.com', email_verified: true, created_at: '2026-12-15T12:00:00Z' } }));
  await page.route('**/api/get_history', route => route.fulfill({ json: { history: [
    { session_id: '11111111-1111-4111-8111-111111111111', title: 'Beginner workout for 3 days a week' },
    { session_id: '22222222-2222-4222-8222-222222222222', title: 'High-protein Malaysian food on a budget' }
  ] } }));
  await page.route('**/api/chat', route => route.fulfill({ json: { reply: '## Chest day\n\n**Warm up first**, then:\n\n1. Bench press: 4 × 8, rest 90 seconds\n2. Incline dumbbell press: 3 × 10\n   - *Cue*: shoulders back\n3. Cable fly: 3 × 12\n\nDrink water and sleep well.' } }));
  await page.route('**/api/reminders', route => route.fulfill({ json: { email: 'athlete@example.com', email_verified: true, plan: null, sessions: [] } }));
}

for (const [name, width, height] of SIZES) {
  test.describe(`${name} ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, reducedMotion: 'reduce' });

    test('landing page', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.getByRole('link', { name: 'Start Chatting Now' }).first()).toBeVisible();
      // scroll to the bottom so every lazy photo has loaded
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } });
      expect(await noSideScroll(page)).toBe(true);
      await page.evaluate(() => window.scrollTo(0, 0));
      await shot(page, name, 'landing');
    });

    for (const [path, label] of [['/login', 'login'], ['/signup', 'signup']]) {
      test(`${label} page`, async ({ page }) => {
        await page.goto(path);
        await expect(page.locator('#username')).toBeVisible();
        await expect(page.locator('button[type=submit]')).toBeInViewport();
        expect(await noSideScroll(page)).toBe(true);
        await shot(page, name, label);
      });
    }

    test('chat page and reminders dialog', async ({ page, context }) => {
      await chatMocks(context, page);
      await page.goto('/chat');
      await expect(page.locator('#display-username')).toHaveText('Test Athlete', { timeout: 10000 }).catch(() => {});
      await expect(page.locator('#user-input')).toBeInViewport();
      await expect(page.locator('#send-btn')).toBeInViewport();
      await page.locator('#user-input').fill('Chest workout');
      await page.locator('#send-btn').click();
      await expect(page.locator('.message.bot h3')).toHaveText('Chest day');
      expect(await noSideScroll(page)).toBe(true);
      await shot(page, name, 'chat');

      // phones and portrait tablets: the sidebar is a drawer
      if (width <= 960) {
        await page.locator('#history-toggle').click();
        await expect(page.locator('.sidebar')).toBeVisible();
        await page.waitForTimeout(450);
        await shot(page, name, 'chat-drawer');
        await page.locator('#history-toggle').click();
        await expect(page.locator('.sidebar')).toBeHidden();
      } else {
        await expect(page.locator('.sidebar')).toBeVisible();
      }

      // the reminders dialog (opened from the sidebar on big screens, from the drawer on small ones)
      if (width <= 960) await page.locator('#history-toggle').click();
      await page.getByRole('button', { name: 'Gym reminders' }).click();
      await expect(page.locator('#plan-form')).toBeVisible();
      await expect(page.locator('.plan-row')).toHaveCount(7);
      expect(await page.locator('#reminder-dialog').evaluate(d => d.scrollWidth <= d.clientWidth)).toBe(true);
      await shot(page, name, 'reminders');
      await page.getByRole('button', { name: 'Save plan' }).scrollIntoViewIfNeeded();
      await expect(page.getByRole('button', { name: 'Save plan' })).toBeInViewport();
      // the title bar sticks, so the ✕ is still reachable at the bottom of a long window, and Cancel is there too
      await expect(page.locator('#reminder-close')).toBeInViewport();
      await expect(page.locator('#plan-cancel')).toBeInViewport();
      await shot(page, name, 'reminders-bottom');
      await page.locator('#plan-cancel').click();
      await expect(page.locator('#reminder-dialog')).toBeHidden();

      // the profile window
      if (width <= 960) await page.locator('#history-toggle').click();
      await page.locator('#profile-open').click();
      await expect(page.locator('#profile-dialog')).toBeVisible();
      await expect(page.locator('#profile-name')).toHaveText('Test Athlete');
      expect(await page.locator('#profile-dialog').evaluate(d => d.scrollWidth <= d.clientWidth)).toBe(true);
      await shot(page, name, 'profile');
      await page.locator('#profile-close').click();
      await expect(page.locator('#profile-dialog')).toBeHidden();

      // laptops and bigger: hide the sidebar for a full-width chat
      if (width > 960) {
        await page.locator('#sidebar-collapse').click();
        await expect(page.locator('.sidebar')).toBeHidden();
        await expect(page.locator('#user-input')).toBeInViewport();
        expect(await noSideScroll(page)).toBe(true);
        await shot(page, name, 'chat-full-width');
      }
    });
  });
}

// With motion switched on (the normal case) the landing page pins and animates. Scroll through it slowly.
for (const [name, width, height] of [['phone', 393, 852], ['laptop', 1280, 720], ['ipad-landscape', 1024, 768]]) {
  test(`landing page with animations at ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    let n = 0;
    for (let y = 0; y < total; y += Math.round(height * 0.75)) {
      await page.mouse.wheel(0, Math.round(height * 0.75));
      await page.waitForTimeout(550);
      if (++n % 3 === 0) await page.screenshot({ path: `frontend/tests/results/landing-motion-${name}-${String(n).padStart(2, '0')}.png` });
    }
    expect(await noSideScroll(page)).toBe(true);
  });
}

// Dark mode: the choice is remembered in the browser, so we set it before the page loads.
test.describe('dark mode', () => {
  test.use({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  test.beforeEach(async ({ page }) => { await page.addInitScript(() => localStorage.setItem('gofit-theme', 'dark')); });

  test('landing, login and chat render in the dark theme', async ({ page, context }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.screenshot({ path: 'frontend/tests/results/dark-landing.png' });
    await page.goto('/login');
    await page.screenshot({ path: 'frontend/tests/results/dark-login.png' });
    await chatMocks(context, page);
    await page.goto('/chat');
    await page.locator('#user-input').fill('Chest workout');
    await page.locator('#send-btn').click();
    await expect(page.locator('.message.bot h3')).toHaveText('Chest day');
    await page.screenshot({ path: 'frontend/tests/results/dark-chat.png' });
    await page.getByRole('button', { name: 'Gym reminders' }).click();
    await expect(page.locator('#plan-form')).toBeVisible();
    await page.screenshot({ path: 'frontend/tests/results/dark-reminders.png' });
  });
});

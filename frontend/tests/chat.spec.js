import { test, expect } from '@playwright/test';

test.beforeEach(async ({ context, page }) => {
  await context.addCookies([{ name: 'gofit_session', value: 'a'.repeat(64), domain: '127.0.0.1', path: '/' }]);
  await page.route('**/api/me', route => route.fulfill({ json: { username: 'Test Athlete' } }));
  await page.route('**/api/get_history', route => route.fulfill({ json: { history: [] } }));
});

test('formats AI replies, renders unsafe text literally and prevents duplicate sends', async ({ page }) => {
  let calls = 0;
  await page.route('**/api/chat', async route => {
    calls++;
    await new Promise(resolve => setTimeout(resolve, 500));
    await route.fulfill({ json: { reply: '## Your workout\n\n**Start easy**, bro.\n\n- Squats: 3 × 10\n- Rest: 60 seconds\n\n<img src=x onerror=alert(1)>' } });
  });
  await page.goto('/chat');
  await expect(page.locator('#display-username')).toHaveText('Test Athlete');
  await page.locator('#user-input').fill('<script>alert(1)</script>');
  await page.locator('#send-btn').click();
  await expect(page.locator('#send-btn')).toBeDisabled();
  await expect(page.locator('.loading')).toBeVisible();
  await expect(page.locator('.message.bot h3')).toHaveText('Your workout');
  await expect(page.locator('.message.bot li')).toHaveCount(2);
  await expect(page.locator('.message.user .text')).toHaveText('<script>alert(1)</script>');
  await expect(page.locator('#chat-box img, #chat-box script')).toHaveCount(0);
  await expect(page.locator('#send-btn')).toBeEnabled();
  expect(calls).toBe(1);
});

test('error retry restores a reply without duplicating the user bubble', async ({ page }) => {
  let calls = 0;
  await page.route('**/api/chat', route => ++calls === 1
    ? route.fulfill({ status: 503, json: { detail: 'Try again shortly' } })
    : route.fulfill({ json: { reply: '**Ready!**\n\nLet’s go.' } }));
  await page.goto('/chat');
  await page.locator('#user-input').fill('Workout please'); await page.locator('#send-btn').click();
  await expect(page.locator('#chat-error')).toBeVisible();
  await page.locator('#retry-btn').click();
  await expect(page.locator('#chat-error')).toBeHidden();
  await expect(page.locator('.message.user')).toHaveCount(1);
  await expect(page.locator('.message.bot strong').last()).toHaveText('Ready!');
});

test('mobile layout fits and history is keyboard accessible', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/chat');
  await expect(page.locator('.sidebar')).toBeHidden();
  await page.locator('#history-toggle').click();
  await expect(page.locator('.sidebar')).toBeVisible();
  await expect(page.locator('#history-toggle')).toHaveAttribute('aria-expanded', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('#history-toggle').click();
  await page.getByRole('button', { name: 'Build a workout plan' }).click();
  await expect(page.locator('#user-input')).toHaveValue(/beginner workout/);
  await page.screenshot({ path: 'frontend/tests/results/chat-mobile.png', fullPage: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.screenshot({ path: 'frontend/tests/results/chat-desktop.png', fullPage: true });
});

test('notes under numbered steps keep the numbering going', async ({ page }) => {
  await page.route('**/api/chat', route => route.fulfill({ json: { reply: '1. Squat\n   - *Cue*: chest up\n2. Row\n   - *Cue*: elbows in\n\n3. Plank\n\n---\n\n2 * 3 * 4 reps' } }));
  await page.goto('/chat');
  await page.locator('#user-input').fill('Plan'); await page.locator('#send-btn').click();
  const reply = page.locator('.message.bot').last().locator('.text');
  await expect(reply.locator('> ol')).toHaveCount(2);
  await expect(reply.locator('> ol').first().locator('> li')).toHaveCount(2);
  await expect(reply.locator('> ol').last()).toHaveAttribute('start', '3');
  await expect(reply.locator('em')).toHaveText(['Cue', 'Cue']);
  await expect(reply.locator('p')).toHaveText('2 * 3 * 4 reps');
});

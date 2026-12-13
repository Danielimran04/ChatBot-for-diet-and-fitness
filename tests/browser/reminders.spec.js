import { test, expect } from '@playwright/test';

test('sign up, verify email, set a weekly reminder and delete it', async ({ page }) => {
  const username = `athlete${Date.now()}`;
  await page.goto('/chat');
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/signup');
  await page.locator('#username').fill(username);
  await page.locator('#email').fill('athlete@example.com');
  await page.locator('#password').fill('password123');
  await page.locator('#confirm_password').fill('password123');
  await page.locator('button[type=submit]').click();
  await expect(page.locator('#auth-notice')).toContainText('Account created');
  await page.locator('#username').fill(username);
  await page.locator('#password').fill('password123');
  await page.locator('button[type=submit]').click();
  await expect(page.locator('#display-username')).toHaveText(username);

  await page.getByRole('button', { name: 'Gym reminders' }).click();
  await expect(page.locator('#reminder-email')).toHaveValue('athlete@example.com');
  await expect(page.locator('#reminder-section')).toBeHidden();
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.locator('#reminder-notice')).toContainText('Code sent');
  await page.locator('#email-code').fill('000000');
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page.locator('#reminder-notice')).toContainText('Kod salah');

  // The code only exists in the email, so from here the verified state is simulated.
  const reminders = [];
  await page.route('**/api/reminders', async route => {
    if (route.request().method() === 'POST') {
      const data = route.request().postDataJSON();
      expect(data).toMatchObject({ title: 'Leg <b>day</b>', time: '18:00', days: [1, 3], lead_minutes: 60 });
      reminders.push({ id: '1', title: data.title, days: data.days, lead_minutes: 60, next_event_at: '2026-12-14T10:00:00Z', active: true, last_sent_at: null });
      return route.fulfill({ status: 201, json: { ok: true } });
    }
    return route.fulfill({ json: { email: 'athlete@example.com', email_verified: true, reminders } });
  });
  await page.route('**/api/reminders/delete', route => { reminders.pop(); return route.fulfill({ json: { ok: true } }); });
  await page.locator('#reminder-close').click();
  await page.getByRole('button', { name: 'Gym reminders' }).click();
  await expect(page.locator('#verified-email')).toHaveText('athlete@example.com');
  await page.locator('#reminder-title').fill('Leg <b>day</b>');
  await page.getByLabel('Mon').check();
  await page.getByLabel('Wed').check();
  await page.getByRole('button', { name: 'Set reminder' }).click();
  const item = page.locator('#reminder-list li');
  await expect(item).toContainText('Leg <b>day</b>');
  await expect(item).toContainText('Every Mon, Wed · email 1 h before');
  await expect(item).toContainText(/Mon,? 14 Dec.*6:00/);
  await page.screenshot({ path: 'test-results/reminders-desktop.png' });
  await page.setViewportSize({ width: 375, height: 740 });
  expect(await page.locator('#reminder-dialog').evaluate(d => d.scrollWidth <= d.clientWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/reminders-mobile.png' });
  await item.getByRole('button', { name: /Delete/ }).click();
  await expect(item).toHaveCount(0);
});

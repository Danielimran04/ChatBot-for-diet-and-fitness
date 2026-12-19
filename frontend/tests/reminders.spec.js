import { test, expect } from '@playwright/test';

test('sign up, verify email, then save and edit a weekly plan', async ({ page }) => {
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
  await expect(page.locator('#reminder-notice')).toContainText('That code is wrong');

  // The code only exists in the email, so from here a small fake of the API keeps the state.
  let plan = null, sessions = [];
  const next_event_at = '2026-12-14T10:00:00Z';
  await page.route('**/api/reminders', route => route.fulfill({ json: { email: 'athlete@example.com', email_verified: true, plan, sessions } }));
  await page.route('**/api/reminders/plan', route => {
    const data = route.request().postDataJSON();
    plan = { ...data, days: data.days.map(d => ({ ...d, next_event_at: d.rest ? null : next_event_at })) };
    return route.fulfill({ json: { ok: true } });
  });
  await page.route('**/api/reminders/session', route => {
    const data = route.request().postDataJSON();
    sessions = [{ id: 's1', ...data, next_event_at, active: true, sent: false }];
    return route.fulfill({ json: { ok: true } });
  });
  await page.route('**/api/reminders/delete', route => { sessions = []; return route.fulfill({ json: { ok: true } }); });
  const open = async () => { await page.locator('#reminder-close').click(); await page.getByRole('button', { name: 'Gym reminders' }).click(); };
  await open();
  await expect(page.locator('#verified-email')).toHaveText('athlete@example.com');
  await expect(page.locator('#plan-status')).toContainText('example');
  await expect(page.locator('.plan-row')).toHaveCount(7);

  await page.getByLabel('Monday session').fill('Chest <b>day</b>');
  await page.getByLabel('Monday time').fill('06:00');
  await page.getByLabel('Gym on Friday').uncheck();
  await expect(page.getByLabel('Friday session')).toBeHidden();
  await page.getByLabel('Gym on Saturday').check();
  await page.getByLabel('Saturday session').fill('Cardio');
  await page.getByRole('button', { name: 'Save plan' }).click();
  await expect(page.locator('#reminder-notice')).toContainText('Plan saved');
  const day = n => plan.days.find(d => d.day === n);
  expect(day(1)).toMatchObject({ title: 'Chest <b>day</b>', time: '06:00', rest: false });
  expect(day(5)).toMatchObject({ title: 'Leg day', rest: true });
  expect(day(6)).toMatchObject({ title: 'Cardio', time: '18:00', rest: false });
  await page.screenshot({ path: 'frontend/tests/results/reminders-desktop.png' });

  // Reopen, edit again, and take a break.
  await open();
  await expect(page.getByLabel('Monday session')).toHaveValue('Chest <b>day</b>');
  await page.getByLabel('Gym on Friday').check();
  await expect(page.getByLabel('Friday session')).toHaveValue('Leg day');
  await page.getByLabel('Take a break').check();
  await page.getByLabel('Rest from').fill('2099-01-01');
  await page.getByLabel('Back to the gym on').fill('2099-01-10');
  await page.getByRole('button', { name: 'Save plan' }).click();
  await expect(page.locator('#plan-status')).toContainText('back on Sat');
  expect(plan).toMatchObject({ break_from: '2099-01-01', break_until: '2099-01-10' });
  await page.getByLabel('Take a break').uncheck();
  await page.getByRole('button', { name: 'Save plan' }).click();
  await expect(page.locator('#plan-status')).not.toContainText('Break');
  expect(plan.break_until).toBe(null);

  await page.getByText('One-time sessions').click();
  await page.locator('#session-title').fill('Open gym');
  await page.locator('#session-date').fill('2099-01-01');
  await page.getByRole('button', { name: 'Add session' }).click();
  await page.getByRole('button', { name: 'Edit Open gym' }).click();
  await page.locator('#session-title').fill('Boxing');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('#session-list')).toContainText('Boxing');
  expect(sessions[0].id).toBe('s1');
  await page.getByRole('button', { name: 'Delete Boxing' }).click();
  await expect(page.locator('#session-list li')).toHaveCount(0);

  await page.setViewportSize({ width: 375, height: 800 });
  expect(await page.locator('#reminder-dialog').evaluate(d => d.scrollWidth <= d.clientWidth)).toBe(true);
  await page.locator('#reminder-dialog').evaluate(d => d.scrollTo(0, 0));
  await page.screenshot({ path: 'frontend/tests/results/reminders-mobile.png' });
});

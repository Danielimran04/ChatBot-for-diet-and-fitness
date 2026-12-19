import { test, expect } from '@playwright/test';
import { fakeReminders, gymPlan, PROFILE, signIn } from './helpers.js';

test.beforeEach(async ({ context, page }) => { await signIn(context, page); });

test.describe('the answer types itself out', () => {
  const answer = 'Here is a plan. ' + 'Squat, press and row with good form. '.repeat(14) + 'FINISH';

  test('text appears gradually, with a caret, and ends complete with a copy button', async ({ page }) => {
    // The server sends plain text when streaming. Playwright delivers it in one go, the page still has to type it out.
    await page.route('**/api/chat', route => route.fulfill({ contentType: 'text/plain; charset=utf-8', body: answer }));
    await page.goto('/chat');
    await page.locator('#user-input').fill('Plan please');
    await page.locator('#send-btn').click();
    const reply = page.locator('.message.bot').last().locator('.text');
    const lengths = [];
    let sawCaret = false;
    await expect.poll(async () => {
      lengths.push((await reply.innerText()).length);
      sawCaret ||= await reply.evaluate(el => el.classList.contains('typing'));
      return lengths.at(-1) >= answer.length;
    }, { intervals: [30], timeout: 10000 }).toBe(true);
    expect(lengths.some(n => n > 0 && n < answer.length), 'some of the text appeared before all of it').toBe(true);
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
    expect(sawCaret).toBe(true);
    await expect(reply).toContainText('FINISH');
    await expect(page.getByRole('button', { name: 'Copy reply' }).last()).toBeVisible();
    await expect(reply).not.toHaveClass(/typing/);
  });

  test('answers load instantly when the device asks for reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/api/chat', route => route.fulfill({ contentType: 'text/plain; charset=utf-8', body: answer }));
    await page.goto('/chat');
    await page.locator('#user-input').fill('Plan please');
    await page.locator('#send-btn').click();
    await expect(page.locator('.message.bot').last().locator('.text')).toContainText('FINISH');
  });

  test('a stream that fails shows an error and a retry that works', async ({ page }) => {
    let calls = 0;
    await page.route('**/api/chat', route => ++calls === 1 ? route.fulfill({ status: 429, json: { detail: 'Gym Bro is busy right now. Please try again shortly.' } }) : route.fulfill({ contentType: 'text/plain; charset=utf-8', body: 'Back again, **bro**.' }));
    await page.goto('/chat');
    await page.locator('#user-input').fill('Hello');
    await page.locator('#send-btn').click();
    await expect(page.locator('#error-text')).toContainText('busy');
    await page.locator('#retry-btn').click();
    await expect(page.locator('.message.bot strong').last()).toHaveText('bro');
    await expect(page.locator('.message.user')).toHaveCount(1);
  });
});

test.describe('the sidebar on a laptop', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('can be hidden for a full-width chat and brought back, and remembers the choice', async ({ page }) => {
    await page.goto('/chat');
    await expect(page.locator('.sidebar')).toBeVisible();
    await expect(page.locator('#history-toggle')).toBeHidden();
    const narrow = (await page.locator('.chat-area').boundingBox()).width;

    await page.locator('#sidebar-collapse').click();
    await expect(page.locator('.sidebar')).toBeHidden();
    await expect(page.locator('#history-toggle')).toBeVisible();
    await expect(page.locator('#history-toggle')).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(async () => (await page.locator('.chat-area').boundingBox()).width).toBeGreaterThan(narrow + 250);
    await expect(page.locator('#user-input')).toBeVisible();

    await page.reload();
    await expect(page.locator('.sidebar')).toBeHidden();

    await page.locator('#history-toggle').click();
    await expect(page.locator('.sidebar')).toBeVisible();
    await expect(page.locator('#history-toggle')).toBeHidden();
    await expect(page.locator('.history-item')).toHaveCount(2);
    await page.reload();
    await expect(page.locator('.sidebar')).toBeVisible();
  });
});

test.describe('profile', () => {
  test('shows the account, switches theme, changes the password and logs out', async ({ page }) => {
    const posts = [];
    await page.route('**/api/password', route => {
      const data = route.request().postDataJSON();
      posts.push(data);
      return data.current_password === 'wrong'
        ? route.fulfill({ status: 400, json: { detail: 'Current password is incorrect.' } })
        : route.fulfill({ json: { ok: true } });
    });
    let loggedOut = false;
    await page.route('**/api/logout', route => { loggedOut = true; return route.fulfill({ json: { ok: true } }); });
    await page.goto('/chat');

    await page.locator('#profile-open').click();
    await expect(page.locator('#profile-dialog')).toBeVisible();
    await expect(page.locator('#profile-name')).toHaveText(PROFILE.username);
    await expect(page.locator('#profile-email')).toHaveText(PROFILE.email);
    await expect(page.getByText('Email verified')).toBeVisible();
    await expect(page.locator('#profile-since')).toHaveText('December 2026');
    await expect(page.locator('#profile-chats')).toHaveText('2');

    await page.getByRole('button', { name: 'Dark', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: 'Light', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    await page.getByText('Change password').click();
    await page.locator('#current-password').fill('password123');
    await page.locator('#new-password').fill('newpassword456');
    await page.locator('#confirm-new-password').fill('different789');
    await page.getByRole('button', { name: 'Update password' }).click();
    await expect(page.locator('#profile-notice')).toContainText('do not match');
    expect(posts).toHaveLength(0);

    await page.locator('#current-password').fill('wrong');
    await page.locator('#confirm-new-password').fill('newpassword456');
    await page.getByRole('button', { name: 'Update password' }).click();
    await expect(page.locator('#profile-notice')).toContainText('Current password is incorrect');
    await expect(page.locator('#profile-dialog')).toBeVisible();

    await page.locator('#current-password').fill('password123');
    await page.getByRole('button', { name: 'Update password' }).click();
    await expect(page.locator('#profile-notice')).toContainText('Password updated');
    expect(posts.at(-1)).toEqual({ current_password: 'password123', new_password: 'newpassword456', confirm_password: 'newpassword456' });
    await expect(page.locator('#current-password')).toHaveValue('');

    await page.locator('#profile-close').click();
    await expect(page.locator('#profile-dialog')).toBeHidden();
    await page.locator('#profile-open').click();
    await page.locator('#profile-logout').click();
    await expect(page).toHaveURL(/\/login$/);
    expect(loggedOut).toBe(true);
  });

  test('manage reminders opens the reminders window', async ({ page }) => {
    await fakeReminders(page, { plan: gymPlan() });
    await page.goto('/chat');
    await page.locator('#profile-open').click();
    await page.locator('#profile-reminders').click();
    await expect(page.locator('#profile-dialog')).toBeHidden();
    await expect(page.locator('#reminder-dialog')).toBeVisible();
    await expect(page.locator('#plan-form')).toBeVisible();
  });
});

test.describe('cancelling gym reminders', () => {
  test('Cancel closes the window without saving, and the ✕ stays reachable on a short screen', async ({ page }) => {
    const reminders = await fakeReminders(page, { plan: gymPlan() });
    await page.setViewportSize({ width: 1280, height: 480 });
    await page.goto('/chat');
    await page.getByRole('button', { name: 'Gym reminders' }).click();
    await expect(page.locator('#plan-form')).toBeVisible();
    await page.getByLabel('Monday session').fill('Changed but not saved');
    await page.locator('#plan-cancel').scrollIntoViewIfNeeded();
    await expect(page.locator('#reminder-close')).toBeInViewport();
    await page.locator('#plan-cancel').click();
    await expect(page.locator('#reminder-dialog')).toBeHidden();
    expect(reminders.planSaves).toHaveLength(0);
  });

  test('"Turn off all weekly reminders" asks first, then switches every day to Rest and keeps the plan', async ({ page }) => {
    const reminders = await fakeReminders(page, { plan: gymPlan() });
    await page.goto('/chat');
    await page.getByRole('button', { name: 'Gym reminders' }).click();
    await page.locator('#turn-off-open').click();
    await page.getByRole('button', { name: 'Keep them' }).click();
    expect(reminders.planSaves).toHaveLength(0);
    await expect(page.locator('#turn-off-open')).toBeVisible();

    await page.locator('#turn-off-open').click();
    await page.locator('#turn-off-confirm').click();
    await expect(page.locator('#reminder-notice')).toContainText('All weekly reminders are off');
    expect(reminders.planSaves).toHaveLength(1);
    expect(reminders.planSaves[0].days.every(d => d.rest)).toBe(true);
    expect(reminders.planSaves[0].days.find(d => d.day === 1)).toMatchObject({ title: 'Push day', time: '18:00' });
    await expect(page.locator('#plan-status')).toContainText('Every day is a rest day');
    await expect(page.locator('#turn-off-open')).toBeHidden();
    await expect(page.getByLabel('Gym on Monday')).not.toBeChecked();
  });

  test('there is nothing to turn off before a plan has been saved', async ({ page }) => {
    await fakeReminders(page, { plan: null });
    await page.goto('/chat');
    await page.getByRole('button', { name: 'Gym reminders' }).click();
    await expect(page.locator('#plan-form')).toBeVisible();
    await expect(page.locator('#turn-off-open')).toBeHidden();
    await expect(page.locator('#plan-cancel')).toBeVisible();
  });
});

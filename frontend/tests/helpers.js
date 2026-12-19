// Shared by the browser tests: pretend to be a logged-in user with a small fake backend.
export const PROFILE = { username: 'Test Athlete', email: 'athlete@example.com', email_verified: true, created_at: '2026-12-15T12:00:00Z' };
export const HISTORY = [
  { session_id: '11111111-1111-4111-8111-111111111111', title: 'Beginner workout for 3 days a week' },
  { session_id: '22222222-2222-4222-8222-222222222222', title: 'High-protein Malaysian food on a budget' }
];

/** A session cookie plus fake /api/me and /api/get_history answers. */
export async function signIn(context, page, profile = PROFILE) {
  await context.addCookies([{ name: 'gofit_session', value: 'a'.repeat(64), domain: '127.0.0.1', path: '/' }]);
  await page.route('**/api/me', route => route.fulfill({ json: profile }));
  await page.route('**/api/get_history', route => route.fulfill({ json: { history: HISTORY } }));
}

/** A fake /api/reminders (and plan endpoint) that remembers what was saved. Returns a handle to inspect it. */
export async function fakeReminders(page, { plan = null, sessions = [] } = {}) {
  const state = { plan, sessions, planSaves: [] };
  const next_event_at = '2026-12-14T10:00:00Z';
  await page.route('**/api/reminders', route => route.fulfill({ json: { email: 'athlete@example.com', email_verified: true, plan: state.plan, sessions: state.sessions } }));
  await page.route('**/api/reminders/plan', route => {
    const data = route.request().postDataJSON();
    state.planSaves.push(data);
    state.plan = { ...data, days: data.days.map(d => ({ ...d, next_event_at: d.rest ? null : next_event_at })) };
    return route.fulfill({ json: { ok: true } });
  });
  return state;
}

export const gymPlan = () => ({
  lead_minutes: 60, break_from: null, break_until: null,
  days: [0, 1, 2, 3, 4, 5, 6].map(day => ({ day, title: day === 1 ? 'Push day' : day === 3 ? 'Pull day' : '', time: '18:00', rest: day !== 1 && day !== 3, next_event_at: day === 1 || day === 3 ? '2026-12-14T10:00:00Z' : null }))
});

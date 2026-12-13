import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.js';
import { eventAt, nextEvent } from '../server/schedule.js';
import { reminderEmail } from '../server/mail.js';
import { groqReply } from '../server/groq.js';
import { localDb } from '../scripts/local-db.mjs';

const HOST = 'https://gofit.test';
const CRON = { Authorization: 'Bearer cron-secret' };
const chatId = '11111111-1111-4111-8111-111111111111';

async function fixture() {
  const f = { db: await localDb(), mails: [], contexts: [], clock: new Date('2026-12-14T00:00:00+08:00'), mailFails: false, aiFails: false };
  const app = createApp({
    db: f.db, env: { CRON_SECRET: 'cron-secret' }, now: () => f.clock,
    async sendMail(mail) { await new Promise(r => setTimeout(r, 5)); if (f.mailFails) throw new Error('smtp password leaked'); f.mails.push(mail); },
    async reply(messages) { f.contexts.push(messages); if (f.aiFails) throw Object.assign(new Error('AI busy'), { status: 429 }); return '**Squat** 3 × 10'; }
  });
  f.request = (path, { cookie, json, form, headers } = {}) => app.fetch(new Request(HOST + path, {
    method: json || form ? 'POST' : 'GET',
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(json ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: json ? JSON.stringify(json) : form ? new URLSearchParams(form) : undefined
  }));
  f.login = async (username, password = 'password123') => {
    const response = await f.request('/api/login', { form: { username, password } });
    return { response, cookie: response.headers.get('Set-Cookie')?.split(';')[0] };
  };
  f.user = async username => {
    await f.request('/api/signup', { form: { username, email: `${username}@example.com`, password: 'password123', confirm_password: 'password123' } });
    return (await f.login(username)).cookie;
  };
  f.verified = async username => {
    const cookie = await f.user(username);
    await f.request('/api/email/code', { cookie, json: { email: `${username}@gmail.com` } });
    const code = f.mails.pop().text.match(/\d{6}/)[0];
    assert.equal((await f.request('/api/email/verify', { cookie, json: { code } })).status, 200);
    return cookie;
  };
  f.tick = async () => { const r = await f.request('/api/cron/reminders', { headers: CRON }); return { status: r.status, ...await r.json() }; };
  f.list = async cookie => (await (await f.request('/api/reminders', { cookie })).json()).reminders;
  return f;
}
const gym = { title: 'Leg day', date: '2026-12-14', time: '18:00', days: [], lead_minutes: 60 };

test('next session is calculated in Malaysia time', () => {
  const at = iso => new Date(iso);
  // 14 Dec 2026 is a Monday.
  const early = { date: '2026-12-14', time: '06:00', days: [] };
  assert.equal(nextEvent(early, at('2026-12-13T20:00:00Z')).toISOString(), '2026-12-13T22:00:00.000Z');
  assert.equal(nextEvent(early, at('2026-12-13T22:00:00Z')), null);
  const weekly = { ...early, days: [1, 4] };
  assert.equal(nextEvent(weekly, at('2026-12-13T22:00:00Z')).toISOString(), '2026-12-16T22:00:00.000Z');
  assert.equal(nextEvent({ ...early, days: [1] }, at('2026-12-13T22:00:00Z')).toISOString(), '2026-12-20T22:00:00.000Z');
  assert.equal(nextEvent({ ...early, date: '2027-03-01', days: [0] }, at('2026-12-13T22:00:00Z')).toISOString(), '2027-03-06T22:00:00.000Z');
  for (const [date, time] of [['2026-02-31', '06:00'], ['2026-12-14', '25:00'], ['x', '06:00']]) assert.equal(eventAt(date, time), null);
});

test('signup, login, session and logout', async () => {
  const f = await fixture();
  const cookie = await f.user('alice');
  assert.deepEqual(await (await f.request('/api/me', { cookie })).json(), { username: 'alice' });
  assert.match((await f.login('alice', 'wrong-password')).response.headers.get('Location'), /^\/login\?error=/);
  assert.match((await f.login('alice')).response.headers.get('Set-Cookie'), /HttpOnly; SameSite=Lax; Max-Age=604800; Secure$/);
  const taken = await f.request('/api/signup', { form: { username: 'alice', email: 'a@b.co', password: 'password123', confirm_password: 'password123' } });
  assert.match(taken.headers.get('Location'), /^\/signup\?error=Username/);
  await f.request('/api/logout', { cookie, json: {} });
  assert.equal((await f.request('/api/me', { cookie })).status, 401);
  const [row] = await f.db.query('SELECT * FROM users');
  assert.ok(!JSON.stringify(row).includes('password123'));
});

test('chat is saved in order, reused as context and private to its owner', async () => {
  const f = await fixture();
  const alice = await f.user('alice'), bob = await f.user('bob');
  for (const message of ['First', 'Second']) assert.equal((await f.request('/api/chat', { cookie: alice, json: { message, session_id: chatId } })).status, 200);
  assert.deepEqual(f.contexts[1].map(m => m.role), ['user', 'assistant', 'user']);
  const load = async cookie => (await (await f.request('/api/load_chat', { cookie, json: { session_id: chatId } })).json()).messages;
  assert.deepEqual((await load(alice)).map(m => m.sender), ['user', 'bot', 'user', 'bot']);
  assert.deepEqual(await load(bob), []);
  assert.equal((await (await f.request('/api/get_history', { cookie: alice, json: {} })).json()).history[0].title, 'First');
  f.aiFails = true;
  const failed = await f.request('/api/chat', { cookie: bob, json: { message: 'Hi', session_id: chatId } });
  assert.equal(failed.status, 429);
  assert.deepEqual(await load(bob), []);
});

test('a reminder needs a verified email and valid input', async () => {
  const f = await fixture();
  const cookie = await f.user('alice');
  const create = data => f.request('/api/reminders', { cookie, json: { ...gym, ...data } });
  assert.equal((await create()).status, 400);
  assert.equal((await f.request('/api/email/code', { cookie, json: { email: 'a@gmail.com, b@gmail.com' } })).status, 400);
  await f.request('/api/email/code', { cookie, json: { email: 'alice@gmail.com' } });
  const code = f.mails[0].text.match(/\d{6}/)[0];
  assert.equal((await f.request('/api/email/verify', { cookie, json: { code: code === '000000' ? '111111' : '000000' } })).status, 400);
  assert.equal((await f.request('/api/email/verify', { cookie, json: { code } })).status, 200);
  assert.equal((await f.request('/api/email/verify', { cookie, json: { code } })).status, 400, 'a code works once');
  for (const bad of [{ title: ' ' }, { date: '2026-02-31' }, { date: '2026-12-01' }, { time: '6pm' }, { days: [7] }, { days: 'all' }, { lead_minutes: 5 }]) {
    assert.equal((await create(bad)).status, 400, JSON.stringify(bad));
  }
  assert.equal((await create()).status, 201);
  assert.equal((await f.list(cookie)).length, 1);
});

test('one-off reminder emails once, at the right time, to the verified address', async () => {
  const f = await fixture();
  const cookie = await f.verified('alice');
  await f.request('/api/reminders', { cookie, json: gym });
  f.clock = new Date('2026-12-14T16:59:00+08:00');
  assert.equal((await f.tick()).sent, 0);
  f.clock = new Date('2026-12-14T17:00:00+08:00');
  // The scheduler can deliver the same run twice at once.
  const runs = await Promise.all([f.tick(), f.tick()]);
  assert.equal(runs[0].sent + runs[1].sent, 1);
  assert.equal(f.mails.length, 1);
  assert.equal(f.mails[0].to, 'alice@gmail.com');
  assert.match(f.mails[0].text, /14 Disember.*6:00/);
  f.clock = new Date('2026-12-15T17:00:00+08:00');
  assert.equal((await f.tick()).sent, 0);
  assert.equal((await f.list(cookie))[0].active, false);
});

test('weekly reminder repeats, retries a failed email and skips sessions missed in an outage', async () => {
  const f = await fixture();
  const cookie = await f.verified('alice');
  await f.request('/api/reminders', { cookie, json: { ...gym, days: [1, 3] } });
  f.mailFails = true; f.clock = new Date('2026-12-14T17:05:00+08:00');
  assert.deepEqual(await f.tick(), { status: 502, sent: 0, skipped: 0, failed: 1 });
  f.mailFails = false; f.clock = new Date('2026-12-14T17:20:00+08:00');
  assert.equal((await f.tick()).sent, 1);
  const next = async () => new Date((await f.list(cookie))[0].next_event_at).toISOString();
  assert.equal(await next(), '2026-12-16T10:00:00.000Z');
  f.clock = new Date('2026-12-17T12:00:00+08:00');
  assert.deepEqual(await f.tick(), { status: 200, sent: 0, skipped: 1, failed: 0 });
  assert.equal(await next(), '2026-12-21T10:00:00.000Z');
  assert.equal(f.mails.length, 1);
});

test('users cannot delete reminders they do not own', async () => {
  const f = await fixture();
  const alice = await f.verified('alice'), bob = await f.user('bob');
  await f.request('/api/reminders', { cookie: alice, json: gym });
  const [{ id }] = await f.list(alice);
  await f.request('/api/reminders/delete', { cookie: bob, json: { id } });
  assert.equal((await f.list(alice)).length, 1);
  await f.request('/api/reminders/delete', { cookie: alice, json: { id } });
  assert.equal((await f.list(alice)).length, 0);
});

test('rejects anonymous, cross-origin and unauthorised scheduler requests', async () => {
  const f = await fixture();
  const cookie = await f.user('alice');
  assert.equal((await f.request('/api/reminders')).status, 401);
  assert.equal((await f.request('/api/cron/reminders')).status, 401);
  assert.equal((await f.request('/api/cron/reminders', { headers: { Authorization: 'Bearer undefined' } })).status, 401);
  for (const Origin of ['https://attacker.com', 'null']) assert.equal((await f.request('/api/chat', { cookie, json: { message: 'Hi', session_id: chatId }, headers: { Origin } })).status, 403);
  assert.equal((await f.request('/api/chat', { cookie, json: { message: 'Hi', session_id: "' OR 1=1" } })).status, 400);
  assert.equal((await f.request('/api/missing', { cookie })).status, 404);
  assert.equal((await f.request('/api/chat', { cookie })).status, 405);
});

test('verification emails are rate limited and database errors stay private', async () => {
  const f = await fixture();
  const cookie = await f.user('alice');
  const statuses = [];
  for (let i = 0; i < 6; i++) statuses.push((await f.request('/api/email/code', { cookie, json: { email: 'a@gmail.com' } })).status);
  assert.deepEqual(statuses, [200, 200, 200, 200, 200, 429]);
  await f.db.query('DROP TABLE reminders');
  const response = await f.request('/api/reminders', { cookie });
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /relation|reminders/);
});

test('reminder emails escape user text', () => {
  const mail = reminderEmail({ email: 'a@b.co', username: 'a', title: '<img src=x>', eventAt: new Date() });
  assert.ok(!mail.html.includes('<img'));
});

test('the second AI model answers only when the first is rate limited', async () => {
  const run = async statuses => {
    const models = [];
    const reply = groqReply({ API_KEY: 'key' }, async (url, options) => {
      models.push(JSON.parse(options.body).model);
      const status = statuses[models.length - 1];
      return Response.json(status === 200 ? { choices: [{ message: { content: 'ok' } }] } : {}, { status });
    });
    return { result: await reply([]).catch(error => error.status), models };
  };
  assert.deepEqual(await run([200]), { result: 'ok', models: ['openai/gpt-oss-120b'] });
  assert.deepEqual(await run([429, 200]), { result: 'ok', models: ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b'] });
  assert.equal((await run([429, 429])).result, 429);
  assert.deepEqual(await run([500]), { result: 502, models: ['openai/gpt-oss-120b'] });
});

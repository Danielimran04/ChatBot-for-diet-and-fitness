import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { eventAt, nextWeekly } from '../src/reminders/schedule.js';
import { reminderEmail } from '../src/email/mail.js';
import { groqReply, groqStream } from '../src/ai/groq.js';
import { localDb } from '../database/local-db.mjs';

const HOST = 'https://gofit.test';
const CRON = { Authorization: 'Bearer cron-secret' };
const chatId = '11111111-1111-4111-8111-111111111111';

async function fixture() {
  const f = { db: await localDb(), mails: [], contexts: [], clock: new Date('2026-12-14T00:00:00+08:00'), mailFails: false, aiFails: false, streamBreaks: false };
  const app = createApp({
    db: f.db, env: { CRON_SECRET: 'cron-secret' }, now: () => f.clock,
    async sendMail(mail) { await new Promise(r => setTimeout(r, 5)); if (f.mailFails) throw new Error('smtp password leaked'); f.mails.push(mail); },
    async *replyStream(messages) {
      f.contexts.push(messages);
      if (f.aiFails) throw Object.assign(new Error('AI busy'), { status: 429 });
      yield '**Squat** ';
      if (f.streamBreaks) throw new Error('connection to the AI dropped');
      yield '3 × ';
      yield '10';
    },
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
  f.load = async cookie => (await f.request('/api/reminders', { cookie })).json();
  f.save = (cookie, changes) => f.request('/api/reminders/plan', { cookie, json: plan(changes) });
  f.session = (cookie, changes) => f.request('/api/reminders/session', { cookie, json: { ...gym, ...changes } });
  return f;
}
const gym = { title: 'Leg day', date: '2026-12-14', time: '18:00', lead_minutes: 60 };
// Monday push at 18:00, Wednesday pull at 07:00, everything else rest.
const plan = ({ days = {}, ...rest } = {}) => ({
  lead_minutes: 60, break_from: null, break_until: null,
  days: [0, 1, 2, 3, 4, 5, 6].map(day => ({ day, title: '', time: '18:00', rest: true,
    ...(day === 1 ? { title: 'Push day', rest: false } : day === 3 ? { title: 'Pull day', time: '07:00', rest: false } : {}), ...days[day] })), ...rest
});

test('next weekly session is calculated in Malaysia time and skips breaks', () => {
  const next = (slot, after) => nextWeekly({ day: 1, time: '06:00', ...slot }, new Date(after)).toISOString();
  // 14 Dec 2026 is a Monday.
  assert.equal(next({}, '2026-12-13T20:00:00Z'), '2026-12-13T22:00:00.000Z');
  assert.equal(next({}, '2026-12-13T22:00:00Z'), '2026-12-20T22:00:00.000Z');
  assert.equal(next({ day: 0 }, '2026-12-13T22:00:00Z'), '2026-12-19T22:00:00.000Z');
  const rest = { breakFrom: '2026-12-21', breakUntil: '2026-12-28' };
  assert.equal(next(rest, '2026-12-13T20:00:00Z'), '2026-12-13T22:00:00.000Z', 'sessions before the break still happen');
  assert.equal(next(rest, '2026-12-13T22:00:00Z'), '2026-12-27T22:00:00.000Z', 'the first day back counts');
  assert.equal(next({ ...rest, time: '00:00' }, '2026-12-15T00:00:00Z'), '2026-12-27T16:00:00.000Z');
  for (const [date, time] of [['2026-02-31', '06:00'], ['2026-12-14', '25:00'], ['x', '06:00']]) assert.equal(eventAt(date, time), null);
});

test('signup, login, session and logout', async () => {
  const f = await fixture();
  const cookie = await f.user('alice');
  const me = await (await f.request('/api/me', { cookie })).json();
  assert.deepEqual(Object.keys(me).sort(), ['created_at', 'email', 'email_verified', 'username']);
  assert.deepEqual({ ...me, created_at: typeof me.created_at }, { username: 'alice', email: 'alice@example.com', email_verified: false, created_at: 'string' });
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

test('reminders need a verified email and valid input', async () => {
  const f = await fixture();
  const cookie = await f.user('alice');
  assert.equal((await f.save(cookie)).status, 400);
  assert.equal((await f.session(cookie)).status, 400);
  assert.equal((await f.request('/api/email/code', { cookie, json: { email: 'a@gmail.com, b@gmail.com' } })).status, 400);
  await f.request('/api/email/code', { cookie, json: { email: 'alice@gmail.com' } });
  const code = f.mails[0].text.match(/\d{6}/)[0];
  assert.equal((await f.request('/api/email/verify', { cookie, json: { code: code === '000000' ? '111111' : '000000' } })).status, 400);
  assert.equal((await f.request('/api/email/verify', { cookie, json: { code } })).status, 200);
  assert.equal((await f.request('/api/email/verify', { cookie, json: { code } })).status, 400, 'a code works once');
  for (const bad of [{ title: ' ' }, { date: '2026-02-31' }, { date: '2026-12-01' }, { time: '6pm' }, { lead_minutes: 5 }]) {
    assert.equal((await f.session(cookie, bad)).status, 400, JSON.stringify(bad));
  }
  for (const bad of [{ lead_minutes: 5 }, { days: { 1: { title: '' } } }, { days: { 1: { time: 'x' } } }, { days: { 1: { day: 2 } } }, { days: { 1: { rest: 'no' } } },
    { break_from: '2026-12-20' }, { break_from: '2026-12-20', break_until: '2026-12-20' }, { break_from: '2026-12-01', break_until: '2026-12-10' }]) {
    assert.equal((await f.save(cookie, bad)).status, 400, JSON.stringify(bad));
  }
  assert.equal((await f.request('/api/reminders/plan', { cookie, json: { ...plan(), days: [null] } })).status, 400);
  assert.deepEqual(await f.load(cookie), { email: 'alice@gmail.com', email_verified: true, plan: null, sessions: [] });
});

test('each day of the plan has its own session and rest days send nothing', async () => {
  const f = await fixture();
  const cookie = await f.verified('alice');
  assert.equal((await f.save(cookie, { days: { 5: { title: 'Leg day', time: '20:00' } } })).status, 200);
  const days = new Map((await f.load(cookie)).plan.days.map(d => [d.day, d]));
  assert.equal(days.size, 7);
  assert.deepEqual([days.get(3).title, days.get(3).time, days.get(3).rest], ['Pull day', '07:00', false]);
  assert.deepEqual([days.get(5).title, days.get(5).time, days.get(5).rest, days.get(5).next_event_at], ['Leg day', '20:00', true, null], 'a rest day remembers its session');
  // Walk through one week, a tick every 15 minutes.
  for (let i = 0; i < 7 * 96; i++) { f.clock = new Date(Date.parse('2026-12-14T00:00:00+08:00') + i * 900_000); await f.tick(); }
  assert.deepEqual(f.mails.map(m => m.subject), ['Gym time: Push day — Monday, 14 December at 6:00 pm', 'Gym time: Pull day — Wednesday, 16 December at 7:00 am']);
});

test('editing the plan reschedules, without repeating an email already sent', async () => {
  const f = await fixture();
  const cookie = await f.verified('alice');
  const monday = async () => new Date((await f.load(cookie)).plan.days.find(d => d.day === 1).next_event_at).toISOString();
  await f.save(cookie);
  f.clock = new Date('2026-12-14T17:00:00+08:00');
  assert.equal((await f.tick()).sent, 1);
  await f.save(cookie, { days: { 1: { title: 'Chest day' } } });
  assert.equal((await f.tick()).sent, 0, 'renaming must not email again');
  assert.equal(await monday(), '2026-12-21T10:00:00.000Z');
  await f.save(cookie, { days: { 1: { title: 'Chest day', time: '20:00' } } });
  assert.equal(await monday(), '2026-12-14T12:00:00.000Z');
  f.clock = new Date('2026-12-14T19:00:00+08:00');
  assert.equal((await f.tick()).sent, 1, 'a new time is a new session');
  assert.match(f.mails[1].subject, /Chest day.*8:00/);
  await f.save(cookie, { days: { 1: { title: 'Chest day', rest: true }, 3: { rest: true } } });
  f.clock = new Date('2026-12-30T12:00:00+08:00');
  assert.deepEqual(await f.tick(), { status: 200, sent: 0, skipped: 0, failed: 0 });
});

test('a break pauses the plan and it resumes by itself', async () => {
  const f = await fixture();
  const cookie = await f.verified('alice');
  await f.save(cookie, { break_from: '2026-12-16', break_until: '2026-12-28' });
  assert.equal((await f.load(cookie)).plan.break_until, '2026-12-28');
  for (let i = 0; i < 18 * 24; i++) { f.clock = new Date(Date.parse('2026-12-14T00:00:00+08:00') + i * 3600_000); await f.tick(); }
  assert.deepEqual(f.mails.map(m => m.subject.match(/\d+ December/)[0]), ['14 December', '28 December', '30 December']);
  assert.equal((await f.load(cookie)).plan.break_until, null, 'a finished break is no longer shown');
});

test('one-time sessions email once, can be edited, and the scheduler can run twice at once', async () => {
  const f = await fixture();
  const cookie = await f.verified('alice');
  await f.session(cookie);
  const [{ id }] = (await f.load(cookie)).sessions;
  assert.equal((await f.session(cookie, { id, title: 'Back day', time: '20:00' })).status, 200);
  f.clock = new Date('2026-12-14T17:00:00+08:00');
  assert.equal((await f.tick()).sent, 0, 'the old time no longer applies');
  f.clock = new Date('2026-12-14T19:00:00+08:00');
  const runs = await Promise.all([f.tick(), f.tick()]);
  assert.equal(runs[0].sent + runs[1].sent, 1);
  assert.equal(f.mails.length, 1);
  assert.equal(f.mails[0].to, 'alice@gmail.com');
  assert.match(f.mails[0].text, /Back day\n.*14 December.*8:00/);
  await f.session(cookie, { id, title: 'Renamed', time: '20:00' });
  assert.equal((await f.tick()).sent, 0);
  const [session] = (await f.load(cookie)).sessions;
  assert.deepEqual([session.title, session.active, session.sent], ['Renamed', false, true]);
});

test('a failed email is retried and sessions missed in an outage are skipped', async () => {
  const f = await fixture();
  const cookie = await f.verified('alice');
  await f.save(cookie);
  f.mailFails = true; f.clock = new Date('2026-12-14T17:05:00+08:00');
  assert.deepEqual(await f.tick(), { status: 502, sent: 0, skipped: 0, failed: 1 });
  f.mailFails = false; f.clock = new Date('2026-12-14T17:20:00+08:00');
  assert.equal((await f.tick()).sent, 1);
  f.clock = new Date('2026-12-17T12:00:00+08:00');
  assert.deepEqual(await f.tick(), { status: 200, sent: 0, skipped: 1, failed: 0 });
  assert.equal(f.mails.length, 1);
});

test('users cannot change or delete sessions they do not own', async () => {
  const f = await fixture();
  const alice = await f.verified('alice'), bob = await f.verified('bob');
  await f.session(alice); await f.save(alice);
  const [{ id }] = (await f.load(alice)).sessions;
  assert.equal((await f.session(bob, { id, title: 'Hacked' })).status, 404);
  await f.request('/api/reminders/delete', { cookie: bob, json: { id } });
  await f.save(bob, { days: { 1: { title: 'Bob day' } } });
  const mine = await f.load(alice);
  assert.equal(mine.sessions[0].title, 'Leg day');
  assert.equal(mine.plan.days.find(d => d.day === 1).title, 'Push day');
  await f.request('/api/reminders/delete', { cookie: alice, json: { id } });
  assert.equal((await f.load(alice)).sessions.length, 0);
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

const readPieces = async response => {
  const reader = response.body.getReader(), decoder = new TextDecoder(), pieces = [];
  for (;;) { const { done, value } = await reader.read(); if (done) return pieces; pieces.push(decoder.decode(value)); }
};

test('a streamed answer arrives in pieces and is saved once it is complete', async () => {
  const f = await fixture();
  const alice = await f.user('alice');
  const load = async cookie => (await (await f.request('/api/load_chat', { cookie, json: { session_id: chatId } })).json()).messages;
  const response = await f.request('/api/chat', { cookie: alice, json: { message: 'Squats?', session_id: chatId, stream: true } });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('Content-Type'), /^text\/plain/);
  const pieces = await readPieces(response);
  assert.ok(pieces.length > 1, 'the text is sent in more than one piece');
  assert.equal(pieces.join(''), '**Squat** 3 × 10');
  assert.deepEqual((await load(alice)).map(m => [m.sender, m.text]), [['user', 'Squats?'], ['bot', '**Squat** 3 × 10']]);

  // trouble before the first piece is a normal JSON error and saves nothing
  const bob = await f.user('bob');
  f.aiFails = true;
  const busy = await f.request('/api/chat', { cookie: bob, json: { message: 'Hi', session_id: chatId, stream: true } });
  assert.equal(busy.status, 429);
  assert.match((await busy.json()).detail, /busy|try again/i);
  // an AI that drops the connection half way saves nothing either
  f.aiFails = false; f.streamBreaks = true;
  const dropped = await f.request('/api/chat', { cookie: bob, json: { message: 'Hi', session_id: chatId, stream: true } });
  await assert.rejects(readPieces(dropped));
  assert.deepEqual(await load(bob), []);
  // asking for no stream still gives JSON
  f.streamBreaks = false;
  assert.equal((await (await f.request('/api/chat', { cookie: bob, json: { message: 'Hi', session_id: chatId } })).json()).reply, '**Squat** 3 × 10');
});

test('the Groq stream is read line by line, even when the network cuts a line in two', async () => {
  const sse = text => `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`;
  const body = [sse('Hel'), ': keep-alive\n\n', sse('lo '), sse('bro'), 'data: [DONE]\n\n'].join('');
  const cut = [3, 40, 41, 90, body.length];
  const models = [];
  const stream = groqStream({ API_KEY: 'key' }, async (url, options) => {
    const sent = JSON.parse(options.body);
    models.push(sent.model);
    assert.equal(sent.stream, true);
    if (models.length === 1) return Response.json({}, { status: 429 });
    let from = 0;
    return new Response(new ReadableStream({ start(c) { for (const to of cut) { c.enqueue(new TextEncoder().encode(body.slice(from, to))); from = to; } c.close(); } }));
  });
  const pieces = [];
  for await (const piece of stream([])) pieces.push(piece);
  assert.equal(pieces.join(''), 'Hello bro');
  assert.deepEqual(models, ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b']);
  await assert.rejects(groqStream({}, fetch)([]).next(), { status: 503 });
});

test('changing the password needs the old one and signs out other devices', async () => {
  const f = await fixture();
  const here = await f.user('alice');
  const elsewhere = (await f.login('alice')).cookie;
  const change = json => f.request('/api/password', { cookie: here, json });
  const ok = { current_password: 'password123', new_password: 'newpassword456', confirm_password: 'newpassword456' };
  assert.equal((await change({ ...ok, current_password: 'wrong' })).status, 400, 'a wrong old password is 400, never 401');
  assert.match((await (await change({ ...ok, current_password: 'wrong' })).json()).detail, /Current password/);
  assert.equal((await change({ ...ok, new_password: 'short', confirm_password: 'short' })).status, 400);
  assert.equal((await change({ ...ok, confirm_password: 'different123' })).status, 400);
  assert.equal((await change(ok)).status, 200);
  assert.equal((await f.request('/api/me', { cookie: here })).status, 200, 'this device stays logged in');
  assert.equal((await f.request('/api/me', { cookie: elsewhere })).status, 401, 'other devices are logged out');
  assert.match((await f.login('alice', 'password123')).response.headers.get('Location'), /^\/login\?error=/);
  assert.equal((await f.login('alice', 'newpassword456')).response.headers.get('Location'), '/chat');
  assert.equal((await f.request('/api/password', { json: ok })).status, 401, 'needs a login');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../worker/app.js';
import { hashPassword, verifyPassword, sessionCookie } from '../worker/auth.js';

const id = '11111111-1111-4111-8111-111111111111';
function fixture({ aiFails = false } = {}) {
  const queries = [], writes = [], contexts = [];
  let closed = 0;
  const db = { collection(name) {
    return {
      async findOne(filter) {
        queries.push({ name, filter });
        if (name === 'sessions') return { username: 'alice' };
        // A different user's chat must not be returned for Alice.
        if (name === 'chat_history') return filter.username === 'bob' ? { messages: [{ sender: 'bot', text: 'private' }] } : null;
      },
      find(filter) { queries.push({ name, filter }); return { sort() { return this; }, limit() { return this; }, async toArray() { return []; } }; },
      async findOneAndUpdate() { return { count: 1 }; },
      async updateOne(filter, update, options) { writes.push({ filter, update, options }); }
    };
  } };
  const app = createApp({
    async connect() { return { db, async close() { closed++; } }; },
    async reply(env, messages) { contexts.push(messages); if (aiFails) throw Object.assign(new Error('AI busy'), { status: 429 }); return '**Workout**\n\n- Squat: 3 × 10'; }
  });
  const request = (path, payload, extra = {}) => app.fetch(new Request(`https://example.com${path}`, {
    method: payload ? 'POST' : 'GET', headers: { Cookie: `gofit_session=${'a'.repeat(64)}`, 'Content-Type': 'application/json', ...extra }, body: payload ? JSON.stringify(payload) : undefined
  }), { ASSETS: { fetch: () => new Response('asset') } });
  return { app, request, queries, writes, contexts, closed: () => closed };
}

test('passwords use salted hashes and reject the wrong password', async () => {
  const stored = await hashPassword('password123');
  assert.equal(await verifyPassword('password123', stored), true);
  assert.equal(await verifyPassword('wrong', stored), false);
  assert.equal(await verifyPassword('password123', 'password123'), false);
  assert.notEqual(stored, await hashPassword('password123'));
  assert.match(sessionCookie(new Request('https://example.com'), 'abc'), /HttpOnly; SameSite=Lax; Max-Age=604800; Secure$/);
});

test('unauthenticated requests are rejected before database access', async () => {
  let accessed = false;
  const app = createApp({ connect() { accessed = true; throw new Error('should not connect'); } });
  assert.equal((await app.fetch(new Request('https://example.com/api/me'), {})).status, 401);
  assert.equal(accessed, false);
});

test('history and chat loads use the session owner, ignoring supplied username', async () => {
  const f = fixture();
  await f.request('/api/get_history', { username: 'bob' });
  const response = await f.request('/api/load_chat', { username: 'bob', session_id: id });
  assert.deepEqual(await response.json(), { messages: [] });
  assert.ok(f.queries.filter(q => q.name === 'chat_history').every(q => q.filter.username === 'alice'));
  assert.equal(f.closed(), 2);
});

test('successful AI response is saved as one complete exchange', async () => {
  const f = fixture();
  const response = await f.request('/api/chat', { message: 'My workout?', username: 'bob', session_id: id });
  assert.equal(response.status, 200);
  assert.equal(f.writes.length, 1);
  assert.equal(f.writes[0].filter.username, 'alice');
  assert.equal(f.writes[0].update.$push.messages.$each.length, 2);
  assert.equal(f.contexts[0].at(-1).content, 'My workout?');
});

test('failed AI requests do not persist empty chats or expose provider errors', async () => {
  const f = fixture({ aiFails: true });
  assert.equal((await f.request('/api/chat', { message: 'Hi', session_id: id })).status, 429);
  assert.equal(f.writes.length, 0);
  assert.equal(f.closed(), 1);
});

test('rejects cross-origin writes, object messages and invalid session identifiers', async () => {
  const f = fixture();
  assert.equal((await f.request('/api/chat', { message: 'Hi', session_id: id }, { Origin: 'https://attacker.com' })).status, 403);
  assert.equal((await f.request('/api/chat', { message: { $ne: '' }, session_id: id })).status, 400);
  assert.equal((await f.request('/api/chat', { message: 'Hi', session_id: { $ne: '' } })).status, 400);
  assert.equal(f.writes.length, 0);
});

test('unknown endpoints return 404 and database failures return a generic error', async () => {
  const f = fixture();
  assert.equal((await f.request('/api/missing', {})).status, 404);
  const app = createApp({ async connect() { throw new Error('secret mongodb://user:password@host'); } });
  const response = await app.fetch(new Request('https://example.com/api/me', { headers: { Cookie: `gofit_session=${'a'.repeat(64)}` } }), {});
  assert.equal(response.status, 503);
  assert.ok(!(await response.text()).includes('password'));
});

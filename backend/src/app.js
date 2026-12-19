import { randomBytes, randomInt } from 'node:crypto';
import { digest, hashPassword, verifyPassword, sessionToken, sessionCookie } from './auth/auth.js';
import { codeEmail } from './email/mail.js';
import { loadReminders, savePlan, saveSession, deleteSession, sendDueReminders } from './reminders/reminders.js';

const WEEK = 604800;
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
const redirect = (path, cookie) => new Response(null, { status: 303, headers: { Location: path, 'Cache-Control': 'no-store', ...(cookie ? { 'Set-Cookie': cookie } : {}) } });

function text(value, max, label) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) fail(400, `${label} is not valid.`);
  return value.trim();
}
function emailAddress(value) {
  const email = text(value, 254, 'Email');
  if (!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email)) fail(400, 'Email is not valid.');
  return email;
}
function uuid(value, label) {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)) fail(400, `${label} is not valid.`);
  return value;
}
async function body(request) {
  const raw = await request.text();
  if (raw.length > 20000) fail(413, 'Message is too long.');
  if (!request.headers.get('Content-Type')?.includes('application/json')) return Object.fromEntries(new URLSearchParams(raw));
  let data;
  try { data = JSON.parse(raw); } catch { fail(400, 'Invalid request.'); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) fail(400, 'Invalid request.');
  return data;
}
function checkOrigin(request) {
  const origin = request.headers.get('Origin');
  // Compare hosts only: behind Vercel's proxy the internal protocol can differ from the public one.
  const host = request.headers.get('X-Forwarded-Host') || request.headers.get('Host') || new URL(request.url).host;
  const foreign = origin && (!URL.canParse(origin) || new URL(origin).host !== host);
  if (foreign || request.headers.get('Sec-Fetch-Site') === 'cross-site') fail(403, 'Request not allowed.');
}

export function createApp({ db, reply, replyStream, sendMail, env, now = () => new Date() }) {
  async function throttle(key, limit, seconds) {
    const bucket = Math.floor(Date.now() / (seconds * 1000));
    const [{ count }] = await db.query(
      `INSERT INTO rate_limits (key, count, expires_at) VALUES ($1, 1, $2::timestamptz)
       ON CONFLICT (key) DO UPDATE SET count = rate_limits.count + 1 RETURNING count`,
      [`${key}:${bucket}`, new Date((bucket + 1) * seconds * 1000).toISOString()]);
    if (count > limit) fail(429, 'Too many requests. Please try again shortly.');
  }
  async function currentUser(request) {
    const token = sessionToken(request);
    if (!token) fail(401, 'Please log in to continue.');
    const [user] = await db.query(
      `SELECT u.id, u.username, u.email, u.created_at, u.email_verified_at IS NOT NULL AS email_verified
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now()`, [await digest(token)]);
    if (!user) fail(401, 'Please log in again.');
    return user;
  }
  async function credentials(request) {
    // Vercel sets X-Real-IP itself, so a client cannot spoof it.
    await throttle(`auth:${await digest(request.headers.get('X-Real-IP') || 'local')}`, 15, 300);
    const data = await body(request);
    const username = text(data.username, 40, 'Username');
    if (!/^[\p{L}\p{N}_. -]{2,40}$/u.test(username)) fail(400, 'Username must be 2–40 characters: letters, numbers, spaces, dots, dashes or underscores.');
    if (typeof data.password !== 'string' || !data.password || data.password.length > 128) fail(400, 'Password is not valid.');
    return { data, username, password: data.password };
  }
  function recentMessages(userId, session, limit) {
    return db.query(
      `SELECT sender, text FROM (
         SELECT id, sender, text FROM messages WHERE user_id = $1 AND session_id = $2::uuid ORDER BY id DESC LIMIT $3
       ) recent ORDER BY id`, [userId, session, limit]);
  }

  /** Saves a question and its answer together, so a chat is never stored with only half of the exchange. */
  function saveExchange(user, session, message, answer) {
    const title = message.slice(0, 50) + (message.length > 50 ? '…' : '');
    return db.query(
      `WITH chat AS (
         INSERT INTO chats (user_id, session_id, title) VALUES ($1, $2::uuid, $3)
         ON CONFLICT (user_id, session_id) DO UPDATE SET updated_at = now() RETURNING user_id, session_id)
       INSERT INTO messages (user_id, session_id, sender, text)
       SELECT chat.user_id, chat.session_id, m.sender, m.text
       FROM chat, (VALUES (1, 'user', $4::text), (2, 'bot', $5::text)) AS m(position, sender, text)
       ORDER BY m.position`, [user.id, session, title, message, answer]);
  }

  /**
   * The answer as a stream of plain text, so the browser can show it while it is still being written.
   * Anything that goes wrong before the first piece (busy, not configured) is thrown here and becomes a
   * normal JSON error. The exchange is saved once the whole answer has arrived.
   */
  async function streamChat(user, session, message, messages) {
    const pieces = replyStream(messages)[Symbol.asyncIterator]();
    let first;
    do {
      first = await pieces.next();
      if (first.done) fail(502, 'Gym Bro sent an empty reply. Please try again.');
    } while (!first.value.trimStart());
    let answer = first.value.trimStart();
    const encoder = new TextEncoder();
    let cancelled = false;
    const body = new ReadableStream({
      async start(controller) {
        try {
          controller.enqueue(encoder.encode(answer));
          for (;;) {
            const next = await pieces.next();
            if (next.done || cancelled) break;
            answer += next.value;
            controller.enqueue(encoder.encode(next.value));
          }
          if (cancelled) return;
          await saveExchange(user, session, message, answer.trim());
          controller.close();
        } catch (error) {
          if (!cancelled) {
            console.error(JSON.stringify({ event: 'stream_failed', type: error.code || error.name }));
            controller.error(error);
          }
        }
      },
      cancel() { cancelled = true; pieces.return?.(); }
    });
    return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' } });
  }

  const publicRoutes = {
    async 'GET /api/health'() {
      const configured = {
        database: Boolean(env.DATABASE_URL), ai: Boolean(env.API_KEY),
        email: Boolean(env.GMAIL_USER && env.GMAIL_APP_PASSWORD), scheduler: Boolean(env.CRON_SECRET)
      };
      const ready = Object.values(configured).every(Boolean);
      return json({ status: ready ? 'configured' : 'setup_required', ...configured }, ready ? 200 : 503);
    },
    async 'POST /api/signup'(request) {
      const { data, username, password } = await credentials(request);
      if (password.length < 8) fail(400, 'Password must be at least 8 characters.');
      if (password !== data.confirm_password) fail(400, 'Passwords do not match.');
      const created = await db.query(
        'INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) ON CONFLICT (username) DO NOTHING RETURNING id',
        [username, emailAddress(data.email), await hashPassword(password)]);
      if (!created.length) fail(409, 'Username is already taken.');
      return redirect('/login?registered=1');
    },
    async 'POST /api/login'(request) {
      const { username, password } = await credentials(request);
      const [user] = await db.query('SELECT id, password_hash FROM users WHERE username = $1', [username]);
      if (!user || !await verifyPassword(password, user.password_hash)) fail(401, 'Incorrect username or password.');
      const token = randomBytes(32).toString('hex');
      await db.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3::timestamptz)',
        [await digest(token), user.id, new Date(Date.now() + WEEK * 1000).toISOString()]);
      return redirect('/chat', sessionCookie(request, token, WEEK));
    },
    // Called by Vercel Schedules, which sends CRON_SECRET as a bearer token.
    async 'GET /api/cron/reminders'(request) {
      const given = request.headers.get('Authorization') || '';
      if (!env.CRON_SECRET || await digest(given) !== await digest(`Bearer ${env.CRON_SECRET}`)) fail(401, 'Unauthorized');
      const result = await sendDueReminders(db, sendMail, now());
      for (const table of ['sessions', 'rate_limits', 'email_codes']) await db.query(`DELETE FROM ${table} WHERE expires_at < now()`);
      return json(result, result.failed ? 502 : 200);
    }
  };

  const userRoutes = {
    async 'GET /api/me'(user) {
      return json({ username: user.username, email: user.email, email_verified: user.email_verified, created_at: user.created_at });
    },
    async 'POST /api/logout'(user, request) {
      await db.query('DELETE FROM sessions WHERE token_hash = $1', [await digest(sessionToken(request))]);
      return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(request, '', 0) });
    },
    async 'POST /api/get_history'(user) {
      return json({ history: await db.query('SELECT session_id, title FROM chats WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 100', [user.id]) });
    },
    async 'POST /api/load_chat'(user, request) {
      const session = uuid((await body(request)).session_id, 'Chat session');
      return json({ messages: await recentMessages(user.id, session, 200) });
    },
    async 'POST /api/chat'(user, request) {
      const data = await body(request);
      const session = uuid(data.session_id, 'Chat session');
      const message = text(data.message, 4000, 'Message');
      await throttle(`chat:${user.id}`, 20, 60);
      const context = (await recentMessages(user.id, session, 12)).map(m => ({ role: m.sender === 'user' ? 'user' : 'assistant', content: m.text }));
      const messages = [...context, { role: 'user', content: message }];
      // The browser asks for a stream with { stream: true }; without it (or without a streaming AI) the answer comes as JSON.
      if (data.stream === true && replyStream) return streamChat(user, session, message, messages);
      const answer = await reply(messages);
      await saveExchange(user, session, message, answer);
      return json({ reply: answer });
    },
    async 'GET /api/reminders'(user) {
      return json(await loadReminders(db, user, now()));
    },
    async 'POST /api/reminders/plan'(user, request) {
      await savePlan(db, user, await body(request), now());
      return json({ ok: true });
    },
    async 'POST /api/reminders/session'(user, request) {
      const data = await body(request);
      if (data.id) uuid(data.id, 'Session');
      await saveSession(db, user, data, now());
      return json({ ok: true });
    },
    async 'POST /api/reminders/delete'(user, request) {
      await deleteSession(db, user, uuid((await body(request)).id, 'Session'));
      return json({ ok: true });
    },
    async 'POST /api/password'(user, request) {
      const data = await body(request);
      await throttle(`password:${user.id}`, 5, 900);
      const next = data.new_password;
      if (typeof next !== 'string' || next.length < 8 || next.length > 128) fail(400, 'New password must be 8 to 128 characters.');
      if (next !== data.confirm_password) fail(400, 'Passwords do not match.');
      const [row] = await db.query('SELECT password_hash FROM users WHERE id = $1', [user.id]);
      // 400, not 401: a 401 makes the browser think the login has expired and sends the user to /login.
      if (typeof data.current_password !== 'string' || !await verifyPassword(data.current_password, row.password_hash)) fail(400, 'Current password is incorrect.');
      await db.query('UPDATE users SET password_hash = $2 WHERE id = $1', [user.id, await hashPassword(next)]);
      // Every other device is logged out; this one stays logged in.
      await db.query('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [user.id, await digest(sessionToken(request))]);
      return json({ ok: true });
    },
    async 'POST /api/email/code'(user, request) {
      const email = emailAddress((await body(request)).email);
      // Limit by sender and by recipient, so GoFit cannot be used to flood someone's inbox.
      await throttle(`code:${user.id}`, 5, 3600);
      await throttle(`code-to:${await digest(email.toLowerCase())}`, 5, 3600);
      const code = String(randomInt(1_000_000)).padStart(6, '0');
      await db.query(
        `INSERT INTO email_codes (user_id, email, code_hash, expires_at) VALUES ($1, $2, $3, now() + interval '15 minutes')
         ON CONFLICT (user_id) DO UPDATE SET email = excluded.email, code_hash = excluded.code_hash, expires_at = excluded.expires_at`,
        [user.id, email, await digest(`${user.id}:${code}`)]);
      await sendMail(codeEmail(email, code));
      return json({ ok: true });
    },
    async 'POST /api/email/verify'(user, request) {
      const code = text((await body(request)).code, 12, 'Code');
      await throttle(`verify:${user.id}`, 10, 900);
      const updated = await db.query(
        `WITH used AS (DELETE FROM email_codes WHERE user_id = $1 AND code_hash = $2 AND expires_at > now() RETURNING email)
         UPDATE users SET email = used.email, email_verified_at = now() FROM used WHERE users.id = $1 RETURNING users.id`,
        [user.id, await digest(`${user.id}:${code}`)]);
      if (!updated.length) fail(400, 'That code is wrong or has expired.');
      return json({ ok: true });
    }
  };

  const paths = new Set([...Object.keys(publicRoutes), ...Object.keys(userRoutes)].map(route => route.split(' ')[1]));

  return {
    async fetch(request) {
      const path = new URL(request.url).pathname;
      const route = `${request.method} ${path}`;
      const isForm = route === 'POST /api/login' || route === 'POST /api/signup';
      try {
        if (request.method === 'POST') checkOrigin(request);
        if (Object.hasOwn(publicRoutes, route)) return await publicRoutes[route](request);
        if (Object.hasOwn(userRoutes, route)) return await userRoutes[route](await currentUser(request), request);
        return paths.has(path) ? json({ detail: 'Method not allowed' }, 405) : json({ detail: 'Not found' }, 404);
      } catch (error) {
        // Never return driver errors, connection strings or credentials to the browser.
        const detail = error.status ? error.message : 'The server is unavailable right now. Please try again shortly.';
        if (!error.status) console.error(JSON.stringify({ event: 'request_failed', path, type: error.code || error.name }));
        if (isForm) return redirect(`${path.slice(4)}?error=${encodeURIComponent(detail)}`);
        return json({ detail }, error.status || 503);
      }
    }
  };
}

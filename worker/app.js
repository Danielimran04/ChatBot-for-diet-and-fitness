import { digest, hashPassword, verifyPassword, sessionToken, sessionCookie } from './auth.js';

const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
const redirect = (path, cookie) => new Response(null, { status: 303, headers: { Location: path, ...(cookie ? { 'Set-Cookie': cookie } : {}), 'Cache-Control': 'no-store' } });
function text(value, max, label) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) fail(400, `${label} tidak sah.`);
  return value.trim();
}
async function body(request) {
  if (Number(request.headers.get('Content-Length') || 0) > 20000) fail(413, 'Mesej terlalu panjang.');
  const raw = await request.text();
  if (raw.length > 20000) fail(413, 'Mesej terlalu panjang.');
  if (request.headers.get('Content-Type')?.includes('application/json')) {
    try { const data = JSON.parse(raw); if (!data || typeof data !== 'object' || Array.isArray(data)) fail(400, 'Permintaan tidak sah.'); return data; }
    catch { fail(400, 'Permintaan tidak sah.'); }
  }
  return Object.fromEntries(new URLSearchParams(raw));
}
function sessionId(value) {
  if (typeof value !== 'string' || !/^[a-f0-9-]{36}$/i.test(value)) fail(400, 'Sesi chat tidak sah.');
  return value;
}
async function currentUser(db, request) {
  const token = sessionToken(request);
  if (!token) fail(401, 'Sila login untuk teruskan.');
  const session = await db.collection('sessions').findOne({ token_hash: await digest(token), expires_at: { $gt: new Date() } });
  if (!session) fail(401, 'Sila login semula.');
  return session.username;
}
async function throttle(db, key, limit, seconds) {
  const bucket = Math.floor(Date.now() / (seconds * 1000));
  const result = await db.collection('rate_limits').findOneAndUpdate(
    { _id: `${key}:${bucket}` },
    { $inc: { count: 1 }, $setOnInsert: { expires_at: new Date((bucket + 2) * seconds * 1000) } },
    { upsert: true, returnDocument: 'after' }
  );
  if (result.count > limit) fail(429, 'Terlalu banyak permintaan. Cuba lagi sebentar.');
}

export function createApp({ connect, reply }) {
  return {
    async fetch(request, env) {
      let connection;
      const url = new URL(request.url);
      const path = url.pathname;
      const isForm = request.method === 'POST' && ['/login', '/signup'].includes(path);
      try {
        if (request.method === 'POST') {
          const origin = request.headers.get('Origin');
          if ((origin && origin !== url.origin) || request.headers.get('Sec-Fetch-Site') === 'cross-site') fail(403, 'Permintaan tidak dibenarkan.');
        }
        if (path === '/api/health' && request.method === 'GET') {
          const configured = Boolean(env.MONGODB_URI && env.API_KEY);
          return json({ status: configured ? 'configured' : 'setup_required', databaseConfigured: Boolean(env.MONGODB_URI), aiConfigured: Boolean(env.API_KEY) }, configured ? 200 : 503);
        }
        if (path === '/chat' && request.method === 'GET' && !sessionToken(request)) return redirect('/login');
        if (request.method === 'GET' && !path.startsWith('/api/')) {
          const pages = { '/': 'index', '/login': 'login', '/signup': 'signup', '/chat': 'chat' };
          const asset = pages[path] ? `/${pages[path]}.html` : path;
          // Do not expose a second URL for protected HTML.
          if (path.endsWith('.html')) return new Response('Not found', { status: 404 });
          const assetUrl = new URL(asset, url);
          const response = await env.ASSETS.fetch(new Request(assetUrl, request));
          const headers = new Headers(response.headers);
          headers.set('X-Content-Type-Options', 'nosniff'); headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
          if (pages[path]) headers.set('Cache-Control', 'no-store');
          return new Response(response.body, { status: response.status, headers });
        }
        const apiPaths = ['/api/me', '/api/logout', '/api/get_history', '/api/load_chat', '/api/chat'];
        if (!isForm && !apiPaths.includes(path)) return json({ detail: 'Not found' }, 404);
        if ((path === '/api/me' && request.method !== 'GET') || (path !== '/api/me' && request.method !== 'POST')) return json({ detail: 'Method not allowed' }, 405);
        // Missing cookies can be rejected without opening a database socket.
        if (!isForm && !sessionToken(request)) fail(401, 'Sila login untuk teruskan.');
        connection = await connect(env);
        const db = connection.db;
        if (isForm) {
          const ip = request.headers.get('CF-Connecting-IP') || 'local';
          await throttle(db, `auth:${await digest(ip)}`, 15, 300);
          const data = await body(request);
          const username = text(data.username, 40, 'Username');
          if (!/^[\p{L}\p{N}_. -]{2,40}$/u.test(username)) fail(400, 'Username perlu 2–40 aksara huruf, nombor, ruang, titik atau garis.');
          const password = data.password;
          if (typeof password !== 'string' || !password.length || password.length > 128) fail(400, 'Password tidak sah.');
          const users = db.collection('users');
          if (path === '/signup') {
            if (password.length < 8) fail(400, 'Password perlu sekurang-kurangnya 8 aksara.');
            if (password !== data.confirm_password) fail(400, 'Passwords do not match.');
            const email = text(data.email, 254, 'Email');
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Email tidak sah.');
            await users.createIndex({ username: 1 }, { unique: true });
            if (await users.findOne({ username })) fail(409, 'Username sudah digunakan.');
            try { await users.insertOne({ username, email, password_hash: await hashPassword(password), created_at: new Date() }); }
            catch (error) { if (error.code === 11000) fail(409, 'Username sudah digunakan.'); throw error; }
            return redirect('/login?registered=1');
          }
          const user = await users.findOne({ username });
          const valid = user && (user.password_hash
            ? await verifyPassword(password, user.password_hash)
            : typeof user.password === 'string' && await digest(password) === await digest(user.password));
          if (!valid) fail(401, 'Username atau password salah.');
          // Upgrade existing local accounts only after verifying their password.
          if (!user.password_hash) await users.updateOne({ _id: user._id }, { $set: { password_hash: await hashPassword(password) }, $unset: { password: '' } });
          const sessions = db.collection('sessions');
          await sessions.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 });
          await db.collection('rate_limits').createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 });
          const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
          await sessions.insertOne({ token_hash: await digest(token), username, expires_at: new Date(Date.now() + 604800000) });
          return redirect('/chat', sessionCookie(request, token));
        }
        const username = await currentUser(db, request);
        if (path === '/api/me') return json({ username });
        if (path === '/api/logout') {
          await db.collection('sessions').deleteOne({ token_hash: await digest(sessionToken(request)) });
          return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(request, '', 0) });
        }
        const data = await body(request);
        const history = db.collection('chat_history');
        if (path === '/api/get_history') {
          const chats = await history.find({ username }, { projection: { _id: 0, session_id: 1, title: 1 } }).sort({ timestamp: -1 }).limit(100).toArray();
          return json({ history: chats });
        }
        const session_id = sessionId(data.session_id);
        const filter = { username, session_id };
        const chat = await history.findOne(filter);
        if (path === '/api/load_chat') return json({ messages: chat?.messages || [] });
        const message = text(data.message, 4000, 'Mesej');
        await throttle(db, `chat:${username}`, 20, 60);
        const context = (chat?.messages || []).slice(-12).map(m => ({ role: m.sender === 'user' ? 'user' : 'assistant', content: m.text }));
        const answer = await reply(env, [...context, { role: 'user', content: message }]);
        await history.updateOne(filter, {
          $setOnInsert: { username, session_id, title: message.slice(0, 50) + (message.length > 50 ? '…' : '') },
          $set: { timestamp: Date.now() / 1000 },
          $push: { messages: { $each: [{ sender: 'user', text: message }, { sender: 'bot', text: answer }], $slice: -200 } }
        }, { upsert: true });
        return json({ reply: answer });
      } catch (error) {
        const status = error.status || 503;
        // Never return driver errors, connection strings or AI credentials to the browser.
        const detail = error.status ? error.message : 'Server tak dapat dihubungi sekarang. Cuba lagi sebentar.';
        if (!error.status) console.error(JSON.stringify({ event: 'request_failed', path, type: error.name || 'Error' }));
        if (isForm) return redirect(`${path}?error=${encodeURIComponent(detail)}`);
        return json({ detail }, status);
      } finally { if (connection) await connection.close(); }
    }
  };
}

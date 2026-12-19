// Local stand-in for Vercel: serves frontend/dist/, runs the API, and triggers the reminder schedule every minute.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { createApp } from '../src/app.js';
import { groqReply, groqStream } from '../src/ai/groq.js';
import { gmailSender } from '../src/email/mail.js';

try { process.loadEnvFile('.env'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const env = { CRON_SECRET: 'local', ...process.env };

let db;
if (env.DATABASE_URL) {
  const { neon } = await import('@neondatabase/serverless');
  const sql = neon(env.DATABASE_URL);
  db = { query: (text, params = []) => sql.query(text, params) };
} else {
  const { localDb } = await import('../database/local-db.mjs');
  db = await localDb(env.LOCAL_DB || 'backend/.data');
  console.log('DATABASE_URL not set: using a local Postgres.');
}
const printMail = async mail => console.log(`\n[GMAIL_USER not set, email printed instead]\nTo: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n`);
const app = createApp({ db, reply: groqReply(env), replyStream: groqStream(env), sendMail: env.GMAIL_USER ? gmailSender(env) : printMail, env });

const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webp': 'image/webp', '.ico': 'image/x-icon', '.json': 'application/json' };
const port = Number(env.PORT || 3000);

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith('/api/')) {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const response = await app.fetch(new Request(url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined }));
      res.writeHead(response.status, Object.fromEntries(response.headers));
      if (!response.body) return res.end();
      // Send the body piece by piece, so a streamed AI answer reaches the browser while it is being written.
      res.on('close', () => response.body.cancel().catch(() => {}));
      for await (const chunk of response.body) res.write(chunk);
      return res.end();
    }
    if (url.pathname === '/chat' && !req.headers.cookie?.includes('gofit_session=')) { res.writeHead(307, { Location: '/login' }); return res.end(); }
    const name = url.pathname === '/' ? 'index.html' : extname(url.pathname) ? decodeURIComponent(url.pathname) : `${url.pathname}.html`;
    const file = await readFile(join('frontend/dist', normalize(join('/', name))));
    res.writeHead(200, { 'Content-Type': types[extname(name)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(file);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`GoFit: http://127.0.0.1:${port}`));

setInterval(() => app.fetch(new Request('http://localhost/api/cron/reminders', { headers: { Authorization: `Bearer ${env.CRON_SECRET}` } })), 60_000);

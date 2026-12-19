import { neon } from '@neondatabase/serverless';
import { createApp } from '../backend/src/app.js';
import { groqReply, groqStream } from '../backend/src/ai/groq.js';
import { gmailSender } from '../backend/src/email/mail.js';

const { env } = process;
let sql;
const db = {
  query(text, params = []) {
    if (!env.DATABASE_URL) throw Object.assign(new Error('The database is not configured yet.'), { status: 503 });
    sql ??= neon(env.DATABASE_URL);
    return sql.query(text, params);
  }
};

// vercel.json sends every /api/* request here.
export default createApp({ db, reply: groqReply(env), replyStream: groqStream(env), sendMail: gmailSender(env), env });

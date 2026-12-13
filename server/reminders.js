import { eventAt, nextEvent } from './schedule.js';
import { reminderEmail } from './mail.js';

const LEADS = [30, 60, 120, 720];
const MAX_ACTIVE = 20;
const STALE = 3600_000;
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const notifyAt = (event, lead) => new Date(event.getTime() - lead * 60_000).toISOString();

export function listReminders(db, userId) {
  return db.query(
    `SELECT id, title, days, lead_minutes, next_event_at, notify_at IS NOT NULL AS active, last_sent_at
     FROM reminders WHERE user_id = $1 ORDER BY notify_at NULLS LAST, next_event_at DESC`, [userId]);
}

export async function createReminder(db, user, data, now) {
  if (!user.email_verified) fail(400, 'Sahkan emel kau dahulu.');
  const title = typeof data.title === 'string' ? data.title.replace(/\s+/g, ' ').trim() : '';
  if (!title || title.length > 60) fail(400, 'Nama sesi perlu 1–60 aksara.');
  const first = eventAt(String(data.date), String(data.time));
  if (!first || first.getTime() > now.getTime() + 2 * 365 * 24 * 3600_000) fail(400, 'Tarikh atau masa tidak sah.');
  if (!Array.isArray(data.days) || !data.days.every(d => Number.isInteger(d) && d >= 0 && d <= 6)) fail(400, 'Hari tidak sah.');
  if (!LEADS.includes(data.lead_minutes)) fail(400, 'Masa peringatan tidak sah.');
  const days = [...new Set(data.days)].sort();
  const event = nextEvent({ date: data.date, time: data.time, days }, now);
  if (!event) fail(400, 'Tarikh dan masa itu dah lepas.');
  const [{ count }] = await db.query('SELECT count(*)::int AS count FROM reminders WHERE user_id = $1 AND notify_at IS NOT NULL', [user.id]);
  if (count >= MAX_ACTIVE) fail(400, `Maksimum ${MAX_ACTIVE} reminder aktif.`);
  await db.query(
    `INSERT INTO reminders (user_id, title, start_date, gym_time, days, lead_minutes, next_event_at, notify_at)
     VALUES ($1, $2, $3::date, $4::time, $5::int[], $6, $7::timestamptz, $8::timestamptz)`,
    [user.id, title, data.date, data.time, days, data.lead_minutes, event.toISOString(), notifyAt(event, data.lead_minutes)]);
}

/**
 * Email every reminder that is due. The scheduler may call this twice at once, so rows are
 * claimed with a short lease: overlapping runs cannot send duplicates, and a failed send is
 * retried by a later run once its lease has expired.
 */
export async function sendDueReminders(db, sendMail, now) {
  const due = await db.query(
    `UPDATE reminders r SET locked_until = $1::timestamptz + interval '5 minutes'
     FROM users u
     WHERE u.id = r.user_id AND r.id IN (
       SELECT id FROM reminders
       WHERE notify_at <= $1::timestamptz AND (locked_until IS NULL OR locked_until < $1::timestamptz)
       ORDER BY notify_at LIMIT 40 FOR UPDATE SKIP LOCKED)
     RETURNING r.id, r.title, r.start_date::text AS date, to_char(r.gym_time, 'HH24:MI') AS time, r.days,
               r.lead_minutes, r.next_event_at, u.username, u.email`, [now.toISOString()]);
  const result = { sent: 0, skipped: 0, failed: 0 };
  for (const row of due) {
    const event = new Date(row.next_event_at);
    // After a long outage, telling someone about a session that ended is only noise.
    const stale = event.getTime() < now.getTime() - STALE;
    if (!stale) {
      try {
        await sendMail(reminderEmail({ email: row.email, username: row.username, title: row.title, eventAt: event }));
      } catch (error) {
        result.failed++;
        console.error(JSON.stringify({ event: 'reminder_failed', id: row.id, type: error.code || error.name }));
        continue;
      }
    }
    const next = nextEvent(row, new Date(Math.max(event.getTime(), now.getTime())));
    await db.query(
      `UPDATE reminders SET next_event_at = COALESCE($2::timestamptz, next_event_at), notify_at = $3::timestamptz,
         locked_until = NULL, last_sent_at = COALESCE($4::timestamptz, last_sent_at)
       WHERE id = $1`,
      [row.id, next?.toISOString() ?? null, next ? notifyAt(next, row.lead_minutes) : null, stale ? null : now.toISOString()]);
    result[stale ? 'skipped' : 'sent']++;
  }
  return result;
}

import { eventAt, localDate, nextWeekly } from './schedule.js';
import { reminderEmail } from '../email/mail.js';

// A reminder row is either one weekday of the weekly plan (plan_day 0 = Sunday … 6 = Saturday)
// or a one-time session (plan_day is NULL).
const LEADS = [30, 60, 120, 720];
const MAX_SESSIONS = 20;
const STALE = 3600_000;
const YEAR = 365 * 24 * 3600_000;
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const notifyAt = (event, lead) => new Date(event.getTime() - lead * 60_000).toISOString();

function sessionTitle(value) {
  const title = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  if (title.length > 60) fail(400, 'Session name must be 1–60 characters.');
  return title;
}
function leadMinutes(value) {
  if (!LEADS.includes(value)) fail(400, 'Reminder time is not valid.');
  return value;
}

export async function loadReminders(db, user, now) {
  const rows = await db.query(
    `SELECT id, plan_day, title, start_date::text AS date, to_char(gym_time, 'HH24:MI') AS time, rest, lead_minutes,
            next_event_at, notify_at, last_sent_at
     FROM reminders WHERE user_id = $1 ORDER BY next_event_at`, [user.id]);
  const [{ break_from, break_until }] = await db.query('SELECT break_from::text, break_until::text FROM users WHERE id = $1', [user.id]);
  const onBreak = break_until && break_until > localDate(now);
  const plan = rows.filter(row => row.plan_day !== null);
  return {
    email: user.email, email_verified: user.email_verified,
    plan: plan.length ? {
      lead_minutes: plan[0].lead_minutes,
      break_from: onBreak ? break_from : null, break_until: onBreak ? break_until : null,
      days: plan.map(row => ({ day: row.plan_day, title: row.title, time: row.time, rest: row.rest, next_event_at: row.rest ? null : row.next_event_at }))
    } : null,
    sessions: rows.filter(row => row.plan_day === null).map(row => ({
      id: row.id, title: row.title, date: row.date, time: row.time, lead_minutes: row.lead_minutes,
      next_event_at: row.next_event_at, active: row.notify_at !== null, sent: row.last_sent_at !== null
    }))
  };
}

/** Replace the whole weekly plan. Rest days keep their name and time, so they are easy to switch back on. */
export async function savePlan(db, user, data, now) {
  if (!user.email_verified) fail(400, 'Verify your email first.');
  const lead = leadMinutes(data.lead_minutes);
  const today = localDate(now);
  let breakFrom = null, breakUntil = null;
  if (data.break_from || data.break_until) {
    const from = eventAt(String(data.break_from), '00:00'), until = eventAt(String(data.break_until), '00:00');
    if (!from || !until || until.getTime() > now.getTime() + YEAR) fail(400, 'Break dates are not valid.');
    if (until <= from || data.break_until <= today) fail(400, 'Your first day back must be after the break starts.');
    breakFrom = data.break_from; breakUntil = data.break_until;
  }
  if (!Array.isArray(data.days) || data.days.length !== 7 || new Set(data.days.map(d => d?.day)).size !== 7) fail(400, 'The plan needs all seven days.');
  const sent = new Map((await db.query('SELECT plan_day, sent_for FROM reminders WHERE user_id = $1 AND sent_for IS NOT NULL AND plan_day IS NOT NULL', [user.id]))
    .map(row => [row.plan_day, new Date(row.sent_for).getTime()]));
  const rows = data.days.map(({ day, title, time, rest }) => {
    if (!Number.isInteger(day) || day < 0 || day > 6 || typeof rest !== 'boolean') fail(400, 'The plan is not valid.');
    if (!eventAt(today, String(time))) fail(400, 'Choose a time for every gym day.');
    const name = sessionTitle(title);
    if (!name && !rest) fail(400, 'Give every gym day a session name.');
    const slot = { day, time, breakFrom, breakUntil };
    let next = nextWeekly(slot, now);
    // Already emailed about this exact session: an edit must not send it again.
    if (sent.get(day) === next.getTime()) next = nextWeekly(slot, next);
    return { day, title: name, time, rest, next_event_at: next.toISOString(), notify_at: rest ? null : notifyAt(next, lead) };
  });
  await db.query(
    `WITH break AS (UPDATE users SET break_from = $4::date, break_until = $5::date WHERE id = $1::int)
     INSERT INTO reminders (user_id, plan_day, title, start_date, gym_time, rest, lead_minutes, next_event_at, notify_at)
     SELECT $1::int, d.day, d.title, $6::date, d.time::time, d.rest, $3::int, d.next_event_at, d.notify_at
     FROM jsonb_to_recordset($2::jsonb) AS d(day int, title text, time text, rest boolean, next_event_at timestamptz, notify_at timestamptz)
     ON CONFLICT (user_id, plan_day) DO UPDATE SET title = excluded.title, gym_time = excluded.gym_time, rest = excluded.rest,
       lead_minutes = excluded.lead_minutes, next_event_at = excluded.next_event_at, notify_at = excluded.notify_at`,
    [user.id, JSON.stringify(rows), lead, breakFrom, breakUntil, today]);
}

/** Create a one-time session, or change the one named by data.id. */
export async function saveSession(db, user, data, now) {
  if (!user.email_verified) fail(400, 'Verify your email first.');
  const title = sessionTitle(data.title), lead = leadMinutes(data.lead_minutes);
  if (!title) fail(400, 'Session name must be 1–60 characters.');
  const event = eventAt(String(data.date), String(data.time));
  if (!event || event.getTime() > now.getTime() + 2 * YEAR) fail(400, 'Date or time is not valid.');
  if (event <= now) fail(400, 'That date and time has already passed.');
  const values = [user.id, title, data.date, data.time, lead, event.toISOString(), notifyAt(event, lead)];
  if (data.id) {
    // Keep the email marked as sent when only the name changed.
    const updated = await db.query(
      `UPDATE reminders SET title = $2, start_date = $3::date, gym_time = $4::time, lead_minutes = $5, next_event_at = $6::timestamptz,
         notify_at = CASE WHEN sent_for = $6::timestamptz THEN NULL ELSE $7::timestamptz END,
         last_sent_at = CASE WHEN sent_for = $6::timestamptz THEN last_sent_at END
       WHERE user_id = $1 AND id = $8::uuid AND plan_day IS NULL RETURNING id`, [...values, data.id]);
    if (!updated.length) fail(404, 'That session no longer exists.');
    return;
  }
  const [{ count }] = await db.query('SELECT count(*)::int AS count FROM reminders WHERE user_id = $1 AND plan_day IS NULL AND notify_at IS NOT NULL', [user.id]);
  if (count >= MAX_SESSIONS) fail(400, `You can have up to ${MAX_SESSIONS} upcoming one-time sessions.`);
  await db.query(
    `INSERT INTO reminders (user_id, title, start_date, gym_time, lead_minutes, next_event_at, notify_at)
     VALUES ($1, $2, $3::date, $4::time, $5, $6::timestamptz, $7::timestamptz)`, values);
}

export async function deleteSession(db, user, id) {
  await db.query('DELETE FROM reminders WHERE id = $1::uuid AND user_id = $2 AND plan_day IS NULL', [id, user.id]);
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
     RETURNING r.id, r.plan_day AS day, r.title, to_char(r.gym_time, 'HH24:MI') AS time, r.lead_minutes, r.next_event_at,
               u.username, u.email, u.break_from::text AS "breakFrom", u.break_until::text AS "breakUntil"`, [now.toISOString()]);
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
    const next = row.day === null ? null : nextWeekly(row, new Date(Math.max(event.getTime(), now.getTime())));
    // If the user edited this session while its email was being sent, keep their new schedule.
    await db.query(
      `UPDATE reminders SET locked_until = NULL,
         sent_for = CASE WHEN $5::timestamptz IS NULL THEN sent_for ELSE $2::timestamptz END,
         last_sent_at = COALESCE($5::timestamptz, last_sent_at),
         next_event_at = CASE WHEN next_event_at = $2::timestamptz THEN COALESCE($3::timestamptz, next_event_at) ELSE next_event_at END,
         notify_at = CASE WHEN next_event_at = $2::timestamptz AND NOT rest THEN $4::timestamptz ELSE notify_at END
       WHERE id = $1`,
      [row.id, event.toISOString(), next?.toISOString() ?? null, next ? notifyAt(next, row.lead_minutes) : null, stale ? null : now.toISOString()]);
    result[stale ? 'skipped' : 'sent']++;
  }
  return result;
}

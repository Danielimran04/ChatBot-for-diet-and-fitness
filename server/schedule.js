// Malaysia has no daylight saving, so a fixed +08:00 offset is exact.
const OFFSET = 8 * 3600_000;
const DAY = 24 * 3600_000;

const localDate = instant => new Date(instant.getTime() + OFFSET).toISOString().slice(0, 10);
const weekday = instant => new Date(instant.getTime() + OFFSET).getUTCDay();

/** Parse Malaysia-time "YYYY-MM-DD" + "HH:MM"; null when it is not a real date or time. */
export function eventAt(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const instant = new Date(`${date}T${time}:00+08:00`);
  // JavaScript rolls 2026-02-31 over to March instead of rejecting it.
  return !Number.isNaN(instant.getTime()) && localDate(instant) === date ? instant : null;
}

/** First gym session strictly after `after`, or null when a one-off has passed. */
export function nextEvent({ date, time, days }, after) {
  const first = eventAt(date, time);
  if (!days.length) return first > after ? first : null;
  const start = Math.max(first.getTime(), eventAt(localDate(after), time).getTime());
  for (let i = 0; i <= 7; i++) {
    const candidate = new Date(start + i * DAY);
    if (candidate > after && days.includes(weekday(candidate))) return candidate;
  }
  return null;
}

// Malaysia has no daylight saving, so a fixed +08:00 offset is exact.
const OFFSET = 8 * 3600_000;
const DAY = 24 * 3600_000;

/** Malaysia calendar date of an instant, as "YYYY-MM-DD". */
export const localDate = instant => new Date(instant.getTime() + OFFSET).toISOString().slice(0, 10);
const weekday = instant => new Date(instant.getTime() + OFFSET).getUTCDay();

/** Parse Malaysia-time "YYYY-MM-DD" + "HH:MM"; null when it is not a real date or time. */
export function eventAt(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const instant = new Date(`${date}T${time}:00+08:00`);
  // JavaScript rolls 2026-02-31 over to March instead of rejecting it.
  return !Number.isNaN(instant.getTime()) && localDate(instant) === date ? instant : null;
}

function nextOnDay(day, time, after) {
  const today = eventAt(localDate(after), time).getTime();
  for (let i = 0; i <= 7; i++) {
    const candidate = new Date(today + i * DAY);
    if (candidate > after && weekday(candidate) === day) return candidate;
  }
}

/**
 * First weekly session strictly after `after`. Sessions from breakFrom up to, but not
 * including, breakUntil are skipped: breakUntil is the first day back.
 */
export function nextWeekly({ day, time, breakFrom, breakUntil }, after) {
  const next = nextOnDay(day, time, after);
  const onBreak = breakFrom && breakUntil && localDate(next) >= breakFrom && localDate(next) < breakUntil;
  return onBreak ? nextOnDay(day, time, new Date(eventAt(breakUntil, '00:00').getTime() - 1)) : next;
}

// Reminders use Malaysia time everywhere (the server does too).
const inMalaysia = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kuala_Lumpur', weekday: 'short', day: 'numeric', month: 'short', ...options });

const dateTimeFormat = inMalaysia({ hour: 'numeric', minute: '2-digit', hour12: true });
const dateFormat = inMalaysia({});
// en-CA prints YYYY-MM-DD, which is what <input type="date"> needs.
const isoFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' });

export const dateTime = (instant: Date | string) => dateTimeFormat.format(new Date(instant));
export const isoDate = (instant: Date) => isoFormat.format(instant);
export const showDate = (iso: string) => dateFormat.format(new Date(`${iso}T12:00:00+08:00`));

import nodemailer from 'nodemailer';

const escape = text => text.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const page = (heading, body) => `<div style="background:#191d1b;padding:32px 16px;font-family:Arial,sans-serif"><div style="max-width:460px;margin:auto;background:#252b27;border-radius:14px;padding:28px;color:#f0f3ec;line-height:1.6"><p style="margin:0 0 18px;font-weight:bold;color:#c6f176">GoFit · Gym Bro</p><h1 style="margin:0 0 14px;font-size:22px">${heading}</h1>${body}</div></div>`;

export function codeEmail(to, code) {
  return {
    to,
    subject: `${code} ialah kod pengesahan GoFit kau`,
    text: `Kod pengesahan GoFit: ${code}\n\nKod ini tamat dalam 15 minit. Kalau bukan kau yang minta, abaikan emel ini.`,
    html: page('Sahkan emel kau', `<p style="font-size:32px;letter-spacing:8px;font-weight:bold;margin:0 0 14px">${code}</p><p style="margin:0;color:#a8b4a9">Kod ini tamat dalam 15 minit. Kalau bukan kau yang minta, abaikan emel ini.</p>`)
  };
}

const malaysiaTime = new Intl.DateTimeFormat('ms-MY', { timeZone: 'Asia/Kuala_Lumpur', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true });

export function reminderEmail({ email, username, title, eventAt }) {
  const when = malaysiaTime.format(eventAt);
  return {
    to: email,
    subject: `Gym time: ${title} — ${when}`,
    text: `Bro ${username}, jangan lupa!\n\n${title}\n${when}\n\nSiapkan beg, botol air dan tuala. Jumpa kat gym!\n\nNak berhenti terima emel ini? Padam reminder dalam GoFit.`,
    html: page(`Bro ${escape(username)}, jangan lupa!`, `<p style="margin:0 0 4px;font-size:18px;font-weight:bold">${escape(title)}</p><p style="margin:0 0 18px;color:#c6f176">${escape(when)}</p><p style="margin:0 0 18px">Siapkan beg, botol air dan tuala. Jumpa kat gym!</p><p style="margin:0;font-size:12px;color:#a8b4a9">Nak berhenti terima emel ini? Padam reminder dalam GoFit.</p>`)
  };
}

/** Send through the GoFit Gmail account. Needs a Google App Password, not the normal password. */
export function gmailSender(env) {
  let transport;
  return async message => {
    if (!env.GMAIL_USER || !env.GMAIL_APP_PASSWORD) throw Object.assign(new Error('Emel belum dikonfigurasi.'), { status: 503 });
    transport ??= nodemailer.createTransport({
      service: 'gmail',
      connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
      // Google shows the App Password in four groups; the spaces are not part of it.
      auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD.replace(/\s/g, '') }
    });
    await transport.sendMail({ from: { name: 'GoFit Gym Bro', address: env.GMAIL_USER }, ...message });
  };
}

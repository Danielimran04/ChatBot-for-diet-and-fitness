import nodemailer from 'nodemailer';

const escape = text => text.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const page = (heading, body) => `<div style="background:#000;padding:32px 16px;font-family:Arial,sans-serif"><div style="max-width:460px;margin:auto;background:#191919;border:1px solid #888;border-radius:20px;padding:28px;color:#fff;line-height:1.6"><p style="margin:0 0 18px;font-weight:bold;color:#fff">GoFit · Gym Bro</p><h1 style="margin:0 0 14px;font-size:22px">${heading}</h1>${body}</div></div>`;

export function codeEmail(to, code) {
  return {
    to,
    subject: `${code} is your GoFit verification code`,
    text: `Your GoFit verification code: ${code}\n\nThis code expires in 15 minutes. If you didn't ask for it, ignore this email.`,
    html: page('Verify your email', `<p style="font-size:32px;letter-spacing:8px;font-weight:bold;margin:0 0 14px">${code}</p><p style="margin:0;color:#bbb">This code expires in 15 minutes. If you didn't ask for it, ignore this email.</p>`)
  };
}

const malaysiaTime = new Intl.DateTimeFormat('en-MY', { timeZone: 'Asia/Kuala_Lumpur', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true });

export function reminderEmail({ email, username, title, eventAt }) {
  const when = malaysiaTime.format(eventAt);
  return {
    to: email,
    subject: `Gym time: ${title} — ${when}`,
    text: `Bro ${username}, don't forget!\n\n${title}\n${when}\n\nPack your bag, water bottle and towel. See you at the gym!\n\nWant to stop these emails? Delete the reminder in GoFit.`,
    html: page(`Bro ${escape(username)}, don't forget!`, `<p style="margin:0 0 4px;font-size:18px;font-weight:bold">${escape(title)}</p><p style="margin:0 0 18px;color:#fff">${escape(when)}</p><p style="margin:0 0 18px">Pack your bag, water bottle and towel. See you at the gym!</p><p style="margin:0;font-size:12px;color:#bbb">Want to stop these emails? Delete the reminder in GoFit.</p>`)
  };
}

/** Send through the GoFit Gmail account. Needs a Google App Password, not the normal password. */
export function gmailSender(env) {
  let transport;
  return async message => {
    if (!env.GMAIL_USER || !env.GMAIL_APP_PASSWORD) throw Object.assign(new Error('Email is not configured yet.'), { status: 503 });
    transport ??= nodemailer.createTransport({
      service: 'gmail',
      connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
      // Google shows the App Password in four groups; the spaces are not part of it.
      auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD.replace(/\s/g, '') }
    });
    await transport.sendMail({ from: { name: 'GoFit Gym Bro', address: env.GMAIL_USER }, ...message });
  };
}

// Uses api() from chat.js.
const el = id => document.getElementById(id);
const dialog = el('reminder-dialog');
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const malaysia = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kuala_Lumpur', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });

for (const day of [1, 2, 3, 4, 5, 6, 0]) {
    const label = document.createElement('label');
    const box = document.createElement('input'); box.type = 'checkbox'; box.value = day;
    const name = document.createElement('span'); name.textContent = DAYS[day];
    label.append(box, name); el('day-picker').append(label);
}
function notify(message, isError = false) {
    const notice = el('reminder-notice');
    notice.textContent = message; notice.hidden = !message; notice.classList.toggle('is-error', isError);
    if (message) notice.scrollIntoView({ block: 'nearest' });
}
// Disable the pressed button while its request runs, and show any failure in the dialog.
async function run(button, task) {
    button.disabled = true; notify('');
    try { await task(); } catch (error) { notify(error.name === 'TimeoutError' ? 'Server lambat sangat. Cuba lagi.' : error.message, true); }
    finally { button.disabled = false; }
}
function describe(reminder) {
    if (!reminder.active) return reminder.last_sent_at ? 'Done, email sent' : 'Done';
    const repeat = !reminder.days.length ? 'One time' : reminder.days.length === 7 ? 'Every day' : `Every ${reminder.days.map(d => DAYS[d]).join(', ')}`;
    const lead = reminder.lead_minutes < 60 ? `${reminder.lead_minutes} min` : `${reminder.lead_minutes / 60} h`;
    return `${repeat} · email ${lead} before`;
}
function showEmailStep(email) {
    el('reminder-email').value = email; el('email-code').value = '';
    el('code-form').hidden = true; el('email-section').hidden = false; el('reminder-section').hidden = true;
}
async function refresh() {
    const { email, email_verified, reminders } = await api('/api/reminders');
    if (!email_verified) return showEmailStep(email);
    el('email-section').hidden = true; el('reminder-section').hidden = false; el('verified-email').textContent = email;
    el('reminder-list').replaceChildren(...reminders.map(reminder => {
        const item = document.createElement('li'); item.classList.toggle('is-done', !reminder.active);
        const info = document.createElement('div');
        const title = document.createElement('strong'); title.textContent = reminder.title;
        const when = document.createElement('span'); when.textContent = malaysia.format(new Date(reminder.next_event_at));
        const detail = document.createElement('small'); detail.textContent = describe(reminder);
        info.append(title, when, document.createElement('br'), detail);
        const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'link-btn'; remove.textContent = 'Delete'; remove.setAttribute('aria-label', `Delete ${reminder.title}`);
        remove.addEventListener('click', () => run(remove, async () => { await api('/api/reminders/delete', { id: reminder.id }); await refresh(); }));
        item.append(info, remove); return item;
    }));
}
el('reminder-open').addEventListener('click', event => {
    // en-CA formats as YYYY-MM-DD, which is what date inputs need.
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(new Date());
    el('reminder-date').min = today; el('reminder-date').value ||= today;
    dialog.showModal(); run(event.currentTarget, refresh);
});
el('reminder-close').addEventListener('click', () => dialog.close());
el('change-email').addEventListener('click', () => { notify(''); showEmailStep(el('verified-email').textContent); el('reminder-email').focus(); });
el('email-form').addEventListener('submit', event => {
    event.preventDefault();
    run(event.submitter, async () => {
        const email = el('reminder-email').value.trim();
        await api('/api/email/code', { email });
        el('code-form').hidden = false; el('email-code').focus(); notify(`Code sent to ${email}. Check Spam too.`);
    });
});
el('code-form').addEventListener('submit', event => {
    event.preventDefault();
    run(event.submitter, async () => { await api('/api/email/verify', { code: el('email-code').value.trim() }); await refresh(); notify('Email verified.'); });
});
el('reminder-form').addEventListener('submit', event => {
    event.preventDefault();
    run(event.submitter, async () => {
        const days = [...document.querySelectorAll('#day-picker input:checked')].map(box => Number(box.value));
        await api('/api/reminders', { title: el('reminder-title').value, date: el('reminder-date').value, time: el('reminder-time').value, days, lead_minutes: Number(el('reminder-lead').value) });
        await refresh(); notify('Reminder set. See you at the gym!');
    });
});

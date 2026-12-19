// Uses api() from chat.js.
const el = id => document.getElementById(id);
const dialog = el('reminder-dialog');
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// Shown until the user saves their own plan. Days not listed start as rest days.
const EXAMPLE = { 1: 'Push day', 3: 'Pull day', 5: 'Leg day' };
const inMalaysia = options => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kuala_Lumpur', weekday: 'short', day: 'numeric', month: 'short', ...options });
const dateTime = inMalaysia({ hour: 'numeric', minute: '2-digit', hour12: true });
const dateOnly = inMalaysia({});
// en-CA formats as YYYY-MM-DD, which is what date inputs need.
const isoDate = instant => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(instant);
const showDate = iso => dateOnly.format(new Date(`${iso}T12:00:00+08:00`));
let editingId = null;

function make(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props); node.append(...children); return node;
}
function notify(message, isError = false) {
    const notice = el('reminder-notice');
    notice.textContent = message; notice.hidden = !message; notice.classList.toggle('is-error', isError);
    if (message) notice.scrollIntoView({ block: 'nearest' });
}
// Disable the pressed button while its request runs, and show any failure in the dialog.
async function run(button, task) {
    button.disabled = true; notify('');
    try { await task(); } catch (error) { notify(error.name === 'TimeoutError' ? 'The server took too long. Please try again.' : error.message, true); }
    finally { button.disabled = false; }
}

// One row per weekday, Monday first.
const planRows = [1, 2, 3, 4, 5, 6, 0].map(day => {
    const name = DAYS[day];
    const gym = make('input', { type: 'checkbox' }); gym.setAttribute('aria-label', `Gym on ${name}`);
    const state = make('span', { className: 'switch-label' }); state.setAttribute('aria-hidden', 'true');
    const title = make('input', { type: 'text', maxLength: 60, placeholder: 'Session name' }); title.setAttribute('aria-label', `${name} session`);
    const time = make('input', { type: 'time' }); time.setAttribute('aria-label', `${name} time`);
    const row = make('div', { className: 'plan-row' }, make('strong', { textContent: name }),
        make('label', { className: 'switch' }, gym, make('span', { className: 'switch-track' }), state),
        make('div', { className: 'plan-fields' }, title, time), make('span', { className: 'plan-rest', textContent: 'Rest and recover' }));
    const sync = () => {
        state.textContent = gym.checked ? 'Gym' : 'Rest'; row.classList.toggle('is-rest', !gym.checked);
        title.required = time.required = gym.checked;
    };
    gym.addEventListener('change', () => { sync(); if (gym.checked && !title.value) title.focus(); });
    el('plan-rows').append(row);
    return {
        day,
        set(value) { gym.checked = !value.rest; title.value = value.title; time.value = value.time; sync(); },
        get() { return { day, title: title.value, time: time.value || '18:00', rest: !gym.checked }; }
    };
});

function showEmailStep(email) {
    el('reminder-email').value = email; el('email-code').value = '';
    el('code-form').hidden = true; el('email-section').hidden = false; el('reminder-section').hidden = true;
}
function showBreak(from, until) {
    el('break-on').checked = Boolean(until); el('break-fields').hidden = !until;
    el('break-from').value = from || isoDate(new Date()); el('break-until').value = until || '';
    el('break-from').required = el('break-until').required = Boolean(until);
}
function planStatus(plan, sessions) {
    if (!plan) return 'This is an example. Change it to fit your week, then press Save plan.';
    const upcoming = [...plan.days, ...sessions.filter(session => session.active)].filter(item => item.next_event_at)
        .sort((a, b) => new Date(a.next_event_at) - new Date(b.next_event_at))[0];
    const next = upcoming ? `Next: ${upcoming.title}, ${dateTime.format(new Date(upcoming.next_event_at))}.` : 'Every day is a rest day, so no emails will be sent.';
    return plan.break_until ? `Break from ${showDate(plan.break_from)}, back on ${showDate(plan.break_until)}. ${next}` : next;
}
function resetSessionForm() {
    editingId = null; el('session-form').reset();
    el('session-date').value = isoDate(new Date()); el('session-time').value = '18:00';
    el('session-submit').textContent = 'Add session'; el('session-cancel').hidden = true;
}
function sessionItem(session) {
    const when = dateTime.format(new Date(session.next_event_at));
    const edit = make('button', { type: 'button', className: 'link-btn', textContent: 'Edit' }); edit.setAttribute('aria-label', `Edit ${session.title}`);
    edit.addEventListener('click', () => {
        editingId = session.id; el('session-title').value = session.title; el('session-date').value = session.date; el('session-time').value = session.time;
        el('session-lead').value = session.lead_minutes; el('session-submit').textContent = 'Save changes'; el('session-cancel').hidden = false; el('session-title').focus();
    });
    const remove = make('button', { type: 'button', className: 'link-btn', textContent: 'Delete' }); remove.setAttribute('aria-label', `Delete ${session.title}`);
    remove.addEventListener('click', () => run(remove, async () => {
        await api('/api/reminders/delete', { id: session.id }); if (editingId === session.id) resetSessionForm(); await refresh();
    }));
    const note = session.active ? '' : session.sent ? ' · email sent' : ' · finished';
    return make('li', { className: session.active ? '' : 'is-done' }, make('div', {}, make('strong', { textContent: session.title }), make('span', { textContent: when + note })), make('div', { className: 'item-actions' }, edit, remove));
}
async function refresh() {
    const { email, email_verified, plan, sessions } = await api('/api/reminders');
    if (!email_verified) return showEmailStep(email);
    el('email-section').hidden = true; el('reminder-section').hidden = false; el('verified-email').textContent = email;
    const saved = new Map(plan?.days.map(item => [item.day, item]));
    for (const row of planRows) row.set(saved.get(row.day) || { title: EXAMPLE[row.day] || '', time: '18:00', rest: plan ? true : !EXAMPLE[row.day] });
    el('plan-lead').value = plan?.lead_minutes || 60;
    showBreak(plan?.break_from, plan?.break_until);
    el('plan-status').textContent = planStatus(plan, sessions);
    el('session-list').replaceChildren(...sessions.map(sessionItem));
    el('session-count').textContent = sessions.length ? ` (${sessions.length})` : '';
}

el('reminder-open').addEventListener('click', event => {
    const today = isoDate(new Date());
    for (const id of ['break-from', 'break-until', 'session-date']) el(id).min = today;
    resetSessionForm(); dialog.showModal(); run(event.currentTarget, refresh);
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
el('break-on').addEventListener('change', event => {
    const on = event.target.checked; el('break-fields').hidden = !on;
    el('break-from').required = el('break-until').required = on;
});
el('plan-form').addEventListener('submit', event => {
    event.preventDefault();
    run(event.submitter, async () => {
        const onBreak = el('break-on').checked;
        await api('/api/reminders/plan', {
            days: planRows.map(row => row.get()), lead_minutes: Number(el('plan-lead').value),
            break_from: onBreak ? el('break-from').value : null, break_until: onBreak ? el('break-until').value : null
        });
        await refresh(); notify(onBreak ? 'Plan saved. Enjoy your break!' : 'Plan saved. See you at the gym!');
    });
});
el('session-cancel').addEventListener('click', resetSessionForm);
el('session-form').addEventListener('submit', event => {
    event.preventDefault();
    run(event.submitter, async () => {
        const edited = Boolean(editingId);
        await api('/api/reminders/session', {
            ...(edited ? { id: editingId } : {}), title: el('session-title').value, date: el('session-date').value,
            time: el('session-time').value, lead_minutes: Number(el('session-lead').value)
        });
        resetSessionForm(); await refresh(); notify(edited ? 'Session updated.' : 'Session added.');
    });
});

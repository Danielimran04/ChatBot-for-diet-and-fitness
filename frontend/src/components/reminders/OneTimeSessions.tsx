import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../../lib/api';
import { dateTime, isoDate } from '../../lib/time';
import { LEAD_OPTIONS, type Session, type Tools } from './types';

type Props = { sessions: Session[]; tools: Tools; /** changes each time the dialog opens, to clear the form */ resetSignal: number };

/** Sessions for one date only: a list (edit / delete) and a form to add or change one. */
export function OneTimeSessions({ sessions, tools, resetSignal }: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => isoDate(new Date()));
  const [time, setTime] = useState('18:00');
  const [lead, setLead] = useState(60);
  const today = isoDate(new Date());

  const reset = () => { setEditing(null); setTitle(''); setDate(isoDate(new Date())); setTime('18:00'); setLead(60); };
  useEffect(reset, [resetSignal]);

  const save = (event: FormEvent) => {
    event.preventDefault();
    tools.run(async () => {
      const edited = Boolean(editing);
      await api('/api/reminders/session', { ...(edited ? { id: editing } : {}), title, date, time, lead_minutes: lead });
      reset();
      await tools.refresh();
      tools.notify(edited ? 'Session updated.' : 'Session added.');
    });
  };
  const edit = (s: Session) => { setEditing(s.id); setTitle(s.title); setDate(s.date); setTime(s.time); setLead(s.lead_minutes); document.getElementById('session-title')?.focus(); };
  const remove = (s: Session) => tools.run(async () => {
    await api('/api/reminders/delete', { id: s.id });
    if (editing === s.id) reset();
    await tools.refresh();
  });

  return (
    <details className="one-time">
      <summary>One-time sessions<span id="session-count">{sessions.length ? ` (${sessions.length})` : ''}</span></summary>
      <ul id="session-list" className="reminder-list" aria-label="One-time sessions">
        {sessions.map(s => (
          <li key={s.id} className={s.active ? '' : 'is-done'}>
            <div><strong>{s.title}</strong><span>{dateTime(s.next_event_at) + (s.active ? '' : s.sent ? ' · email sent' : ' · finished')}</span></div>
            <div className="item-actions">
              <button type="button" className="btn btn-quiet" aria-label={`Edit ${s.title}`} onClick={() => edit(s)}>Edit</button>
              <button type="button" className="btn btn-quiet" aria-label={`Delete ${s.title}`} disabled={tools.busy} onClick={() => remove(s)}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
      <form id="session-form" onSubmit={save}>
        <label htmlFor="session-title">Session</label>
        <input type="text" id="session-title" maxLength={60} placeholder="Session name" required value={title} onChange={e => setTitle(e.target.value)} />
        <div className="field-grid">
          <div><label htmlFor="session-date">Date</label><input type="date" id="session-date" min={today} required value={date} onChange={e => setDate(e.target.value)} /></div>
          <div><label htmlFor="session-time">Time</label><input type="time" id="session-time" required value={time} onChange={e => setTime(e.target.value)} /></div>
        </div>
        <label htmlFor="session-lead">Email me</label>
        <select id="session-lead" value={lead} onChange={e => setLead(Number(e.target.value))}>
          {LEAD_OPTIONS.map(([minutes, label]) => <option key={minutes} value={minutes}>{label}</option>)}
        </select>
        <div className="field-row">
          <button type="submit" id="session-submit" className="btn btn-accent" disabled={tools.busy}>{editing ? 'Save changes' : 'Add session'}</button>
          {editing && <button type="button" id="session-cancel" className="btn btn-ghost" onClick={reset}>Cancel</button>}
        </div>
      </form>
    </details>
  );
}

import { useState, type FormEvent } from 'react';
import { api } from '../../lib/api';
import { dateTime, isoDate, showDate } from '../../lib/time';
import { LEAD_OPTIONS, type Plan, type Session, type Tools } from './types';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ORDER = [1, 2, 3, 4, 5, 6, 0]; // Monday first
// Shown until the user saves their own plan. Days not listed start as rest days.
const EXAMPLE: Record<number, string> = { 1: 'Push day', 3: 'Pull day', 5: 'Leg day' };

type Row = { day: number; gym: boolean; title: string; time: string };

function planStatus(plan: Plan | null, sessions: Session[]) {
  if (!plan) return 'This is an example. Change it to fit your week, then press Save plan.';
  const upcoming = [...plan.days, ...sessions.filter(s => s.active)]
    .filter(item => item.next_event_at)
    .sort((a, b) => +new Date(a.next_event_at!) - +new Date(b.next_event_at!))[0];
  const next = upcoming ? `Next: ${upcoming.title}, ${dateTime(upcoming.next_event_at!)}.` : 'Every day is a rest day, so no emails will be sent.';
  return plan.break_until ? `Break from ${showDate(plan.break_from!)}, back on ${showDate(plan.break_until)}. ${next}` : `${next}`;
}

/** The seven-day plan: a Gym/Rest switch, a session name and a time for each day, plus an optional break. */
export function WeeklyPlan({ plan, sessions, tools, onCancel }: { plan: Plan | null; sessions: Session[]; tools: Tools; onCancel: () => void }) {
  const saved = new Map(plan?.days.map(d => [d.day, d]));
  const [rows, setRows] = useState<Row[]>(() => ORDER.map(day => {
    const item = saved.get(day);
    const value = item || { title: EXAMPLE[day] || '', time: '18:00', rest: plan ? true : !EXAMPLE[day] };
    return { day, gym: !value.rest, title: value.title, time: value.time };
  }));
  const [lead, setLead] = useState(plan?.lead_minutes || 60);
  const [breakOn, setBreakOn] = useState(Boolean(plan?.break_until));
  const [from, setFrom] = useState(plan?.break_from || isoDate(new Date()));
  const [until, setUntil] = useState(plan?.break_until || '');
  const [confirmOff, setConfirmOff] = useState(false);
  const today = isoDate(new Date());
  // there is something to turn off only once a plan has been saved with at least one gym day
  const canTurnOff = Boolean(plan?.days.some(d => !d.rest));

  const change = (day: number, patch: Partial<Row>) => setRows(list => list.map(r => (r.day === day ? { ...r, ...patch } : r)));

  const save = (event: FormEvent) => {
    event.preventDefault();
    tools.run(async () => {
      await api('/api/reminders/plan', {
        days: rows.map(r => ({ day: r.day, title: r.title, time: r.time || '18:00', rest: !r.gym })),
        lead_minutes: lead,
        break_from: breakOn ? from : null,
        break_until: breakOn ? until : null
      });
      await tools.refresh();
      tools.notify(breakOn ? 'Plan saved. Enjoy your break!' : 'Plan saved. See you at the gym!');
    });
  };

  /** Cancels every weekly reminder: all days become Rest, so no email is sent. Names and times stay, to switch back on later. */
  const turnOff = () => tools.run(async () => {
    await api('/api/reminders/plan', {
      days: rows.map(r => ({ day: r.day, title: r.title, time: r.time || '18:00', rest: true })),
      lead_minutes: lead, break_from: null, break_until: null
    });
    setConfirmOff(false);
    await tools.refresh();
    tools.notify('All weekly reminders are off. Your plan is kept, so you can switch any day back on.');
  });

  return (
    <form id="plan-form" onSubmit={save}>
      <h3>Weekly plan</h3>
      <p className="plan-status" id="plan-status">{planStatus(plan, sessions)}</p>
      <div className="plan-rows" id="plan-rows">
        {rows.map(r => {
          const name = DAYS[r.day];
          return (
            <div key={r.day} className={`plan-row${r.gym ? '' : ' is-rest'}`}>
              <strong>{name}</strong>
              <label className="switch">
                <input type="checkbox" aria-label={`Gym on ${name}`} checked={r.gym}
                  onChange={e => { change(r.day, { gym: e.target.checked }); }} />
                <span className="switch-track" />
                <span className="switch-label" aria-hidden="true">{r.gym ? 'Gym' : 'Rest'}</span>
              </label>
              <div className="plan-fields">
                <input type="text" maxLength={60} placeholder="Session name" aria-label={`${name} session`} required={r.gym} value={r.title} onChange={e => change(r.day, { title: e.target.value })} />
                <input type="time" aria-label={`${name} time`} required={r.gym} value={r.time} onChange={e => change(r.day, { time: e.target.value })} />
              </div>
              <span className="plan-rest">Rest and recover</span>
            </div>
          );
        })}
      </div>
      <label htmlFor="plan-lead">Email me</label>
      <select id="plan-lead" value={lead} onChange={e => setLead(Number(e.target.value))}>
        {LEAD_OPTIONS.map(([minutes, label]) => <option key={minutes} value={minutes}>{label}</option>)}
      </select>
      <label className="check-row"><input type="checkbox" id="break-on" checked={breakOn} onChange={e => setBreakOn(e.target.checked)} /> Take a break from the plan</label>
      {breakOn && (
        <div className="field-grid" id="break-fields">
          <div><label htmlFor="break-from">Rest from</label><input type="date" id="break-from" min={today} required value={from} onChange={e => setFrom(e.target.value)} /></div>
          <div><label htmlFor="break-until">Back to the gym on</label><input type="date" id="break-until" min={today} required value={until} onChange={e => setUntil(e.target.value)} /></div>
        </div>
      )}
      <div className="modal-actions">
        <button type="submit" className="btn btn-accent" disabled={tools.busy}>Save plan</button>
        <button type="button" id="plan-cancel" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
      {canTurnOff && !confirmOff && (
        <button type="button" id="turn-off-open" className="btn btn-quiet btn-danger-quiet" onClick={() => setConfirmOff(true)}>Turn off all weekly reminders</button>
      )}
      {confirmOff && (
        <div className="turn-off" role="group" aria-label="Turn off all weekly reminders">
          <p>Turn off all weekly reminder emails? Your plan stays saved, and you can switch days back on any time.</p>
          <div className="modal-actions" style={{ marginTop: 0 }}>
            <button type="button" id="turn-off-confirm" className="btn btn-accent" disabled={tools.busy} onClick={turnOff}>Yes, turn them off</button>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmOff(false)}>Keep them</button>
          </div>
        </div>
      )}
    </form>
  );
}

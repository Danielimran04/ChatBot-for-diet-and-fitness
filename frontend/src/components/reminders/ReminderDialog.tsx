import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, errorText } from '../../lib/api';
import { Icon } from '../Icon';
import { OneTimeSessions } from './OneTimeSessions';
import type { RemindersData, Tools } from './types';
import { WeeklyPlan } from './WeeklyPlan';
import './reminders.css';

/**
 * The "Gym reminders" window. Two steps:
 *  1. email: send a 6-digit code to your inbox and verify it (needed once, stops people using GoFit to spam others);
 *  2. plan: the weekly plan, an optional break, and one-time sessions.
 * It opens as a native <dialog>, so Escape, focus trapping and the dark backdrop come for free.
 */
export function ReminderDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<RemindersData | null>(null);
  const [version, setVersion] = useState(0); // new data → the plan form is rebuilt from it
  const [openCount, setOpenCount] = useState(0);
  const [step, setStep] = useState<'loading' | 'email' | 'plan'>('loading');
  const [notice, setNotice] = useState({ text: '', error: false });
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState('');

  const notify = useCallback((text: string, error = false) => {
    setNotice({ text, error });
    if (text) requestAnimationFrame(() => document.getElementById('reminder-notice')?.scrollIntoView({ block: 'nearest' }));
  }, []);

  const showEmailStep = (address: string) => { setEmail(address); setCode(''); setCodeSent(false); setStep('email'); };

  const refresh = useCallback(async () => {
    const next = await api<RemindersData>('/api/reminders');
    setData(next);
    setVersion(v => v + 1);
    if (next.email_verified) setStep('plan'); else showEmailStep(next.email);
  }, []);

  const run = useCallback(async (task: () => Promise<void>) => {
    setBusy(true);
    notify('');
    try { await task(); } catch (error) { notify(errorText(error), true); } finally { setBusy(false); }
  }, [notify]);

  const tools: Tools = { busy, notify, run, refresh };

  // open / close the native dialog when the parent asks; load fresh data every time it opens
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      setOpenCount(c => c + 1);
      el.showModal();
      run(refresh);
    } else if (!open && el.open) el.close();
  }, [open, run, refresh]);

  const sendCode = (event: FormEvent) => {
    event.preventDefault();
    run(async () => {
      const address = email.trim();
      await api('/api/email/code', { email: address });
      setCodeSent(true);
      notify(`Code sent to ${address}. Check Spam too.`);
      requestAnimationFrame(() => document.getElementById('email-code')?.focus());
    });
  };
  const verify = (event: FormEvent) => {
    event.preventDefault();
    run(async () => {
      await api('/api/email/verify', { code: code.trim() });
      await refresh();
      notify('Email verified.');
    });
  };

  return (
    <dialog ref={dialog} id="reminder-dialog" className="reminder-dialog" aria-labelledby="reminder-heading"
      onClose={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="dialog-body">
        <div className="dialog-head">
          <div>
            <h2 id="reminder-heading">Gym reminders</h2>
            <p>Plan each day of your week and get an email before every session. Malaysia time.</p>
          </div>
          <button type="button" id="reminder-close" className="iconbtn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        <p id="reminder-notice" className={`reminder-notice${notice.error ? ' is-error' : ''}`} role="status" hidden={!notice.text}>{notice.text}</p>

        <section id="email-section" hidden={step !== 'email'}>
          <form id="email-form" onSubmit={sendCode}>
            <label htmlFor="reminder-email">Send reminders to</label>
            <div className="field-row">
              <input type="email" id="reminder-email" maxLength={254} autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
              <button type="submit" className="btn btn-ghost" disabled={busy}>Send code</button>
            </div>
          </form>
          {codeSent && (
            <form id="code-form" onSubmit={verify}>
              <label htmlFor="email-code">6-digit code from your inbox</label>
              <div className="field-row">
                <input type="text" id="email-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" required value={code} onChange={e => setCode(e.target.value)} />
                <button type="submit" className="btn btn-accent" disabled={busy}>Verify</button>
              </div>
            </form>
          )}
        </section>

        <section id="reminder-section" hidden={step !== 'plan'}>
          {data && step === 'plan' && (
            <>
              <p className="email-line">Emails go to <strong id="verified-email">{data.email}</strong>{' '}
                <button type="button" id="change-email" className="btn btn-quiet" onClick={() => { notify(''); showEmailStep(data.email); requestAnimationFrame(() => document.getElementById('reminder-email')?.focus()); }}>Change</button>
              </p>
              <WeeklyPlan key={version} plan={data.plan} sessions={data.sessions} tools={tools} />
              <OneTimeSessions sessions={data.sessions} tools={tools} resetSignal={openCount} />
            </>
          )}
        </section>
      </div>
    </dialog>
  );
}

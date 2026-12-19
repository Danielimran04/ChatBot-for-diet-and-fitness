import { useState, type FormEvent } from 'react';
import { api, errorText } from '../../lib/api';
import { useTheme } from '../../lib/theme';
import { ModalDialog } from '../dialog/ModalDialog';
import { Icon } from '../Icon';
import './profile.css';

type Me = { username: string; email?: string; email_verified?: boolean; created_at?: string };
type Props = {
  open: boolean; onClose: () => void;
  /** How many conversations the user has (the chat page already knows). */
  conversations: number | null;
  onReminders: () => void; onLogout: () => void;
};

const memberSince = (iso?: string) => {
  const date = iso ? new Date(iso) : null;
  return date && !Number.isNaN(+date) ? date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : 'Unknown';
};

/** "Your profile": who you are, your email, light/dark theme, change password, and log out. */
export function ProfileDialog({ open, onClose, conversations, onReminders, onLogout }: Props) {
  const [me, setMe] = useState<Me | null>(null);
  const [notice, setNotice] = useState({ text: '', error: false });
  const [busy, setBusy] = useState(false);
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  const { theme, dark, toggle } = useTheme();

  const load = async () => {
    setNotice({ text: '', error: false });
    setPasswords({ current: '', next: '', confirm: '' });
    try { setMe(await api<Me>('/api/me')); } catch (error) { setNotice({ text: errorText(error), error: true }); }
  };

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    if (passwords.next !== passwords.confirm) return setNotice({ text: 'The new passwords do not match.', error: true });
    setBusy(true);
    setNotice({ text: '', error: false });
    try {
      await api('/api/password', { current_password: passwords.current, new_password: passwords.next, confirm_password: passwords.confirm });
      setPasswords({ current: '', next: '', confirm: '' });
      setNotice({ text: 'Password updated. Your other devices were logged out.', error: false });
    } catch (error) { setNotice({ text: errorText(error), error: true }); } finally { setBusy(false); }
  };

  const name = me?.username || 'Your account';
  return (
    <ModalDialog id="profile-dialog" titleId="profile-heading" title="Your profile" closeId="profile-close" className="profile-dialog" open={open} onClose={onClose} onOpen={load}>
      <p id="profile-notice" className={`modal-notice${notice.error ? ' is-error' : ''}`} role="status" hidden={!notice.text}>{notice.text}</p>

      <div className="profile-hero">
        <span className="profile-avatar" aria-hidden="true">{(name[0] || 'Y').toUpperCase()}</span>
        <div>
          <strong id="profile-name">{name}</strong>
          <span id="profile-email">{me?.email || 'No email yet'}</span>
          {me?.email && <em className="profile-badge" data-verified={Boolean(me.email_verified)}>{me.email_verified ? 'Email verified' : 'Email not verified'}</em>}
        </div>
      </div>

      <dl className="profile-facts">
        <div><dt>Member since</dt><dd id="profile-since">{memberSince(me?.created_at)}</dd></div>
        <div><dt>Conversations</dt><dd id="profile-chats">{conversations ?? '–'}</dd></div>
      </dl>

      <div className="profile-row">
        <div><strong>Appearance</strong><span>Light or dark, remembered on this device.</span></div>
        <div className="segmented" role="group" aria-label="Theme">
          <button type="button" aria-pressed={!dark} onClick={() => theme === 'dark' && toggle()}><Icon name="sun" size={15} /> Light</button>
          <button type="button" aria-pressed={dark} onClick={() => theme === 'light' && toggle()}><Icon name="moon" size={15} /> Dark</button>
        </div>
      </div>
      <div className="profile-row">
        <div><strong>Gym reminders</strong><span>{me?.email_verified ? 'Choose your weekly plan and when to be emailed.' : 'Verify your email to get reminders.'}</span></div>
        <button type="button" id="profile-reminders" className="btn btn-ghost" onClick={onReminders}><Icon name="bell" size={16} /> Manage</button>
      </div>

      <details className="fold">
        <summary>Change password</summary>
        <form id="password-form" onSubmit={changePassword}>
          <label htmlFor="current-password">Current password</label>
          <input type="password" id="current-password" autoComplete="current-password" maxLength={128} required value={passwords.current} onChange={e => setPasswords(p => ({ ...p, current: e.target.value }))} />
          <label htmlFor="new-password">New password (at least 8 characters)</label>
          <input type="password" id="new-password" autoComplete="new-password" minLength={8} maxLength={128} required value={passwords.next} onChange={e => setPasswords(p => ({ ...p, next: e.target.value }))} />
          <label htmlFor="confirm-new-password">Confirm new password</label>
          <input type="password" id="confirm-new-password" autoComplete="new-password" minLength={8} maxLength={128} required value={passwords.confirm} onChange={e => setPasswords(p => ({ ...p, confirm: e.target.value }))} />
          <div className="modal-actions"><button type="submit" className="btn btn-accent" disabled={busy}>Update password</button></div>
        </form>
      </details>

      <div className="modal-actions">
        <button type="button" id="profile-logout" className="btn btn-ghost" onClick={onLogout}><Icon name="logout" size={16} /> Log out</button>
        <button type="button" className="btn btn-quiet" onClick={onClose}>Close</button>
      </div>
    </ModalDialog>
  );
}

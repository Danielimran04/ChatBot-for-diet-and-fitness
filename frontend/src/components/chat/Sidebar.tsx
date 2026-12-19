import { Icon } from '../Icon';
import { ThemeToggle } from '../ThemeToggle';
import type { HistoryItem } from './useChat';

type Props = {
  open: boolean; busy: boolean; username: string; sessionId: string; history: HistoryItem[] | 'error' | null;
  onNewChat: () => void; onOpenChat: (id: string) => void; onReminders: () => void; onLogout: () => void;
};

/** Left column: new chat, gym reminders, past conversations, and the account row. On phones it slides in as a drawer. */
export function Sidebar({ open, busy, username, sessionId, history, onNewChat, onOpenChat, onReminders, onLogout }: Props) {
  return (
    <aside className={`sidebar${open ? ' is-open' : ''}`} id="sidebar" aria-label="Chat history">
      <a className="sidebar-brand" href="/"><img src="/images/logo.png" alt="GoFit" width="36" height="36" /><span>GoFit or GoHome</span></a>
      <button className="btn btn-accent new-chat-btn" type="button" onClick={onNewChat} disabled={busy}><Icon name="plus" size={16} /> New conversation</button>
      <button id="reminder-open" className="btn btn-ghost reminder-btn" type="button" aria-haspopup="dialog" onClick={onReminders}><Icon name="bell" size={16} /> Gym reminders</button>
      <p className="history-title">Your conversations</p>
      <div className="history-list" id="history-container">
        {history === 'error' && 'History unavailable. Refresh to try again.'}
        {Array.isArray(history) && history.length === 0 && <p className="history-empty">Your next chapter starts here.</p>}
        {Array.isArray(history) && history.map(chat => (
          <button key={chat.session_id} type="button" className="history-item" aria-current={chat.session_id === sessionId ? 'true' : undefined} onClick={() => onOpenChat(chat.session_id)}>{chat.title}</button>
        ))}
      </div>
      <div className="sidebar-note"><span className="status-dot" aria-hidden="true" /> Small steps. Stronger you.</div>
      <div className="user-profile">
        <div className="user-info"><span className="profile-icon" aria-hidden="true">{(username[0] || 'Y').toUpperCase()}</span><span id="display-username">{username}</span></div>
        <ThemeToggle />
        <button id="logout-btn" className="iconbtn logout-btn" type="button" aria-label="Log out" title="Log out" onClick={onLogout}><Icon name="logout" size={18} /></button>
      </div>
    </aside>
  );
}

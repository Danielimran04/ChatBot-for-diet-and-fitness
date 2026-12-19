import { useEffect, useRef, useState } from 'react';
import { Message } from '../components/chat/Message';
import { Composer } from '../components/chat/Composer';
import { Sidebar } from '../components/chat/Sidebar';
import { useChat } from '../components/chat/useChat';
import { Icon } from '../components/Icon';
import { ProfileDialog } from '../components/profile/ProfileDialog';
import { ReminderDialog } from '../components/reminders/ReminderDialog';
import { useMediaQuery } from '../lib/useMediaQuery';
import '../components/chat/chat.css';

const HIDDEN_KEY = 'gofit-sidebar-hidden';

export default function ChatPage() {
  const chat = useChat();
  const desktop = useMediaQuery('(min-width: 961px)');
  const [drawer, setDrawer] = useState(false); // phones and tablets: the slide-in sidebar
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(HIDDEN_KEY) === '1'; } catch { return false; } }); // laptops: sidebar folded away
  const [reminders, setReminders] = useState(false);
  const [profile, setProfile] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const follow = useRef(true); // keep the newest text in view, unless the reader scrolled up

  const toggleSidebar = () => {
    if (!desktop) return setDrawer(open => !open);
    setHidden(value => {
      try { localStorage.setItem(HIDDEN_KEY, value ? '0' : '1'); } catch { /* not remembered in private mode */ }
      return !value;
    });
  };
  const sidebarOpen = desktop ? !hidden : drawer;

  // keep the conversation scrolled to the bottom while the answer types itself out
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onScroll = () => { follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140; };
    const toBottom = () => { if (follow.current) el.scrollTo({ top: el.scrollHeight }); };
    el.addEventListener('scroll', onScroll, { passive: true });
    const watcher = new MutationObserver(toBottom);
    watcher.observe(el, { childList: true, subtree: true, characterData: true });
    return () => { el.removeEventListener('scroll', onScroll); watcher.disconnect(); };
  }, []);
  // Escape closes the phone drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const openReminders = () => { setProfile(false); setDrawer(false); setReminders(true); };

  return (
    <div className={`chat-app${desktop && hidden ? ' is-collapsed' : ''}`}>
      <Sidebar
        open={drawer} busy={chat.busy} username={chat.username} sessionId={chat.sessionId} history={chat.history}
        onNewChat={() => { follow.current = true; chat.startNewChat(); setDrawer(false); }}
        onOpenChat={async id => { follow.current = true; if (await chat.loadOldChat(id)) setDrawer(false); }}
        onReminders={openReminders}
        onProfile={() => { setDrawer(false); setProfile(true); }}
        onLogout={chat.logout}
        onCollapse={toggleSidebar}
      />
      <div className="sidebar-scrim" hidden={!drawer} onClick={() => setDrawer(false)} />
      <main className="chat-area">
        <header className="chat-header">
          <div className="header-left">
            <button id="history-toggle" className="iconbtn" type="button" aria-controls="sidebar" aria-expanded={sidebarOpen} aria-label={sidebarOpen ? 'Hide conversation history' : 'Show conversation history'} title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'} onClick={toggleSidebar}>
              <Icon name={!desktop && drawer ? 'x' : desktop ? 'sidebar' : 'menu'} size={20} />
            </button>
            <div><h1>Gym Bro <span>AI coach</span></h1><p>Your goals. Your pace. Your coach.</p></div>
          </div>
          <span className="header-tag">Let’s get stronger</span>
        </header>
        <div className="messages-container" id="chat-box" ref={box} role="log" aria-label="Conversation" aria-live="off" aria-relevant="additions" aria-busy={chat.busy}>
          {chat.messages.map(msg => <Message key={msg.id} msg={msg} />)}
        </div>
        <p className="sr-only" role="status">{chat.busy ? 'Gym Bro is replying' : ''}</p>
        <Composer busy={chat.busy} error={chat.error} onSend={text => { follow.current = true; return chat.send(text); }} onRetry={chat.retry} />
      </main>
      <ReminderDialog open={reminders} onClose={() => setReminders(false)} />
      <ProfileDialog
        open={profile} onClose={() => setProfile(false)} conversations={Array.isArray(chat.history) ? chat.history.length : null}
        onReminders={openReminders} onLogout={chat.logout}
      />
    </div>
  );
}

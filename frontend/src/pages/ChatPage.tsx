import { useEffect, useRef, useState } from 'react';
import { Message } from '../components/chat/Message';
import { Composer } from '../components/chat/Composer';
import { Sidebar } from '../components/chat/Sidebar';
import { useChat } from '../components/chat/useChat';
import { Icon } from '../components/Icon';
import { ReminderDialog } from '../components/reminders/ReminderDialog';
import '../components/chat/chat.css';

export default function ChatPage() {
  const chat = useChat();
  const [drawer, setDrawer] = useState(false);
  const [reminders, setReminders] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // keep the newest message in view
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [chat.messages]);
  // Escape closes the phone drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="chat-app">
      <Sidebar
        open={drawer} busy={chat.busy} username={chat.username} sessionId={chat.sessionId} history={chat.history}
        onNewChat={() => { chat.startNewChat(); setDrawer(false); }}
        onOpenChat={async id => { if (await chat.loadOldChat(id)) setDrawer(false); }}
        onReminders={() => { setDrawer(false); setReminders(true); }}
        onLogout={chat.logout}
      />
      <div className="sidebar-scrim" hidden={!drawer} onClick={() => setDrawer(false)} />
      <main className="chat-area">
        <header className="chat-header">
          <div className="header-left">
            <button id="history-toggle" className="iconbtn" type="button" aria-controls="sidebar" aria-expanded={drawer} aria-label="Toggle conversation history" onClick={() => setDrawer(open => !open)}>
              <Icon name={drawer ? 'x' : 'menu'} size={20} />
            </button>
            <div><h1>Gym Bro <span>AI coach</span></h1><p>Your goals. Your pace. Your coach.</p></div>
          </div>
          <span className="header-tag">Let’s get stronger</span>
        </header>
        <div className="messages-container" id="chat-box" ref={box} role="log" aria-label="Conversation" aria-live="polite" aria-relevant="additions" aria-busy={chat.busy}>
          {chat.messages.map(msg => <Message key={msg.id} msg={msg} />)}
        </div>
        <Composer busy={chat.busy} error={chat.error} onSend={text => chat.send(text)} onRetry={chat.retry} />
      </main>
      <ReminderDialog open={reminders} onClose={() => setReminders(false)} />
    </div>
  );
}

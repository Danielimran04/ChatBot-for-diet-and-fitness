import { useCallback, useEffect, useRef, useState } from 'react';
import { api, apiStream } from '../../lib/api';

// All the chat behaviour lives here (talking to the backend, keeping the messages, history, errors),
// so the visual components stay small. Ported 1:1 from the old chat.js.

/** `animate`: this is a fresh answer, so it is shown typing itself out (chats loaded from history are not). */
export type Msg = { id: number; sender: 'user' | 'bot'; text: string; loading?: boolean; animate?: boolean };
export type HistoryItem = { session_id: string; title: string };

const WELCOME = "What's up, bro? Ready to make progress?\n\nI can help with **workouts**, **nutrition** and **recovery**. Tell me your goal for today.";

function messageFor(error: unknown) {
  if (error instanceof Error && error.name === 'TimeoutError') return 'The reply took too long. Please try again.';
  return error instanceof Error ? error.message : 'Something went wrong.';
}

export function useChat() {
  const ids = useRef(1);
  const newMsg = (sender: Msg['sender'], text: string, loading = false): Msg => ({ id: ids.current++, sender, text, loading });
  const [messages, setMessages] = useState<Msg[]>(() => [newMsg('bot', WELCOME)]);
  const [busy, setBusyState] = useState(false);
  const [sessionId, setSessionState] = useState<string>(() => crypto.randomUUID());
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[] | 'error' | null>(null);
  const [username, setUsername] = useState('Your account');
  // refs hold the latest value for code that runs after an await, state is only for drawing
  const busyRef = useRef(false);
  const sessionRef = useRef(sessionId);
  const failed = useRef<string | null>(null);

  const setBusy = (value: boolean) => { busyRef.current = value; setBusyState(value); };
  const setSession = (value: string) => { sessionRef.current = value; setSessionState(value); };

  const loadHistory = useCallback(async () => {
    try {
      const { history: list } = await api<{ history: HistoryItem[] }>('/api/get_history', {});
      setHistory(list);
    } catch { setHistory('error'); }
  }, []);

  /** Send a message. With retry = true the last failed message is sent again without a second user bubble. */
  const send = useCallback(async (raw: string, retry = false) => {
    if (busyRef.current) return;
    const text = retry ? failed.current : raw.trim();
    if (!text) return;
    setError(null);
    const loading = newMsg('bot', '', true);
    setMessages(list => [...list, ...(retry ? [] : [newMsg('user', text)]), loading]);
    setBusy(true);
    try {
      // The answer arrives in pieces; the "thinking" bubble turns into the answer as soon as the first piece lands.
      const reply = await apiStream('/api/chat', { message: text, session_id: sessionRef.current, stream: true }, soFar => {
        if (soFar) setMessages(list => list.map(m => (m.id === loading.id ? { ...m, loading: false, animate: true, text: soFar } : m)));
      });
      if (!reply.trim()) throw new Error('Empty reply. Please send it again.');
      failed.current = null;
      await loadHistory();
    } catch (e) {
      setMessages(list => list.filter(m => m.id !== loading.id));
      failed.current = text;
      setError(messageFor(e));
    } finally { setBusy(false); }
  }, [loadHistory]);

  const startNewChat = useCallback(() => {
    if (busyRef.current) return;
    setSession(crypto.randomUUID());
    failed.current = null;
    setMessages([newMsg('bot', WELCOME)]);
    setError(null);
    loadHistory();
  }, [loadHistory]);

  /** Open an older chat. Resolves true when it loaded. */
  const loadOldChat = useCallback(async (id: string) => {
    if (busyRef.current) return false;
    setBusy(true);
    try {
      const data = await api<{ messages: { sender: string; text: string }[] }>('/api/load_chat', { session_id: id });
      setSession(id);
      failed.current = null;
      setError(null);
      setMessages(data.messages.map(m => newMsg(m.sender === 'user' ? 'user' : 'bot', m.text)));
      await loadHistory();
      return true;
    } catch (e) { setError(messageFor(e)); return false; } finally { setBusy(false); }
  }, [loadHistory]);

  /** "Try again": resend the failed message, or reload the chat if nothing was waiting to be sent. */
  const retry = useCallback(() => (failed.current ? send('', true) : loadOldChat(sessionRef.current)), [send, loadOldChat]);

  const logout = useCallback(async () => {
    try {
      await api('/api/logout', {});
      localStorage.removeItem('current_user');
      location.assign('/login');
    } catch (e) { setError(messageFor(e)); }
  }, []);

  // when the page opens: who is logged in, then their chat history
  useEffect(() => {
    api<{ username: string }>('/api/me').then(user => { setUsername(user.username); loadHistory(); }).catch(e => setError(messageFor(e)));
  }, [loadHistory]);

  return { messages, busy, sessionId, error, history, username, send, retry, startNewChat, loadOldChat, logout };
}


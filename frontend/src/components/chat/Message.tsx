import { useState } from 'react';
import { Reply } from '../../lib/markdown';
import { useTypewriter } from '../../lib/useTypewriter';
import { Icon } from '../Icon';
import type { Msg } from './useChat';

/** One chat bubble: yours, Gym Bro's, or the "thinking" placeholder. A fresh answer types itself out. */
export function Message({ msg }: { msg: Msg }) {
  const [copied, setCopied] = useState('Copy reply');
  const bot = msg.sender === 'bot';
  const { text, typing } = useTypewriter(msg.text, bot && !msg.loading && Boolean(msg.animate));

  const copy = async () => {
    try { await navigator.clipboard.writeText(msg.text); setCopied('Copied'); } catch { setCopied('Unable to copy'); }
    setTimeout(() => setCopied('Copy reply'), 1800);
  };

  return (
    <article className={`message ${msg.sender}${msg.loading ? ' loading' : ''}`}>
      <div className="avatar" aria-hidden="true">{bot ? 'G' : 'Y'}</div>
      <div className="message-body">
        <span className="message-label">{bot ? 'GYM BRO' : 'YOU'}</span>
        <div className={`text${typing ? ' typing' : ''}`}>
          {msg.loading ? <>Gym Bro is thinking<span className="typing-dots" aria-hidden="true">•••</span></> : bot ? <Reply text={text} /> : msg.text}
        </div>
        {bot && !msg.loading && !typing && (
          <button className="copy-reply" type="button" onClick={copy}><Icon name="copy" size={13} />{copied}</button>
        )}
      </div>
    </article>
  );
}

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Icon } from '../Icon';

const PROMPTS = [
  ['Build a workout plan', 'Can you suggest a beginner workout for 3 days a week?'],
  ['Eat better on a budget', 'Suggest high-protein Malaysian food on a budget.'],
  ['Recover smarter', 'How do I recover after leg day?']
];

type Props = { busy: boolean; error: string | null; onSend: (text: string) => Promise<void> | void; onRetry: () => void };

/** The bottom bar: suggested questions, the error banner with "Try again", and the message box. */
export function Composer({ busy, error, onSend, onRetry }: Props) {
  const [value, setValue] = useState('');
  const input = useRef<HTMLTextAreaElement>(null);

  // the box grows with the text, up to 160px
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [value]);

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    const text = value.trim();
    if (!text || busy) return;
    setValue('');
    await onSend(text);
    requestAnimationFrame(() => input.current?.focus());
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); submit(); }
  };

  return (
    <div className="input-area">
      <div className="prompt-suggestions" aria-label="Suggested questions">
        {PROMPTS.map(([label, prompt]) => (
          <button key={label} type="button" onClick={() => { if (!busy) { setValue(prompt); input.current?.focus(); } }}>{label} <span aria-hidden="true">↗</span></button>
        ))}
      </div>
      <div className="chat-error" id="chat-error" role="alert" hidden={!error}>
        <span id="error-text">{error}</span>
        <button type="button" id="retry-btn" onClick={onRetry}>Try again</button>
      </div>
      <form id="chat-form" className="input-wrapper" onSubmit={submit}>
        <label className="sr-only" htmlFor="user-input">Ask Gym Bro</label>
        <textarea id="user-input" ref={input} rows={1} maxLength={4000} placeholder="Ask Gym Bro anything…" autoComplete="off" disabled={busy} value={value} onChange={e => setValue(e.target.value)} onKeyDown={onKey} />
        <button type="submit" id="send-btn" aria-label="Send message" disabled={busy}><Icon name="send" size={20} /></button>
      </form>
      <p className="disclaimer">AI guidance can be inaccurate. Listen to your body. <span>Enter to send · Shift + Enter for a new line</span></p>
    </div>
  );
}

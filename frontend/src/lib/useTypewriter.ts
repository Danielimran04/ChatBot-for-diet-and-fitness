import { useEffect, useRef, useState } from 'react';

/**
 * Shows `target` a few characters at a time, like someone typing very fast, instead of all at once.
 * The more text is waiting, the faster it goes, so it never falls behind the AI. With `animate` false,
 * or when the visitor asked their device to reduce motion, the whole text is shown straight away.
 *
 * Returns what to show now, and `typing` (true while there is still text to reveal).
 */
export function useTypewriter(target: string, animate: boolean) {
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const instant = !animate || reduced;
  const [count, setCount] = useState(instant ? target.length : 0);
  const shown = useRef(count);

  useEffect(() => {
    if (instant) { shown.current = target.length; setCount(target.length); return; }
    let frame = 0;
    const tick = () => {
      const backlog = target.length - shown.current;
      if (backlog <= 0) return;
      let next = shown.current + Math.min(backlog, Math.max(2, Math.ceil(backlog / 30)));
      // never cut an emoji in half
      const last = target.charCodeAt(next - 1);
      if (next < target.length && last >= 0xd800 && last <= 0xdbff) next += 1;
      shown.current = next;
      setCount(next);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, instant]);

  const visible = Math.min(count, target.length);
  return { text: target.slice(0, visible), typing: !instant && visible < target.length };
}

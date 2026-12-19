import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Shot } from '../content';

/** Unsplash URLs get resized for the slot; any other URL is used as it is. */
function sized(src: string, w: number, h?: number) {
  if (!src.startsWith('https://images.unsplash.com/')) return src;
  return `${src.split('?')[0]}?auto=format&fit=crop&q=75&w=${w}${h ? `&h=${h}` : ''}`;
}
function srcSet(src: string, max: number) {
  if (!src.startsWith('https://images.unsplash.com/')) return '';
  return [480, 800, 1200, 1800, 2400].filter(w => w <= max).map(w => `${sized(src, w)} ${w}w`).join(', ');
}

type Props = { shot: Shot; w: number; h?: number; eager?: boolean; className?: string; style?: CSSProperties };

/** A photo that shows a tone colour while it loads, then fades in. */
export function Pic({ shot, w, h, eager, className, style }: Props) {
  const [state, setState] = useState('loading');
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth) setState('ok');
  }, [shot.src]);
  const set = h ? undefined : srcSet(shot.src, w * 2) || undefined;
  return (
    <div className={`fpt-pic ${className || ''}`} data-state={state} style={{ ['--tone' as string]: shot.tone || '#cbc6b9', ...style }}>
      <img
        ref={ref}
        src={sized(shot.src, w, h)}
        srcSet={set}
        sizes={set ? `${w}px` : undefined}
        alt={shot.alt || ''}
        aria-hidden={shot.alt ? undefined : true}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        onLoad={() => setState('ok')}
        onError={() => setState('failed')}
        style={{ maxWidth: 'none', objectPosition: shot.focus }}
      />
    </div>
  );
}

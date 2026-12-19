import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Dish } from '../content';
import { cardPose, mod, wrapOffset } from '../logic';
import { gsap, prefersReduced, ScrollTrigger } from './gsap';
import { Icon } from '../../Icon';
import { Pic } from './Pic';

type Drag = { x: number; pos: number; moved: boolean; t: number; vx: number };

/**
 * The coverflow of meal photos. Drag or swipe it, click a side card, use the arrows or the
 * left/right keys, or let it play by itself (it pauses on hover, on focus and when off screen).
 */
export function Showcase({ dishes }: { dishes: Dish[] }) {
  const n = dishes.length;
  const [idx, setIdx] = useState(0);
  const [hold, setHold] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [onScreen, setOnScreen] = useState(false);
  const [reduced, setReduced] = useState(false);
  const flowRef = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const st = useRef({ pos: 0, spread: 1, unit: 200, tween: null as gsap.core.Tween | null, drag: null as Drag | null, dragged: 0 });

  const layout = useCallback(() => {
    const s = st.current;
    cards.current.forEach((el, i) => {
      if (!el) return;
      const d = wrapOffset(i, s.pos, n);
      const p = cardPose(d, s.unit, s.spread);
      gsap.set(el, { x: p.x, y: p.y, scale: p.scale, opacity: p.opacity, zIndex: p.zIndex });
      el.style.setProperty('--fpt-fade', String(Math.min(0.55, Math.max(0, Math.abs(d) - 1) * 0.22)));
      el.dataset.center = String(Math.abs(d) < 0.5);
    });
  }, [n]);

  const goTo = useCallback((target: number) => {
    const s = st.current;
    if (s.tween) s.tween.kill();
    setIdx(mod(Math.round(target), n));
    s.tween = gsap.to(s, {
      pos: target, duration: prefersReduced() ? 0 : 0.9, ease: 'expo.out', onUpdate: layout,
      onComplete: () => { s.pos = mod(s.pos, n); layout(); }
    });
  }, [layout, n]);

  const step = (dir: number) => goTo(Math.round(st.current.pos) + dir);

  useEffect(() => {
    const el = flowRef.current;
    if (!el) return;
    const measure = () => {
      const cw = Math.round(Math.min(200, Math.max(128, el.clientWidth / 6.2)));
      el.style.setProperty('--fpt-cw', cw + 'px');
      st.current.unit = cw * 1.08;
      layout();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    setReduced(prefersReduced());
    // the cards fan out from the middle the first time it comes into view
    let trigger: ScrollTrigger | null = null;
    if (!prefersReduced()) {
      st.current.spread = 0.08;
      layout();
      trigger = ScrollTrigger.create({
        trigger: el, start: 'top 85%', once: true,
        onEnter: () => gsap.to(st.current, { spread: 1, duration: 1.4, ease: 'expo.out', onUpdate: layout })
      });
    }
    return () => {
      ro.disconnect(); io.disconnect();
      trigger?.kill();
      st.current.tween?.kill();
    };
  }, [layout]);

  const auto = playing && !hold && onScreen && !reduced && n > 1;

  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const s = st.current;
    s.tween?.kill();
    s.drag = { x: e.clientX, pos: s.pos, moved: false, t: performance.now(), vx: 0 };
  };
  const move = (e: PointerEvent) => {
    const s = st.current;
    if (!s.drag) return;
    const dx = e.clientX - s.drag.x;
    if (Math.abs(dx) > 5 && !s.drag.moved) {
      s.drag.moved = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    if (!s.drag.moved) return;
    const now = performance.now();
    const next = s.drag.pos - dx / s.unit;
    s.drag.vx = (next - s.pos) / Math.max(1, now - s.drag.t);
    s.drag.t = now;
    s.pos = next;
    layout();
  };
  const up = () => {
    const s = st.current;
    const d = s.drag;
    s.drag = null;
    if (d?.moved) {
      s.dragged = performance.now();
      goTo(Math.round(s.pos + Math.max(-2, Math.min(2, d.vx * 180))));
    }
  };
  const clickCard = (i: number) => {
    const s = st.current;
    if (performance.now() - s.dragged < 300) return;
    const d = wrapOffset(i, s.pos, n);
    if (Math.abs(d) > 0.5) goTo(s.pos + d);
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
  };

  const dish = dishes[idx];

  return (
    <>
      <div
        ref={flowRef} className="fpt-flow" role="region" aria-roledescription="carousel" aria-label="Meal ideas" tabIndex={0}
        onKeyDown={keys} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}
      >
        {dishes.map((d, i) => (
          <div
            key={d.id} ref={el => { cards.current[i] = el; }} className="fpt-card" role="group" aria-roledescription="slide"
            aria-label={`${i + 1} of ${n}: ${d.name}`} aria-hidden={i !== idx} onClick={() => clickCard(i)}
          >
            <Pic shot={d.image} w={420} h={490} eager={i < 3 || i > n - 3} />
          </div>
        ))}
      </div>
      {dish && (
        <div className="fpt-caption" aria-live="polite" key={dish.id}>
          <h3>{dish.name}</h3>
          <div>
            <span className="fpt-chip"><Icon name="clock" size={12} /> {dish.time} mins</span>
            <span className="fpt-chip"><Icon name="flame" size={12} /> {dish.kcal} cals</span>
            <span className="fpt-chip">{dish.protein}g protein</span>
          </div>
        </div>
      )}
      <div className="fpt-pager" data-paused={!auto}>
        <button className="fpt-round" onClick={() => step(-1)} aria-label="Previous meal"><Icon name="left" /></button>
        <div className="fpt-pager-dots">
          {dishes.map((d, i) => (
            <span key={d.id + (i === idx ? 'on' : '')} className="fpt-pd" aria-current={i === idx} style={{ ['--fpt-dur' as string]: '5s' }} onAnimationEnd={() => auto && step(1)}>
              {i === idx && <i style={auto ? undefined : { animationPlayState: 'paused' }} />}
            </span>
          ))}
        </div>
        <button className="fpt-round" onClick={() => step(1)} aria-label="Next meal"><Icon name="right" /></button>
        {!reduced && (
          <button className="fpt-round" onClick={() => setPlaying(p => !p)} aria-label={playing ? 'Pause autoplay' : 'Play autoplay'}>
            <Icon name={playing ? 'pause' : 'play'} size={12} />
          </button>
        )}
      </div>
    </>
  );
}

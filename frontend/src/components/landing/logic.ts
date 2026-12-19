import type { Dish } from './content';

// Small pure functions used by the homepage (no React in here, easy to test).

/** Shortest signed distance from `pos` to card `i` on a ring of `n`. */
export function wrapOffset(i: number, pos: number, n: number) {
  if (n <= 0) return 0;
  let d = (i - pos) % n;
  if (d > n / 2) d -= n;
  if (d < -n / 2) d += n;
  return d;
}

export const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Where a coverflow card sits `d` steps from the centre. `unit` is the step in px. */
export function cardPose(d: number, unit: number, spread = 1) {
  const a = Math.abs(d);
  const near = Math.max(0, 1 - a);
  const scale = 1 + 0.34 * near;
  // the centre card is wider, so its neighbours make room for it
  const x = Math.sign(d) * (a * unit + Math.min(a, 1) * unit * 0.2) * spread;
  const opacity = a > 3.6 ? 0 : Math.min(1, Math.max(0, 3.6 - a));
  return { x: Math.round(x * 10) / 10, y: Math.round(-18 * near * 10) / 10, scale: Math.round(scale * 1000) / 1000, opacity, zIndex: 100 - Math.round(a * 10) };
}

/** Which planner tab a pinned scroll progress (0..1) lands on. */
export function tabAt(progress: number, n: number) {
  if (n <= 1) return 0;
  return Math.min(n - 1, Math.max(0, Math.floor(progress * n)));
}

/** Arrow/Home/End keys for the tab list. Returns -1 for any other key. */
export function nextIndex(i: number, key: string, n: number) {
  if (key === 'ArrowRight' || key === 'ArrowDown') return (i + 1) % n;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (i - 1 + n) % n;
  if (key === 'Home') return 0;
  if (key === 'End') return n - 1;
  return -1;
}

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const FILTERS: Record<string, (d: Dish) => boolean> = {
  protein: d => d.protein >= 30,
  quick: d => d.time <= 20,
  lowcarb: d => d.carbs <= 30,
  plant: d => (d.tags || []).includes('vegetarian')
};

/** Every word of the query (any order, any case, accents ignored) and every active filter must match. */
export function filterDishes(list: Dish[], query: string, active: string[]) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return list.filter(d => {
    const hay = fold([d.name, d.course || '', ...(d.tags || [])].join(' '));
    return words.every(w => hay.includes(w)) && active.every(k => !FILTERS[k] || FILTERS[k](d));
  });
}

/** Dishes that carry every one of the tags. */
export const withTags = (list: Dish[], tags: string[]) => list.filter(d => tags.every(t => (d.tags || []).includes(t)));

/** "6:00 pm" for a 24-hour "18:00". */
export function clock12(time: string, minusMinutes = 0) {
  const [h, m] = time.split(':').map(Number);
  const total = (h * 60 + m - minusMinutes + 1440) % 1440;
  const hours = Math.floor(total / 60);
  return `${hours % 12 || 12}:${String(total % 60).padStart(2, '0')} ${hours < 12 ? 'am' : 'pm'}`;
}

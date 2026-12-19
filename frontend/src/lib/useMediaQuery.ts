import { useEffect, useState } from 'react';

/** True while the screen matches a CSS media query, e.g. useMediaQuery('(min-width: 961px)'). Updates when it changes. */
export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const list = matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return matches;
}

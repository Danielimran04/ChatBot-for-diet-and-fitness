import { useCallback, useEffect, useState } from 'react';

// Light or dark, remembered in the browser. Each page's <head> applies the saved value
// before first paint (see the small script in the .html files), this hook keeps it in sync.
type Theme = 'light' | 'dark';
const KEY = 'gofit-theme';

function current(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(current);
  const setTheme = useCallback((next: Theme) => {
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(KEY, next); } catch { /* private mode: the choice just isn't remembered */ }
    setThemeState(next);
  }, []);
  useEffect(() => { setThemeState(current()); }, []);
  return { theme, dark: theme === 'dark', toggle: () => setTheme(theme === 'dark' ? 'light' : 'dark') };
}

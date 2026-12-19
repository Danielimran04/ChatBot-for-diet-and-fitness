export type IconName = 'arrow' | 'left' | 'right' | 'search' | 'x' | 'check' | 'menu' | 'moon' | 'sun' | 'clock' | 'flame' | 'play' | 'pause' | 'chart' | 'calendar' | 'bolt' | 'user' | 'chat' | 'mail' | 'send' | 'plus' | 'logout' | 'copy' | 'bell' | 'sidebar';

/** Small inline SVG icons, all drawn with the current text colour. */
export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  const p = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  switch (name) {
    case 'arrow': return <svg {...p}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
    case 'left': return <svg {...p}><path d="M15 6l-6 6 6 6" /></svg>;
    case 'right': return <svg {...p}><path d="M9 6l6 6-6 6" /></svg>;
    case 'search': return <svg {...p}><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>;
    case 'x': return <svg {...p}><path d="M6 6l12 12M18 6L6 18" /></svg>;
    case 'check': return <svg {...p} strokeWidth={2.6}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
    case 'menu': return <svg {...p}><path d="M4 8h16M4 16h16" /></svg>;
    case 'moon': return <svg {...p}><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>;
    case 'sun': return <svg {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>;
    case 'clock': return <svg {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>;
    case 'flame': return <svg {...p}><path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.3 2.6-5.3 3.9-8.3 1 1.9 1.6 2.6 2.6 3.3.4-2.2 1.3-4.1 2.6-5.8.6 3.3 3.9 5.6 3.9 10.2 0 4-2.6 6.8-6.5 6.8z" /></svg>;
    case 'play': return <svg {...p} fill="currentColor" stroke="none"><path d="M8 5.5v13l11-6.5z" /></svg>;
    case 'pause': return <svg {...p} fill="currentColor" stroke="none"><rect x="6.5" y="5" width="4" height="14" rx="1.2" /><rect x="13.5" y="5" width="4" height="14" rx="1.2" /></svg>;
    case 'chart': return <svg {...p}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>;
    case 'calendar': return <svg {...p}><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>;
    case 'bolt': return <svg {...p}><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>;
    case 'user': return <svg {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>;
    case 'chat': return <svg {...p}><path d="M4 5h16v11H9l-5 4z" /></svg>;
    case 'mail': return <svg {...p}><rect x="3.5" y="5.5" width="17" height="13" rx="3" /><path d="M4 8l8 6 8-6" /></svg>;
    case 'plus': return <svg {...p}><path d="M12 5v14M5 12h14" /></svg>;
    case 'logout': return <svg {...p}><path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9" /></svg>;
    case 'copy': return <svg {...p}><rect x="8" y="8" width="12" height="12" rx="3" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>;
    case 'bell': return <svg {...p}><path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15zM10 21h4" /></svg>;
    case 'sidebar': return <svg {...p}><rect x="3.5" y="4.5" width="17" height="15" rx="3.5" /><path d="M9.5 4.5v15" /></svg>;
    case 'send': return <svg {...p}><path d="m5 12 7-7 7 7M12 5v15" /></svg>;
  }
}

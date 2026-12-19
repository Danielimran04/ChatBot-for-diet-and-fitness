// The three hand-drawn illustrations in the "Smart Features" section.
// Sneaker and salmon come from the Fuelplate template; the dumbbell is new for GoFit.

export function Sneaker({ uid }: { uid: string }) {
  return (
    <svg width="132" height="84" viewBox="0 0 132 84" aria-hidden="true">
      <defs>
        <linearGradient id={uid + 'sk'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8fb4dd" /><stop offset="1" stopColor="#3f6ea5" /></linearGradient>
        <linearGradient id={uid + 'so'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#d8d4c8" /></linearGradient>
      </defs>
      <ellipse cx="66" cy="76" rx="54" ry="5" fill="#000" opacity=".08" />
      <path d="M14 60c-4 0-6-4-4-8l8-16c2-4 6-6 10-5l14 3c4 1 8 0 11-3l7-7c3-3 8-3 11 0l18 17c6 6 14 9 22 10 7 1 11 5 11 10v3H14z" fill={`url(#${uid}sk)`} />
      <path d="M53 31l7-7c3-3 8-3 11 0l9 8-17 10z" fill="#dce8f5" opacity=".9" />
      <path d="M8 60h116c2 0 3 2 3 4v2c0 4-3 7-7 7H18c-6 0-11-5-11-11 0-1 0-2 1-2z" fill={`url(#${uid}so)`} />
      <path d="M10 66h116" stroke="#b9b4a6" strokeWidth="1.2" />
      <path d="M30 50c14 2 30 0 44-6 10-4 22-3 32 3" fill="none" stroke="#f4f7fb" strokeWidth="3" strokeLinecap="round" opacity=".9" />
      <path d="M36 56c12 1 26-1 38-5" fill="none" stroke="#f9b44b" strokeWidth="2.6" strokeLinecap="round" />
      {[0, 1, 2, 3].map(i => <path key={i} d={`M${58 + i * 6} ${34 + i * 2}l7 -4`} stroke="#fff" strokeWidth="2" strokeLinecap="round" />)}
      <circle cx="22" cy="44" r="3" fill="#fff" opacity=".7" />
    </svg>
  );
}

export function Salmon({ uid }: { uid: string }) {
  return (
    <svg width="132" height="80" viewBox="0 0 132 80" aria-hidden="true">
      <defs>
        <linearGradient id={uid + 'sa'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffa071" /><stop offset="1" stopColor="#e2653a" /></linearGradient>
      </defs>
      <ellipse cx="66" cy="72" rx="52" ry="5" fill="#000" opacity=".08" />
      <path d="M12 46c0-14 18-28 48-30 30-2 58 6 62 22 3 14-14 26-52 28-38 2-58-6-58-20z" fill="#fff4ee" />
      <path d="M14 44c0-12 18-25 46-27 28-2 54 5 58 20 3 12-13 23-49 25-36 2-55-6-55-18z" fill={`url(#${uid}sa)`} />
      {[0, 1, 2, 3, 4, 5].map(i => <path key={i} d={`M${30 + i * 14} 22c-6 10-6 24 2 38`} fill="none" stroke="#fff3ea" strokeWidth="2.6" strokeLinecap="round" opacity=".85" />)}
      <path d="M18 40c4-8 14-14 26-17" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".4" />
      <path d="M96 64c8-1 16-5 18-10" stroke="#9e9a8a" strokeWidth="1.4" strokeLinecap="round" opacity=".5" />
    </svg>
  );
}

export function Dumbbell({ uid }: { uid: string }) {
  return (
    <svg width="132" height="84" viewBox="0 0 132 84" aria-hidden="true">
      <defs>
        <linearGradient id={uid + 'dp'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8fbf9a" /><stop offset="1" stopColor="#2f5b3c" /></linearGradient>
        <linearGradient id={uid + 'db'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d9d5c8" /><stop offset="1" stopColor="#8d897c" /></linearGradient>
      </defs>
      <ellipse cx="66" cy="76" rx="52" ry="5" fill="#000" opacity=".08" />
      <rect x="28" y="38" width="76" height="9" rx="4.5" fill={`url(#${uid}db)`} />
      <rect x="6" y="30" width="12" height="25" rx="4.5" fill={`url(#${uid}dp)`} />
      <rect x="18" y="16" width="14" height="53" rx="6" fill={`url(#${uid}dp)`} />
      <rect x="100" y="16" width="14" height="53" rx="6" fill={`url(#${uid}dp)`} />
      <rect x="114" y="30" width="12" height="25" rx="4.5" fill={`url(#${uid}dp)`} />
      <rect x="50" y="34" width="32" height="17" rx="7" fill="#2b2d2a" />
      {[0, 1, 2, 3, 4, 5].map(i => <path key={i} d={`M${56 + i * 4} 37v11`} stroke="#5a5d58" strokeWidth="1.2" strokeLinecap="round" />)}
      <path d="M23 24v14" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".35" />
      <path d="M105 24v14" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".35" />
    </svg>
  );
}

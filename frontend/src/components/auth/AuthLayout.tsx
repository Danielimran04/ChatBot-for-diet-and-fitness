import type { ReactNode } from 'react';
import { ThemeToggle } from '../ThemeToggle';
import './auth.css';

/** Frame shared by the login and signup pages: top bar, a card in the middle, a photo beside it. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <div className="auth-left">
        <header className="auth-top">
          <a className="auth-brand" href="/"><img src="/images/logo.png" alt="" width="32" height="32" />GoFit</a>
          <div className="auth-top-end">
            <ThemeToggle />
            <a className="btn btn-ghost" href="/">Home</a>
          </div>
        </header>
        <main className="auth-main"><section className="auth-card">{children}</section></main>
      </div>
      <figure className="auth-photo" aria-hidden="true">
        <img src="https://images.unsplash.com/photo-1517963879433-6ad2b056d712?auto=format&fit=crop&q=75&w=1400" alt="" loading="eager" />
        <figcaption><b>You show up.<br />I guide you.</b><span>Your 24/7 Gym Bro for workouts, meals and reminders.</span></figcaption>
      </figure>
    </div>
  );
}

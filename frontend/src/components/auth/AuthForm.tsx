import { useState, type FormEvent } from 'react';

type Props = { mode: 'login' | 'signup' };

/**
 * The login / signup form. It is a normal HTML form that posts to /api/login or /api/signup, and the
 * server answers with a redirect (to /chat, or back here with ?error=... / ?registered=1).
 * This component only adds the friendly parts: messages, a password check and "Please wait…".
 */
export function AuthForm({ mode }: Props) {
  const signup = mode === 'signup';
  const [notice, setNotice] = useState(() => {
    const params = new URLSearchParams(location.search);
    if (params.has('error')) return { text: params.get('error') || '', tone: 'error' };
    if (params.has('registered')) return { text: 'Account created. Log in to start your next chapter.', tone: 'ok' };
    return null;
  });
  const [pending, setPending] = useState(false);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    const form = event.currentTarget;
    if (signup && form.password.value !== form.confirm_password.value) {
      event.preventDefault();
      setNotice({ text: 'Passwords do not match.', tone: 'error' });
      form.confirm_password.focus();
      return;
    }
    setPending(true);
  };

  return (
    <>
      <h1>{signup ? 'Create your account' : 'Welcome back'}</h1>
      <p className="auth-lede">{signup ? 'Start your next chapter with Gym Bro.' : 'Log in and pick up where you left off.'}</p>
      <p id="auth-notice" className="auth-notice" role="status" data-tone={notice?.tone} hidden={!notice}>{notice?.text}</p>
      <form className="auth-form" action={signup ? '/api/signup' : '/api/login'} method="post" onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="username">Username</label>
          <input type="text" id="username" name="username" minLength={signup ? 2 : undefined} maxLength={40} autoComplete="username" required />
        </div>
        {signup && (
          <div className="field">
            <label htmlFor="email">Email</label>
            <input type="email" id="email" name="email" maxLength={254} autoComplete="email" required />
          </div>
        )}
        <div className="field">
          <label htmlFor="password">Password</label>
          <input type="password" id="password" name="password" minLength={signup ? 8 : undefined} maxLength={128} autoComplete={signup ? 'new-password' : 'current-password'} required />
        </div>
        {signup && (
          <div className="field">
            <label htmlFor="confirm_password">Confirm Password</label>
            <input type="password" id="confirm_password" name="confirm_password" minLength={8} maxLength={128} autoComplete="new-password" required />
          </div>
        )}
        <button type="submit" className="btn btn-accent auth-submit" disabled={pending}>
          {pending ? 'Please wait…' : signup ? 'Sign up' : 'Log in'}
        </button>
      </form>
      <p className="auth-alt">
        {signup ? <>Already have an account? <a href="/login">Log in</a></> : <>New here? <a href="/signup">Create an account</a></>}
      </p>
    </>
  );
}

'use client';

import { useState, type FormEvent } from 'react';
import { api } from '@/lib/api';
import styles from './login.module.css';

export default function Login() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      await api('POST', '/login', {
        username: form.get('username'),
        password: form.get('password'),
      });
      location.href = '/';
    } catch (failure) {
      setError((failure as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className={styles.screen}>
      <div className={styles.panel}>
        <div className={styles.brand}>
          <img src="/logo-mark.svg" alt="Rashmi Group" width={283} height={167} />
        </div>
        <h1 id="sign-in-heading">Fittings &amp; Flange Plant</h1>
        <p className={styles.subtitle}>Sign in to your account</p>
        <form className={styles.form} aria-labelledby="sign-in-heading" onSubmit={signIn}>
          <div className={styles.field}>
            <label htmlFor="username">User ID</label>
            <svg className={styles.fieldIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true"><circle cx="12" cy="8" r="3" /><path d="M5 20v-2a7 5 0 0 1 14 0v2" /></svg>
            <input id="username" name="username" autoComplete="username" autoCapitalize="none" required />
          </div>
          <div className={styles.field}>
            <label htmlFor="password">Password</label>
            <svg className={styles.fieldIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3" /></svg>
            <div className={styles.password}>
              <input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-controls="password"
                onClick={() => setShowPassword((visible) => !visible)}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
                  <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
                  <circle cx="12" cy="12" r="2.5" />
                  {showPassword && <path d="m4 4 16 16" />}
                </svg>
              </button>
            </div>
          </div>
          {error && <div className="note bad" role="alert">{error}</div>}
          <button type="submit" className={`btn main ${styles.submit}`} disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </main>
  );
}

'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { Field } from '@/components/ui';
export default function Login() {
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  return <div className="login"><form className="card" onSubmit={async (e) => {
    e.preventDefault(); setBusy(true); setError(''); const f = new FormData(e.currentTarget);
    try { await api('POST', '/login', { username: f.get('username'), password: f.get('password') }); location.href = '/'; } catch (x) { setError((x as Error).message); setBusy(false); }
  }}><img src="/logo.svg" alt="Rashmi Group, A House of Infrastructure Solutions" width={283} height={207} /><h1>Fittings &amp; Flange Plant</h1>
    <Field label="Username"><input name="username" autoComplete="username" autoCapitalize="none" required autoFocus /></Field>
    <Field label="Password"><input name="password" type="password" autoComplete="current-password" required /></Field>
    {error && <div className="note bad" role="alert">{error}</div>}<button className="btn main" disabled={busy}>Sign in</button></form></div>;
}

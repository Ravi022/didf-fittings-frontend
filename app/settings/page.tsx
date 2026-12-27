'use client';
import { useEffect, useState } from 'react';
import { api, int, useApi } from '@/lib/api';
import { ParamFields, TermFields } from '@/components/params';
import { Dialog, Field, Head, Load, Tabs, useAction, useUser } from '@/components/ui';
const ROLE: Record<string, string> = { sales: 'Sales', pricing: 'Pricing desk', plant: 'Plant', inspection: 'Inspection', admin: 'Administrator' };
export default function Settings() {
  const u = useUser(), [tab, setTab] = useState('me'), admin = u.role === 'admin';
  return <><Head title="Settings" />{admin && <Tabs value={tab} onChange={setTab} tabs={[['me', 'My password'], ['users', 'Users'], ['price', 'Price defaults'], ['import', 'Import order file']]} />}{tab === 'me' && <Password />}{tab === 'users' && <Users />}{tab === 'price' && <Price />}{tab === 'import' && <Import />}</>;
}
function Password() {
  const { busy, run } = useAction(), u = useUser();
  return <form className="card stack" style={{ maxWidth: 420 }} onSubmit={async (e) => { e.preventDefault(); const f = e.currentTarget; if (await run(() => api('POST', '/me/password', Object.fromEntries(new FormData(f))), 'Password changed')) f.reset(); }}><h2>Change my password</h2><Field label="Current password"><input name="current" type="password" autoComplete="current-password" required /></Field><Field label="New password" hint={u.role === 'admin' ? 'At least 8 characters' : 'At least 8 characters. An administrator can see this password, so do not use one you use elsewhere.'}><input name="password" type="password" minLength={8} autoComplete="new-password" required /></Field><div><button className="btn main" disabled={busy}>Change password</button></div></form>;
}
// no letters or digits that are easily mixed up when read out
const suggest = () => { const c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', out: string[] = []; while (out.length < 12) { const n = crypto.getRandomValues(new Uint8Array(1))[0]; if (n < 256 - (256 % c.length)) out.push(c[n % c.length]); } return out.join(''); };
function Users() {
  const { data, error, reload } = useApi<any[]>('/users'), { busy, run } = useAction(), me = useUser(), [pw, setPw] = useState<any>(null), [next, setNext] = useState(''), [add, setAdd] = useState('');
  if (!data) return <Load error={error} />;
  const open = (u: any) => { setNext(''); setPw(u); };
  return <><p className="muted">Passwords stay hidden until you click Show. Each time one is shown, it is noted in Recent activity.</p>
    <div className="scroll"><table><thead><tr><th>Name</th><th>User ID</th><th>Password</th><th>Role</th><th>Status</th><th /></tr></thead><tbody>{data.map((u) => <tr key={u.id}><td>{u.name}</td><td>{u.username}</td><td>{u.viewable ? <Secret id={u.id} name={u.name} /> : <span className="muted">Not available until you set a new one</span>}</td><td>{ROLE[u.role]}</td><td><span className={`pill ${u.active ? 'green' : 'grey'}`}>{u.active ? 'Active' : 'Switched off'}</span></td><td><div className="row"><button className="btn small" onClick={() => open(u)}>Set new password</button>{u.id !== me.id && <button className="link danger" disabled={busy} onClick={() => run(async () => { await api('PATCH', `/users/${u.id}`, { active: !u.active }); reload(); }, u.active ? 'Login switched off' : 'Login switched on')}>{u.active ? 'Switch off' : 'Switch on'}</button>}</div></td></tr>)}</tbody></table></div>
    <form className="card" onSubmit={async (e) => { e.preventDefault(); const f = e.currentTarget; if (await run(async () => { await api('POST', '/users', Object.fromEntries(new FormData(f))); reload(); }, 'User added')) { f.reset(); setAdd(''); } }}><h2>Add a user</h2><div className="grid"><Field label="Name"><input name="name" required /></Field><Field label="User ID"><input name="username" autoCapitalize="none" autoComplete="off" required /></Field><Field label="Role"><select name="role">{Object.entries(ROLE).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Field><NewPassword name="password" value={add} set={setAdd} /></div><div className="dlg-foot"><button className="btn main" disabled={busy}>Add user</button></div></form>
    {pw && <Dialog title={`Set a new password for ${pw.name}`} onClose={() => setPw(null)}><form className="stack" onSubmit={async (e) => { e.preventDefault(); if (await run(async () => { await api('PATCH', `/users/${pw.id}`, { password: next }); reload(); }, 'New password set')) setPw(null); }}><p className="muted">{pw.id === me.id ? 'You stay signed in here. Other devices using your login are signed out.' : `You do not need the current password. ${pw.name} is signed out and must use the new password.`}</p><NewPassword name="p" value={next} set={setNext} /><div className="dlg-foot"><button className="btn main" aria-busy={busy} disabled={busy}>Set password</button></div></form></Dialog>}</>;
}
function NewPassword({ name, value, set }: { name: string; value: string; set: (v: string) => void }) {
  return <div className="field"><span>Password</span><div className="row"><input name={name} style={{ flex: '1 1 150px' }} aria-label="Password" minLength={8} autoComplete="off" autoCapitalize="none" spellCheck={false} value={value} onChange={(e) => set(e.target.value)} required /><button type="button" className="btn" onClick={() => set(suggest())}>Suggest</button></div><small>At least 8 characters</small></div>;
}
/** Hidden until asked for, and hidden again after half a minute. */
function Secret({ id, name }: { id: number; name: string }) {
  const [text, set] = useState(''), { busy, run } = useAction();
  useEffect(() => { if (!text) return; const t = setTimeout(() => set(''), 30_000); return () => clearTimeout(t); }, [text]);
  return <div className="row" style={{ flexWrap: 'nowrap' }}><code className="secret">{text || '••••••••'}</code><button type="button" className="link" disabled={busy} aria-label={`${text ? 'Hide' : 'Show'} the password of ${name}`} onClick={() => (text ? set('') : void run(async () => set((await api<any>('POST', `/users/${id}/password`)).password)))}>{text ? 'Hide' : 'Show'}</button>{text && <button type="button" className="link" onClick={() => void run(() => navigator.clipboard.writeText(text), 'Password copied')}>Copy</button>}</div>;
}
function Price() {
  const { data, error, reload } = useApi('/masters');
  if (!data) return <Load error={error} />;
  return <><p className="muted">Used for new enquiries. Existing ones keep their own inputs.</p>{([['guideline', 'Price guideline'], ['common', 'All quotations'], ['EXPORT', 'Export'], ['DOMESTIC', 'Domestic'], ['terms', 'Terms']] as const).map(([k, n]) => <One key={k + JSON.stringify(data.settings[k])} k={k} name={n} init={data.settings[k]} done={reload} />)}</>;
}
function One({ k, name, init, done }: { k: string; name: string; init: any; done: () => void }) {
  const [v, setV] = useState(init), { busy, run } = useAction();
  return <form className="card" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api('PUT', `/settings/${k}`, v); done(); }, `${name} saved`); }}><details open={k === 'guideline'}><summary>{name}</summary>{k === 'guideline' ? <><p className="muted" style={{ marginBottom: 10 }}>Anything below these needs an administrator to approve it.</p><div className="grid"><Field label="Lowest NR for fittings, Rs/kg"><input type="number" step="any" value={v.minFittingNr} onChange={(e) => setV({ ...v, minFittingNr: e.target.value })} /></Field><Field label="Lowest NR ÷ cost for pipe"><input type="number" step="any" value={v.minPipeFactor} onChange={(e) => setV({ ...v, minPipeFactor: e.target.value })} /></Field></div><br /></> : k === 'terms' ? <TermFields value={v} onChange={setV} /> : <ParamFields value={v} onChange={setV} only={Object.keys(init)} />}<button className="btn main" disabled={busy}>Save</button></details></form>;
}
function Import() {
  const [file, setFile] = useState<File | null>(null), [r, setR] = useState<any>(null), { busy, run } = useAction();
  const [progress, setProgress] = useState('');
  const send = (commit: boolean) => run(async () => {
    if (!file) return;
    setProgress(commit ? 'Starting import...' : 'Uploading workbook...');
    try {
      let uploadId = commit ? r?.uploadId : undefined;
      setR(null);
      if (!commit) {
        const ticket = await api('POST', '/import/order-file/upload', { size: file.size });
        if (ticket.direct) {
          const response = await fetch(ticket.url, { method: 'PUT', body: file, credentials: 'omit' });
          if (!response.ok) throw new Error('Workbook upload failed. Please try again.');
          uploadId = ticket.uploadId;
        }
      }
      const form = new FormData();
      if (!uploadId) {
        form.set('commit', commit ? '1' : '0');
        form.set('file', file);
      }
      const { jobId } = await api('POST', '/import/order-file', uploadId ? { uploadId, commit } : form);
      for (;;) {
        const job = await api('GET', '/import/order-file/' + jobId);
        if (job.status === 'failed') throw new Error(job.error);
        if (job.status === 'completed') {
          setR({ ...job.result, uploadId });
          if (commit) window.dispatchEvent(new Event('ffp:saved'));
          return;
        }
        setProgress(job.status === 'queued' ? 'Waiting to start...' : commit ? 'Replacing order book...' : 'Checking workbook...');
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    } finally {
      setProgress('');
    }
  }, commit ? 'Order book loaded' : undefined);
  return <section className="card stack"><h2>Order &amp; Idle workbook</h2><p>Loads the Summary sheet as opening balances and the Wt. List sheet as item weights. It replaces the order book loaded earlier, and is refused once plant entries exist against those orders.</p><Field label="Workbook (.xlsx)"><input type="file" accept=".xlsx" disabled={busy} onChange={(e) => { setFile(e.target.files?.[0] ?? null); setR(null); }} /></Field>
    {progress && <p role="status">{progress}</p>}
    {r && <div className="note ok">{r.saved ? 'Loaded' : 'Found'}: {int(r.orders)} orders, {int(r.lines - r.idleLines)} order lines, {int(r.idleLines)} idle stock lines, {int(r.items)} items.</div>}{r?.warnings.length > 0 && <div className="note">{r.warnings.length} rows to look at:<ul>{r.warnings.map((w: string, i: number) => <li key={i}>{w}</li>)}</ul></div>}
    <div className="row"><button className="btn" disabled={!file || busy} onClick={() => send(false)}>Check file</button><button className="btn main" disabled={!file || busy || !r || r.saved} onClick={() => send(true)}>Replace order book</button></div></section>;
}

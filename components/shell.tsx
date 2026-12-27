'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { api, preload, useApi } from '@/lib/api';
import { can, Load, Toasts, UserCtx, type User } from './ui';

const NAV: [string, string, string[] | null, string?][] = [
  ['/', 'Overview', null], ['/enquiries', 'Enquiries & quotations', ['sales', 'pricing'], 'Orders desk'], ['/orders', 'Orders', null], ['/plant', 'Plant entry', ['plant'], 'Plant'],
  ['/inspection', 'Inspection & packing', ['inspection']], ['/inspection?tab=rework', 'Re-process', ['plant']], ['/dispatch', 'Dispatch', ['plant']], ['/idle', 'Idle stock', null], ['/rates', 'Rates & weights', ['pricing'], 'Set-up'], ['/settings', 'Settings', null],
];
export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  if (path === '/login') return <Toasts>{children}</Toasts>;
  return <Inside path={path}>{children}</Inside>;
}
function Inside({ path, children }: { path: string; children: ReactNode }) {
  const { data: user, error } = useApi<User>('/me'), dash = useApi(user && !path.endsWith('/print') ? '/dashboard' : null), todo = dash.data?.counts, refresh = dash.reload, [open, setOpen] = useState(false);
  // the numbers in the menu follow every save
  useEffect(() => { addEventListener('ffp:saved', refresh); return () => removeEventListener('ffp:saved', refresh); }, [refresh]);
  if (!user) return error ? <Load error={error} /> : <div className="app"><aside /><main><Load /></main></div>;
  if (path.endsWith('/print')) return <UserCtx.Provider value={user}><Toasts>{children}</Toasts></UserCtx.Provider>;
  return <UserCtx.Provider value={user}><Toasts><div className="app">
    <aside className={open ? 'open' : ''}>
      <div className="brand"><img src="/logo-mark.svg" alt="Rashmi Group" width={283} height={167} /><b>Fittings &amp; Flange Plant</b><button className="menu" aria-expanded={open} onClick={() => setOpen(!open)}>Menu</button></div>
      <nav onClick={() => setOpen(false)}>{NAV.filter(([h, , r]) => (!r || can(user, ...r)) && !(user.role === 'admin' && h.includes('?'))).map(([h, n, , group]) => <Link key={h} href={h} data-group={group} onPointerEnter={() => { const u = ({ '/': '/dashboard', '/enquiries': '/enquiries', '/orders': '/orders', '/dispatch': '/dispatches', '/idle': '/idle?q=', '/rates': '/masters' } as Record<string, string>)[h]; if (u) preload(u); }} aria-current={(h === '/' ? path === '/' : path.startsWith(h.split('?')[0])) ? 'page' : undefined}>{n}{todo && h === '/enquiries' && todo.draft > 0 && <em title={`${todo.draft} to price`}>{todo.draft}</em>}{todo && h === '/orders' && todo.pending_sap > 0 && <em title={`${todo.pending_sap} waiting for SAP number`}>{todo.pending_sap}</em>}</Link>)}</nav>
      <div className="who"><span>{user.name}</span><button className="link" onClick={async () => { await api('POST', '/logout').catch(() => {}); location.href = '/login'; }}>Sign out</button></div>
    </aside><main>{children}</main></div></Toasts></UserCtx.Provider>;
}

'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, preload, useApi } from '@/lib/api';
import { can, Load, Toasts, UserCtx, type User } from './ui';

const icons = {
  overview: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM3 8h18M10 8v13',
  activity: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-5v5l3 2',
  enquiries: 'M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM14 3v6h5M9 13h6m-6 4h6',
  orders: 'M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M10 3h4a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm-2 9h8m-8 4h5',
  plant: 'M3 19v-8l6 3v-3l6 3V5h4l2 14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Zm4-2v1m5-1v1m5-1v1',
  inspection: 'M12 3c2.7 2 5.5 3 8 3v6c0 4-3.1 7.2-8 9-4.9-1.8-8-5-8-9V6c2.5 0 5.3-1 8-3Zm-3 9 2 2 4-4',
  rework: 'M20 10a8 8 0 0 0-13.7-4L4 8m0-4v4h4m-4 6a8 8 0 0 0 13.7 4l2.3-2m0 4v-4h-4',
  dispatch: 'M4 17H3V6a1 1 0 0 1 1-1h10v12H8m6-8h4l3 4v4h-1m-4 0h-2M8 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm12 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  stock: 'M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5zM3.5 7.5 12 12l8.5-4.5M12 12v9M8 5.1l8.5 4.5',
  rates: 'M12 3v17m-5 0h10M4 6h16M6 6l-3 7a3 3 0 0 0 6 0L6 6Zm12 0-3 7a3 3 0 0 0 6 0l-3-7Z',
  settings: 'M10 3h4l.5 2.4 1.6.9 2.3-.8 2 3.5-1.8 1.6v1.8l1.8 1.6-2 3.5-2.3-.8-1.6.9L14 20h-4l-.5-2.4-1.6-.9-2.3.8-2-3.5 1.8-1.6v-1.8L3.6 9l2-3.5 2.3.8 1.6-.9zM15 11.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  collapse: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm4 0v16m7-11-3 3 3 3',
  expand: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm4 0v16m4-11 3 3-3 3',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M6 6l12 12M18 6 6 18',
  signOut: 'M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4m5-12 4 4-4 4m-6-4h10',
};

function Icon({ name }: { name: keyof typeof icons }) {
  return <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]} /></svg>;
}

type Destination = { href: string; label: string; icon: keyof typeof icons; roles?: string[]; prefetch?: string };
const groups: { label?: string; items: Destination[] }[] = [
  { items: [
    { href: '/', label: 'Overview', icon: 'overview', prefetch: '/dashboard' },
    { href: '/activity', label: 'Activity', icon: 'activity' },
  ] },
  { label: 'Orders desk', items: [
    { href: '/enquiries', label: 'Enquiries & quotations', icon: 'enquiries', roles: ['sales', 'pricing'], prefetch: '/enquiries' },
    { href: '/orders', label: 'Orders', icon: 'orders', prefetch: '/orders' },
  ] },
  { label: 'Plant', items: [
    { href: '/plant', label: 'Plant entry', icon: 'plant', roles: ['plant'] },
    { href: '/inspection', label: 'Inspection & packing', icon: 'inspection', roles: ['inspection'] },
    { href: '/inspection?tab=rework', label: 'Re-process', icon: 'rework', roles: ['plant'] },
    { href: '/dispatch', label: 'Dispatch', icon: 'dispatch', roles: ['plant'], prefetch: '/dispatches' },
    { href: '/idle', label: 'Idle stock', icon: 'stock', prefetch: '/idle?q=' },
  ] },
  { label: 'Set-up', items: [
    { href: '/rates', label: 'Rates & weights', icon: 'rates', roles: ['pricing'], prefetch: '/masters' },
    { href: '/settings', label: 'Settings', icon: 'settings' },
  ] },
];

function SidebarNav({ user, path, counts, collapsed, onNavigate }: {
  user: User;
  path: string;
  counts?: { draft?: number; pending_sap?: number };
  collapsed: boolean;
  onNavigate: () => void;
}) {
  const rework = useSearchParams().get('tab') === 'rework';
  const showRework = user.role !== 'admin' && can(user, 'plant');

  function isActive(href: string) {
    if (href === '/inspection?tab=rework') return path === '/inspection' && rework;
    if (href === '/inspection') return path === href && (!rework || !showRework);
    return path === href || (href !== '/' && path.startsWith(`${href}/`));
  }

  return (
    <nav id="sidebar-nav" className="sidebar-nav" aria-label="Main navigation">
      {groups.map(({ label, items }) => {
        const available = items.filter(({ roles, icon }) => (!roles || can(user, ...roles)) && (icon !== 'rework' || showRework));
        if (!available.length) return null;
        return (
          <div className="sidebar-group" key={label ?? 'overview'}>
            {label && <span className="sidebar-group-label">{label}</span>}
            {available.map(({ href, label, icon, prefetch }) => {
              const count = href === '/enquiries' ? counts?.draft : href === '/orders' ? counts?.pending_sap : undefined;
              const detail = count ? `${count} ${href === '/enquiries' ? 'to price' : 'waiting for SAP number'}` : null;
              const accessibleLabel = detail ? `${label}, ${detail}` : label;
              return (
                <Link key={href} href={href} aria-current={isActive(href) ? 'page' : undefined} aria-label={accessibleLabel}
                  title={collapsed ? accessibleLabel : undefined} onClick={onNavigate}
                  onPointerEnter={prefetch ? () => preload(prefetch) : undefined}>
                  <Icon name={icon} />
                  <span className="sidebar-link-label">{label}</span>
                  {detail && <span className="sidebar-count" aria-hidden="true">{count}</span>}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  if (path === '/login') return <Toasts>{children}</Toasts>;
  return <Inside path={path}>{children}</Inside>;
}

function Inside({ path, children }: { path: string; children: ReactNode }) {
  const { data: user, error } = useApi<User>('/me');
  const { data: dashboard, reload: refresh } = useApi(user && !path.endsWith('/print') ? '/dashboard' : null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileToggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    addEventListener('ffp:saved', refresh);
    return () => removeEventListener('ffp:saved', refresh);
  }, [refresh]);

  if (!user) return error ? <Load error={error} /> : <div className="app"><aside className="sidebar" /><main><Load /></main></div>;
  if (path.endsWith('/print')) return <UserCtx.Provider value={user}><Toasts>{children}</Toasts></UserCtx.Provider>;

  const desktopLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  const mobileLabel = mobileOpen ? 'Close navigation' : 'Open navigation';

  return (
    <UserCtx.Provider value={user}>
      <Toasts>
        <div className={collapsed ? 'app sidebar-collapsed' : 'app'}>
          <aside className={mobileOpen ? 'sidebar sidebar-open' : 'sidebar'}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && mobileOpen && mobileToggle.current?.getClientRects().length) {
                setMobileOpen(false);
                mobileToggle.current.focus();
              }
            }}>
            <div className="sidebar-content">
              <div className="sidebar-header">
                <div className="sidebar-logo">
                  <img src="/logo-mark.svg" alt="Rashmi Group" width={283} height={167} />
                </div>
                <b className="sidebar-brand-title">Fittings &amp; Flange Plant</b>
                <button ref={mobileToggle} type="button" className="sidebar-toggle sidebar-toggle-mobile"
                  aria-label={mobileLabel} aria-controls="sidebar-panel" aria-expanded={mobileOpen}
                  onClick={() => setMobileOpen((current) => !current)}>
                  <Icon name={mobileOpen ? 'close' : 'menu'} />
                </button>
              </div>
              <div id="sidebar-panel" className="sidebar-panel">
                <Suspense>
                  <SidebarNav user={user} path={path} counts={dashboard?.counts} collapsed={collapsed} onNavigate={() => setMobileOpen(false)} />
                </Suspense>
                <div className="sidebar-footer">
                  <span className="sidebar-user">{user.name}</span>
                  <button className="sidebar-signout" type="button" aria-label="Sign out" title={collapsed ? 'Sign out' : undefined}
                    onClick={async () => { await api('POST', '/logout').catch(() => {}); location.href = '/login'; }}>
                    <Icon name="signOut" />
                    <span className="sidebar-link-label">Sign out</span>
                  </button>
                </div>
              </div>
            </div>
            <div className="sidebar-dock">
              <button type="button" className="sidebar-toggle sidebar-toggle-desktop"
                aria-label={desktopLabel} title={desktopLabel} aria-controls="sidebar-nav"
                aria-expanded={!collapsed} onClick={() => setCollapsed((current) => !current)}>
                <Icon name={collapsed ? 'expand' : 'collapse'} />
              </button>
            </div>
          </aside>
          <main>{children}</main>
        </div>
      </Toasts>
    </UserCtx.Provider>
  );
}

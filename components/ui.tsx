'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { api } from '@/lib/api';

export type User = { id: number; name: string; username: string; role: 'sales' | 'pricing' | 'plant' | 'inspection' | 'admin' };
export const UserCtx = createContext<User | null>(null);
export const useUser = () => useContext(UserCtx)!;
/** Same split as the server: accepting and rejecting belong to inspection, everything else on the floor to plant. */
export const mayEnter = (u: User, type: string) => can(u, ['accept', 'insp_reject'].includes(type) ? 'inspection' : 'plant');
export const can = (u: User, ...roles: string[]) => u.role === 'admin' || roles.includes(u.role);

const ToastCtx = createContext<(t: string, bad?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function Toasts({ children }: { children: ReactNode }) {
  const [t, set] = useState<{ text: string; bad?: boolean; k: number } | null>(null);
  const show = useCallback((text: string, bad?: boolean) => set({ text, bad, k: Date.now() }), []);
  useEffect(() => { if (!t) return; const h = setTimeout(() => set(null), t.bad ? 8000 : 3500); return () => clearTimeout(h); }, [t]);
  return <ToastCtx.Provider value={show}>{children}<div className="toasts" role="status" aria-live="polite">{t && <div key={t.k} className={t.bad ? 'toast bad' : 'toast'}>{t.text}<button className="link" onClick={() => set(null)}>Close</button></div>}</div></ToastCtx.Provider>;
}
/** Runs a save, blocks a second click while it is running, and reports the outcome. */
export function useAction() {
  const toast = useToast(), [busy, setBusy] = useState(false), lock = useRef(false);
  const run = useCallback(async (fn: () => Promise<unknown>, done?: string) => {
    if (lock.current) return false;
    lock.current = true; setBusy(true);
    try { await fn(); if (done) toast(done); return true; } catch (e) { toast((e as Error).message, true); return false; } finally { lock.current = false; setBusy(false); }
  }, [toast]);
  // Quick edits one after another: each waits for the one before, none is dropped.
  const line = useRef<Promise<unknown>>(Promise.resolve());
  const queue = useCallback((fn: () => Promise<unknown>, done?: string) => {
    const p = line.current.then(async () => { try { await fn(); if (done) toast(done); return true; } catch (e) { toast((e as Error).message, true); return false; } });
    line.current = p; return p;
  }, [toast]);
  return { busy, run, queue };
}

export function Head({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return <header className="head"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{children && <div className="actions">{children}</div>}</header>;
}
const STATUS: Record<string, [string, string]> = {
  draft: ['Pricing', 'amber'], approved: ['Approved', 'green'], sent: ['Sent to customer', 'green'], ordered: ['PO received', 'green'], lost: ['Lost', 'grey'], superseded: ['Old revision', 'grey'],
  pending_sap: ['Waiting for SAP no.', 'amber'], raised: ['Raised to plant', 'green'], done: ['Completed', 'grey'],
};
export const Status = ({ s }: { s: string }) => <span className={`pill ${STATUS[s]?.[1] ?? 'grey'}`}>{STATUS[s]?.[0] ?? s}</span>;
export const Load = ({ error }: { error?: string }) => error ? <div className="empty" role="alert">{error}</div> : <div className="wait" role="status" aria-label="Loading">{[38, 100, 100, 100, 100].map((w, i) => <i key={i} style={{ width: `${w}%` }} />)}</div>;
/** A button that asks once more in place before it does something that is hard to undo. */
export function Sure({ children, ask, onYes, disabled, plain }: { plain?: boolean; children: ReactNode; ask: string; onYes: () => unknown; disabled?: boolean }) {
  const [on, set] = useState(false);
  useEffect(() => { if (!on) return; const t = setTimeout(() => set(false), 4000); return () => clearTimeout(t); }, [on]);
  return <button type="button" className={plain ? (on ? 'btn sure' : 'btn') : on ? 'link danger sure' : 'link danger'} disabled={disabled} onBlur={() => set(false)} onClick={() => { if (on) { set(false); onYes(); } else set(true); }}>{on ? ask : children}</button>;
}
export type Step = { name: string; note?: ReactNode; state: 'done' | 'now' | 'todo' | 'off' };
/** Where this enquiry or order stands, and the one thing to do next. */
export function Steps({ steps, next, children }: { steps: Step[]; next?: ReactNode; children?: ReactNode }) {
  return <section className="steps card"><ol>{steps.map((s, i) => <li key={s.name} className={s.state} aria-current={s.state === 'now' ? 'step' : undefined}><i aria-hidden>{s.state === 'done' ? '✓' : s.state === 'off' ? '✕' : i + 1}</i><span>{s.name}{s.note && <small>{s.note}</small>}</span></li>)}</ol>
    {(next || children) && <div className="next"><p>{next}</p><div className="row">{children}</div></div>}</section>;
}
/** Press / anywhere to jump to the search box. */
export function Search({ value, onChange, label, placeholder }: { value: string; onChange: (v: string) => void; label: string; placeholder: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === '/' && !e.metaKey && !e.ctrlKey && !(e.target as HTMLElement).closest('input,textarea,select,dialog')) { e.preventDefault(); ref.current?.focus(); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return <input ref={ref} className="search" type="search" aria-label={label} title="Press / to search" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') onChange(''); }} />;
}
/** Long lists draw the first rows at once and the rest when asked. */
export function useMore<T>(rows: T[], size = 100) {
  const [n, set] = useState(size);
  return { rows: rows.slice(0, n), more: rows.length > n && <div className="more"><button type="button" className="btn" onClick={() => set(n + size * 2)}>Show more ({rows.length - n} left)</button></div> };
}
/** The plant's tick on a SAP order, or on one item of it, that it is working on now. Live ones are listed first. */
export function LiveTick({ live, name, url, onChange, text }: { live: unknown; name: string; url: string; onChange: (live: boolean, saved: boolean) => void; text?: string }) {
  const { queue } = useAction();
  return <label className={text ? 'btn tick' : 'tick'} onClick={(e) => e.stopPropagation()} title={live ? 'Live: pinned at the top. Untick to unpin' : 'Tick to pin at the top'}><input type="checkbox" checked={!!live} aria-label={`Live: ${name}`}
    onChange={(e) => { const on = e.target.checked; onChange(on, false); void queue(() => api('PUT', `${url}/live`, { live: on }), on ? `${name} is live and pinned at the top` : `${name} is no longer live`).then(() => onChange(on, true)); }} />{text}</label>;
}
export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;

export function Field({ label, hint, children, wide }: { label: string; hint?: string; children: ReactNode; wide?: boolean }) {
  return <label className={wide ? 'field wide' : 'field'}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}
export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); d.querySelector<HTMLElement>('input:not([type=hidden]),select,textarea')?.focus(); }, []);
  return <dialog ref={ref} className={wide ? 'wide' : ''} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}><div className="dlg-head"><h2>{title}</h2><button type="button" className="link" onClick={onClose}>Close</button></div>{children}</dialog>;
}
/** Enter and the arrow keys move up and down a column, as in Excel. */
export function stepRow(e: React.KeyboardEvent<HTMLInputElement>) {
  if (!['Enter', 'ArrowDown', 'ArrowUp'].includes(e.key)) return false;
  e.preventDefault();
  const td = e.currentTarget.closest('td')!, tr = td.parentElement as HTMLTableRowElement;
  for (let r = tr; ;) {
    r = (e.key === 'ArrowUp' ? r.previousElementSibling : r.nextElementSibling) as HTMLTableRowElement; if (!r) return false;
    const i = r.children[(td as HTMLTableCellElement).cellIndex]?.querySelector('input'); if (i && !i.disabled) { i.focus(); i.select(); return true; }
  }
}
/** A table cell that saves when you leave it. Empty means "use the calculated value", shown as the placeholder. */
export function Cell({ value, auto, onSave, label, num = true, disabled, className = '' }: { value: string | number | null; auto?: string | number | null; onSave: (v: string) => Promise<unknown>; label: string; num?: boolean; disabled?: boolean; className?: string }) {
  const s = value == null ? '' : String(value), [v, set] = useState(s), last = useRef(s);
  useEffect(() => { set(s); last.current = s; }, [s]);
  const save = async (now: string) => { const t = now.trim(); if (t === last.current) return; const was = last.current; last.current = t; if ((await onSave(t)) === false) { last.current = was; set(was); } };
  return <input className={`cell ${num ? 'num' : ''} ${s && auto !== undefined ? 'set' : ''} ${className}`} aria-label={label} inputMode={num ? 'decimal' : undefined} disabled={disabled} value={v} placeholder={auto == null ? '' : String(auto)} title={num ? undefined : v}
    onChange={(e) => set(e.target.value)} onBlur={(e) => save(e.currentTarget.value)} onKeyDown={(e) => { if (['Enter', 'ArrowDown', 'ArrowUp'].includes(e.key)) { if (!stepRow(e)) e.currentTarget.blur(); } if (e.key === 'Escape') set(s); }} />;
}
const STAGES = [['dispatched', 'Dispatched'], ['ready', 'Ready'], ['rework', 'Re-process'], ['awaiting', 'Inspection'], ['process', 'In process'], ['to_cast', 'To cast']] as const;
export function Flow({ l }: { l: any }) {
  const total = STAGES.reduce((s, [k]) => s + Math.max(0, l[k] ?? 0), 0);
  if (!total) return <span className="muted">–</span>;
  const label = STAGES.filter(([k]) => l[k] > 0).map(([k, n]) => `${n} ${Math.round(l[k])}`).join(', ');
  return <span className="flow" role="img" aria-label={label} title={label}>{STAGES.map(([k]) => l[k] > 0 && <i key={k} className={`s-${k}`} style={{ flexGrow: l[k] }} />)}</span>;
}
export const FlowKey = () => <div className="flowkey">{STAGES.map(([k, n]) => <span key={k}><i className={`s-${k}`} />{n}</span>)}</div>;
export const Tabs = ({ tabs, value, onChange }: { tabs: [string, string, number?][]; value: string; onChange: (v: string) => void }) => <div className="tabs" role="group">{tabs.map(([k, n, c]) => <button key={k} type="button" aria-pressed={k === value} onClick={() => onChange(k)}>{n}{c ? <em>{c}</em> : null}</button>)}</div>;

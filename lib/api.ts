'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

export async function api<T = any>(method: string, url: string, body?: unknown): Promise<T> {
  const form = body instanceof FormData;
  let res: Response;
  try {
    res = await fetch('/api' + url, { method, headers: { 'x-app': 'ffp', ...(form || body === undefined ? {} : { 'content-type': 'application/json' }) }, body: form ? body : body === undefined ? undefined : JSON.stringify(body) });
  } catch { throw new Error('No connection to the server. Check the network and try again.'); }
  const data = await res.json().catch(() => null);
  if (res.status === 401 && url !== '/login') { location.href = '/login'; throw new Error('Please sign in'); }
  if (!res.ok) throw new Error(data?.error ?? 'The server is not responding. Nothing was saved.');
  if (method !== 'GET' && !url.startsWith('/log')) dispatchEvent(new Event('ffp:saved'));
  return data as T;
}

// Answers already seen are shown at once while a fresh copy loads behind them. Signing in or out reloads the page, which empties this.
const seen = new Map<string, { data: unknown; text: string; at: number }>(), asking = new Map<string, Promise<unknown>>();
function ask<T>(url: string): Promise<T> {
  const now = asking.get(url); if (now) return now as Promise<T>;
  const p = api<T>('GET', url).then((d) => remember(url, d)).finally(() => { if (asking.get(url) === p) asking.delete(url); });
  asking.set(url, p); return p;
}
/** Keeps the old object when nothing changed, so the screen does not redraw. */
function remember<T>(url: string, data: T): T {
  const text = JSON.stringify(data), old = seen.get(url);
  if (old?.text === text) { old.at = Date.now(); return old.data as T; }
  if (seen.size > 80) seen.delete(seen.keys().next().value!);
  seen.set(url, { data, text, at: Date.now() }); return data;
}
/** Loads a page's data early, when the pointer reaches its link. */
export const preload = (url: string) => { const s = seen.get(url); if (!s || Date.now() - s.at > 10_000) ask(url).catch(() => {}); };

/** Loads a GET address, again whenever it changes, and when the person comes back to the window. Late answers to an old address are ignored. */
export function useApi<T = any>(url: string | null) {
  const [state, setState] = useState<{ url: string | null; data: T | null }>(() => ({ url, data: ((url && seen.get(url)?.data) ?? null) as T | null })), [error, setError] = useState(''), turn = useRef(0);
  const load = useCallback((fresh: boolean) => {
    if (!url) return;
    const n = ++turn.current; if (fresh) asking.delete(url);
    ask<T>(url).then((data) => { if (turn.current === n) { setState((s) => (s.url === url && s.data === data ? s : { url, data })); setError(''); } }, (e) => { if (turn.current === n) setError(e.message); });
  }, [url]);
  useEffect(() => {
    if (!url) return;
    const have = seen.get(url); if (have) setState({ url, data: have.data as T });
    load(false);
    const back = () => { if (document.visibilityState === 'visible' && Date.now() - (seen.get(url)?.at ?? 0) > 10_000) load(false); };
    addEventListener('focus', back); document.addEventListener('visibilitychange', back);
    return () => { turn.current++; removeEventListener('focus', back); document.removeEventListener('visibilitychange', back); };
  }, [url, load]);
  /** Shows an answer the server has just sent back for this address. */
  const put = useCallback((data: T) => { if (!url) return; turn.current++; asking.delete(url); setState({ url, data: remember(url, data) }); setError(''); }, [url]);
  return { data: state.data, error, stale: state.url !== url, reload: useCallback(() => load(true), [load]), put };
}
export function useDebounced<T>(v: T, ms = 250) { const [d, set] = useState(v); useEffect(() => { const t = setTimeout(() => set(v), ms); return () => clearTimeout(t); }, [v, ms]); return d; }

const nf = (d: number) => new Intl.NumberFormat('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
const f0 = nf(0), f1 = nf(1), f2 = nf(2), us = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const int = (n?: number | null) => (n == null ? '–' : f0.format(n));
export const mt = (n?: number | null) => (n == null ? '–' : f1.format(n));
export const dec = (n?: number | null) => (n == null ? '–' : f2.format(n));
export const money = (n: number | null | undefined, cur: string) => (n == null ? '–' : (cur === 'INR' ? f2 : us).format(n));
export const day = (d?: string | null) => (d ? new Date(d.slice(0, 10) + 'T00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '–');
export const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

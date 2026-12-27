'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useState } from 'react';
import { int, mt, useApi } from '@/lib/api';
import { Head, Load, Tabs } from '@/components/ui';
import { Activity, Explorer, Pipeline, Trend, type Place, type Unit } from '@/components/dash';
function Overview() {
  const { data: d, error } = useApi('/dashboard'), sp = useSearchParams(), [unit, setUnit] = useState<Unit>('mt');
  const place: Place = Object.fromEntries(['customer', 'order', 'stage', 'pipe'].map((k) => [k, sp.get(k) ?? undefined]));
  // where you are in the drill-down lives in the address, so the browser's Back button goes up one level
  const go = useCallback((p: Record<string, string | null | undefined>) => {
    const s = new URLSearchParams(location.search); for (const [k, v] of Object.entries(p)) if (v) s.set(k, v); else s.delete(k);
    history.pushState(null, '', s.size ? `?${s}` : location.pathname);
  }, []);
  if (!d) return <Load error={error} />;
  return <><Head title="Overview" sub={<>{mt(d.plant.balance_mt ?? 0)} MT ({int(d.plant.balance ?? 0)} pcs) still to be dispatched on open orders. <Link href="/idle">{mt(d.idle.mt ?? 0)} MT of finished idle stock</Link> is free to use.</>}><Tabs value={unit} onChange={(v) => setUnit(v as Unit)} tabs={[['mt', 'Weight (MT)'], ['pcs', 'Pieces']]} /></Head>
    {d.counts && <Pipeline counts={d.counts} place={place} go={go} />}
    <div className="cols even"><Explorer place={place} go={go} unit={unit} /><Trend place={place} unit={unit} label={place.order ? 'For the chosen order' : place.customer ? `For ${place.customer}` : 'All customers'} /></div>
    <Activity /></>;
}
export default function Page() { return <Suspense><Overview /></Suspense>; }

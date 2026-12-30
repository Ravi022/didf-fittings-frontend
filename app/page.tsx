'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useState } from 'react';
import { int, mt, useApi } from '@/lib/api';
import { Head, Tabs, useUser } from '@/components/ui';
import { Explorer, Pipeline, Trend, type Place, type Unit } from '@/components/dash';
import WelcomeBanner from '@/components/WelcomeBanner';
import './overview.css';
function Overview() {
  const user = useUser();
  const { data: d, error, reload } = useApi('/dashboard'), sp = useSearchParams(), [unit, setUnit] = useState<Unit>('mt');
  const place: Place = Object.fromEntries(['customer', 'order', 'stage', 'pipe'].map((k) => [k, sp.get(k) ?? undefined]));
  // where you are in the drill-down lives in the address, so the browser's Back button goes up one level
  const go = useCallback((p: Record<string, string | null | undefined>) => {
    const s = new URLSearchParams(location.search); for (const [k, v] of Object.entries(p)) if (v) s.set(k, v); else s.delete(k);
    history.pushState(null, '', s.size ? `?${s}` : location.pathname);
  }, []);
  const plant = d?.plant, idle = d?.idle;
  const counts = d ? d.counts : ['plant', 'inspection'].includes(user.role) ? null : {};
  const summary = [
    { label: 'Balance to dispatch', weight: plant?.balance_mt, pieces: plant?.balance, note: 'Across all open orders', primary: true },
    { label: 'Ready to dispatch', weight: plant?.ready_mt, pieces: plant?.ready, note: 'On open orders', stage: 'ready' },
    { label: 'Awaiting inspection', weight: plant?.awaiting_mt, pieces: plant?.awaiting, note: 'On open orders', stage: 'awaiting' },
    { label: 'Finished idle stock', weight: idle?.mt, pieces: idle?.pcs, note: 'Available to use', href: '/idle', measure: 'finish' },
  ];

  return (
    <div className="overview">
      <Head title="Management overview">
        <div className="overview-units" role="group" aria-label="Display unit">
          <Tabs value={unit} onChange={(v) => setUnit(v as Unit)} tabs={[['mt', 'Weight (MT)'], ['pcs', 'Pieces']]} />
        </div>
      </Head>
      <WelcomeBanner
        name={user.name}
        awaitingMT={d ? plant?.awaiting_mt ?? 0 : null}
        readyMT={d ? plant?.ready_mt ?? 0 : null}
      />
      {!d && error && <div className="note bad" role="alert">
        Could not load the overview totals. <button type="button" className="link" onClick={reload}>Retry</button>
      </div>}
      <dl className="overview-summary" aria-label="Plant totals" aria-busy={!d && !error}>
        {summary.map(({ label, weight, pieces, note, href, primary, stage, measure }) => (
          <div key={label} className={primary ? 'summary-primary' : undefined} data-stage={stage} data-measure={measure}>
            <dt>{href ? <Link href={href}>{label}</Link> : label}</dt>
            <dd>
              <strong>{unit === 'mt' ? mt(d ? weight ?? 0 : null) : int(d ? pieces ?? 0 : null)} <span>{unit === 'mt' ? 'MT' : 'pcs'}</span></strong>
              <small>{unit === 'mt' ? `${int(d ? pieces ?? 0 : null)} pcs` : `${mt(d ? weight ?? 0 : null)} MT`}</small>
            </dd>
            <dd className="muted">{note}</dd>
          </div>
        ))}
      </dl>
      <div className="overview-charts">
        <Explorer place={place} go={go} unit={unit} />
        <Trend place={place} unit={unit} label={place.order ? 'For the chosen order' : place.customer ? `For ${place.customer}` : 'All customers'} />
      </div>
      {counts && <Pipeline counts={counts} place={place} go={go} />}
    </div>
  );
}
export default function Page() { return <Suspense><Overview /></Suspense>; }

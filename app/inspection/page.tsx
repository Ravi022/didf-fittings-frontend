'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { EntryGrid, Log, Sheet } from '@/components/entry';
import { can, Empty, Head, Tabs, useUser } from '@/components/ui';
function Inner() {
  const sp = useSearchParams(), want = sp.get('tab'), find = sp.get('q') ?? '', router = useRouter(), u = useUser(), insp = can(u, 'inspection'), plant = can(u, 'plant');
  const tabs: [string, string][] = [...(insp ? [['awaiting', 'Awaiting inspection'], ['sheet', 'Upload Excel sheet']] : []), ...(plant ? [['rework', 'Re-process']] : []), ...(insp ? [['log', 'Entries by date']] : [])] as [string, string][];
  if (!tabs.length) return <Empty>Your login does not have access to this.</Empty>;
  const tab = tabs.some(([k]) => k === want) ? want! : tabs[0][0];
  return <><Head title={insp ? 'Inspection & packing' : 'Re-process'} sub={tab === 'rework' ? 'Rejected pieces wait here. When corrected they go back for inspection; scrapped pieces go back to casting.' : 'Accepted pieces are packed and become ready to dispatch. Rejected pieces go to re-process.'} />
    {tabs.length > 1 && <Tabs value={tab} onChange={(t) => router.replace(`/inspection?tab=${t}`)} tabs={tabs} />}
    {tab === 'rework' && <EntryGrid key={`r${find}`} find={find} live={[['rework', 'in re-process']]} stage="rework" show={[['rework', 'In re-process', 'rework_ok']]} inputs={[{ type: 'rework_ok', label: 'Corrected' }, { type: 'rework_scrap', label: 'Scrapped' }]} limit={{ types: ['rework_ok', 'rework_scrap'], from: 'rework', name: 'in re-process' }} empty="Nothing is in re-process." />}
    {tab === 'awaiting' && <EntryGrid key={`a${find}`} find={find} stage="awaiting" show={[['balance', 'Balance'], ['awaiting', 'Awaiting', 'accept']]} inputs={[{ type: 'accept', label: 'Accepted' }, { type: 'insp_reject', label: 'Rejected' }]} limit={{ types: ['accept', 'insp_reject'], from: 'awaiting', name: 'awaiting inspection' }} empty="Nothing is waiting for inspection." />}
    {tab === 'sheet' && <Sheet insp />}{tab === 'log' && <Log />}</>;
}
export default function Page() { return <Suspense><Inner /></Suspense>; }

'use client';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { EntryGrid, Log, Sheet } from '@/components/entry';
import { Head, Tabs } from '@/components/ui';
function Plant() {
  const [tab, setTab] = useState('grid'), find = useSearchParams().get('q') ?? '';
  return <><Head title="Plant entry" sub="Record casting, casting rejection and finish for each order line. Castings beyond what the order needs go to idle stock by themselves." /><Tabs value={tab} onChange={setTab} tabs={[['grid', 'Enter quantities'], ['sheet', 'Upload Excel sheet'], ['log', 'Entries by date']]} />
    {tab === 'grid' && <EntryGrid key={find} find={find} live={[['to_cast', 'to cast'], ['process', 'in process']]} stage="open" show={[['balance', 'Balance'], ['to_cast', 'To cast', 'cast'], ['process', 'In process', 'finish']]} inputs={[{ type: 'cast', label: 'Casting' }, { type: 'reject', label: 'Rejection' }, { type: 'finish', label: 'Finish' }]} limit={{ types: ['reject', 'finish'], from: 'process', plus: 'cast', name: 'in process' }} empty="No open lines." />}{tab === 'sheet' && <Sheet />}{tab === 'log' && <Log />}</>;
}
export default function Page() { return <Suspense><Plant /></Suspense>; }

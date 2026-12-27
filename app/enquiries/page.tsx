'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { preload, useApi, int, day, money, dec } from '@/lib/api';
import { Empty, Head, Load, Search, Status, Tabs, useMore } from '@/components/ui';
function List() {
  const { data, error } = useApi<any[]>('/enquiries'), router = useRouter(), tab = useSearchParams().get('status') ?? 'all', [q, setQ] = useState('');
  const count = (k: string) => data!.filter((e) => e.status === k).length;
  const rows = (data ?? []).filter((e) => (tab === 'all' || e.status === tab) && q.toLowerCase().split(/\s+/).every((t) => `${e.enq_no} ${e.customer} ${e.project ?? ''} ${e.sales_person ?? ''} ${e.place ?? ''}`.toLowerCase().includes(t)));
  const list = useMore(rows);
  if (!data) return <Load error={error} />;
  return <><Head title="Enquiries & quotations" sub="Every enquiry is priced as soon as it is entered."><a className="btn" href="/api/enquiries/register.xlsx">Download register</a><Link className="btn main" href="/enquiries/new">New enquiry</Link></Head>
    <div className="row" style={{ justifyContent: 'space-between' }}><Tabs value={tab} onChange={(v) => router.replace(v === 'all' ? '/enquiries' : `/enquiries?status=${v}`)} tabs={[['all', 'All'], ['draft', 'Pricing', count('draft')], ['approved', 'Approved', count('approved')], ['sent', 'Sent', count('sent')], ['ordered', 'PO received', count('ordered')], ['lost', 'Lost', count('lost')]]} /><Search label="Search enquiries" placeholder="Search customer, project, number" value={q} onChange={setQ} /></div>
    <div className="scroll">{rows.length ? <table><thead><tr><th>Enquiry</th><th>Customer</th><th>Project</th><th>Sales person</th><th className="n">Items</th><th className="n">Pcs</th><th className="n">Weight kg</th><th className="n">Value</th><th>Status</th></tr></thead><tbody>{list.rows.map((e) => <tr key={e.id} className="go" onPointerEnter={() => preload(`/enquiries/${e.id}`)} onClick={() => router.push(`/enquiries/${e.id}`)}><td className="nowrap"><Link href={`/enquiries/${e.id}`} onClick={(x) => x.stopPropagation()}>{e.enq_no}</Link><small>{day(e.received)}</small></td><td>{e.customer}<small>{e.place}</small></td><td>{e.project}</td><td>{e.sales_person}</td><td className="n">{e.lines}</td><td className="n">{int(e.qty)}</td><td className="n">{dec(e.weight)}</td><td className="n">{e.currency} {money(e.amount, e.currency)}</td><td><Status s={e.status} />{e.status === 'draft' && e.problems > 0 && <small>{e.problems} need attention</small>}</td></tr>)}</tbody></table> : <Empty>{data.length ? 'No enquiry matches.' : <>No enquiries yet. <Link href="/enquiries/new">Add the first one</Link>.</>}</Empty>}{list.more}</div></>;
}
export default function Page() { return <Suspense><List /></Suspense>; }

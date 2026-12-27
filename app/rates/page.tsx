'use client';
import { useState } from 'react';
import { api, int, useApi, useDebounced } from '@/lib/api';
import { Cell, Empty, Field, Head, Load, Search, Tabs, useAction } from '@/components/ui';
const T: Record<string, { name: string; keys: [string, string][]; vals: [string, string][]; help: string }> = {
  categories: { name: 'Fitting types', keys: [['name', 'Type']], vals: [['cost_per_kg', 'Casting cost Rs/kg'], ['main_gaskets', 'Main size gaskets'], ['branch_gaskets', 'Branch gaskets']], help: 'Casting cost above the base cost is added to the selling price.' },
  gasket_rates: { name: 'Gaskets', keys: [['dn', 'DN']], vals: [['rate', 'Rate Rs']], help: 'Multiplied by the gasket factor in the pricing inputs.' },
  barrels: { name: 'Pipe barrel', keys: [['class', 'Class'], ['dn', 'DN']], vals: [['rate', 'Rate Rs/kg'], ['kg_m', 'Weight kg/m'], ['gasket_pct', 'Gasket %']], help: 'Transfer price and weight per metre of bare pipe.' },
  process_costs: { name: 'Welding & threading', keys: [['process', 'Process'], ['dn', 'DN']], vals: [['cost', 'Cost Rs/pipe']], help: 'Charged once per flanged pipe.' },
  flange_weights: { name: 'Flange weights', keys: [['dn', 'DN'], ['pn', 'PN']], vals: [['kg', 'Weight kg']], help: 'Used to calculate the weight of welded and threaded pipe.' },
};
export default function Rates() {
  const [tab, setTab] = useState('items'), { data, error, reload } = useApi('/masters'), { busy, queue } = useAction(), t = T[tab], [dn, setDn] = useState('');
  if (!data) return <Load error={error} />;
  const save = (row: any) => queue(async () => { await api('PUT', `/masters/${tab}`, row); reload(); }, 'Rate saved');
  return <><Head title="Rates & weights" sub="Changes apply to quotations still being priced. Approved quotations keep their prices." /><Tabs value={tab} onChange={(v) => { setTab(v); setDn(''); }} tabs={[['items', 'Item weights'], ...Object.entries(T).map(([k, v]) => [k, v.name] as [string, string])]} />
    {tab === 'items' ? <Items info={data.items} /> : <><p className="muted">{t.help}</p><input className="search" type="search" aria-label="Filter" placeholder="Filter" value={dn} onChange={(e) => setDn(e.target.value)} /><div className="scroll"><table><thead><tr>{t.keys.map(([k, n]) => <th key={k}>{n}</th>)}{t.vals.map(([k, n]) => <th key={k} className="n">{n}</th>)}</tr></thead><tbody>{data[tab].filter((r: any) => !dn || t.keys.map(([k]) => r[k]).join(' ').toLowerCase().includes(dn.toLowerCase())).map((r: any) => <tr key={t.keys.map(([k]) => r[k]).join('|')}>{t.keys.map(([k]) => <td key={k}>{r[k]}</td>)}{t.vals.map(([k, n]) => <td key={k} className="n"><Cell label={n} value={r[k]} onSave={(v) => save({ ...r, [k]: v })} /></td>)}</tr>)}</tbody></table></div>
      <form key={tab} className="card" onSubmit={async (e) => { e.preventDefault(); const f = e.currentTarget; if (await save(Object.fromEntries(new FormData(f)))) f.reset(); }}><h2>Add a row</h2><div className="grid">{[...t.keys, ...t.vals].map(([k, n]) => <Field key={k} label={n}>{k === 'process' ? <select name={k}><option>WELDING EXPORT</option><option>WELDING DOMESTIC</option><option>THREADING</option></select> : <input name={k} type={['name', 'class'].includes(k) ? 'text' : 'number'} step="any" required />}</Field>)}</div><div className="dlg-foot"><button className="btn" disabled={busy}>Add</button></div></form></>}</>;
}
function Items({ info }: { info: any }) {
  const [q, setQ] = useState(''), dq = useDebounced(q), { data, error, reload } = useApi<any[]>(`/items?q=${encodeURIComponent(dq)}`), { busy, queue } = useAction();
  const save = (b: any) => queue(async () => { await api('PUT', '/items', b); reload(); }, 'Weight saved');
  return <><p className="muted">{int(info.n)} items, {int(info.missing)} without a weight. Items without a weight are listed first.</p><Search label="Search items" placeholder="Search, e.g. adaptor 500 pn-16" value={q} onChange={setQ} />{!data ? <Load error={error} /> : <div className="scroll">{data.length ? <table><thead><tr><th>Item</th><th>Material code</th><th className="n">Weight kg</th></tr></thead><tbody>{data.map((i) => <tr key={i.id}><td>{i.description}</td><td>{i.code}</td><td className="n"><Cell label="Weight" value={i.weight} onSave={(weight) => save({ description: i.description, weight })} /></td></tr>)}</tbody></table> : <Empty>No item matches.</Empty>}</div>}
    <form className="card" onSubmit={async (e) => { e.preventDefault(); const f = e.currentTarget; if (await save(Object.fromEntries(new FormData(f)))) f.reset(); }}><h2>Add an item</h2><div className="grid"><Field label="Description"><input name="description" required /></Field><Field label="Material code"><input name="code" /></Field><Field label="Weight per piece kg"><input name="weight" type="number" step="any" min={0} required /></Field></div><div className="dlg-foot"><button className="btn" disabled={busy}>Add</button></div></form></>;
}

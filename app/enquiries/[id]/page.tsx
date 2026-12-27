'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, dec, int, money, today, useApi, day } from '@/lib/api';
import { AddItems } from '@/components/add-items';
import { ParamFields, TermFields } from '@/components/params';
import { can, Cell, Dialog, Field, Head, Load, Status, Steps, Sure, useAction, useUser, type Step } from '@/components/ui';

export default function Enquiry() {
  const { id } = useParams<{ id: string }>(), { data, error, put } = useApi(`/enquiries/${id}`), u = useUser(), { busy, run, queue } = useAction(), [dlg, setDlg] = useState('');
  if (!data) return <Load error={error} />;
  const { enquiry: e, quotation: q, order } = data, cur = q.params.currency, exp = cur !== 'INR', draft = q.status === 'draft', price = can(u, 'pricing'), t = q.totals;
  const act = (fn: () => Promise<any>, done?: string) => run(async () => { put(await fn()); }, done);
  const line = (l: any, k: string) => (v: string) => queue(async () => { put(await api('PATCH', `/quotations/${q.id}/lines/${l.id}`, { [k]: v })); });
  const post = (a: string, done: string, body = {}) => act(() => api('POST', `/quotations/${q.id}/${a}`, body), done);
  const needAdmin = q.below > 0 && u.role !== 'admin';
  const at = ({ draft: 1, approved: 3, sent: 4, ordered: 5, lost: 4 } as Record<string, number>)[q.status] ?? 1;
  const steps = ['Enquiry', 'Pricing', 'Approved', 'Sent to customer', 'PO received'].map((name, i): Step => (q.status === 'lost' && i === 4 ? { name: 'Lost', state: 'off' } : { name: i === at ? ['', 'Pricing', '', 'Send to customer', 'Waiting for PO'][i] || name : name, state: i < at ? 'done' : i === at ? 'now' : 'todo' }));
  const next = q.status === 'lost' ? 'The customer did not order. Revise to quote again.' : q.status === 'approved' ? 'Next: send the quotation to the customer, then mark it as sent.' : q.status === 'sent' ? 'Next: when the customer orders, enter their PO.'
    : order ? (order.status === 'pending_sap' ? 'Next: open the order, enter the SAP number and raise it to the plant.' : 'The order is with the plant.')
    : !q.lines.length ? 'Next: add at least one item below.' : q.problems > 0 ? <b className="err">{q.problems} item{q.problems > 1 ? 's need' : ' needs'} a value before approval. The reason is shown in red in the table.</b>
    : q.freight_missing ? <b className="err">Freight by {q.params.mode.toLowerCase()} is not entered yet. {price ? 'Enter it under Pricing inputs and terms.' : 'The pricing desk enters it.'}</b>
    : <>{price ? 'Next: check the prices, then approve.' : 'Next: the pricing desk checks the prices and approves.'}{q.below > 0 && ` ${q.below} item${q.below > 1 ? 's are' : ' is'} below the price guideline or priced by hand${needAdmin ? ', so an administrator must approve.' : '.'}`}</>;
  return <><Head title={<>{e.customer} <Status s={q.status} /></>} sub={<>{q.quote_no} · {[e.place, e.project, e.sales_person].filter(Boolean).join(' · ')} · enquiry of {day(e.received)}</>}>
    {draft && <button className="btn" onClick={() => setDlg('details')}>Edit details</button>}
    <a className="btn" href={`/api/quotations/${q.id}/costsheet.xlsx`}>Cost sheet</a>
    {!draft && <><a className="btn" href={`/api/quotations/${q.id}/quotation.xlsx`}>Quotation Excel</a><Link className="btn" href={`/quotations/${q.id}/print`} target="_blank">Print / PDF</Link></>}
    {['approved', 'sent'].includes(q.status) && <><Sure ask="Start a new revision?" plain disabled={busy} onYes={() => post('revise', 'New revision started')}>Revise</Sure><button className="btn danger" onClick={() => setDlg('lost')}>Mark lost</button></>}</Head>
    <Steps steps={steps} next={next}>
      {draft && q.problems > 0 && <button className="btn" onClick={() => { const r = document.querySelector('tr.bad'); r?.scrollIntoView({ block: 'center', behavior: 'smooth' }); r?.querySelector<HTMLInputElement>(`input[aria-label="${/weight/i.test(q.lines.find((l: any) => l.problem)?.problem) ? 'Weight per piece' : 'Item'}"]`)?.focus({ preventScroll: true }); }}>Show the item</button>}
      {draft && price && <button className="btn main" aria-busy={busy} disabled={busy || q.problems > 0 || q.freight_missing || !q.lines.length || needAdmin} onClick={() => post('approve', 'Quotation approved')}>Approve quotation</button>}
      {q.status === 'approved' && <><button className="btn" onClick={() => setDlg('po')}>PO received</button><button className="btn main" aria-busy={busy} disabled={busy} onClick={() => post('sent', 'Marked as sent')}>Mark as sent</button></>}
      {q.status === 'sent' && <button className="btn main" onClick={() => setDlg('po')}>PO received</button>}
      {q.status === 'lost' && <button className="btn main" aria-busy={busy} disabled={busy} onClick={() => post('revise', 'New revision started')}>Revise</button>}
      {order && <Link className="btn main" href={`/orders/${order.id}`}>Open order {order.order_no}</Link>}</Steps>
    {q.lost_reason && <div className="note">Lost: {q.lost_reason}</div>}
    <div className="figs"><div><b>{cur} {money(t.amount, cur)}</b><span>Quotation total</span>{exp && <small>₹ {int(t.amountInr)}</small>}</div><div><b>{dec(t.weight)} kg</b><span>Total weight</span><small>{int(t.qty)} pcs</small></div><div><b>₹ {dec(t.perKg)}</b><span>Selling price per kg</span></div>{exp && <div><b>{cur} {money(t.freight, cur)}</b><span>Freight</span><small>{t.containers} × 20 ft{q.params.mode ? ` by ${q.params.mode.toLowerCase()}` : ''}{t.containers !== t.suggestedContainers ? ` (calculated ${t.suggestedContainers})` : ''}</small></div>}</div>
    <div className="scroll"><table className="tight"><thead><tr><th>BOQ</th><th>Item</th><th className="n">Qty</th><th className="n">Weight/pc kg</th><th className="n">Target NR Rs/kg</th><th>Coating</th><th className="n">Paint Rs/MT</th><th className="n">Rate/pc Rs</th><th className="n">Unit rate {cur}</th><th className="n">Amount {cur}</th>{draft && <th />}</tr></thead>
      <tbody>{q.lines.map((l: any) => <tr key={l.id} className={draft && l.problem ? 'bad' : draft && (l.below || l.manual) ? 'warn' : ''}>
        <td>{draft ? <Cell num={false} label="BOQ no." value={l.boq_no} onSave={line(l, 'boq_no')} /> : l.boq_no}</td>
        <td className="desc">{draft ? <Cell num={false} label="Item" value={l.description} onSave={line(l, 'description')} /> : l.description}{draft && (l.problem || l.warning || l.below) && <small style={{ color: 'inherit', paddingLeft: 7 }}>{l.problem ?? l.warning ?? 'Below the price guideline'}</small>}</td>
        <td className="n">{draft ? <Cell label="Quantity" value={l.qty} onSave={line(l, 'qty')} /> : int(l.qty)}</td>
        <td className="n">{draft ? <Cell label="Weight per piece" value={l.weight_override} auto={l.weight} onSave={line(l, 'weight')} /> : dec(l.weight)}</td>
        <td className="n">{draft && !l.manual ? <Cell label="Target net realisation" disabled={!price} value={l.target_nr} auto={l.nr_kg == null ? null : Number(l.nr_kg.toFixed(2))} onSave={line(l, 'target_nr')} /> : dec(l.nr_kg)}</td>
        <td>{draft ? <Cell num={false} className="name" label="Coating name" value={l.coating_override} auto={l.coating} onSave={line(l, 'coating')} /> : l.coating}</td>
        <td className="n">{draft && !l.manual ? <Cell label="Paint per MT" disabled={!price} value={l.paint_mt} auto={l.paint_rate} onSave={line(l, 'paint_mt')} /> : l.manual ? '–' : dec(l.paint_rate)}</td>
        <td className="n">{draft ? <Cell label="Rate per piece" disabled={!price} value={l.manual_rate} auto={l.rate || null} onSave={line(l, 'manual_rate')} /> : dec(l.rate)}</td>
        <td className="n">{l.problem ? '–' : money(l.unit, cur)}</td><td className="n">{l.problem ? '–' : money(l.amount, cur)}</td>
        {draft && <td><Sure ask="Remove item?" disabled={busy} onYes={() => act(() => api('DELETE', `/quotations/${q.id}/lines/${l.id}`), 'Item removed')}>Remove</Sure></td>}</tr>)}</tbody>
      <tfoot><tr><td colSpan={2}>Total</td><td className="n">{int(t.qty)}</td><td className="n">{dec(t.weight)}</td><td /><td /><td /><td className="n">{dec(t.inr)}</td><td /><td className="n">{money(t.amount, cur)}</td>{draft && <td />}</tr></tfoot></table></div>
    {draft && <p className="muted">Weight, target NR, coating, paint and rate are filled in automatically. Type over one to fix it for that item (shown in yellow); clear it to go back to the automatic value.</p>}
    {draft && <div className="cols"><section className="card">{price ? <Params key={JSON.stringify(q.params)} q={q} act={act} busy={busy} /> : <><h2>Pricing inputs</h2><p className="muted">The pricing desk sets these.</p></>}</section><section className="card"><h2>Add items</h2><AddItems onAdd={async (lines) => { put(await api('POST', `/quotations/${q.id}/lines`, { lines })); }} /></section></div>}
    {data.revisions.length > 1 && <p className="muted">Earlier revisions: {data.revisions.slice(1).map((r: any) => <span key={r.id}><a href={`/api/quotations/${r.id}/quotation.xlsx`}>R{r.rev} ({day(r.quote_date)})</a> </span>)}</p>}
    {dlg === 'details' && <Details e={e} close={() => setDlg('')} save={(b) => act(() => api('PATCH', `/enquiries/${e.id}`, b), 'Details saved')} />}
    {dlg === 'lost' && <Dialog title="Mark this quotation as lost" onClose={() => setDlg('')}><form onSubmit={async (x) => { x.preventDefault(); if (await post('lost', 'Marked as lost', { reason: new FormData(x.currentTarget).get('r') })) setDlg(''); }}><Field label="Reason"><input name="r" placeholder="Price, delivery, competitor…" /></Field><div className="dlg-foot"><button className="btn main" disabled={busy}>Mark lost</button></div></form></Dialog>}
    {dlg === 'po' && <Po q={q} close={() => setDlg('')} />}</>;
}
function Params({ q, act, busy }: { q: any; act: any; busy: boolean }) {
  const [p, setP] = useState(q.params), [date, setDate] = useState(q.quote_date);
  return <form onSubmit={(e) => { e.preventDefault(); void act(() => api('PATCH', `/quotations/${q.id}`, { params: p, quote_date: date }), 'Prices recalculated'); }}><details><summary>Pricing inputs and terms</summary><Field label="Quotation date"><input type="date" style={{ maxWidth: 200 }} value={date} onChange={(e) => setDate(e.target.value)} required /></Field><br /><ParamFields value={p} onChange={setP} /><TermFields value={p.terms} onChange={(terms) => setP({ ...p, terms })} /><button className="btn main" disabled={busy}>Recalculate</button></details></form>;
}
function Details({ e, close, save }: { e: any; close: () => void; save: (b: any) => Promise<boolean> }) {
  const F: [string, string, string?][] = [['customer', 'Customer'], ['place', 'Place, country'], ['project', 'Project'], ['received', 'Enquiry date', 'date'], ['contact', 'Customer contact'], ['email', 'Customer email', 'email'], ['sales_person', 'Sales person'], ['sales_email', 'Sales person email', 'email']];
  return <Dialog title="Enquiry details" onClose={close}><form onSubmit={async (x) => { x.preventDefault(); if (await save(Object.fromEntries(new FormData(x.currentTarget)))) close(); }}><div className="grid">{F.map(([k, l, t]) => <Field key={k} label={l}><input name={k} type={t ?? 'text'} defaultValue={e[k] ?? ''} required={k === 'customer' || k === 'received'} /></Field>)}</div><div className="dlg-foot"><button className="btn main">Save</button></div></form></Dialog>;
}
function Po({ q, close }: { q: any; close: () => void }) {
  const quoted = () => q.lines.map((l: any) => ({ id: l.id, boq_no: l.boq_no, description: l.description, qty: l.qty, quoted: l.qty, weight: l.weight, coating: l.coating, rate: l.unit, changes: [] }));
  const router = useRouter(), { busy, run } = useAction(), [lines, setLines] = useState<any[]>(quoted), [sheet, setSheet] = useState<any>(null), [show, setShow] = useState<number[]>(() => q.lines.map((_: any, i: number) => i)), cur = q.params.currency, total = lines.reduce((s, l) => s + (Number(l.qty) || 0) * l.rate, 0);
  // after an import the differences come first; the order itself keeps the order of the sheet
  const differs = (l: any) => l.added || l.changes.length > 0 || Number(l.qty) !== l.quoted;
  const load = (file?: File) => { if (!file) return; const d = new FormData(); d.set('file', file); void run(async () => { const r = await api('POST', `/quotations/${q.id}/po-sheet`, d); const list = r.errors.length ? quoted() : r.lines; setSheet(r); setLines(list); setShow(list.map((_: any, i: number) => i).sort((a: number, b: number) => Number(differs(list[b])) - Number(differs(list[a])))); }); };
  return <Dialog title="Customer PO received" wide onClose={close}><form onSubmit={(e) => { e.preventDefault(); const b = Object.fromEntries(new FormData(e.currentTarget)); void run(async () => { const r = await api('POST', `/quotations/${q.id}/order`, { ...b, lines: lines.map(({ id, boq_no, description, qty, weight, coating, rate }) => ({ id, boq_no, description, qty, weight, coating, rate })) }); router.push(`/orders/${r.id}`); }); }}>
    <div className="grid"><Field label="PO number"><input name="po_no" required autoFocus /></Field><Field label="PO date"><input name="po_date" type="date" defaultValue={today()} required /></Field><Field label="Delivery date"><input name="delivery_date" type="date" /></Field><Field label="Inspection agency"><input name="inspection_agency" placeholder="SGS, TPI…" /></Field></div>
    <details style={{ marginTop: 16 }}><summary>PO is different from the quotation</summary><div className="stack">
      <p className="muted">Download the sheet, change it to match the PO (add, remove or change items), then import it. If only quantities changed, you can type them below.</p>
      <div className="row"><a className="btn" href={`/api/quotations/${q.id}/po-sheet.xlsx`} download>Download PO sheet</a><label className="btn filebtn" aria-busy={busy}>{busy ? 'Please wait…' : 'Import edited sheet'}<input type="file" accept=".xlsx" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; load(f); }} /></label>{sheet && <button type="button" className="link" onClick={() => { setSheet(null); setLines(quoted()); setShow(q.lines.map((_: any, i: number) => i)); }}>Back to the quoted items</button>}</div>
      {sheet?.errors.length > 0 && <div className="note" role="alert"><b>The sheet was not used.</b> Correct {sheet.errors.length === 1 ? 'this' : 'these'} and import it again:<ul>{sheet.errors.map((x: string) => <li key={x}>{x}</li>)}</ul></div>}
      {sheet && !sheet.errors.length && <div className="note ok" role="status">{sheet.added + sheet.removed + sheet.changed ? `Sheet read: ${sheet.added} added, ${sheet.removed} not ordered, ${sheet.changed} changed. Check the items below, then create the order.` : 'Sheet read: everything is the same as the quotation.'}</div>}
      {sheet && !sheet.errors.length && (sheet.cheaper > 0 || sheet.warnings.length > 0) && <div className="note">Please check:<ul>{sheet.cheaper > 0 && <li>{sheet.cheaper} item(s) have a lower rate than the approved quotation.</li>}{sheet.warnings.map((x: string) => <li key={x}>{x}</li>)}</ul></div>}
      <div className="scroll" style={{ maxHeight: 320 }}><table><thead><tr><th>Item</th><th className="n">Quoted</th><th className="n">PO qty (0 = not ordered)</th><th className="n">Unit rate {cur}</th><th className="n">Amount {cur}</th></tr></thead><tbody>{show.map((i) => { const l = lines[i], none = Number(l.qty) === 0; return <tr key={i} className={differs(l) ? 'warn' : ''}><td>{l.description} {l.added ? <span className="pill green">Added</span> : none ? <span className="pill grey">Not ordered</span> : null}{l.changes.length > 0 && <small>{l.changes.join(' · ')}</small>}</td><td className="n">{l.added ? '–' : int(l.quoted)}</td><td className="n"><input className="qty" type="number" min={0} step={1} required aria-label={`PO quantity ${l.description}`} value={l.qty} onChange={(e) => setLines(lines.map((x, k) => (k === i ? { ...x, qty: e.target.value } : x)))} /></td><td className="n">{money(l.rate, cur)}</td><td className="n">{money((Number(l.qty) || 0) * l.rate, cur)}</td></tr>; })}</tbody>
        <tfoot><tr><td colSpan={3}>PO total{Math.abs(total - q.totals.amount) >= 0.005 && <span className="muted"> (quoted {money(q.totals.amount, cur)})</span>}</td><td /><td className="n">{money(total, cur)}</td></tr></tfoot></table></div></div></details>
    <div className="dlg-foot"><button className="btn main" aria-busy={busy} disabled={busy}>Create order</button></div></form></Dialog>;
}

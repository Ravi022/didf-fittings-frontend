'use client';
import { useParams } from 'next/navigation';
import { useEffect } from 'react';
import { useApi, money } from '@/lib/api';
import { Load } from '@/components/ui';
export default function Print() {
  const { id } = useParams<{ id: string }>(), { data, error } = useApi(`/quotations/${id}`);
  useEffect(() => { if (data) document.title = `RML QTN-${data.enquiry.enq_no}-${data.enquiry.customer}`; }, [data]);
  if (!data) return <Load error={error} />;
  const { enquiry: e, quotation: q } = data, cur = q.params.currency;
  return <><div className="printbar"><button className="btn main" onClick={() => print()}>Print or save as PDF</button></div><div className="sheet">
    {q.status === 'draft' && <p style={{ textAlign: 'center', color: 'var(--red)', fontWeight: 600 }}>DRAFT – NOT APPROVED</p>}
    <div className="lh"><img src="/logo.jpeg" alt="" /><div><b>QUOTATION</b><h1>RASHMI METALIKS LIMITED</h1><div>REGD. &amp; CORPORATE OFFICE : PREMLATA BUILDING, 39, SHAKESPEARE SARANI<br />6TH FLOOR, KOLKATA - 700 017, INDIA. TEL.: (033) 22894255/56, FAX: 2289-4254<br />Website : www.rashmigroup.com ● CIN No. - U27109WB2004PLC097737</div></div></div>
    <div className="two"><div><b>Quotation No. : {q.quote_no}</b></div><div><b>Date : {q.quote_date.split('-').reverse().join('/')}</b></div></div>
    <div className="two"><div><b>Customer Details</b><div style={{ fontSize: 14, fontWeight: 600 }}>{e.customer}</div><b>{e.place}</b><dl><dt>Contact</dt><dd>: {e.contact}</dd><dt>Email ID</dt><dd>: {e.email}</dd></dl></div><div><b>Other Details</b><dl><dt>Project</dt><dd>: {e.project}</dd><dt>Incoterm</dt><dd><b>: {q.params.incoterm} {q.params.port}</b></dd><dt>Contact</dt><dd>: {e.sales_person}</dd><dt>Email ID</dt><dd>: {e.sales_email}</dd></dl></div></div>
    <table><thead><tr><th>BOQ Item No.</th><th>Material Description</th><th>Standard &amp; Coating</th><th>HSN Code</th><th>UOM</th><th>Qty</th><th>Unit Rate ({cur})</th><th>Total Amount ({cur})</th></tr></thead><tbody>{q.lines.map((l: any, i: number) => <tr key={l.id}><td style={{ textAlign: 'center' }}>{l.boq_no ?? i + 1}</td><td>{l.description}</td><td>{q.params.standard} {l.coating}</td><td>{l.hsn}</td><td>Nos</td><td className="n">{l.qty}</td><td className="n">{money(l.unit, cur)}</td><td className="n">{money(l.amount, cur)}</td></tr>)}<tr><td colSpan={5} style={{ textAlign: 'center' }}><b>Total</b></td><td className="n"><b>{q.totals.qty}</b></td><td /><td className="n"><b>{money(q.totals.amount, cur)}</b></td></tr></tbody></table>
    <div className="foot"><b>Total Amount in Words: {q.words}</b></div><div className="foot"><b>Terms &amp; Conditions :</b><dl>{q.terms.map(([k, v]: [string, string]) => [<dt key={k}>{k}</dt>, <dd key={k + 'v'}>: {v}</dd>])}</dl></div>
    <div className="foot" style={{ display: 'flex', justifyContent: 'space-between' }}><div>GSTIN : 19AACCR7183E1Z6<br />PAN No : AACCR7183E<br />CIN No : U27109WB2004PLC097737</div><div style={{ textAlign: 'center' }}><b>For Rashmi Metaliks Limited</b><div style={{ height: 50 }} />Authorized Signatory</div></div></div></>;
}

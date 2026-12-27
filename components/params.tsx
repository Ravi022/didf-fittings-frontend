'use client';
import { Field } from './ui';
type F = [key: string, label: string, kind?: 'n' | 'b' | 't' | string[], hint?: string];
const FREIGHT = 'Added for CIF, CFR, DAP and DDP exports';
// NR and paint are set on each item, so a quotation does not ask for them; Settings keeps the standard values.
const PER_ITEM = ['fittingNr', 'paintPerMt'];
export const GROUPS: [string, F[]][] = [
  ['Currency and freight', [['fx', 'Exchange rate (INR)'], ['fobMarkup', 'FOB mark-up factor', 'n', '1.05 adds 5%'], ['incoterm', 'Incoterm', 't'], ['port', 'Port / place', 't'], ['mode', 'Mode', ['Air', 'Water', 'Road']], ['freightAir', 'Freight per 20 ft container, by air', 'n', FREIGHT], ['freightWater', 'Freight per 20 ft container, by water', 'n', FREIGHT], ['freightRoad', 'Freight per 20 ft container, by road', 'n', FREIGHT], ['containers', 'Containers', 'n', 'Leave empty to calculate'], ['containerMt', 'MT per container'], ['packAllowancePct', 'Packing allowance %']]],
  ['Fittings', [['fittingNr', 'Standard NR, Rs/kg', 'n', 'For items without their own NR'], ['transportFitting', 'Transport, Rs/MT'], ['tpiPct', 'TPI charges %'], ['packingPerKg', 'Packing, Rs/kg'], ['gasket', 'Include rubber gasket', 'b'], ['gasketFactor', 'Gasket factor'], ['boltsPct', 'Nut & bolt %', 'n', 'Hot dip 1, stainless 4'], ['baseCategoryCost', 'Base casting cost, Rs/kg']]],
  ['Flanged pipe', [['pipeFactor', 'NR ÷ cost, cut lengths'], ['fullLengthFactor', 'NR ÷ cost, full length'], ['fullLengthFrom', 'Full length from, mm'], ['flangeRate', 'Flange cost, Rs/kg'], ['transportPipe', 'Transport, Rs/MT'], ['pipeClass', 'Pipe class', ['K9', 'K12']], ['process', 'Welding cost list', ['EXPORT', 'DOMESTIC']], ['pipeGasket', 'Include pipe gasket', 'b']]],
  ['Coating', [['standard', 'Standard', 't'], ['coating', 'Coating name', 't'], ['paintPerMt', 'Standard paint, Rs/MT', 'n', 'For items without their own paint']]],
  ['Commission, payment, tax', [['commissionPct', 'Commission %'], ['commissionBasis', 'Commission on', ['Basic', 'FOR']], ['payment', 'Payment', ['Advance', 'LC', 'BG', 'Credit']], ['creditDays', 'Credit days'], ['gstPct', 'GST %']]],
];
export const TERMS: [string, string][] = [['material', 'Material'], ['coating', 'Coating specification'], ['drilling', 'Machining and drilling'], ['payment', 'Payment term'], ['loadingPort', 'Loading port']];
export function ParamFields({ value, onChange, only }: { value: any; onChange: (v: any) => void; only?: string[] }) {
  const set = (k: string, v: unknown) => onChange({ ...value, [k]: v });
  return <>{GROUPS.map(([g, fs]) => { const show = fs.filter(([k]) => (only ? only.includes(k) : !PER_ITEM.includes(k) && (!/^freight/.test(k) || k === `freight${value.mode}`))); return show.length > 0 && <fieldset key={g}><legend>{g}</legend><div className="grid">{show.map(([k, label, kind = 'n', hint]) => kind === 'b' ? <label key={k} className="checkf"><input type="checkbox" checked={!!value[k]} onChange={(e) => set(k, e.target.checked)} />{label}</label> : <Field key={k} label={label} hint={hint}>{Array.isArray(kind) ? <select value={value[k]} onChange={(e) => set(k, e.target.value)}>{kind.map((o) => <option key={o}>{o}</option>)}</select> : <input type={kind === 't' ? 'text' : 'number'} step="any" value={value[k] ?? ''} onChange={(e) => set(k, e.target.value)} />}</Field>)}</div></fieldset>; })}</>;
}
export const TermFields = ({ value, onChange }: { value: any; onChange: (v: any) => void }) => <fieldset><legend>Quotation terms</legend><div className="grid">{TERMS.map(([k, l]) => <Field key={k} label={l} wide><textarea rows={2} value={value[k] ?? ''} onChange={(e) => onChange({ ...value, [k]: e.target.value })} /></Field>)}</div></fieldset>;

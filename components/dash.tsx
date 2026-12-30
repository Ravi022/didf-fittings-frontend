"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { api, day, int, mt, today, useApi } from "@/lib/api";
import { can, Dialog, Empty, Load, Tabs, useUser } from "./ui";
import { Events } from "./entry";

export type Unit = "mt" | "pcs";
export type Place = {
  customer?: string;
  order?: string;
  stage?: string;
  pipe?: string;
};
type Go = (p: Partial<Record<keyof Place, string | null>>) => void;
const STAGES: [string, string][] = [
  ["to_cast", "To cast"],
  ["process", "In process"],
  ["awaiting", "Awaiting inspection"],
  ["rework", "In re-process"],
  ["ready", "Ready to dispatch"],
];
const RANKED_PREVIEW_SIZE = 5;
const val = (r: any, k: string, u: Unit) =>
  Math.max(0, r?.[u === "mt" ? `${k}_mt` : k] ?? 0);
const show = (n: number, u: Unit) =>
  (u === "mt" ? (n > 0 && n < 0.05 ? "under 0.1" : mt(n)) : int(n)) +
  (u === "mt" ? " MT" : " pcs");
const scopeOf = (p: Place) =>
  `${p.customer ? `&customer=${encodeURIComponent(p.customer)}` : ""}${p.order ? `&order=${p.order}` : ""}`;

function ChartTableToggle({
  showingTable,
  onToggle,
}: {
  showingTable: boolean;
  onToggle: () => void;
}) {
  return (
    <button type="button" className="btn small" onClick={onToggle}>
      {showingTable ? "Show as chart" : "Show as table"}
    </button>
  );
}

/** One small box that follows the pointer, or sits by the bar that has the keyboard. */
function useTip() {
  const [t, set] = useState<{ x: number; y: number; body: ReactNode } | null>(
    null,
  );
  const bind = (body: ReactNode) => ({
    onPointerMove: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse") set({ x: e.clientX, y: e.clientY, body });
    },
    onPointerLeave: () => set(null),
    onBlur: () => set(null),
    onFocus: (e: React.FocusEvent) => {
      if (!e.currentTarget.matches(":focus-visible")) return;
      const b = e.currentTarget.getBoundingClientRect();
      set({ x: b.left + Math.min(b.width / 2, 200), y: b.top + 8, body });
    },
  });
  const tip = t && (
    <div
      className="tip"
      role="presentation"
      style={{
        left: Math.max(8, Math.min(t.x + 14, innerWidth - 250)),
        ...(t.y > innerHeight - 220
          ? { bottom: innerHeight - t.y + 14 }
          : { top: t.y + 16 }),
      }}
    >
      {t.body}
    </div>
  );
  return { tip, bind, hide: () => set(null) };
}
const TipRows = ({
  title,
  rows,
  foot,
}: {
  title: string;
  rows: [string, string, string?][];
  foot?: string;
}) => (
  <>
    <b>{title}</b>
    {rows.map(([n, v, c]) => (
      <span key={n}>
        {c && <i className={c} />}
        <strong>{v}</strong> {n}
      </span>
    ))}
    {foot && <em>{foot}</em>}
  </>
);

// ---------- sales desk: click a stage to see what is in it
export function Pipeline({
  counts,
  place,
  go,
}: {
  counts: any;
  place: Place;
  go: Go;
}) {
  const at: [string, string, string][] = [
    ["draft", "To price", "Pricing desk checks and approves"],
    ["approved", "To send", "Approved, not sent yet"],
    ["sent", "Waiting for PO", "Customer has the quotation"],
    ["pending_sap", "Waiting for SAP number", "PO received, not yet raised"],
  ];
  const on = at.find(([k]) => k === place.pipe);
  return (
    <section className="card stack">
      <h2>Sales desk</h2>
      <div className="pipe">
        {at.map(([k, n, d]) => (
          <button
            key={k}
            type="button"
            className={counts[k] ? "" : "none"}
            aria-expanded={place.pipe === k}
            onClick={() => go({ pipe: place.pipe === k ? null : k })}
          >
            <b>{int(counts[k])}</b>
            <span>
              {n}
              <small>{d}</small>
            </span>
          </button>
        ))}
      </div>
      {on && <PipeList key={on[0]} k={on[0]} name={on[1]} />}
    </section>
  );
}
function PipeList({ k, name }: { k: string; name: string }) {
  const sap = k === "pending_sap",
    { data, error } = useApi<any[]>(sap ? "/orders" : "/enquiries");
  if (!data) return <Load error={error} />;
  const rows = data.filter((x) => x.status === k);
  return rows.length ? (
    <>
      <div className="scroll in">
        <table>
          <thead>
            <tr>
              <th>{sap ? "Order" : "Enquiry"}</th>
              <th>Customer</th>
              <th className="n">Items</th>
              <th className="n">{sap ? "Weight" : "Value"}</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 8).map((x) => (
              <tr key={x.id}>
                <td className="nowrap">
                  <Link href={sap ? `/orders/${x.id}` : `/enquiries/${x.id}`}>
                    {sap ? x.order_no : x.enq_no}
                  </Link>
                  <small>{day(sap ? x.po_date : x.received)}</small>
                </td>
                <td>
                  {x.customer}
                  {x.project && <small>{x.project}</small>}
                </td>
                <td className="n">{x.lines}</td>
                <td className="n">
                  {sap
                    ? `${mt(x.mt)} MT`
                    : `${x.currency} ${int(Math.round(x.amount ?? 0))}`}
                  {x.problems > 0 && (
                    <small className="err">{x.problems} need attention</small>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > 8 && (
        <Link
          href={sap ? "/orders?status=pending_sap" : `/enquiries?status=${k}`}
        >
          See all {rows.length}
        </Link>
      )}
    </>
  ) : (
    <p className="muted">Nothing here: {name.toLowerCase()} is clear.</p>
  );
}

// ---------- balance: customer, then order, then item
export function Explorer({
  place,
  go,
  unit,
}: {
  place: Place;
  go: Go;
  unit: Unit;
}) {
  const {
      data: d,
      error,
      stale,
      reload,
    } = useApi(`/dashboard/drill?${scopeOf(place).slice(1)}`),
    u = useUser(),
    { tip, bind, hide } = useTip(),
    [table, setTable] = useState(false),
    [all, setAll] = useState(""),
    [item, setItem] = useState<any>(null);
  if (!d)
    return (
      <section className="card stack drill">
        <h2>Balance to dispatch</h2>
        {error ? (
          <div className="empty" role="alert">
            Could not load the dispatch balance.{" "}
            <button type="button" className="link" onClick={reload}>Retry</button>
          </div>
        ) : <Load />}
      </section>
    );
  const st = STAGES.find(([k]) => k === place.stage),
    key = st?.[0] ?? "balance",
    t = d.total,
    sum = STAGES.reduce((s, [k]) => s + val(t, k, unit), 0),
    other: Unit = unit === "mt" ? "pcs" : "mt";
  const size = (r: any) =>
    st ? val(r, key, unit) : STAGES.reduce((s, [k]) => s + val(r, k, unit), 0);
  const rows = d.rows
      .filter((r: any) => (st ? val(r, key, "pcs") > 0 : true))
      .sort(
        (a: any, b: any) =>
          val(b, key, unit) - val(a, key, unit) ||
          val(b, key, "pcs") - val(a, key, "pcs"),
      ),
    max = Math.max(...rows.map(size), 0.0001);
  const here = `${d.level}${place.customer ?? ""}`,
    open = all === here,
    list = open || table ? rows : rows.slice(0, RANKED_PREVIEW_SIZE),
    what = (
      { customer: "customer", order: "order", item: "item" } as Record<
        string,
        string
      >
    )[d.level],
    customer = place.customer ?? d.order?.customer,
    no = d.order?.so_no ?? d.order?.order_no;
  const pick = (r: any) => {
    hide();
    if (d.level === "customer") go({ customer: r.id });
    else if (d.level === "order") go({ order: String(r.id) });
    else setItem(r);
  };
  const note = (r: any) =>
    d.level === "customer"
      ? `${r.orders} ${r.orders === 1 ? "open order" : "open orders"}`
      : d.level === "order"
        ? [
            `${r.items} ${r.items === 1 ? "item" : "items"}`,
            r.delivery_date && `due ${day(r.delivery_date)}`,
          ]
            .filter(Boolean)
            .join(", ")
        : r.line_no
          ? `Line ${r.line_no}`
          : "";
  const job: Record<string, [string, string, string]> = {
    to_cast: ["Enter plant quantities", "/plant", "plant"],
    process: ["Enter plant quantities", "/plant", "plant"],
    awaiting: ["Inspect", "/inspection", "inspection"],
    rework: ["Re-process", "/inspection?tab=rework", "plant"],
    ready: [
      "Dispatch",
      d.order ? `/dispatch?order=${d.order.id}` : "/dispatch",
      "plant",
    ],
  };
  const j =
      st && val(t, key, "pcs") > 0 && can(u, job[key][2]) ? job[key] : null,
    search =
      d.order && key !== "ready"
        ? `${j?.[1].includes("?") ? "&" : "?"}q=${encodeURIComponent(no)}`
        : "";
  return (
    <section className="card stack drill" data-stage={st?.[0]}>
      <div className="between">
        <h2>Balance to dispatch</h2>
        <ChartTableToggle
          showingTable={table}
          onToggle={() => setTable((current) => !current)}
        />
      </div>
      <nav className="crumbs" aria-label="Where you are in the drill-down">
        {customer ? (
          <button
            type="button"
            className="link"
            onClick={() => go({ customer: null, order: null })}
          >
            All customers
          </button>
        ) : (
          <b>All customers</b>
        )}
        {customer && (
          <>
            <i aria-hidden>›</i>
            {place.order ? (
              <button
                type="button"
                className="link"
                onClick={() => go({ customer, order: null })}
              >
                {customer}
              </button>
            ) : (
              <b>{customer}</b>
            )}
          </>
        )}
        {place.order && (
          <>
            <i aria-hidden>›</i>
            <b>Order {no}</b>
          </>
        )}
      </nav>
      <div className={stale ? "stack old" : "stack"} aria-busy={stale}>
        {customer && (
          <div className="lead">
            <b>{show(val(t, "balance", unit), unit)}</b>
            <span>
              {show(val(t, "balance", other), other)} still to be dispatched
            </span>
          </div>
        )}
        <div className="whole" role="group" aria-label="Balance by stage">
          {STAGES.map(([k, n]) => {
            const v = val(t, k, unit);
            return (
              v > 0 && (
                <button
                  key={k}
                  type="button"
                  className={`s-${k} ${st && key !== k ? "dim" : ""}`}
                  style={{ flexGrow: v }}
                  aria-label={`${n}: ${show(v, unit)}, ${Math.round((v / sum) * 100)}%`}
                  aria-pressed={key === k}
                  onClick={() => go({ stage: key === k ? null : k })}
                  {...bind(
                    <TipRows
                      title={n}
                      rows={[
                        [
                          `${Math.round((v / sum) * 100)}% of the work`,
                          show(v, unit),
                        ],
                      ]}
                      foot="Click to see where it is"
                    />,
                  )}
                />
              )
            );
          })}
        </div>
        <div className="stages">
          {STAGES.map(([k, n]) => (
            <button
              key={k}
              data-stage={k}
              type="button"
              aria-pressed={key === k}
              onClick={() => go({ stage: key === k ? null : k })}
            >
              <span>
                <i className={`s-${k}`} />
                {n}
              </span>
              <b>{show(val(t, k, unit), unit)}</b>
              <small>{show(val(t, k, other), other)}</small>
            </button>
          ))}
        </div>
        <div className="between">
          <h3>
            {st ? `${st[1]}, by ${what}` : `By ${what}`}
            <small>
              {d.level === "item"
                ? "Click an item to see its history"
                : `Click ${d.level === "customer" ? "a customer to see its orders" : "an order to see its items"}`}
            </small>
          </h3>
          <div className="row">
            {st && (
              <button
                type="button"
                className="btn small"
                onClick={() => go({ stage: null })}
              >
                Show all stages
              </button>
            )}
            {j && (
              <Link className="btn small main" href={j[1] + search}>
                {j[0]}
              </Link>
            )}
            {d.order && (
              <Link className="btn small" href={`/orders/${d.order.id}`}>
                Open order
              </Link>
            )}
          </div>
        </div>
        {!rows.length ? (
          <Empty>
            {st
              ? `Nothing is ${st[1].toLowerCase()} here.`
              : "Nothing is left to dispatch here."}
          </Empty>
        ) : table ? (
          <div
            className="scroll in stage-table"
            role="region"
            aria-label="Balance to dispatch table"
            tabIndex={0}
          >
            <table>
              <thead>
                <tr>
                  <th>{what[0].toUpperCase() + what.slice(1)}</th>
                  {STAGES.map(([k, n]) => (
                    <th key={k} className={k === key ? "n table-stage" : "n"}>
                      {n}
                    </th>
                  ))}
                  <th className="n table-emphasis">Balance</th>
                </tr>
              </thead>
              <tbody>
                {list.map((r: any) => (
                  <tr key={r.id}>
                    <td>
                      <button
                        type="button"
                        className="link name"
                        onClick={() => pick(r)}
                      >
                        {r.name}
                      </button>
                      <small>{note(r)}</small>
                    </td>
                    {STAGES.map(([k]) => (
                      <td key={k} className={k === key ? "n table-stage" : "n"}>
                        {unit === "mt"
                          ? mt(val(r, k, unit))
                          : int(val(r, k, unit))}
                      </td>
                    ))}
                    <td className="n table-emphasis">
                      {show(val(r, "balance", unit), unit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="bars" data-level={d.level}>
            {list.map((r: any) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => pick(r)}
                  {...bind(
                    <TipRows
                      title={r.name}
                      rows={[
                        ...STAGES.filter(([k]) => val(r, k, "pcs") > 0).map(
                          ([k, n]): [string, string, string] => [
                            n,
                            show(val(r, k, unit), unit),
                            `s-${k}`,
                          ],
                        ),
                        [
                          "balance to dispatch",
                          show(val(r, "balance", unit), unit),
                        ],
                      ]}
                      foot={
                        r.no_weight
                          ? `${r.no_weight} ${r.no_weight === 1 ? "item has" : "items have"} no weight, so MT is not complete`
                          : undefined
                      }
                    />,
                  )}
                >
                  <span className="name">
                    {r.name}
                    <small>{note(r)}</small>
                  </span>
                  <span className="track">
                    <span style={{ width: `${(size(r) / max) * 100}%` }}>
                      {(st ? [st] : STAGES).map(
                        ([k]) =>
                          val(r, k, unit) > 0 && (
                            <i
                              key={k}
                              className={`s-${k}`}
                              style={{ flexGrow: val(r, k, unit) }}
                            />
                          ),
                      )}
                    </span>
                  </span>
                  <span className="v">
                    {unit === "mt" && !val(r, key, "mt") && r.no_weight
                      ? "No weight"
                      : show(val(r, key, unit), unit)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!table && rows.length > RANKED_PREVIEW_SIZE && (
          <div className="more">
            <button
              type="button"
              className="btn small"
              onClick={() => setAll(open ? "" : here)}
            >
              {open
                ? `Show top ${RANKED_PREVIEW_SIZE}`
                : `Show all ${rows.length}`}
            </button>
          </div>
        )}
        {!st && unit === "mt" && t.no_weight > 0 && (
          <p className="muted small">
            {int(t.no_weight)} {t.no_weight === 1 ? "item has" : "items have"}{" "}
            no weight, so MT leaves {t.no_weight === 1 ? "it" : "them"} out.
            Pieces count everything.
          </p>
        )}
        {!st && sum - val(t, "balance", unit) > 0.05 && (
          <p className="muted small">
            The stages add up to {show(sum - val(t, "balance", unit), unit)}{" "}
            more than the balance because some items have more pieces in the
            making than the order still needs.
          </p>
        )}
      </div>
      {tip}
      {item && (
        <Dialog wide title={item.name} onClose={() => setItem(null)}>
          <Events url={`/lines/${item.id}/events`} onChange={reload} />
        </Dialog>
      )}
    </section>
  );
}

// ---------- output over time: month, then day, then the entries
const MEASURES: [string, string, string][] = [
  ["cast", "Cast", "cast"],
  ["finish", "Finished", "finished"],
  ["accept", "Accepted", "accepted"],
  ["dispatch", "Dispatched", "dispatched"],
  ["reject", "Rejected", "rejected"],
];
const iso = (d: Date) =>
    new Date(d.getTime() - d.getTimezoneOffset() * 6e4)
      .toISOString()
      .slice(0, 10),
  at0 = (s: string) => new Date(`${s}T00:00`);
const shift = (s: string, n: number) => {
  const d = at0(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const monthEnd = (m: string) =>
    iso(new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0)),
  monthName = (m: string, long?: boolean) =>
    at0(`${m}-01`).toLocaleDateString("en-GB", {
      month: long ? "long" : "short",
      year: long ? "numeric" : undefined,
    });
const dayName = (s: string, long?: boolean) =>
  at0(s).toLocaleDateString(
    "en-GB",
    long
      ? { weekday: "short", day: "numeric", month: "short", year: "numeric" }
      : { day: "numeric", month: "short" },
  );
const nice = (n: number) => {
  if (n <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(n));
  return ([1, 2, 3, 4, 6, 8, 10].find((x) => x * p >= n) ?? 10) * p;
};
export function Trend({
  place,
  unit,
  label,
}: {
  place: Place;
  unit: Unit;
  label: string;
}) {
  const [range, setRange] = useState("30"),
    [month, setMonth] = useState(""),
    [m, setM] = useState("finish"),
    [pick, setPick] = useState(""),
    [table, setTable] = useState(false),
    { tip, bind, hide } = useTip();
  const now = today(),
    yearly = range === "365" && !month,
    first = yearly
      ? iso(new Date(at0(now).getFullYear(), at0(now).getMonth() - 11, 1))
      : month
        ? `${month}-01`
        : shift(now, 1 - Number(range)),
    last = month ? (monthEnd(month) > now ? now : monthEnd(month)) : now;
  const { data, error, stale } = useApi<any[]>(
    `/dashboard/trend?from=${first}&to=${last}${yearly ? "&by=month" : ""}${scopeOf(place)}`,
  );
  const by = new Map((data ?? []).map((r) => [r.at, r])),
    slots: string[] = [];
  if (yearly)
    for (let i = 11; i >= 0; i--)
      slots.push(
        iso(new Date(at0(now).getFullYear(), at0(now).getMonth() - i, 1)).slice(
          0,
          7,
        ),
      );
  else for (let d = first; d <= last; d = shift(d, 1)) slots.push(d);
  const get = (s: string, k = m) => val(by.get(s), k, unit),
    total = (k: string) => slots.reduce((s, x) => s + get(x, k), 0),
    top = nice(Math.max(...slots.map((s) => get(s)))),
    name = MEASURES.find(([k]) => k === m)!,
    any = total(m) > 0,
    sel = slots.includes(pick) ? pick : "";
  const press = (s: string) => {
      hide();
      if (yearly) {
        setMonth(s);
        setPick("");
      } else setPick(sel === s ? "" : s);
    },
    every = Math.ceil(slots.length / 5),
    long = (s: string) => (yearly ? monthName(s, true) : dayName(s, true)),
    num = (v: number) => (unit === "mt" ? mt(v) : int(v));
  const ticks = unit === "pcs" && top % 2 !== 0 ? [1, 0] : [1, 0.5, 0];
  return (
    <section className="card stack output" data-measure={m}>
      <div className="between">
        <h2>Plant output</h2>
        <ChartTableToggle
          showingTable={table}
          onToggle={() => setTable((current) => !current)}
        />
      </div>
      <div className="output-controls">
        <p className="muted">{label}</p>
        <div role="group" aria-label="Output period">
          <Tabs
            value={range}
            onChange={(v) => {
              setRange(v);
              setMonth("");
              setPick("");
            }}
            tabs={[
              ["7", "7 days"],
              ["30", "30 days"],
              ["90", "90 days"],
              ["365", "12 months"],
            ]}
          />
        </div>
      </div>
      {month && (
        <nav className="crumbs" aria-label="Period">
          <button
            type="button"
            className="link"
            onClick={() => {
              setMonth("");
              setPick("");
            }}
          >
            12 months
          </button>
          <i aria-hidden>›</i>
          <b>{monthName(month, true)}</b>
        </nav>
      )}
      {!data ? (
        <Load error={error ? "Could not load plant output." : undefined} />
      ) : (
        <div className={stale ? "stack old" : "stack"}>
          <div className="measures">
            {MEASURES.map(([k, n]) => (
              <button
                key={k}
                data-measure={k}
                type="button"
                aria-pressed={m === k}
                onClick={() => {
                  setM(k);
                }}
              >
                <span>{n}</span>
                <b>{num(total(k))}</b>
                <small>{unit === "mt" ? "MT" : "pcs"}</small>
              </button>
            ))}
          </div>
          {!any ? (
            <p className="muted blank">Nothing {name[2]} in this period.</p>
          ) : table ? (
            <div
              className="scroll in"
              role="region"
              aria-label="Plant output table"
              tabIndex={0}
            >
              <table>
                <thead>
                  <tr>
                    <th>{yearly ? "Month" : "Day"}</th>
                    {MEASURES.map(([k, n]) => (
                      <th key={k} className={k === m ? "n table-emphasis" : "n"}>
                        {n}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {slots
                    .filter((s) => by.has(s))
                    .reverse()
                    .map((s) => (
                      <tr key={s}>
                        <td className="nowrap">
                          <button
                            type="button"
                            className="link"
                            onClick={() => press(s)}
                          >
                            {long(s)}
                          </button>
                        </td>
                        {MEASURES.map(([k]) => (
                          <td key={k} className={k === m ? "n table-emphasis" : "n"}>
                            {num(get(s, k))}
                          </td>
                        ))}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div
              className="plot"
              role="group"
              aria-label={`${name[1]} per ${yearly ? "month" : "day"}`}
            >
              <div className="grid0" aria-hidden>
                {ticks.map((f) => (
                  <span key={f} style={{ bottom: `${f * 100}%` }}>
                    <em>
                      {unit === "pcs"
                        ? int(top * f)
                        : Number((top * f).toPrecision(4))}
                    </em>
                  </span>
                ))}
              </div>
              <div
                className={
                  slots.length > 31 ? "line-slots dense" : "line-slots"
                }
              >
                <svg
                  className="output-line"
                  viewBox={`0 0 ${slots.length} 100`}
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <polyline
                    points={slots
                      .map((s, i) => `${i + 0.5},${100 - (get(s) / top) * 100}`)
                      .join(" ")}
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                {slots.map((s, i) => {
                  const v = get(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={!v}
                      aria-pressed={sel === s}
                      aria-label={`${long(s)}: ${show(v, unit)} ${name[2]}`}
                      onClick={() => press(s)}
                      {...bind(
                        <TipRows
                          title={long(s)}
                          rows={MEASURES.filter(([k]) => get(s, k) > 0).map(
                            ([k, , n]): [string, string] => [
                              n,
                              show(get(s, k), unit),
                            ],
                          )}
                          foot={
                            yearly
                              ? "Click to see the days"
                              : "Click to see the items"
                          }
                        />,
                      )}
                    >
                      {v > 0 && (
                        <span
                          className="output-point"
                          style={{ bottom: `${(v / top) * 100}%` }}
                          aria-hidden="true"
                        />
                      )}
                      {i % every === 0 && (
                        <em aria-hidden="true">
                          {yearly ? monthName(s) : dayName(s)}
                        </em>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {any && !sel && !table && (
            <p className="muted small">
              Select a point to see{" "}
              {yearly ? "the days of that month" : "the entries for that day"}.
            </p>
          )}
          {sel && (
            <DayItems
              key={sel + m}
              date={sel}
              m={m}
              name={name[2]}
              place={place}
              unit={unit}
              close={() => setPick("")}
            />
          )}
        </div>
      )}
      {tip}
    </section>
  );
}
function DayItems({
  date,
  m,
  name,
  place,
  unit,
  close,
}: {
  date: string;
  m: string;
  name: string;
  place: Place;
  unit: Unit;
  close: () => void;
}) {
  const { data, error } = useApi<any[]>(
    `/dashboard/entries?measure=${m}&from=${date}&to=${date}${scopeOf(place)}`,
  );
  return (
    <div className="stack up">
      <div className="between">
        <h3>
          {dayName(date, true)}, {name}
        </h3>
        <button type="button" className="link" onClick={close}>
          Close
        </button>
      </div>
      {!data ? (
        <Load error={error} />
      ) : data.length ? (
        <div className="scroll in">
          <table>
            <tbody>
              {data.map((r) => (
                <tr key={r.id}>
                  <td>
                    {r.description}
                    <small>
                      <Link href={`/orders/${r.order_id}`}>{r.so}</Link>,{" "}
                      {r.customer}, by {r.users}
                    </small>
                  </td>
                  <td className="n">
                    {int(r.qty)} pcs
                    <small>
                      {unit === "mt" && r.mt ? show(r.mt, "mt") : ""}
                    </small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">Nothing {name} on this day.</p>
      )}
    </div>
  );
}

// ---------- recent activity
const KINDS: [string, string][] = [
  ["", "All"],
  ["sales", "Sales"],
  ["production", "Production"],
  ["inspection", "Inspection"],
  ["dispatch", "Dispatch"],
  ["setup", "Set-up"],
];
const ICON: Record<string, string> = {
  sales: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  production: "M3 21V10l6 4v-4l6 4V4h5v17zM8 17h1M13 17h1",
  inspection: "M20 11a8 8 0 1 1-4.5-7.2M9 11l3 3 8-9",
  dispatch:
    "M2 6h12v11H2zM14 10h4l4 4v3h-8M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4M18 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
  setup:
    "M4 7h10M18 7h2M4 17h2M10 17h10M16 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4M8 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
};
const SAYS: Record<string, string> = {
  "Added enquiry": "added a new enquiry",
  "Approved quotation": "approved the quotation",
  "Sent quotation": "sent the quotation to the customer",
  "Marked lost": "marked the enquiry as lost",
  "Revised quotation": "started a new revision of the quotation",
  "Received customer PO": "entered the customer's PO",
  "Raised order to plant": "raised the order to the plant",
  "Changed order details": "changed the order details",
  "Marked order live": "marked the order as live",
  "Removed live mark": "removed the live mark from the order",
  "Cancelled plant entry": "cancelled a plant entry",
};
const CHIP: Record<string, [string, string]> = {
  Casting: ["cast", "grey"],
  "Casting rejection": ["rejected in casting", "red"],
  Finish: ["finished", "grey"],
  "Inspection accepted": ["accepted", "green"],
  "Inspection rejected": ["rejected at inspection", "red"],
  "Re-process OK": ["corrected", "green"],
  "Re-process scrap": ["scrapped", "red"],
  "Short close": ["short closed", "amber"],
};
/** Turns a stored action into a sentence, and its quantities into labels, adding up repeats. */
function read(action: string): {
  text: string;
  chips: [string, string, number][];
} {
  const parts = action.split(", ").map((p) => /^(.+) (\d+)$/.exec(p));
  if (parts.every((p) => p && CHIP[p[1]])) {
    const t = new Map<string, number>();
    for (const p of parts) t.set(p![1], (t.get(p![1]) ?? 0) + Number(p![2]));
    return {
      text: parts.every((p) => p![1].startsWith("Inspection"))
        ? "inspected"
        : "recorded",
      chips: [...t].map(([k, n]) => [...CHIP[k], n]),
    };
  }
  const x = /^Dispatched (DSP\S+)/.exec(action),
    y = /^Cancelled (DSP\S+)/.exec(action),
    z = /^Uploaded plant sheet \((\d+) rows\)/.exec(action);
  const w = /^Used (\d+) pcs/.exec(action);
  const po = /^Received customer PO( \(.+\))$/.exec(action);
  return {
    text:
      SAYS[action] ??
      (po ? SAYS["Received customer PO"] + po[1] : null) ??
      (w
        ? `used ${w[1]} ${w[1] === "1" ? "piece" : "pieces"} of idle stock`
        : null) ??
      (x
        ? `dispatched goods on note ${x[1]}`
        : y
          ? `cancelled dispatch note ${y[1]}`
          : z
            ? `uploaded a plant sheet with ${z[1]} ${z[1] === "1" ? "row" : "rows"}`
            : action[0].toLowerCase() + action.slice(1)),
    chips: [],
  };
}
const when = (s: string) => new Date(s.replace(" ", "T") + "Z"),
  clock = (d: Date) =>
    d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const ago = (d: Date) => {
  const n = Math.floor((Date.now() - d.getTime()) / 6e4);
  return n < 1 ? "Just now" : n < 60 ? `${n} min ago` : clock(d);
};
export function Activity() {
  const [kind, setKind] = useState(""),
    [user, setUser] = useState(""),
    u = useUser(),
    office = can(u, "sales", "pricing");
  const url = `/activity?kind=${kind}&user=${encodeURIComponent(user)}`,
    { data, error, stale, reload } = useApi(url),
    [older, setOlder] = useState<{
      url: string;
      after: number;
      rows: any[];
      more: boolean;
    } | null>(null),
    [busy, setBusy] = useState(false),
    [fail, setFail] = useState("");
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") reload();
    }, 60_000);
    return () => clearInterval(t);
  }, [reload]);
  const end = data?.rows.at(-1)?.id,
    ext = older && older.url === url && older.after === end ? older : null,
    rows: any[] = [...(data?.rows ?? []), ...(ext?.rows ?? [])],
    more = ext ? ext.more : data?.more;
  const next = async () => {
    setBusy(true);
    setFail("");
    try {
      const p = await api<any>("GET", `${url}&before=${rows.at(-1).id}`);
      setOlder({
        url,
        after: end,
        rows: [...(ext?.rows ?? []), ...p.rows],
        more: p.more,
      });
    } catch (e) {
      setFail((e as Error).message);
    }
    setBusy(false);
  };
  // one block per record, inside one heading per day
  const days: { name: string; blocks: any[][] }[] = [];
  rows.forEach((r, i) => {
    const d = iso(when(r.at)),
      name =
        d === today()
          ? "Today"
          : d === shift(today(), -1)
            ? "Yesterday"
            : dayName(d, true),
      prev = rows[i - 1];
    // raising an order also saves its SAP number: one step for the reader
    if (
      r.action === "Changed order details" &&
      prev?.action === "Raised order to plant" &&
      prev.about === r.about &&
      prev.at === r.at
    )
      return;
    if (days.at(-1)?.name !== name) days.push({ name, blocks: [] });
    const b = days.at(-1)!.blocks,
      l = b.at(-1);
    if (l && r.about && l[0].about === r.about) l.push(r);
    else b.push([r]);
  });
  return (
    <section className="card stack" aria-label="Recent activity">
      <div className="between">
        <Tabs
          value={kind}
          onChange={setKind}
          tabs={KINDS.filter(([k]) => office || !["setup"].includes(k))}
        />
        {data?.users?.length > 1 && (
          <select
            aria-label="Person"
            className="who-pick"
            value={user}
            onChange={(e) => setUser(e.target.value)}
          >
            <option value="">Everyone</option>
            {data.users.map((x: string) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        )}
      </div>
      {!data ? (
        <Load error={error} />
      ) : !rows.length ? (
        <Empty>
          Nothing recorded{kind || user ? " for this choice" : " yet"}.
        </Empty>
      ) : (
        <div className={stale ? "feed old" : "feed"}>
          {days.map((d) => (
            <div key={d.name} className="stack">
              <h2>{d.name}</h2>
              {d.blocks.map((b) => (
                <Block key={b[0].id} rows={b} office={office} />
              ))}
            </div>
          ))}
          {more && (
            <div className="more">
              <button
                type="button"
                className="btn"
                aria-busy={busy}
                disabled={busy}
                onClick={next}
              >
                Show earlier activity
              </button>
              {fail && <p className="err">{fail}</p>}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
function Block({ rows, office }: { rows: any[]; office: boolean }) {
  const r = rows[0],
    order = rows.find((x) => x.order_id),
    enq = rows.find((x) => x.enquiry_id),
    href = order
      ? `/orders/${order.order_id}`
      : enq && office
        ? `/enquiries/${enq.enquiry_id}`
        : null;
  return (
    <article className="act">
      {r.customer && (
        <header>
          <b>{r.customer}</b>
          {href && (
            <Link href={href}>
              {order ? `Order ${order.no}` : `Enquiry ${enq.no}`}
            </Link>
          )}
        </header>
      )}
      <ul>
        {rows.map((x) => (
          <Item key={x.id} a={x} />
        ))}
      </ul>
    </article>
  );
}
function Item({ a }: { a: any }) {
  const [open, set] = useState(false),
    t = read(a.action),
    d = when(a.at),
    deep =
      a.kind !== "sales" &&
      a.kind !== "setup" &&
      a.entity !== "line" &&
      !a.action.includes(" live");
  return (
    <li>
      <span
        className={`ico k-${a.kind}`}
        title={KINDS.find(([k]) => k === a.kind)?.[1]}
      >
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d={ICON[a.kind]} />
        </svg>
      </span>
      <div>
        <p>
          <b>{a.user}</b> {t.text}{" "}
          {t.chips.map(([n, c, q]) => (
            <span key={n} className={`pill ${c}`}>
              {int(q)} {n}
            </span>
          ))}
          {deep && (
            <button
              type="button"
              className="link small"
              aria-expanded={open}
              onClick={() => set(!open)}
            >
              {open ? "Hide items" : "Show items"}
            </button>
          )}
        </p>
        {open && <Details id={a.id} />}
      </div>
      <time dateTime={d.toISOString()} title={d.toLocaleString("en-GB")}>
        {ago(d)}
      </time>
    </li>
  );
}
function Details({ id }: { id: number }) {
  const { data, error } = useApi<any[]>(`/activity/${id}`),
    names: Record<string, string> = {
      cast: "Cast",
      reject: "Rejected in casting",
      finish: "Finished",
      accept: "Accepted",
      insp_reject: "Rejected at inspection",
      rework_ok: "Corrected",
      rework_scrap: "Scrapped",
      dispatch: "Dispatched",
      short_close: "Short closed",
      xfer_in: "Idle stock in",
      xfer_out: "Idle stock out",
      proc_in: "Castings in",
      proc_out: "Castings out",
    };
  if (!data) return <Load error={error} />;
  if (!data.length)
    return (
      <p className="muted small">The items for this activity were not kept.</p>
    );
  return (
    <div className="scroll in up">
      <table>
        <tbody>
          {data.map((e) => (
            <tr key={e.id}>
              <td>
                {e.description}
                <small>
                  <Link href={`/orders/${e.order_id}`}>{e.so}</Link>
                  {e.line_no ? ` line ${e.line_no}` : ""}
                  {e.remark ? `, ${e.remark}` : ""}
                </small>
              </td>
              <td>
                {names[e.type]}
                {e.voided ? <small>Cancelled later</small> : null}
              </td>
              <td className="n">{int(e.qty)} pcs</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

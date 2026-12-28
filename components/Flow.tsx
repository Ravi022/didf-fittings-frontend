import './Flow.css';

const STAGES = [
  ['dispatched', 'Dispatched'],
  ['ready', 'Ready'],
  ['rework', 'Re-process'],
  ['awaiting', 'Inspection'],
  ['process', 'In process'],
  ['to_cast', 'To cast'],
] as const;

type Stage = (typeof STAGES)[number][0];

export function Flow({ l }: { l: Partial<Record<Stage, number | null>> }) {
  const qty = (k: Stage) => Math.max(0, l[k] ?? 0);
  const total = STAGES.reduce((s, [k]) => s + qty(k), 0);
  if (!total) return <span className="muted">–</span>;

  const progress = ((total - qty('to_cast')) / total) * 100;
  const percent = progress === 100 ? 100 : Math.min(99, Math.round(progress));
  const inside = progress >= 35;
  const breakdown = STAGES.filter(([k]) => qty(k) > 0)
    .map(([k, name]) => `${name} ${Math.round(qty(k))}`)
    .join(', ');
  const label = `${percent}% past To cast. ${breakdown}`;

  return (
    <span className="pbar" role="img" aria-label={label} title={label}>
      {progress > 0 && (
        <span className="pbar-fill" style={{ width: `${progress}%` }} aria-hidden="true">
          {inside && `${percent}%`}
        </span>
      )}
      {!inside && (
        <span
          className="pbar-label"
          style={{ insetInlineStart: `calc(max(${progress}%, ${progress > 0 ? '1.5rem' : '0px'}) + .375rem)` }}
          aria-hidden="true"
        >
          {percent}%
        </span>
      )}
    </span>
  );
}

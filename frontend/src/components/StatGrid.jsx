// Page-level totals as separate tinted cards — the house rule for summary boxes
// at the top of a page (`MonthSummaryStrip` on Attendance is the original):
// one card per figure, tinted in its own colour, 11px label, bold figure.
// Not for a breakdown INSIDE a card; that is the fused gap-px grid.
//
// 7 Dec (13th round): "total counter on all pages look different … make them
// similar". StatGrid and SummaryBox now share ONE look — rounded-2xl tinted
// card, small uppercase label, extra-bold figure in the accent, an optional
// muted sub line — SummaryBox is simply the one-figure, full-width version.
// The label/figure classes live in TOTAL_LABEL / TOTAL_VALUE so the two cannot
// drift apart again.
//
//   items — [{ label, value, color, sub? }], falsy skipped
export const TOTAL_LABEL = 'text-[10.5px] font-bold uppercase tracking-wide truncate'
export const TOTAL_VALUE = 'font-extrabold tabular-nums truncate leading-tight'

export default function StatGrid({ items = [], className = '' }) {
  const list = items.filter(Boolean)
  // Five or more cells on a phone: drop to a second row rather than squeeze.
  const cols = list.length > 4 ? 3 : list.length
  return (
    <div className={`grid gap-2 ${className}`} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}>
      {list.map(({ label, value, color = '#8A9A5B', sub }) => (
        <div key={label} className="rounded-2xl px-2.5 py-2.5 text-center border min-w-0"
          style={{ background: `${color}1A`, borderColor: `${color}33` }}>
          <p className={TOTAL_LABEL} style={{ color: 'var(--c-muted)' }}>{label}</p>
          <p className={`${TOTAL_VALUE} text-[16px] mt-1`} style={{ color }}>{value}</p>
          {sub && <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--c-faint)' }}>{sub}</p>}
        </div>
      ))}
    </div>
  )
}

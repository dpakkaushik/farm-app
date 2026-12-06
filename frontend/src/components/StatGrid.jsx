// Page-level totals as separate tinted cards — the house rule for summary boxes
// at the top of a page (`MonthSummaryStrip` on Attendance is the original):
// one card per figure, tinted in its own colour, 11px label, bold figure.
// Not for a breakdown INSIDE a card; that is the fused gap-px grid.
//
//   items — [{ label, value, color, sub? }], falsy skipped
export default function StatGrid({ items = [], className = '' }) {
  const list = items.filter(Boolean)
  return (
    <div className={`grid gap-2 ${className}`} style={{ gridTemplateColumns: `repeat(${list.length}, minmax(0,1fr))` }}>
      {list.map(({ label, value, color = '#8A9A5B', sub }) => (
        <div key={label} className="rounded-xl p-3 text-center border min-w-0"
          style={{ background: `${color}1A`, borderColor: `${color}33` }}>
          <p className="text-[11px] truncate" style={{ color: 'var(--c-muted)' }}>{label}</p>
          <p className="text-sm font-bold mt-0.5 tabular-nums truncate" style={{ color }}>{value}</p>
          {sub && <p className="text-[11px] truncate" style={{ color: 'var(--c-faint)' }}>{sub}</p>}
        </div>
      ))}
    </div>
  )
}

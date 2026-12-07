import { History } from 'lucide-react'
import BottomSheet from '../../components/BottomSheet'

// The date filter on the Today feed: quick picks first (the job nine times in
// ten), two date fields for the tenth. Purely presentational — the page owns
// the range, the fetch and what the feed then shows.
export default function HistorySheet({
  start, end, setStart, setEnd, presets, today,
  onApply, onPreset, onClear, onClose,
  loading, error, warnDays, applied,
}) {
  return (
    <BottomSheet title="History" icon={History} iconColor="#4169E1" onClose={onClose}
      footer={<>
        {applied && <button onClick={onClear} className="btn-secondary">Clear</button>}
        <button onClick={onApply} disabled={loading} className="btn-primary flex-1">
          {loading ? 'Loading…' : warnDays ? 'Show Anyway' : 'Show Days'}
        </button>
      </>}>

      <div className="p-4 space-y-4 overflow-y-auto">
        <div className="flex flex-wrap gap-2">
          {presets.map(p => (
            <button key={p.label} onClick={() => onPreset(p)}
              className="px-3 h-9 rounded-xl border text-[13px] font-semibold"
              style={{ background: 'var(--c-ghost)', borderColor: 'var(--c-border)', color: 'var(--c-text)' }}>
              {p.label}
            </button>
          ))}
        </div>

        <div>
          <p className="form-label">From – To</p>
          <div className="flex items-center gap-2">
            <input type="date" value={start} max={today} onChange={e => setStart(e.target.value)} className="finput" />
            <span className="text-xs shrink-0" style={{ color: 'var(--c-faint)' }}>to</span>
            <input type="date" value={end} max={today} onChange={e => setEnd(e.target.value)} className="finput" />
          </div>
        </div>

        {error && <p className="text-xs text-[#E24B4A]">{error}</p>}
        {warnDays > 0 && (
          <p className="text-xs text-[#BA7517]">{warnDays} days may take a moment — tap again to continue.</p>
        )}
      </div>
    </BottomSheet>
  )
}

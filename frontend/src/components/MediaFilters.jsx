import {
  Search, X, LayoutGrid, Image as ImageIcon, Video, Droplets, Shovel, FlaskConical, SprayCan,
  Wheat, Tractor, Sprout, PartyPopper, Tag,
} from 'lucide-react'
import { typeChips, activityChips } from '../lib/mediaFilters'

const SAGE = '#8A9A5B'
const TYPE_ICONS = { all: LayoutGrid, photo: ImageIcon, video: Video }
export const ACTIVITY_ICONS = {
  irrigation: Droplets, weeding: Shovel, fertilizer: FlaskConical, pesticide: SprayCan,
  harvesting: Wheat, ploughing: Tractor, sowing: Sprout, events: PartyPopper, other: Tag,
}

// Media's filter bar (owner, 7 Dec: "better quick filters for media"):
//
//   [🔍 Search…                    ] [funnel]     ← funnel = plot · year · month · sort
//   (▦ All 34) (🖼 Photos 30) (▶ Videos 4) │ (💧 Irrigation 12) (⛏ Weeding 8) …
//
// Two dimensions in one strip — type is pick-one (All always on), activity
// toggles. Counts come from lib/mediaFilters with every OTHER filter applied,
// so a number always means "tap me and you get this many".
export default function MediaFilters({ items = [], value, onChange, colorOf = () => SAGE, funnel }) {
  const types = typeChips(items, value)
  const acts  = activityChips(items, value)
  const set   = (patch) => onChange({ ...value, ...patch })

  const chip = ({ key, label, count, on, color, Icon, onClick }) => (
    <button key={key} type="button" onClick={onClick} aria-pressed={on}
      className="shrink-0 flex items-center gap-1.5 h-8 pl-2.5 pr-2 rounded-full border text-[12px] font-semibold whitespace-nowrap transition-colors"
      style={on
        ? { background: color, borderColor: color, color: '#fff' }
        : { background: 'var(--c-card)', borderColor: 'var(--c-border)', color: 'var(--c-sub)' }}>
      {Icon && <Icon size={13} strokeWidth={2.2} style={{ color: on ? '#fff' : color }} />}
      {label}
      <span className="min-w-[20px] h-5 px-1.5 rounded-full text-[11px] flex items-center justify-center tabular-nums"
        style={on
          ? { background: 'rgba(255,255,255,0.25)', color: '#fff' }
          : { background: 'var(--c-ghost)', color: 'var(--c-muted)' }}>
        {count}
      </span>
    </button>
  )

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <label className="flex-1 min-w-0 flex items-center gap-2 h-9 px-3 rounded-xl border"
          style={{ background: 'var(--c-ghost)', borderColor: value.query ? `${SAGE}80` : 'var(--c-border)' }}>
          <Search size={14} className="shrink-0" style={{ color: value.query ? SAGE : 'var(--c-faint)' }} />
          <input value={value.query || ''} onChange={e => set({ query: e.target.value })}
            placeholder="Search caption, plot"
            className="flex-1 min-w-0 bg-transparent outline-none text-[13px]" style={{ color: 'var(--c-text)' }} />
          {value.query && (
            <button type="button" onClick={() => set({ query: '' })} aria-label="Clear search" data-haptic="off">
              <X size={14} style={{ color: 'var(--c-faint)' }} />
            </button>
          )}
        </label>
        {funnel}
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4" data-no-ptr>
        {types.map(t => chip({
          key: `t-${t.key}`, label: t.label, count: t.count,
          on: (value.type || 'all') === t.key, color: SAGE, Icon: TYPE_ICONS[t.key],
          onClick: () => set({ type: t.key }),
        }))}
        {acts.length > 0 && <span className="shrink-0 w-px h-5 mx-0.5" style={{ background: 'var(--c-border-md)' }} />}
        {acts.map(a => {
          const on = value.activity === a.key
          return chip({
            key: `a-${a.key}`, label: a.label, count: a.count, on,
            color: colorOf(a.key), Icon: ACTIVITY_ICONS[a.key] || Tag,
            onClick: () => set({ activity: on ? 'all' : a.key }),
          })
        })}
      </div>
    </div>
  )
}

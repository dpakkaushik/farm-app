import {
  Search, X, LayoutGrid, PackageCheck, TrendingDown, PackageX, Wrench, Hammer, Archive, Ban,
  HeartPulse, Stethoscope, Apple, TreePine, Sprout, CircleDollarSign, Hourglass, CircleCheck,
  Leaf, Axe,
} from 'lucide-react'

// One icon per known chip key, so every register's chips read at a glance
// (owner, 7 Dec: "better filters with better icons for all pages"). A page's own
// def may carry `Icon` (a lucide component) or `emoji` instead; unknown keys get none.
const Sym = ch => ({ size = 13, style }) => <span style={{ ...style, fontSize: size + 2, lineHeight: 1, fontWeight: 800 }}>{ch}</span>
const Venus = Sym('♀'), Mars = Sym('♂')

const CHIP_ICONS = {
  all: LayoutGrid,
  in: PackageCheck, low: TrendingDown, out: PackageX,
  in_use: Wrench, spare: Archive, repair: Hammer, gone: Ban,
  unwell: HeartPulse, due: Stethoscope, female: Venus, male: Mars,
  fruit: Apple, timber: TreePine, unplanted: Sprout,
  pending: Hourglass, partial: CircleDollarSign, paid: CircleCheck,
  fruit_lease: Leaf, timber_sale: Axe,
}
import { quickCounts } from '../lib/quickFilters'

// The filter bar every register opens with (owner, 7 Dec: "better filters and
// quick filters for livestock, resources and trees"):
//
//   [🔍 Search…                 ] [funnel ▾]   ← search + an optional dropdown
//   (All 12) (Unwell 2) (Checkup due 1) …       ← one-tap chips with counts
//
// The chips come from lib/quickFilters — counts are taken over `items` BEFORE
// the chip is applied, so a number always means "tap me and you get this many".
// A chip with nothing under it hides itself. Search is optional (`onQuery`);
// `children` is the slot for a FilterSelect on a second dimension (category).
export default function QuickFilters({
  items = [], defs = [], value = 'all', onChange,
  query, onQuery, placeholder = 'Search',
  children,
}) {
  const chips = quickCounts(items, defs)
  return (
    <div className="space-y-2">
      {(onQuery || children) && (
        <div className="flex gap-2">
          {onQuery && (
            <label className="flex-1 min-w-0 flex items-center gap-2 h-9 px-3 rounded-xl border"
              style={{ background: 'var(--c-ghost)', borderColor: query ? '#8A9A5B80' : 'var(--c-border)' }}>
              <Search size={14} className="shrink-0" style={{ color: query ? '#8A9A5B' : 'var(--c-faint)' }} />
              <input value={query || ''} onChange={e => onQuery(e.target.value)} placeholder={placeholder}
                className="flex-1 min-w-0 bg-transparent outline-none text-[13px]"
                style={{ color: 'var(--c-text)' }} />
              {query && (
                <button type="button" onClick={() => onQuery('')} aria-label="Clear search" data-haptic="off">
                  <X size={14} style={{ color: 'var(--c-faint)' }} />
                </button>
              )}
            </label>
          )}
          {children && <div className={onQuery ? 'w-[42%] shrink-0' : 'flex-1'}>{children}</div>}
        </div>
      )}

      {chips.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4" data-no-ptr>
          {chips.map(c => {
            const on    = c.key === value
            const color = c.color || '#8A9A5B'
            return (
              <button key={c.key} type="button" onClick={() => onChange(on ? 'all' : c.key)}
                className="shrink-0 flex items-center gap-1.5 h-8 pl-3 pr-2 rounded-full border text-[12px] font-semibold whitespace-nowrap transition-colors"
                style={on
                  ? { background: color, borderColor: color, color: '#fff' }
                  : { background: 'var(--c-card)', borderColor: 'var(--c-border)', color: 'var(--c-sub)' }}>
                {(() => {
                  const Icon = c.Icon || CHIP_ICONS[c.key]
                  if (c.emoji) return <span className="text-[13px] leading-none">{c.emoji}</span>
                  if (Icon) return <Icon size={13} strokeWidth={2.2} style={{ color: on ? '#fff' : color }} />
                  return c.key !== 'all' && !on ? <span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} /> : null
                })()}
                {c.label}
                <span className="min-w-[20px] h-5 px-1.5 rounded-full text-[11px] flex items-center justify-center tabular-nums"
                  style={on
                    ? { background: 'rgba(255,255,255,0.25)', color: '#fff' }
                    : { background: 'var(--c-ghost)', color: 'var(--c-muted)' }}>
                  {c.count}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

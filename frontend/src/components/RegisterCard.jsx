// The one card shape every register in the app uses — Inventory stock,
// Machinery and Farm Assets (owner, 25 Aug: "should look same across all
// pages"), and since 7 Dec the Livestock pages and Trees too ("fix their cards
// as well … make them similar"). One component, so the pages cannot drift:
//
//   [thumb] Title ✎                       42   ← the one figure that matters
//           subline                      unit
//           chips                    ● status
//   [ action ] [ action ] [ action ]
//   ── children (an expanded panel) ──
//
// Pages only decide WHAT goes in each slot; the layout is decided here.
import { Pencil } from 'lucide-react'

const TONES = {
  primary: { background: '#8A9A5B18', borderColor: '#8A9A5B40', color: '#8A9A5B' },
  warn:    { background: '#BA751718', borderColor: '#BA751740', color: '#BA7517' },
  danger:  { background: '#E24B4A12', borderColor: '#E24B4A35', color: '#E24B4A' },
  neutral: { background: 'var(--c-ghost)', borderColor: 'var(--c-border)', color: 'var(--c-sub)' },
}

/** The tile on the left of a card: a photo when there is one, else an emoji.
 *  44px by default; `size` (px) makes it bigger — registers whose items have
 *  photos (livestock, resources, people) use 64–72 so the photo reads.
 *  Pass onClick to make it a button (photo pick / view). */
export function CardThumb({ photoUrl, emoji, icon, tint, onClick, alt = '', size = 44 }) {
  // `tint` paints the tile in a colour of its own (a crop's map colour, a
  // category's hue); `icon` is a lucide node drawn in that colour instead of an emoji.
  const box = { width: size, height: size, borderRadius: size >= 60 ? 16 : 12 }
  const body = photoUrl
    ? <img src={photoUrl} alt={alt} className="object-cover" style={box} />
    : <div className="flex items-center justify-center"
        style={{ ...box, fontSize: Math.round(size * 0.45), background: tint ? `${tint}24` : 'var(--c-ghost)', color: tint || 'var(--c-sub)' }}>{icon || emoji}</div>
  return onClick
    ? <button onClick={e => { e.stopPropagation(); onClick() }} className="shrink-0" aria-label="Photo">{body}</button>
    : <div className="shrink-0">{body}</div>
}

export default function RegisterCard({
  thumb,            // optional node on the left of the title (use CardThumb)
  title,
  onEdit,           // optional — a round pencil button, top-right corner of the card
  subline,          // optional muted line under the title
  chips,            // optional node under the subline (health, due, notes)
  figure,           // the big number on the right
  figureColor,      // colour for that number; defaults to text colour
  figureLabel,      // small line under the figure ("ltr", "Qty")
  status,           // optional { text, color } — one coloured line under the label
  stats,            // optional [{ label, value, color }] — a fused breakdown strip
  action,           // one button: { label, onClick, disabled, tone }
  actions,          // or several, side by side — same shape; falsy entries skipped
  onClick,          // tapping the card body (buttons inside stop propagation)
  borderColor,      // override for the card border (low / out / repair tints)
  dimmed,           // retired items fade
  id,
  children,         // an expanded panel under the actions
}) {
  const acts = (actions || (action ? [action] : [])).filter(Boolean)
  const cells = (stats || []).filter(Boolean)
  return (
    <div id={id} onClick={onClick}
      className={`rounded-2xl border overflow-hidden transition-colors ${onClick ? 'cursor-pointer active:bg-[var(--c-ghost)]' : ''}`}
      style={{ background: 'var(--c-nav)', borderColor: borderColor || 'var(--c-border)', opacity: dimmed ? 0.6 : 1 }}>
      <div className="p-4">
        <div className={`flex items-start justify-between gap-3 ${acts.length || cells.length ? 'mb-3' : ''}`}>
          <div className="flex items-center gap-3 min-w-0">
            {thumb}
            <div className="min-w-0">
              <p className="text-[15px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>{title}</p>
              {subline && <p className="text-[12px] mt-0.5 truncate" style={{ color: 'var(--c-muted)' }}>{subline}</p>}
              {chips && <div className="flex items-center gap-1 flex-wrap mt-1">{chips}</div>}
            </div>
          </div>
          {(figure != null || figureLabel || status) && <div className="text-right shrink-0">
            {figure != null && <p className="text-2xl font-bold leading-none tabular-nums" style={{ color: figureColor || 'var(--c-text)' }}>{figure}</p>}
            {figureLabel && <p className="text-[12px] mt-0.5" style={{ color: 'var(--c-faint)' }}>{figureLabel}</p>}
            {status && <p className="text-[12px] font-semibold" style={{ color: status.color }}>{status.text}</p>}
          </div>}
          {/* Edit lives in ONE place on every card in the app (owner, 7 Dec: "edit
              buttons … placed properly on the card"): the top-right corner. */}
          {onEdit && <EditButton onClick={onEdit} />}
        </div>
        {cells.length > 0 && (
          // The house style for a breakdown INSIDE a card: fused cells, 1px seams.
          <div className={`grid gap-px rounded-xl overflow-hidden border ${acts.length ? 'mb-3' : ''}`}
            style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))`, background: 'var(--c-border)', borderColor: 'var(--c-border)' }}>
            {cells.map(s => (
              <div key={s.label} className="px-1.5 py-1.5 text-center min-w-0" style={{ background: 'var(--c-nav)' }}>
                <p className="text-[10px] font-semibold uppercase tracking-wide truncate" style={{ color: 'var(--c-faint)' }}>{s.label}</p>
                <p className="text-[13px] font-bold tabular-nums truncate" style={{ color: s.color || 'var(--c-text)' }}>{s.value}</p>
              </div>
            ))}
          </div>
        )}
        {acts.length > 0 && (
          <div className="flex gap-2">
            {acts.map(a => (
              <button key={a.key || a.label} onClick={e => { e.stopPropagation(); a.onClick() }} disabled={a.disabled}
                aria-label={a.aria || a.label}
                className={`card-act ${a.grow === false ? 'px-3' : 'flex-1'} py-2 text-xs font-semibold rounded-xl border flex items-center justify-center gap-1 disabled:opacity-30`}
                style={TONES[a.tone] || TONES.primary}>
                {a.icon}{a.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {children && (
        <div className="border-t" style={{ borderColor: 'var(--c-border)' }} onClick={e => e.stopPropagation()}>
          {children}
        </div>
      )}
    </div>
  )
}

/** The card's edit door — a 32px round pencil, top-right. Exported so cards that
 *  are not RegisterCards (Harvest, detail pages) put theirs in the same place. */
export function EditButton({ onClick, label = 'Edit' }) {
  return (
    <button onClick={e => { e.stopPropagation(); onClick() }} aria-label={label} title={label}
      className="w-8 h-8 -mt-1 -mr-1 rounded-full border flex items-center justify-center shrink-0"
      style={{ background: 'var(--c-ghost)', borderColor: 'var(--c-border)', color: 'var(--c-sub)' }}>
      <Pencil size={14} />
    </button>
  )
}

/** A small tinted chip for a card's chips slot. */
export function CardChip({ color, children }) {
  return (
    <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap"
      style={{ background: `${color}18`, color }}>{children}</span>
  )
}

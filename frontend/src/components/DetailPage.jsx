import { ChevronLeft, Pencil } from 'lucide-react'
import useBackClose from '../hooks/useBackClose'

// ── The one detail-page shell ────────────────────────────────────────────────
// Every record that opens full screen — a machine, a farm asset, a stock item,
// an animal — wears the same layout (owner, 7 Dec: "buttons on detailed page for
// everything should be placed properly"):
//
//   head      ‹ back · title (+ subtitle) · ✎ edit — the ONLY edit door; the
//             record's card carries none
//   scroll    the record, top to bottom; section acts ("All visits ›") sit as
//             small links in their own section head
//   danger    irreversible acts (Off farm, Sell or scrap) — a quiet row at the
//             very end of the scroll, never in the bar
//   bar       the record's everyday acts, pinned at the foot so they are always
//             reachable: 1–3 buttons, the main one .btn-primary
//
// z-45: above the floating nav (z-40), below every form (z-50), so the forms it
// opens rise over it; the photo viewer and cropper sit higher still. ONE back
// trap, here. The bar is a flex sibling of the scroll, not an overlay, so it can
// never cover the last of the content.
//
//   actions — [{ label, Icon, onClick, primary, disabled }] (falsy entries skipped)
//   danger  — [{ label, Icon, onClick }]                   (falsy entries skipped)
export function DetailPage({ title, subtitle, onClose, onEdit, actions = [], danger = [], children }) {
  useBackClose(onClose)
  const acts  = actions.filter(Boolean)
  const risky = danger.filter(Boolean)
  return (
    <div className="fixed inset-0 z-[45] flex flex-col animate-fade-in" style={{ background: 'var(--c-bg)' }}
      data-detail-page data-no-ptr>
      <div className="shrink-0 flex items-center gap-2 px-2 pb-2 border-b"
        style={{ background: 'var(--c-nav)', borderColor: 'var(--c-border)', paddingTop: 'calc(0.5rem + env(safe-area-inset-top, 0px))' }}>
        <button onClick={onClose} aria-label="Back"
          className="w-10 h-10 shrink-0 flex items-center justify-center rounded-full" style={{ color: 'var(--c-text)' }}>
          <ChevronLeft size={22} />
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-[16px] font-bold truncate leading-tight" style={{ color: 'var(--c-text)' }} data-detail-title>{title}</p>
          {subtitle && <p className="text-[12px] truncate" style={{ color: 'var(--c-muted)' }}>{subtitle}</p>}
        </div>
        {onEdit && (
          <button onClick={onEdit} aria-label="Edit" className="w-10 h-10 shrink-0 flex items-center justify-center rounded-full"
            style={{ color: 'var(--c-sub)', background: 'var(--c-ghost)' }}>
            <Pencil size={16} />
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-4 space-y-3"
        style={{ paddingBottom: acts.length ? 20 : 'calc(24px + env(safe-area-inset-bottom, 0px))' }}>
        {children}
        {risky.length > 0 && (
          <div className="pt-3 space-y-2" data-detail-danger>
            {risky.map(d => (
              <button key={d.label} onClick={d.onClick}
                className="w-full min-h-[44px] rounded-xl border text-[13px] font-semibold flex items-center justify-center gap-1.5"
                style={{ background: 'transparent', borderColor: '#E24B4A40', color: '#E24B4A' }}>
                {d.Icon && <d.Icon size={14} />}{d.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {acts.length > 0 && (
        <div className="shrink-0 flex gap-2 px-4 pt-3 border-t" data-detail-actions
          style={{ background: 'var(--c-nav)', borderColor: 'var(--c-border)', paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 12px)' }}>
          {acts.map(a => (
            <button key={a.label} onClick={a.onClick} disabled={a.disabled}
              className={`${a.primary ? 'btn-primary' : 'btn-secondary'} ${acts.length > 2 ? 'flex-auto' : 'flex-1'} min-w-0`}
              style={{ padding: acts.length > 2 ? '0 6px' : '0 12px', fontSize: acts.length > 2 ? 13 : 14, gap: 6 }}>
              {a.Icon && <a.Icon size={15} className="shrink-0" />}
              <span className="truncate">{a.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** A titled card on a detail page. `right` holds the section's own small act. */
export function DetailSection({ title, Icon, right, children, pad = true }) {
  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: 'var(--c-nav)', borderColor: 'var(--c-border)' }}>
      {title && (
        <div className="flex items-center gap-2 px-4 pt-3 pb-2">
          {Icon && <Icon size={14} style={{ color: 'var(--c-muted)' }} />}
          <p className="flex-1 text-[12px] font-bold uppercase tracking-wide" style={{ color: 'var(--c-muted)' }}>{title}</p>
          {right}
        </div>
      )}
      <div className={pad ? 'px-4 pb-4' : ''}>{children}</div>
    </div>
  )
}

/** A section head's small act — "All 12 ›", "Add Revenue". */
export function SectionLink({ onClick, children }) {
  return (
    <button onClick={onClick} className="flex items-center gap-0.5 text-[12px] font-semibold shrink-0" style={{ color: '#8A9A5B' }}>
      {children}
    </button>
  )
}

/** The fused figure strip — the house style for a breakdown inside a card. */
export function FigureStrip({ cells }) {
  const list = cells.filter(Boolean)
  return (
    <div className="grid gap-px rounded-xl overflow-hidden border"
      style={{ gridTemplateColumns: `repeat(${list.length}, minmax(0, 1fr))`, background: 'var(--c-border)', borderColor: 'var(--c-border)' }}>
      {list.map(c => (
        <div key={c.label} className="px-1.5 py-2 text-center min-w-0" style={{ background: 'var(--c-nav)' }}>
          <p className="text-[10px] font-semibold uppercase tracking-wide truncate" style={{ color: 'var(--c-faint)' }}>{c.label}</p>
          <p className="text-[14px] font-bold tabular-nums truncate" style={{ color: c.color || 'var(--c-text)' }}>{c.value}</p>
          {c.sub && <p className="text-[11px] truncate" style={{ color: 'var(--c-faint)' }}>{c.sub}</p>}
        </div>
      ))}
    </div>
  )
}

/** A bar with an optional tick (the minimum, a life's end). */
export function Meter({ pct, color, tick }) {
  return (
    <div className="relative h-2.5 rounded-full overflow-hidden" style={{ background: 'var(--c-ghost)' }}>
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />
      {tick != null && (
        <div className="absolute top-0 bottom-0 w-0.5" style={{ left: `calc(${tick}% - 1px)`, background: 'var(--c-text)', opacity: 0.55 }} />
      )}
    </div>
  )
}

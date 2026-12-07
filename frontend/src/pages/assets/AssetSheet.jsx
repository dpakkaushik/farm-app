import { ChevronLeft, Pencil, Camera, Trash2, Fuel, Tractor, FileText, History } from 'lucide-react'
import Attachment from '../../components/Attachment'
import useBackClose from '../../hooks/useBackClose'
import { BUCKETS } from '../../lib/attachments'
import { CAT_EMOJI, STATUS_STYLE, StatusPill } from './vocab'
import { sheetSubline, assetFacts, disposalFacts, isRetired, fmtINR } from './assetFacts'
import { assetDetail } from '../../lib/resourceValue'
import { localIsoDate } from '../../lib/harvestWindow'
import { fmtBillDate } from '../../lib/billdates'

// ── The detail-page shell, shared with Inventory's item page ────────────────
// Full screen over the register (owner, 7 Dec: "better detail page for the
// cards"): a back arrow, the name, an optional pencil, a scrolling body and the
// actions pinned at the foot. z-50 covers the floating nav; the forms it opens
// render after it in the DOM, and the photo viewer (z-80) and cropper (z-70)
// sit above. ONE back trap, here.
export function DetailPage({ title, subtitle, onClose, onEdit, footer, children }) {
  useBackClose(onClose)
  return (
    <div className="fixed inset-0 z-50 flex flex-col animate-fade-in" style={{ background: 'var(--c-bg)' }} data-detail-page>
      <div className="shrink-0 flex items-center gap-2 px-3 pb-2.5 border-b"
        style={{ background: 'var(--c-nav)', borderColor: 'var(--c-border)', paddingTop: 'calc(0.6rem + env(safe-area-inset-top, 0px))' }}>
        <button onClick={onClose} aria-label="Back"
          className="w-9 h-9 shrink-0 flex items-center justify-center rounded-full" style={{ color: 'var(--c-sub)' }}>
          <ChevronLeft size={22} />
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-[16px] font-bold truncate leading-tight" style={{ color: 'var(--c-text)' }}>{title}</p>
          {subtitle && <p className="text-[12px] truncate" style={{ color: 'var(--c-muted)' }}>{subtitle}</p>}
        </div>
        {onEdit && (
          <button onClick={onEdit} aria-label="Edit" className="w-9 h-9 shrink-0 flex items-center justify-center rounded-full"
            style={{ color: 'var(--c-sub)', background: 'var(--c-ghost)' }}>
            <Pencil size={15} />
          </button>
        )}
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-4 pb-6 space-y-3">{children}</div>
      {footer && (
        <div className="shrink-0 px-4 pt-3 space-y-2 border-t"
          style={{ background: 'var(--c-nav)', borderColor: 'var(--c-border)', paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 12px)' }}>
          {footer}
        </div>
      )}
    </div>
  )
}

/** A titled card on a detail page. */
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

const QUICK_STATUS = ['in_use', 'spare', 'under_repair']
const QUICK_LABEL  = { in_use: 'In use', spare: 'Spare', under_repair: 'Under repair' }
const yrs = n => `${n} ${n === 1 ? 'yr' : 'yrs'}`

// The record behind a machinery or farm-asset card: the photo large at the top
// (tap → viewer, or the picker when empty), money and age, status, the record's
// facts, the machine's fuel and jobs, the bill, and the acts at the foot.
//   usage — lib/resourceLogs machineUsage for a machine; null while loading / for assets
export default function AssetSheet({ item, kind, vendorName, usage, onClose, onEdit, onPhoto, onStatus, onDispose, onIssueDiesel }) {
  const emoji   = CAT_EMOJI[kind === 'machinery' ? item.type : item.category] || (kind === 'machinery' ? '🔧' : '📦')
  const facts   = assetFacts(item, kind, vendorName)
  const gone    = disposalFacts(item)
  const retired = isRetired(item)
  const d       = assetDetail(item, localIsoDate())
  const status  = STATUS_STYLE[item.status] || STATUS_STYLE.in_use

  return (
    <DetailPage title={item.name} subtitle={sheetSubline(item, kind)} onClose={onClose} onEdit={() => onEdit(item)}
      footer={<>
        <div className="flex gap-2">
          {item.requiresDiesel && !retired && (
            <button onClick={onIssueDiesel} className="flex-1 btn-secondary flex items-center justify-center gap-1.5">
              <Fuel size={15} /> Issue diesel
            </button>
          )}
          <button onClick={() => onEdit(item)} className="flex-1 btn-primary flex items-center justify-center gap-1.5">
            <Pencil size={15} /> Edit
          </button>
        </div>
        {!retired && (
          <button onClick={() => onDispose(item)}
            className="w-full py-1.5 text-xs font-semibold flex items-center justify-center gap-1" style={{ color: '#E24B4A' }}>
            <Trash2 size={12} /> Sell or scrap
          </button>
        )}
      </>}>

      {/* The photo is the record's face. Tap: view (Change / Remove live there) or add. */}
      <button onClick={() => onPhoto(item)} className="relative block w-full" aria-label={item.photoUrl ? 'View photo' : 'Add a photo'}>
        {item.photoUrl
          ? <img src={item.photoUrl} alt={item.name} className="w-full h-60 rounded-2xl object-cover" style={{ opacity: retired ? 0.6 : 1 }} />
          : (
            <div className="w-full h-44 rounded-2xl flex flex-col items-center justify-center gap-1.5 border border-dashed"
              style={{ background: 'var(--c-ghost)', borderColor: 'var(--c-border-md)' }}>
              <span className="text-6xl leading-none">{emoji}</span>
              <span className="text-[13px] font-semibold flex items-center gap-1" style={{ color: 'var(--c-muted)' }}>
                <Camera size={14} /> Add a photo
              </span>
            </div>
          )}
        {item.photoUrl && (
          <span className="absolute bottom-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center"
            style={{ background: 'rgba(0,0,0,0.55)', color: '#fff' }}>
            <Camera size={15} />
          </span>
        )}
        {/* The status switch below says the state while in service; the photo
            carries it only once the item has gone, plus how many there are. */}
        {(retired || Number(item.quantity) > 1) && (
          <span className="absolute top-2.5 left-2.5 text-[12px] font-bold px-2 py-1 rounded-full"
            style={{ background: 'rgba(0,0,0,0.55)', color: '#fff' }}>
            {[retired && `● ${status.label}`, Number(item.quantity) > 1 && `×${item.quantity}`].filter(Boolean).join(' · ')}
          </span>
        )}
      </button>

      {/* Money and age — lib/resourceValue assetDetail, the register's arithmetic */}
      {d.cost > 0 && (
        <DetailSection title="Value">
          {/* Without a useful life nothing wears, so book = cost: show cost and age only */}
          <FigureStrip cells={d.life !== null ? [
            { label: 'Cost', value: fmtINR(d.cost) },
            { label: 'Book value', value: fmtINR(d.book), color: '#8A9A5B' },
            { label: 'Worn', value: `${d.wornPct}%`, color: '#BA7517', sub: fmtINR(d.worn) },
          ] : [
            { label: 'Cost', value: fmtINR(d.cost) },
            { label: 'Age', value: d.ageYears !== null ? yrs(d.ageYears) : '—' },
          ]} />
          {d.usedPct !== null && (
            <div className="mt-3 space-y-1.5">
              <div className="flex items-center justify-between text-[12px]">
                <span style={{ color: 'var(--c-sub)' }}>Age {yrs(d.ageYears)} of {yrs(d.life)}</span>
                <span className="font-semibold" style={{ color: d.leftYears > 0 ? 'var(--c-sub)' : '#E24B4A' }}>
                  {d.leftYears > 0 ? `${yrs(d.leftYears)} left` : 'Life used up'}
                </span>
              </div>
              <Meter pct={d.usedPct} color={d.usedPct >= 100 ? '#E24B4A' : d.usedPct >= 75 ? '#BA7517' : '#8A9A5B'} />
            </div>
          )}
        </DetailSection>
      )}

      {/* Status in one tap, while it is still on the farm */}
      {!retired && onStatus && (
        <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'var(--c-ghost)' }} data-status-switch>
          {QUICK_STATUS.map(s => {
            const st = STATUS_STYLE[s]
            const on = item.status === s
            return (
              <button key={s} onClick={() => !on && onStatus(item, s)}
                className="flex-1 py-2 rounded-lg text-[12px] font-semibold transition-all"
                style={on ? { background: st.color, color: '#fff' } : { color: 'var(--c-muted)' }}>
                {QUICK_LABEL[s]}
              </button>
            )
          })}
        </div>
      )}

      {/* The record's facts; a thin one taps through to Edit */}
      <DetailSection title="Details" right={item.displayId
        ? <span className="text-[11px] font-bold tabular-nums" style={{ color: 'var(--c-faint)' }}>{item.displayId}</span> : null}>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
          {facts.map(f => (
            <div key={f.label} className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--c-faint)' }}>{f.label}</p>
              {f.missing
                ? <button onClick={() => onEdit(item)} className="text-[13px] font-semibold underline decoration-dotted" style={{ color: 'var(--c-muted)' }}>{f.value}</button>
                : <p className="text-[14px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>{f.value}</p>}
            </div>
          ))}
          {item.requiresDiesel && (
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--c-faint)' }}>Runs on</p>
              <p className="text-[14px] font-semibold" style={{ color: 'var(--c-text)' }}>Diesel</p>
            </div>
          )}
        </div>
        {item.notes && (
          <p className="mt-3 text-[13px] leading-snug rounded-xl px-3 py-2" style={{ color: 'var(--c-sub)', background: 'var(--c-ghost)' }}>{item.notes}</p>
        )}
      </DetailSection>

      {/* A machine's fuel and the jobs it did */}
      {kind === 'machinery' && (
        <DetailSection title="Fuel & work" Icon={History}
          right={usage?.last ? <span className="text-[11px]" style={{ color: 'var(--c-faint)' }}>last {fmtBillDate(usage.last)}</span> : null}>
          {!usage && <p className="text-[13px] py-2" style={{ color: 'var(--c-faint)' }}>Loading…</p>}
          {usage && usage.total === 0 && (
            <p className="text-[13px] py-2" style={{ color: 'var(--c-faint)' }}>Nothing recorded yet</p>
          )}
          {usage && usage.total > 0 && (
            <>
              <FigureStrip cells={[
                usage.fills > 0 && { label: 'Fuel', value: `${usage.fuelQty.toLocaleString('en-IN')} ${usage.fuelUnit}` },
                usage.fills > 0 && { label: 'Fuel cost', value: fmtINR(usage.fuelCost), color: '#BA7517' },
                usage.jobs > 0 && { label: 'Jobs', value: usage.jobs, color: '#4169E1' },
              ]} />
              <div className="mt-2 divide-y" style={{ borderColor: 'var(--c-border)' }}>
                {usage.rows.map(r => {
                  const fuel = r.kind === 'fuel'
                  const tone = fuel ? '#BA7517' : '#4169E1'
                  const Icon = fuel ? Fuel : Tractor
                  return (
                    <div key={r.id} className="flex items-center gap-2.5 py-2.5" style={{ borderColor: 'var(--c-border)' }}>
                      <span className="w-8 h-8 shrink-0 rounded-lg flex items-center justify-center" style={{ background: `${tone}1F`, color: tone }}>
                        <Icon size={15} />
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>
                          {fuel ? `${r.qty} ${r.unit} ${r.item.toLowerCase()}` : r.title}
                        </p>
                        <p className="text-[12px] truncate" style={{ color: 'var(--c-muted)' }}>
                          {[fmtBillDate(r.date), r.plot, r.purpose].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      {fuel && <p className="text-[13px] font-bold tabular-nums shrink-0" style={{ color: 'var(--c-text)' }}>{fmtINR(Math.round(r.cost))}</p>}
                    </div>
                  )
                })}
              </div>
              {usage.total > usage.rows.length && (
                <p className="text-[12px] pt-1" style={{ color: 'var(--c-faint)' }}>Latest {usage.rows.length} of {usage.total}</p>
              )}
            </>
          )}
        </DetailSection>
      )}

      {item.billFileUrl && (
        <DetailSection title="Documents" Icon={FileText}>
          <Attachment variant="chip" value={item.billFileUrl} bucket={BUCKETS.photos}
            name={item.billInvoiceNo ? `Bill #${item.billInvoiceNo}` : 'Bill'} />
        </DetailSection>
      )}

      {gone && (
        <DetailSection title={item.disposalType === 'sold' ? 'Sold' : 'Scrapped'}>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            {gone.map(f => (
              <div key={f.label} className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--c-faint)' }}>{f.label}</p>
                <p className="text-[14px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>{f.value}</p>
              </div>
            ))}
          </div>
        </DetailSection>
      )}

      {retired && <div className="flex justify-center"><StatusPill status={item.status} /></div>}
    </DetailPage>
  )
}

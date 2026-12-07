import { Camera, Trash2, Fuel, Tractor, FileText, History } from 'lucide-react'
import Attachment from '../../components/Attachment'
import { DetailPage, DetailSection, FigureStrip, Meter } from '../../components/DetailPage'
import { BUCKETS } from '../../lib/attachments'
import { assetEmoji } from '../../lib/assetIcon'
import { STATUS_STYLE, StatusPill } from './vocab'
import { sheetSubline, assetFacts, disposalFacts, isRetired, fmtINR } from './assetFacts'
import { assetDetail } from '../../lib/resourceValue'
import { localIsoDate } from '../../lib/harvestWindow'
import { fmtBillDate } from '../../lib/billdates'

const QUICK_STATUS = ['in_use', 'spare', 'under_repair']
const QUICK_LABEL  = { in_use: 'In use', spare: 'Spare', under_repair: 'Under repair' }
const yrs = n => `${n} ${n === 1 ? 'yr' : 'yrs'}`

// The record behind a machinery or farm-asset card: the photo large at the top
// (tap → viewer, or the picker when empty), money and age, status, the record's
// facts, the machine's fuel and jobs, the bill. The shell is components/
// DetailPage: Edit is the head's pencil and nowhere else, Issue Diesel is the
// bar, Sell or Scrap is the quiet danger row at the end of the scroll.
//   usage — lib/resourceLogs machineUsage for a machine; null while loading / for assets
export default function AssetSheet({ item, kind, vendorName, usage, onClose, onEdit, onPhoto, onStatus, onDispose, onIssueDiesel }) {
  const emoji   = assetEmoji(item.name, kind === 'machinery' ? item.type : item.category)
  const facts   = assetFacts(item, kind, vendorName)
  const gone    = disposalFacts(item)
  const retired = isRetired(item)
  const d       = assetDetail(item, localIsoDate())
  const status  = STATUS_STYLE[item.status] || STATUS_STYLE.in_use

  return (
    <DetailPage title={item.name} subtitle={sheetSubline(item, kind)} onClose={onClose}
      onEdit={() => onEdit(item)}
      actions={[
        item.requiresDiesel && !retired && { label: 'Issue Diesel', Icon: Fuel, primary: true, onClick: onIssueDiesel },
      ]}
      danger={[
        !retired && { label: 'Sell or Scrap', Icon: Trash2, onClick: () => onDispose(item) },
      ]}>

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

      {/* The record's facts; a gap reads "Not set" — the head's pencil fills it */}
      <DetailSection title="Details" right={item.displayId
        ? <span className="text-[11px] font-bold tabular-nums" style={{ color: 'var(--c-faint)' }}>{item.displayId}</span> : null}>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
          {facts.map(f => (
            <div key={f.label} className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--c-faint)' }}>{f.label}</p>
              {f.missing
                ? <p className="text-[13px] font-semibold" style={{ color: 'var(--c-faint)' }}>{f.value}</p>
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

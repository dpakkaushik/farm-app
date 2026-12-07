import { Pencil, Camera, Trash2 } from 'lucide-react'
import Attachment from '../../components/Attachment'
import BottomSheet from '../../components/BottomSheet'
import { BUCKETS } from '../../lib/attachments'
import { CAT_EMOJI, StatusPill } from './vocab'
import { sheetSubline, assetFacts, disposalFacts, isRetired, fmtINR } from './assetFacts'
import { itemValue } from '../../lib/resourceValue'
import { localIsoDate } from '../../lib/harvestWindow'

// The record behind a register card. Opens as a bottom sheet over the list and
// carries everything the card deliberately does not: price, dates, the bill, the
// vendor, notes, and the actions that change the record (Edit / Photo / Dispose).
// z-50 so it covers the floating nav; the photo viewer (z-60) and cropper (z-70)
// still open above it.
export default function AssetSheet({ item, kind, vendorName, onClose, onEdit, onPhoto, onDispose, onIssueDiesel }) {
  const emoji   = CAT_EMOJI[kind === 'machinery' ? item.type : item.category] || (kind === 'machinery' ? '🔧' : '📦')
  const facts   = assetFacts(item, kind, vendorName)
  const gone    = disposalFacts(item)
  const retired = isRetired(item)
  const value   = itemValue(item, localIsoDate())   // { cost, book } — both 0 once retired

  // The shared BottomSheet draws the handle, the heading (name + subline) and
  // the ✕, and brings the back-gesture trap. A tap on the backdrop still closes
  // it, as before — this is a record to read, not a half-filled form.
  return (
    <BottomSheet title={item.name} subtitle={sheetSubline(item, kind)} onClose={onClose} maxHeight="92vh">

        <div className="flex-1 min-h-0 overflow-y-auto px-5 pt-4 pb-2 space-y-4">
          {/* Hero: the photo is the record's face. Tap to view / change / add. */}
          <button onClick={() => onPhoto(item)} className="block w-full">
            {item.photoUrl
              ? <img src={item.photoUrl} alt={item.name} className="w-full h-44 rounded-2xl object-cover" />
              : (
                <div className="w-full h-28 rounded-2xl flex flex-col items-center justify-center gap-1 border border-dashed"
                  style={{ background: 'var(--c-ghost)', borderColor: 'var(--c-border)' }}>
                  <span className="text-3xl">{emoji}</span>
                  <span className="text-[13px] font-semibold" style={{ color: 'var(--c-muted)' }}>Add a photo</span>
                </div>
              )}
          </button>

          {/* Status — the name and subline now sit in the sheet's heading */}
          <div className="flex items-center gap-2 flex-wrap">
            <StatusPill status={item.status} />
          </div>

          {item.requiresDiesel && !retired && (
            <button onClick={onIssueDiesel}
              className="w-full py-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5"
              style={{ background: '#BA751712', color: '#BA7517', borderColor: '#BA751740' }}>
              ⛽ Issue Diesel <span aria-hidden>→</span>
            </button>
          )}

          {/* What it cost and what it is worth today — lib/resourceValue, the
              same arithmetic as the register's Book value figure. */}
          {value.cost > 0 && (
            <div className="grid grid-cols-3 gap-px rounded-2xl overflow-hidden" style={{ background: 'var(--c-border)' }}>
              {[
                ['Cost', fmtINR(value.cost), 'var(--c-text)'],
                ['Book value', fmtINR(value.book), '#8A9A5B'],
                ['Worn', fmtINR(value.cost - value.book), '#BA7517'],
              ].map(([label, v, color]) => (
                <div key={label} className="px-2 py-2.5 text-center min-w-0" style={{ background: 'var(--c-ghost)' }}>
                  <p className="text-[11px]" style={{ color: 'var(--c-muted)' }}>{label}</p>
                  <p className="text-[13px] font-bold tabular-nums truncate" style={{ color }}>{v}</p>
                </div>
              ))}
            </div>
          )}

          {/* Facts — the record-keeping the card keeps out of sight */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl p-4" style={{ background: 'var(--c-ghost)' }}>
            {facts.map(f => (
              <div key={f.label} className="min-w-0">
                <p className="text-[12px] font-semibold uppercase tracking-wide" style={{ color: 'var(--c-muted)' }}>{f.label}</p>
                {f.missing
                  ? <button onClick={() => onEdit(item)} className="text-[13px] font-semibold underline decoration-dotted" style={{ color: 'var(--c-faint)' }}>{f.value}</button>
                  : <p className="text-[13px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>{f.value}</p>}
              </div>
            ))}
            {item.billFileUrl && (
              <div className="col-span-2">
                <p className="text-[12px] font-semibold uppercase tracking-wide mb-1" style={{ color: 'var(--c-muted)' }}>Bill</p>
                <Attachment variant="chip" value={item.billFileUrl} bucket={BUCKETS.photos}
                  name={item.billInvoiceNo ? `Bill #${item.billInvoiceNo}` : 'Bill'} />
              </div>
            )}
            {item.notes && (
              <div className="col-span-2">
                <p className="text-[12px] font-semibold uppercase tracking-wide" style={{ color: 'var(--c-muted)' }}>Notes</p>
                <p className="text-[13px] leading-snug" style={{ color: 'var(--c-text)' }}>{item.notes}</p>
              </div>
            )}
          </div>

          {gone && (
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl p-4 border" style={{ borderColor: 'var(--c-border)' }}>
              <p className="col-span-2 text-[12px] font-bold uppercase tracking-wide" style={{ color: '#888' }}>
                {item.disposalType === 'sold' ? 'Sold' : 'Scrapped'}
              </p>
              {gone.map(f => (
                <div key={f.label} className="min-w-0">
                  <p className="text-[12px] font-semibold uppercase tracking-wide" style={{ color: 'var(--c-muted)' }}>{f.label}</p>
                  <p className="text-[13px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>{f.value}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Actions: the two you reach for, then the one you rarely should */}
        <div className="shrink-0 px-5 pt-3 space-y-2 border-t" style={{ borderColor: 'var(--c-border)' }}>
          <div className="flex gap-2">
            <button onClick={() => onEdit(item)}
              className="flex-1 py-3 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-1.5" style={{ background: '#8A9A5B' }}>
              <Pencil size={14} /> Edit
            </button>
            <button onClick={() => onPhoto(item)}
              className="flex-1 py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 border"
              style={{ color: 'var(--c-text)', borderColor: 'var(--c-border)', background: 'var(--c-ghost)' }}>
              <Camera size={14} /> {item.photoUrl ? 'Photo' : 'Add photo'}
            </button>
          </div>
          {!retired && (
            <button onClick={() => onDispose(item)}
              className="w-full py-2 text-xs font-semibold flex items-center justify-center gap-1" style={{ color: '#E24B4A' }}>
              <Trash2 size={12} /> Dispose or sell
            </button>
          )}
        </div>
    </BottomSheet>
  )
}

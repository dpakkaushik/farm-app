import React, { useState } from 'react'
import { format, parseISO } from 'date-fns'
import {
  Droplets, Shovel, FlaskConical, SprayCan, Tractor, Sprout, Wheat, Wrench, Leaf,
  CalendarDays, ClipboardList, HardHat, IndianRupee, Recycle, ShoppingCart, PackageOpen,
  PawPrint, Stethoscope, Milk, Receipt, Wallet, HandCoins, ArrowDownLeft, Camera, Check,
} from 'lucide-react'
import { ACT_COLOR } from './dayBundle'
import { daySections, recordCount, inr, humanize } from '../../lib/dayRecords'

const ROW_CAP = 5

// One icon and one colour per kind of record. Field work takes its activity
// type's colour (ACT_COLOR, shared with the calendar's task rows).
const ACT_ICON = {
  irrigation: Droplets, weeding: Shovel, fertilizer: FlaskConical, spray: SprayCan, pesticide: SprayCan,
  ploughing: Tractor, sowing: Sprout, harvesting: Wheat, harvest: Wheat, intercultural: Wrench,
  crop_ops: Leaf, events: CalendarDays, other: ClipboardList,
}
const KIND = {
  labour:   [HardHat,       '#BA7517'],
  harvest:  [Wheat,         '#C99A2E'],
  sale:     [IndianRupee,   '#8A9A5B'],
  residual: [Recycle,       '#8A9A5B'],
  revenue:  [IndianRupee,   '#8A9A5B'],
  purchase: [ShoppingCart,  '#4169E1'],
  issue:    [PackageOpen,   '#6366f1'],
  count:    [PawPrint,      '#a855f7'],
  health:   [Stethoscope,   '#E24B4A'],
  milk:     [Milk,          '#0ea5e9'],
  expense:  [Receipt,       '#BA7517'],
  salary:   [Wallet,        '#6366f1'],
  advance:  [HandCoins,     '#f97316'],
  recovery: [ArrowDownLeft, '#8A9A5B'],
  media:    [Camera,        '#64748b'],
}
export function iconFor(key) {
  if (String(key).startsWith('act:')) {
    const type = key.slice(4)
    return [ACT_ICON[type] || ClipboardList, ACT_COLOR[type] || '#6b7280']
  }
  return KIND[key] || [ClipboardList, '#6b7280']
}

const TONE = { warn: '#BA7517', danger: '#E24B4A', ok: '#8A9A5B' }

export function IconTile({ icon, size = 36, done }) {
  const [Icon, color] = iconFor(icon)
  return (
    <span className="shrink-0 rounded-xl flex items-center justify-center"
      style={{ width: size, height: size, background: done ? 'var(--c-ghost)' : color + '1F', color: done ? 'var(--c-faint)' : color }}>
      {done ? <Check size={size * 0.48} /> : <Icon size={size * 0.48} strokeWidth={2.2} />}
    </span>
  )
}

// One record: icon · title (+ badge) over a muted detail line · amount right.
function RecordRow({ row }) {
  const inMoney = row.dir === 'in'
  return (
    <div className="flex items-start gap-3 py-2">
      <IconTile icon={row.icon} />
      <div className="flex-1 min-w-0 pt-0.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <p className="text-[14px] font-semibold leading-snug truncate" style={{ color: 'var(--c-text)' }}>{row.title}</p>
          {row.badge && (
            <span className="shrink-0 text-[11px] font-semibold px-1.5 py-px rounded-md"
              style={{ color: TONE[row.badge.tone] || TONE.warn, background: (TONE[row.badge.tone] || TONE.warn) + '1F' }}>
              {row.badge.text}
            </span>
          )}
        </div>
        {row.detail && <p className="text-[12.5px] leading-snug mt-0.5" style={{ color: 'var(--c-muted)' }}>{row.detail}</p>}
        {row.note && <p className="text-[12px] leading-snug mt-0.5 italic" style={{ color: 'var(--c-faint)' }}>{row.note}</p>}
      </div>
      {row.amount != null ? (
        <span className="shrink-0 pt-0.5 text-[14px] font-bold tabular-nums"
          style={{ color: inMoney ? '#8A9A5B' : 'var(--c-text)' }}>
          {inMoney ? '+' : ''}{inr(row.amount)}
        </span>
      ) : row.side ? (
        <span className="shrink-0 pt-0.5 text-[13px] font-semibold tabular-nums" style={{ color: 'var(--c-sub)' }}>{row.side}</span>
      ) : null}
    </div>
  )
}

function Section({ section }) {
  const [open, setOpen] = useState(false)
  const rows   = open ? section.rows : section.rows.slice(0, ROW_CAP)
  const hidden = section.rows.length - rows.length
  return (
    <div>
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--c-faint)' }}>
        {section.label}
        <span className="tabular-nums font-semibold">· {section.rows.length}</span>
      </p>
      <div className="divide-y" style={{ borderColor: 'var(--c-border)' }}>
        {rows.map(r => <div key={r.id} style={{ borderColor: 'var(--c-border)' }}><RecordRow row={r} /></div>)}
      </div>
      {(hidden > 0 || open) && section.rows.length > ROW_CAP && (
        <button onClick={() => setOpen(o => !o)} className="text-[12px] font-semibold pt-0.5" style={{ color: '#8A9A5B' }}>
          {open ? 'Show Less' : `Show ${hidden} More`}
        </button>
      )}
    </div>
  )
}

// Every section of what a day RECORDED — the day card draws it inside its
// frame, the calendar draws it bare under a tapped date.
export function BundleSections({ bundle }) {
  const sections = daySections(bundle)
  return sections.map(s => <Section key={s.key} section={s} />)
}

// ── A scheduled crop-template task — the calendar's rows ────────────────────
//   status: 'overdue' | 'today' | 'future'
// Mark Done shows on today's and missed tasks: one tap logs the activity.
export function ScheduledCard({ task, status, onDone }) {
  const isOverdue = status === 'overdue'
  const [done, setDone] = useState(false)
  const title = humanize(task.label || task.type)
  const when  = isOverdue
    ? `${task.daysOverdue}d late`
    : status === 'future' && task.daysUntil > 0 ? `In ${task.daysUntil}d` : ''
  return (
    <div className="flex items-center gap-3 py-2" style={{ opacity: done ? 0.45 : 1 }}>
      <IconTile icon={`act:${task.type}`} done={done} />
      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-semibold leading-snug truncate" style={{ color: 'var(--c-text)' }}>{title}</p>
        <p className="text-[12.5px] leading-snug truncate" style={{ color: 'var(--c-muted)' }}>
          {when && <span style={{ color: isOverdue ? '#E24B4A' : 'var(--c-faint)', fontWeight: 600 }}>{when} · </span>}
          {[task.plotLabel, task.cropName].filter(Boolean).join(' · ')}
        </p>
      </div>
      {(status === 'today' || isOverdue) && onDone && !done && (
        <button onClick={() => { setDone(true); onDone() }} className="row-btn"
          style={{ background: '#8A9A5B1F', color: '#8A9A5B' }}>
          <Check size={14} strokeWidth={2.6} /> Mark Done
        </button>
      )}
    </div>
  )
}

// ── The shared day card — today's and every day in the feed ─────────────────
export default function DayCard({ date, isToday, bundle }) {
  const count = recordCount(daySections(bundle))
  return (
    <div className="rounded-2xl border px-3.5 pt-3 pb-2 space-y-3" style={{ background: 'var(--c-card)', borderColor: 'var(--c-border)' }}>
      <div className="flex items-center gap-2">
        <p className="text-[15px] font-bold" style={{ color: 'var(--c-text)' }}>{format(parseISO(date), 'EEEE, d MMMM')}</p>
        {isToday && (
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: '#8A9A5B20', color: '#8A9A5B' }}>
            Today
          </span>
        )}
        {count > 0 && (
          <span className="ml-auto text-[12px] font-semibold tabular-nums" style={{ color: 'var(--c-faint)' }}>
            {count} {count === 1 ? 'Record' : 'Records'}
          </span>
        )}
      </div>

      <BundleSections bundle={bundle} />

      {bundle.isEmpty && (
        <p className="text-[13px] text-center pb-2" style={{ color: 'var(--c-faint)' }}>Nothing recorded yet</p>
      )}
    </div>
  )
}

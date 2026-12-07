// One animal, flock or pet, on a page of its own (owner, 7 Dec: "better detail
// page for livestock"). Tapping a card opens it; the card stays short because
// this page carries the detail:
//
//   the photo, big (tap → viewer, or pick one when empty)
//   name · what it is · its health chips
//   flock count with Add / Remove          (birds)
//   Health — status, last visit, next checkup, the latest visits
//   Facts — age, sex, breed, tag, how it came, where it is kept
//   Money — bought, spent, earned, net (pets: what it has cost), entries
//   Count history                          (birds)
//   Off farm                               (while it is on the farm)
//
// A full-screen overlay at z-45: above the floating nav (z-40), below every
// sheet (z-50) so the forms it opens rise over it. One back trap, here.
import React from 'react'
import { ChevronLeft, Pencil, Camera, Plus, Minus, Archive, Receipt, TrendingUp, ChevronRight } from 'lucide-react'
import useBackClose from '../../hooks/useBackClose'
import { useAppStore } from '../../store'
import { healthSummary, visitsOf, ageWords, animalMoney, countTrail, dayLabel } from '../../lib/livestockHealth'
import { HealthSummary, HealthChips, VisitRow } from './health'
import {
  speciesEmoji, animalLabel, isActive, isPoultry, isPet, fmt, Pill, STATUS_STYLE,
  EXPENSE_CATS, REVENUE_TYPES,
} from './ui'

const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : ''
const catInfo = cat  => EXPENSE_CATS.find(([v]) => v === cat)   || ['other', '📦', cat || 'Other']
const revInfo = type => REVENUE_TYPES.find(([v]) => v === type) || ['other', '📦', type || 'Other']

function Section({ title, right, children }) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[12px] font-bold uppercase tracking-wide" style={{ color: 'var(--c-muted)' }}>{title}</p>
        {right}
      </div>
      {children}
    </section>
  )
}

const card = { background: 'var(--c-nav)', borderColor: 'var(--c-border)' }

// Fused cells — the house style for a breakdown inside a card.
function Cells({ items, cols = 2 }) {
  const list = items.filter(Boolean)
  if (!list.length) return null
  return (
    <div className="grid gap-px rounded-2xl overflow-hidden border"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, background: 'var(--c-border)', borderColor: 'var(--c-border)' }}>
      {list.map(c => (
        <div key={c.label} className="px-3 py-2.5 min-w-0" style={{ background: 'var(--c-nav)', textAlign: c.center ? 'center' : 'left' }}>
          <p className="text-[10px] font-semibold uppercase tracking-wide truncate" style={{ color: 'var(--c-faint)' }}>{c.label}</p>
          <p className="text-[14px] font-bold truncate tabular-nums" style={{ color: c.color || 'var(--c-text)' }}>{c.value}</p>
          {c.sub && <p className="text-[11px] truncate" style={{ color: 'var(--c-faint)' }}>{c.sub}</p>}
        </div>
      ))}
      {/* keep the grid square when the count is odd */}
      {list.length % cols !== 0 && Array.from({ length: cols - (list.length % cols) }).map((_, i) => (
        <div key={`pad${i}`} style={{ background: 'var(--c-nav)' }} />
      ))}
    </div>
  )
}

function Act({ icon, label, onClick, tone = 'primary' }) {
  const t = {
    primary: { background: '#8A9A5B18', borderColor: '#8A9A5B40', color: '#8A9A5B' },
    warn:    { background: '#BA751718', borderColor: '#BA751740', color: '#BA7517' },
    danger:  { background: '#E24B4A12', borderColor: '#E24B4A35', color: '#E24B4A' },
  }[tone]
  return (
    <button onClick={onClick} className="flex-1 py-2.5 text-xs font-semibold rounded-xl border flex items-center justify-center gap-1" style={t}>
      {icon}{label}
    </button>
  )
}

export default function AnimalDetail({
  animalId, onClose, onPhoto, onEdit, onCount, onOffFarm,
  onLogVisit, onAddExpense, onAddRevenue, onAllVisits,
}) {
  const {
    livestockMaster, livestockHealthLogs, livestockCountLogs, livestockRevenue, farmExpenses, plots,
  } = useAppStore(s => ({
    livestockMaster:     s.livestockMaster,
    livestockHealthLogs: s.livestockHealthLogs,
    livestockCountLogs:  s.livestockCountLogs,
    livestockRevenue:    s.livestockRevenue,
    farmExpenses:        s.farmExpenses,
    plots:               s.plots,
  }))
  useBackClose(onClose)

  const a = livestockMaster.find(l => l.id === animalId)
  if (!a) return null

  const flock   = isPoultry(a)
  const pet     = isPet(a)
  const live    = isActive(a)
  const health  = healthSummary(a, livestockHealthLogs)
  const visits  = visitsOf(a.id, livestockHealthLogs).slice(0, 3)
  const money   = animalMoney(a, livestockRevenue, farmExpenses)
  const trail   = flock ? countTrail(a.currentCount, livestockCountLogs, a.id) : []
  const plot    = a.plotId ? (plots || []).find(p => p.id === a.plotId) : null
  const closed  = STATUS_STYLE[a.status]

  const what = [cap(a.species || (flock ? 'Poultry' : 'Buffalo')), a.breed, !flock && cap(a.gender)].filter(Boolean).join(' · ')
  const age  = ageWords(a.dob)

  const facts = [
    !flock && age          && { label: 'Age', value: age, sub: a.dob },
    !flock && !age && a.dob && { label: 'Born', value: a.dob },
    !flock && a.gender     && { label: 'Sex', value: cap(a.gender) },
    a.breed                && { label: 'Breed', value: a.breed },
    a.tagId && !/^lv-\d+$/.test(a.tagId) && { label: 'Tag', value: a.tagId },
    a.acquisitionType === 'born'
      ? { label: 'Came', value: flock ? 'Hatched here' : 'Born here' }
      : { label: 'Bought', value: a.purchaseDate ? dayLabel(a.purchaseDate) : '—', sub: a.purchasePrice ? fmt(a.purchasePrice) : null },
    !pet && { label: 'Kept on', value: plot ? plot.name : 'Not on a plot' },
    !live && closed && { label: closed.dateLabel || 'Closed', value: a.soldDate ? dayLabel(a.soldDate) : '—', color: closed.color },
  ]

  const moneyCells = pet
    ? [
        { label: 'Bought',   value: money.bought ? fmt(money.bought) : '—', center: true },
        { label: 'Spent',    value: fmt(money.spent), color: money.spent ? '#E24B4A' : undefined, center: true },
        { label: 'Cost to date', value: fmt(money.bought + money.spent), color: '#E24B4A', center: true },
      ]
    : [
        { label: 'Bought', value: money.bought ? fmt(money.bought) : '—', center: true },
        { label: 'Spent',  value: fmt(money.spent),  color: money.spent  ? '#E24B4A' : undefined, center: true },
        { label: 'Earned', value: fmt(money.earned), color: money.earned ? '#8A9A5B' : undefined, center: true },
        { label: money.net >= 0 ? 'Net gain' : 'Net', value: `${money.net < 0 ? '−' : ''}${fmt(Math.abs(money.net))}`,
          color: money.net >= 0 ? '#8A9A5B' : '#E24B4A', center: true },
      ]

  return (
    <div className="fixed inset-0 z-[45] flex flex-col animate-fade-in" style={{ background: 'var(--c-bg)' }} data-no-ptr>
      {/* Top bar */}
      <div className="shrink-0 flex items-center gap-2 px-2 pb-2 border-b"
        style={{ paddingTop: 'max(env(safe-area-inset-top, 0px), 8px)', borderColor: 'var(--c-border)', background: 'var(--c-nav)' }}>
        <button onClick={onClose} aria-label="Back" className="w-10 h-10 flex items-center justify-center rounded-full" style={{ color: 'var(--c-text)' }}>
          <ChevronLeft size={22} />
        </button>
        <p className="flex-1 min-w-0 text-[15px] font-semibold truncate" style={{ color: 'var(--c-sub)' }}>{flock ? 'Flock' : pet ? 'Pet' : 'Animal'}</p>
        {live && (
          <button onClick={() => onEdit(a)} aria-label="Edit details"
            className="w-10 h-10 flex items-center justify-center rounded-full" style={{ color: 'var(--c-sub)', background: 'var(--c-ghost)' }}>
            <Pencil size={16} />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-4 pt-4 space-y-5"
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 24px)' }}>

        {/* The photo — the point of the page's top half */}
        <button onClick={() => onPhoto(a)} className="relative block w-full rounded-3xl overflow-hidden"
          style={{ aspectRatio: '4 / 3', background: 'var(--c-ghost)' }} aria-label={a.photoUrl ? 'View photo' : 'Add photo'}>
          {a.photoUrl
            ? <img src={a.photoUrl} alt={a.name} className="w-full h-full object-cover" />
            : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2">
                <span style={{ fontSize: 88, lineHeight: 1 }}>{speciesEmoji(a)}</span>
                <span className="flex items-center gap-1 text-[13px] font-semibold" style={{ color: 'var(--c-sub)' }}>
                  <Camera size={14} />Add photo
                </span>
              </div>
            )}
          {flock && (
            <span className="absolute bottom-3 right-3 px-3 py-1.5 rounded-full text-[15px] font-bold tabular-nums"
              style={{ background: 'rgba(0,0,0,0.55)', color: '#fff' }}>
              {(a.currentCount ?? 0).toLocaleString('en-IN')} birds
            </span>
          )}
        </button>

        {/* Who */}
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-[22px] font-bold leading-tight" style={{ color: 'var(--c-text)' }}>{animalLabel(a) || 'Flock'}</h2>
            {!live && <Pill status={a.status} />}
          </div>
          <p className="text-[13px] mt-0.5" style={{ color: 'var(--c-muted)' }}>{what}</p>
          {live && health.attention && (
            <div className="flex items-center gap-1 flex-wrap mt-2"><HealthChips summary={health} /></div>
          )}
        </div>

        {flock && live && (
          <div className="flex gap-2">
            <Act icon={<Plus size={13} />}  label="Add birds"    onClick={() => onCount(a, 'add')} />
            <Act icon={<Minus size={13} />} label="Remove birds" tone="warn" onClick={() => onCount(a, 'reduce')} />
          </div>
        )}

        <Section title="Health" right={health.visits > 0 && (
          <button onClick={() => onAllVisits(a)} className="flex items-center text-[12px] font-semibold" style={{ color: '#8A9A5B' }}>
            All visits<ChevronRight size={14} />
          </button>
        )}>
          <HealthSummary animal={a} summary={health} onLog={live ? () => onLogVisit(a) : undefined} />
          {visits.length > 0 && (
            <div className="rounded-2xl border overflow-hidden divide-y divide-[var(--c-border)]" style={card}>
              {visits.map(h => <VisitRow key={h.id} log={h} framed={false} />)}
            </div>
          )}
        </Section>

        <Section title="Details">
          <Cells items={facts} />
          {a.notes && (
            <p className="text-[13px] px-3 py-2.5 rounded-2xl border whitespace-pre-line" style={{ ...card, color: 'var(--c-sub)' }}>{a.notes}</p>
          )}
        </Section>

        <Section title="Money">
          <Cells items={moneyCells} cols={pet ? 3 : 2} />
          {live && (
            <div className="flex gap-2">
              <Act icon={<Receipt size={13} />} label="Add expense" tone="danger" onClick={() => onAddExpense(a)} />
              {!pet && <Act icon={<TrendingUp size={13} />} label="Add revenue" onClick={() => onAddRevenue(a)} />}
            </div>
          )}
          {money.entries.length > 0 && (
            <div className="rounded-2xl border overflow-hidden divide-y divide-[var(--c-border)]" style={card}>
              {money.entries.slice(0, 8).map(e => {
                const [, emoji, label] = e.kind === 'in' ? revInfo(e.row.revenueType) : catInfo(e.row.category)
                const title = e.kind === 'in'
                  ? [label.replace(/\s*\(.*\)$/, ''), e.row.quantity && e.row.unit && `${e.row.quantity} ${e.row.unit}`].filter(Boolean).join(' · ')
                  : (e.row.description || label)
                return (
                  <div key={e.id} className="flex items-center gap-3 px-3 py-2.5">
                    <span className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0" style={{ background: 'var(--c-ghost)' }}>{emoji}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>{title}</p>
                      <p className="text-[11px]" style={{ color: 'var(--c-faint)' }}>{dayLabel(e.date)}</p>
                    </div>
                    <p className="text-[14px] font-bold tabular-nums shrink-0" style={{ color: e.kind === 'in' ? '#8A9A5B' : '#E24B4A' }}>
                      {e.kind === 'in' ? '+' : '−'}{fmt(e.amount)}
                    </p>
                  </div>
                )
              })}
            </div>
          )}
        </Section>

        {flock && (
          <Section title="Count history">
            {trail.length === 0 ? (
              <p className="text-[13px] px-3 py-2.5 rounded-2xl border" style={{ ...card, color: 'var(--c-faint)' }}>No count changes logged</p>
            ) : (
              <div className="rounded-2xl border overflow-hidden divide-y divide-[var(--c-border)]" style={card}>
                {trail.slice(0, 12).map(r => (
                  <div key={r.id} className="flex items-center gap-3 px-3 py-2.5">
                    <span className="w-12 text-[14px] font-bold tabular-nums" style={{ color: r.delta >= 0 ? '#8A9A5B' : '#E24B4A' }}>
                      {r.delta >= 0 ? '+' : '−'}{Math.abs(r.delta)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>{cap(r.reason) || (r.delta >= 0 ? 'Added' : 'Removed')}</p>
                      <p className="text-[11px] truncate" style={{ color: 'var(--c-faint)' }}>{[dayLabel(r.date), r.notes].filter(Boolean).join(' · ')}</p>
                    </div>
                    <span className="text-[12px] tabular-nums shrink-0" style={{ color: 'var(--c-muted)' }}>{r.after} after</span>
                  </div>
                ))}
              </div>
            )}
          </Section>
        )}

        {live && (
          <button onClick={() => onOffFarm(a)}
            className="w-full py-3 rounded-xl border text-[13px] font-semibold flex items-center justify-center gap-1.5"
            style={{ background: '#E24B4A12', borderColor: '#E24B4A35', color: '#E24B4A' }}>
            <Archive size={14} />Off farm — sold, died, rehomed
          </button>
        )}
      </div>
    </div>
  )
}

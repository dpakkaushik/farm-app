// The livestock list — one of three faces, decided by the group in the URL.
//
// A flock is a number you add to and take from. An animal is a name with a price
// against it. A pet is a name with only a running cost. Same card shape for all
// three (components/RegisterCard — the one Resources and Trees use too, owner
// 7 Dec: "fix their cards as well … make them similar"); what differs is only
// the figure on the right.
//
// Health is NOT on the card any more. It has one home on every page — the
// Health tab — and the card's Health button opens that tab on this animal.
import React, { useState } from 'react'
import { Plus, Minus, ChevronDown, ChevronUp, Archive, Stethoscope } from 'lucide-react'
import AddButton from '../../components/AddButton'
import SummaryBox from '../../components/SummaryBox'
import QuickFilters from '../../components/QuickFilters'
import { livestockQuick, applyQuick, matchesQuery } from '../../lib/quickFilters'
import RegisterCard, { CardThumb, CardChip } from '../../components/RegisterCard'
import { useAppStore } from '../../store'
import { pendingCheckups, isDue } from './health'
import {
  HEALTH_STYLE, STATUS_STYLE, speciesEmoji, costToDate, fmt, Pill,
} from './ui'

const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : ''

export default function AnimalsTab({ animals, closed, countLogs, face, onEdit, onCount, onPhoto, onAdd, onClose, onHealth }) {
  const { farmExpenses, livestockHealthLogs } = useAppStore(s => ({
    farmExpenses:        s.farmExpenses,
    livestockHealthLogs: s.livestockHealthLogs,
  }))
  const [openCounts,   setOpenCounts]   = useState(null)
  const [showInactive, setShowInactive] = useState(false)

  const isPets  = face.key === 'pets'
  const isBirds = face.key === 'birds'

  const checkups = pendingCheckups(animals, livestockHealthLogs)
  const dueBy    = new Map(checkups.filter(isDue).map(c => [c.animal.id, c]))

  const [quick, setQuick] = useState('all')
  const [query, setQuery] = useState('')
  const quickDefs = livestockQuick(new Set(dueBy.keys()))
  const searched  = animals.filter(l => matchesQuery(l, query, ['name', 'tagId', 'breed', 'species']))
  const shown     = applyQuick(searched, quickDefs, quick)

  // The page's total, the same box every register opens with.
  const summary = (() => {
    const n = animals.length
    if (isBirds) {
      const birds = animals.reduce((s, l) => s + (l.currentCount || 0), 0)
      return { label: 'Birds on the farm', value: birds.toLocaleString('en-IN'),
               meta: [{ value: `${n} ${n === 1 ? 'flock' : 'flocks'}` }] }
    }
    if (isPets) {
      const spend = animals.reduce((s, l) => s + costToDate(l, farmExpenses), 0)
      return { label: 'Spent on pets', value: fmt(spend), tone: '#E24B4A',
               meta: [{ value: `${n} ${n === 1 ? 'pet' : 'pets'} · purchase + tagged spend` }] }
    }
    const value = animals.reduce((s, l) => s + (l.purchasePrice || 0), 0)
    return { label: 'Herd value', value: fmt(value),
             meta: [{ value: `${n} head · at purchase price` }] }
  })()

  const healthChips = l => {
    const h   = HEALTH_STYLE[l.healthStatus] || HEALTH_STYLE.healthy
    const due = dueBy.get(l.id)
    return (
      <>
        <CardChip color={h.color}>{h.label}</CardChip>
        {due && (
          <CardChip color={due.days < 0 ? '#E24B4A' : '#BA7517'}>
            {due.days < 0 ? `${Math.abs(due.days)}d overdue` : `checkup in ${due.days}d`}
          </CardChip>
        )}
      </>
    )
  }

  // "Close" was accounting language for four different events — sold, rehomed,
  // died, culled. What they share is that the animal is no longer on the farm.
  const health  = l => ({ label: 'Health',   icon: <Stethoscope size={12} />, onClick: () => onHealth(l) })
  const offFarm = l => ({ label: 'Off farm', icon: <Archive size={12} />, tone: 'danger', onClick: () => onClose(l) })
  const thumb   = l => <CardThumb photoUrl={l.photoUrl} emoji={speciesEmoji(l)} alt={l.name}
                          onClick={() => onPhoto('livestock_master', l)} />

  const individualCard = l => {
    const cost = isPets ? costToDate(l, farmExpenses) : 0
    return (
      <RegisterCard key={l.id} id={`ls-${l.id}`}
        thumb={thumb(l)}
        title={l.name || l.tagId}
        onEdit={() => onEdit(l)}
        subline={[cap(l.species || 'Buffalo'), l.breed, cap(l.gender)].filter(Boolean).join(' · ')}
        chips={healthChips(l)}
        figure={isPets
          ? (cost ? fmt(cost) : '—')
          : (l.purchasePrice ? fmt(l.purchasePrice) : '—')}
        figureColor={isPets ? (cost ? '#E24B4A' : 'var(--c-faint)') : (l.purchasePrice ? '#8A9A5B' : 'var(--c-faint)')}
        figureLabel={isPets ? 'cost to date' : l.purchasePrice ? 'bought for' : l.acquisitionType === 'born' ? 'born here' : 'price not set'}
        actions={[health(l), offFarm(l)]} />
    )
  }

  // The count is the flock's whole story; tapping the card opens its log.
  const poultryCard = l => {
    const logs   = countLogs.filter(c => c.livestockId === l.id)
    const isOpen = openCounts === l.id
    return (
      <RegisterCard key={l.id} id={`ls-${l.id}`}
        thumb={thumb(l)}
        title={l.name || 'Flock'}
        onEdit={() => onEdit(l)}
        subline={cap(l.species || 'Poultry')}
        chips={healthChips(l)}
        figure={l.currentCount ?? 0}
        figureColor="#4169E1"
        figureLabel={<span className="inline-flex items-center gap-0.5">birds {isOpen ? <ChevronUp size={10} /> : <ChevronDown size={10} />}</span>}
        onClick={() => setOpenCounts(o => o === l.id ? null : l.id)}
        actions={[
          { label: 'Add',    icon: <Plus  size={12} />, onClick: () => onCount(l, 'add') },
          { label: 'Remove', icon: <Minus size={12} />, tone: 'warn', onClick: () => onCount(l, 'reduce') },
          health(l),
          offFarm(l),
        ]}>
        {isOpen && (
          <div className="divide-y divide-[var(--c-border)]">
            {logs.length === 0 ? (
              <p className="px-4 py-3 text-[12px]" style={{ color: 'var(--c-faint)' }}>No count changes logged yet</p>
            ) : logs.slice(0, 10).map(log => (
              <div key={log.id} className="flex items-center justify-between px-4 py-2">
                <p className="text-[12px]" style={{ color: 'var(--c-text)' }}>{log.changeType === 'add' ? '+' : '−'}{log.quantity} · {log.reason}</p>
                <p className="text-[11px]" style={{ color: 'var(--c-faint)' }}>{log.date}</p>
              </div>
            ))}
          </div>
        )}
      </RegisterCard>
    )
  }

  // A closed account is a record, not a working animal — no actions.
  const closedCard = a => {
    const s = STATUS_STYLE[a.status] || STATUS_STYLE.sold
    return (
      <RegisterCard key={a.id} dimmed
        thumb={<CardThumb emoji={speciesEmoji(a)} />}
        title={a.name || a.tagId}
        subline={[a.soldDate ? `${s.dateLabel || 'Closed'} ${a.soldDate}` : null,
                  a.purchasePrice ? `bought ${fmt(a.purchasePrice)}` : null].filter(Boolean).join(' · ') || cap(a.species)}
        figure={<Pill status={a.status} />} />
    )
  }

  return (
    <div className="space-y-3 pb-4">
      <SummaryBox label={summary.label} value={summary.value} tone={summary.tone} meta={summary.meta} />
      <AddButton onClick={onAdd}>{face.add}</AddButton>

      {animals.length > 0 && (
        <QuickFilters items={searched} defs={quickDefs} value={quick} onChange={setQuick}
          query={query} onQuery={setQuery} placeholder={`Search ${face.title.toLowerCase()}`} />
      )}

      {shown.map(isBirds ? poultryCard : individualCard)}

      {animals.length === 0 && (
        <p className="text-center py-12 text-sm" style={{ color: 'var(--c-faint)' }}>{face.empty}</p>
      )}
      {animals.length > 0 && shown.length === 0 && (
        <p className="text-center py-8 text-sm" style={{ color: 'var(--c-faint)' }}>Nothing matches</p>
      )}

      {closed.length > 0 && (
        <>
          <button onClick={() => setShowInactive(v => !v)}
            className="w-full flex items-center justify-between px-4 py-2 rounded-xl text-xs font-semibold"
            style={{ background: 'var(--c-ghost)', color: 'var(--c-muted)' }}>
            <span>No longer on the farm ({closed.length})</span>
            {showInactive ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          {showInactive && closed.map(closedCard)}
        </>
      )}
    </div>
  )
}

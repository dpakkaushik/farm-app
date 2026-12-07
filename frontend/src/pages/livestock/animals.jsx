// The livestock list — one per group (Animals · Birds · Pets) on the one page.
//
// A flock is a number you add to and take from. An animal is a name with a price
// against it. A pet is a name with only a running cost. Same card shape for all
// three (components/RegisterCard — the one Resources and Trees use too); what
// differs is only the figure on the right.
//
// The card is short on purpose: a big photo, the name, what it is, what is wrong
// with it, and one quick act (Log visit; a flock also Add / Remove). Tapping the
// card opens its detail page (./detail.jsx), which carries the rest — health
// history, facts, money, count history, Off farm.
import React, { useState } from 'react'
import { Plus, Minus, ChevronDown, ChevronUp, Stethoscope } from 'lucide-react'
import AddButton from '../../components/AddButton'
import EmptyState from '../../components/EmptyState'
import SummaryBox from '../../components/SummaryBox'
import QuickFilters from '../../components/QuickFilters'
import { livestockQuick, applyQuick, matchesQuery } from '../../lib/quickFilters'
import { healthSummary } from '../../lib/livestockHealth'
import RegisterCard, { CardThumb } from '../../components/RegisterCard'
import { useAppStore } from '../../store'
import { HealthChips } from './health'
import {
  STATUS_STYLE, speciesEmoji, costToDate, fmt, Pill,
} from './ui'

const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : ''
const THUMB = 68

// No pencil on these cards: an animal has a detail page, and its head's pencil
// is the one place it is edited.
export default function AnimalsTab({ animals, closed, face, onCount, onPhoto, onAdd, onOpen, onLogVisit }) {
  const { farmExpenses, livestockHealthLogs } = useAppStore(s => ({
    farmExpenses:        s.farmExpenses,
    livestockHealthLogs: s.livestockHealthLogs,
  }))
  const [showInactive, setShowInactive] = useState(false)

  const isPets  = face.key === 'pets'
  const isBirds = face.key === 'birds'

  const summaries = new Map(animals.map(l => [l.id, healthSummary(l, livestockHealthLogs)]))
  const dueIds    = new Set(animals.filter(l => {
    const c = summaries.get(l.id).checkup
    return c === 'overdue' || c === 'due'
  }).map(l => l.id))

  const [quick, setQuick] = useState('all')
  const [query, setQuery] = useState('')
  const quickDefs = livestockQuick(dueIds)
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
               meta: [{ value: `${n} ${n === 1 ? 'pet' : 'pets'}` }] }
    }
    const value = animals.reduce((s, l) => s + (l.purchasePrice || 0), 0)
    return { label: 'Herd value', value: fmt(value),
             meta: [{ value: `${n} head` }] }
  })()

  const chips   = l => <HealthChips summary={summaries.get(l.id)} />
  const logVisit = l => ({ label: 'Log visit', icon: <Stethoscope size={12} />, onClick: () => onLogVisit(l) })
  const thumb   = l => <CardThumb photoUrl={l.photoUrl} emoji={speciesEmoji(l)} alt={l.name} size={THUMB}
                          onClick={() => onPhoto('livestock_master', l)} />
  const borderFor = l => {
    const s = summaries.get(l.id)
    return s.unwell || s.checkup === 'overdue' ? '#E24B4A55' : s.checkup === 'due' ? '#BA751755' : undefined
  }

  const individualCard = l => {
    const cost = isPets ? costToDate(l, farmExpenses) : 0
    return (
      <RegisterCard key={l.id} id={`ls-${l.id}`}
        thumb={thumb(l)}
        title={l.name || l.tagId}
        onClick={() => onOpen(l)}
        borderColor={borderFor(l)}
        subline={[cap(l.species || 'Buffalo'), l.breed, cap(l.gender)].filter(Boolean).join(' · ')}
        chips={chips(l)}
        figure={isPets
          ? (cost ? fmt(cost) : '—')
          : (l.purchasePrice ? fmt(l.purchasePrice) : '—')}
        figureColor={isPets ? (cost ? '#E24B4A' : 'var(--c-faint)') : (l.purchasePrice ? '#8A9A5B' : 'var(--c-faint)')}
        figureLabel={isPets ? 'cost to date' : l.purchasePrice ? 'bought for' : l.acquisitionType === 'born' ? 'born here' : 'price not set'}
        actions={[logVisit(l)]} />
    )
  }

  // The count is the flock's whole story; the detail page holds its log.
  const poultryCard = l => (
    <RegisterCard key={l.id} id={`ls-${l.id}`}
      thumb={thumb(l)}
      title={l.name || 'Flock'}
      onClick={() => onOpen(l)}
      borderColor={borderFor(l)}
      subline={cap(l.species || 'Poultry')}
      chips={chips(l)}
      figure={(l.currentCount ?? 0).toLocaleString('en-IN')}
      figureColor="#4169E1"
      figureLabel="birds"
      actions={[
        { label: 'Add',    icon: <Plus  size={12} />, onClick: () => onCount(l, 'add') },
        { label: 'Remove', icon: <Minus size={12} />, tone: 'warn', onClick: () => onCount(l, 'reduce') },
        logVisit(l),
      ]} />
  )

  // A closed account is a record, not a working animal — no actions; its page
  // still opens, read-only.
  const closedCard = a => {
    const s = STATUS_STYLE[a.status] || STATUS_STYLE.sold
    return (
      <RegisterCard key={a.id} dimmed
        thumb={<CardThumb photoUrl={a.photoUrl} emoji={speciesEmoji(a)} alt={a.name} size={48} />}
        title={a.name || a.tagId}
        onClick={() => onOpen(a)}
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
        <EmptyState icon={face.Icon} color="#BA7517" title={face.empty} />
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

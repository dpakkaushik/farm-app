// Livestock money, scoped to the group on screen — one side at a time, `mode`.
//
// Owner, 7 Dec: "health, revenue etc arranged properly, currently it's
// confusing". Both money tabs now open the same way on every page:
//
//   [ Revenue | Expenses | Net ]   — tinted totals (Pets: one Spent box)
//   [ + Add revenue / + Add expense ]   — solid, first under the totals
//   the per-animal breakdown, then the entries
//
// Add Expense opens the expense form HERE, preset to Livestock, instead of
// walking to Today. Shared spend — a feed bill with no single animal against
// it — still shows on both earning faces, marked Shared.
import React, { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useAppStore } from '../../store'
import Attachment from '../../components/Attachment'
import AddButton from '../../components/AddButton'
import SummaryBox from '../../components/SummaryBox'
import StatGrid from '../../components/StatGrid'
import { CardChip } from '../../components/RegisterCard'
import QuickFilters from '../../components/QuickFilters'
import { applyQuick, matchesQuery } from '../../lib/quickFilters'
import { kindQuick } from '../../lib/livestockGroups'
import { AddExpenseModal } from '../Expenses'
import { RevenueModal } from './modals'
import {
  DOCS, EXPENSE_CATS, REVENUE_TYPES, animalLabel, costToDate, isPet, fmt, fmtK,
} from './ui'

const catInfo = cat  => EXPENSE_CATS.find(([v]) => v === cat)   || ['other', '📦', cat]
const revInfo = type => REVENUE_TYPES.find(([v]) => v === type) || ['other', '📦', type]

// One money entry — the same row on Revenue and Expenses, here and on Trees.
export function MoneyRow({ emoji, title, sub, amount, color, date, chip, attachment, onDelete }) {
  return (
    <div className="p-4 rounded-2xl border" style={{ background: 'var(--c-nav)', borderColor: 'var(--c-border)' }}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0"
            style={{ background: 'var(--c-ghost)' }}>{emoji}</div>
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate" style={{ color: 'var(--c-text)' }}>{title}</p>
            <p className="text-[12px] truncate" style={{ color: 'var(--c-muted)' }}>{sub}</p>
            {chip && <div className="mt-1">{chip}</div>}
          </div>
        </div>
        <div className="flex items-start gap-1 shrink-0">
          <div className="text-right">
            <p className="text-base font-bold tabular-nums" style={{ color }}>{fmt(amount)}</p>
            <p className="text-[12px]" style={{ color: 'var(--c-faint)' }}>{date}</p>
          </div>
          {onDelete && (
            <button onClick={onDelete} className="row-btn row-btn-danger" aria-label="Delete">
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>
      {attachment && (
        <div className="mt-2">
          <Attachment variant="chip" value={attachment} bucket={DOCS} name="View receipt" />
        </div>
      )}
    </div>
  )
}

// A per-animal breakdown: one quiet card, a row each.
function PerList({ title, rows }) {
  if (!rows.length) return null
  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: 'var(--c-nav)', borderColor: 'var(--c-border)' }}>
      <p className="px-4 py-2 text-[12px] font-bold uppercase tracking-wide"
        style={{ color: 'var(--c-muted)', background: 'var(--c-ghost)' }}>{title}</p>
      <div className="divide-y divide-[var(--c-border)]">
        {rows.map(r => (
          <div key={r.key} className="flex items-center justify-between px-4 py-2.5 gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate" style={{ color: 'var(--c-text)' }}>{r.name}</p>
              {r.sub && <p className="text-[12px]" style={{ color: 'var(--c-muted)' }}>{r.sub}</p>}
            </div>
            <p className="text-sm font-bold shrink-0 tabular-nums" style={{ color: r.color }}>{r.value}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function FinanceTab({ animals, face, mode }) {
  const { farmExpenses, livestockRevenue, deleteLivestockRevenue, livestockMaster } = useAppStore(s => ({
    farmExpenses:           s.farmExpenses,
    livestockRevenue:       s.livestockRevenue,
    deleteLivestockRevenue: s.deleteLivestockRevenue,
    livestockMaster:        s.livestockMaster,
  }))
  const [showRevenue, setShowRevenue] = useState(false)
  const [showExpense, setShowExpense] = useState(false)

  const ids       = new Set(animals.map(a => a.id))
  const mine      = r => ids.has(r.livestockId)
  const shared    = r => !r.livestockId
  const spendOnly = face.money === 'costs'

  // A pet's costs are exactly what was tagged to that pet. Shared farm spend is
  // not attributed to pets, so it stays out of this face entirely.
  const livestockExpenses = farmExpenses
    .filter(e => e.attributedTo === 'livestock')
    .filter(e => spendOnly ? mine(e) : (mine(e) || shared(e)))
  const revenue = spendOnly ? [] : livestockRevenue.filter(r => mine(r) || shared(r))

  const totalExpenses = livestockExpenses.reduce((s, e) => s + e.amount, 0)
  const totalRevenue  = revenue.reduce((s, r) => s + r.amount, 0)
  const net           = totalRevenue - totalExpenses

  const earners = spendOnly ? [] : animals.filter(a => !isPet(a))
  const name    = id => animalLabel(animals.find(a => a.id === id))

  // Quick filters over the entries (the totals above stay whole): one chip per
  // kind with its emoji, and a search over what was written and whose it is.
  const [quick, setQuick] = useState('all')
  const [query, setQuery] = useState('')
  const isExp    = mode === 'expenses'
  const entries  = isExp ? livestockExpenses : revenue
  // The master lists — a chip with nothing under it hides itself.
  const kindDefs = isExp ? kindQuick(EXPENSE_CATS, 'category') : kindQuick(REVENUE_TYPES, 'revenueType')
  const searched = entries.filter(r => matchesQuery({ ...r, who: name(r.livestockId) || '' }, query,
    ['description', 'notes', 'buyerName', 'who']))
  const shown    = applyQuick(searched, kindDefs, quick)
  const filters  = entries.length > 0 && (
    <QuickFilters items={searched} defs={kindDefs} value={quick} onChange={setQuick}
      query={query} onQuery={setQuery} placeholder={isExp ? 'Search expenses' : 'Search revenue'} />
  )
  const noMatch  = entries.length > 0 && shown.length === 0 &&
    <p className="text-center text-sm py-6" style={{ color: 'var(--c-faint)' }}>Nothing matches</p>

  async function confirmDeleteRevenue(id) {
    if (!confirm('Delete this revenue entry?')) return
    try { await deleteLivestockRevenue(id) } catch (e) { alert(e.message) }
  }

  const shareChip = r => (!r.livestockId && !spendOnly) ? <CardChip color="#BA7517">Shared</CardChip> : null

  return (
    <div className="space-y-3 pb-4">
      {spendOnly ? (
        <SummaryBox label="Spent on pets" value={fmt(totalExpenses)} tone="#E24B4A"
          meta={[{ value: `${livestockExpenses.length} ${livestockExpenses.length === 1 ? 'entry' : 'entries'}` }]} />
      ) : (
        <StatGrid items={[
          { label: 'Revenue',  value: fmtK(totalRevenue),  color: '#8A9A5B' },
          { label: 'Expenses', value: fmtK(totalExpenses), color: '#E24B4A' },
          { label: net >= 0 ? 'Net gain' : 'Net loss', value: fmtK(Math.abs(net)), color: net >= 0 ? '#8A9A5B' : '#E24B4A' },
        ]} />
      )}

      {mode === 'expenses' && (
        <>
          <AddButton onClick={() => setShowExpense(true)}>Add expense</AddButton>

          {spendOnly && (
            <PerList title={face.perTitle} rows={animals.map(a => ({
              key: a.id, name: animalLabel(a),
              sub: a.purchasePrice ? `bought ${fmtK(a.purchasePrice)}` : null,
              value: fmtK(costToDate(a, farmExpenses)), color: '#E24B4A',
            }))} />
          )}

          {filters}
          {noMatch}
          {livestockExpenses.length === 0
            ? <p className="text-center text-sm py-6" style={{ color: 'var(--c-muted)' }}>No expenses recorded</p>
            : shown.map(e => {
                const [, emoji, label] = catInfo(e.category)
                const animal = name(e.livestockId)
                return (
                  <MoneyRow key={e.id} emoji={emoji} title={e.description}
                    sub={`${label}${animal ? ` · ${animal}` : ''}`}
                    chip={shareChip(e)}
                    amount={e.amount} color="#E24B4A" date={e.expenseDate}
                    attachment={e.attachmentPath} />
                )
              })}
        </>
      )}

      {mode === 'revenue' && !spendOnly && (
        <>
          <AddButton onClick={() => setShowRevenue(true)}>Add revenue</AddButton>

          {/* Which animal is paying for itself: cost against earnings, tagged
              money only — shared spend sits in the totals above. */}
          <PerList title={face.perTitle} rows={earners.map(a => {
            const cost = (a.purchasePrice || 0)
              + livestockExpenses.filter(e => e.livestockId === a.id).reduce((s, e) => s + e.amount, 0)
            const rev  = revenue.filter(r => r.livestockId === a.id).reduce((s, r) => s + r.amount, 0)
            const gain = rev - cost
            return {
              key: a.id, name: animalLabel(a), sub: `cost ${fmtK(cost)} · earned ${fmtK(rev)}`,
              value: `${gain >= 0 ? '+' : '−'}${fmtK(Math.abs(gain))}`, color: gain >= 0 ? '#8A9A5B' : '#E24B4A',
            }
          })} />

          {filters}
          {noMatch}
          {revenue.length === 0 ? (
            <p className="text-center text-sm py-6" style={{ color: 'var(--c-muted)' }}>No revenue recorded</p>
          ) : (
            shown.map(r => {
              const [, emoji, label] = revInfo(r.revenueType)
              const animal = name(r.livestockId)
              return (
                <MoneyRow key={r.id} emoji={emoji}
                  title={`${label}${r.isSale ? ' · sale' : ''}`}
                  sub={[animal || 'Shared', r.buyerName && `to ${r.buyerName}`, r.quantity && r.unit && `${r.quantity} ${r.unit}`, r.paymentMode]
                    .filter(Boolean).join(' · ')}
                  chip={shareChip(r)}
                  amount={r.amount} color="#8A9A5B" date={r.revenueDate}
                  attachment={r.attachmentPath}
                  onDelete={() => confirmDeleteRevenue(r.id)} />
              )
            })
          )}
        </>
      )}

      {showRevenue && <RevenueModal animals={animals} group={face.key} onClose={() => setShowRevenue(false)} />}
      {showExpense && (
        <AddExpenseModal animals={livestockMaster} presetType="livestock"
          presetLivestockId={animals.length === 1 ? animals[0].id : undefined}
          onClose={() => setShowExpense(false)} />
      )}
    </div>
  )
}

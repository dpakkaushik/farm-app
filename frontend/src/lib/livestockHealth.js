// Livestock health and the detail page's figures — pure, tested, no React, no
// Supabase. The Health tab, the cards and the detail page all read these, so
// "who is due", "who is unwell" and "what has this animal cost" cannot differ
// between them.
//
// Data shapes are the store's (store/index.js mapLivestock / mapHealthLog /
// mapCountLog / mapLivestockRevenue / mapFarmExpense). `today` is an ISO date
// string from LOCAL parts (localIsoDate) — never toISOString() (CLAUDE.md §7).
import { localIsoDate } from './harvestWindow'

// Overdue, or falling due inside a fortnight — near enough to act on.
export const DUE_SOON_DAYS = 14

// How bad each recorded condition is. A vet visit writes one of these; the
// animal's health_status is the latest visit's verdict.
export const UNWELL_RANK = { sick: 3, under_treatment: 2, recovering: 1, healthy: 0 }

export const isUnwell = status => (UNWELL_RANK[status] || 0) > 0

/** Whole days from `today` to `iso`. Negative = already past. null for no date. */
export function daysUntil(iso, today = localIsoDate()) {
  if (!iso) return null
  const ms = new Date(iso + 'T00:00:00') - new Date(today + 'T00:00:00')
  return Math.round(ms / 86400000)
}

/** An animal's visits, newest first. Same-day visits keep their stored order. */
export function visitsOf(animalId, logs = []) {
  return logs
    .filter(h => h.livestockId === animalId)
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
}

/**
 * One animal's health at a glance.
 *   status      — the animal's recorded condition (healthy when unset)
 *   unwell      — sick, on treatment or recovering
 *   lastVisit   — the latest log, or null; lastDays = days since it (≥ 0)
 *   next        — the checkup the LATEST visit scheduled (a later visit
 *                 supersedes an earlier one's), nextDays from today
 *   checkup     — 'overdue' | 'due' (within DUE_SOON_DAYS) | 'later' | 'none'
 *   visits      — how many visits are on record
 *   attention   — unwell, or a checkup overdue/due
 */
export function healthSummary(animal, logs = [], today = localIsoDate()) {
  const visits    = visitsOf(animal.id, logs)
  const lastVisit = visits[0] || null
  const status    = animal.healthStatus || 'healthy'
  const next      = lastVisit?.nextCheckup || null
  const nextDays  = daysUntil(next, today)
  const checkup   = next == null ? 'none'
                  : nextDays < 0 ? 'overdue'
                  : nextDays <= DUE_SOON_DAYS ? 'due'
                  : 'later'
  const unwell    = isUnwell(status)
  return {
    status, unwell,
    lastVisit, lastDays: lastVisit ? -daysUntil(lastVisit.date, today) : null,
    next, nextDays, checkup,
    visits: visits.length,
    attention: unwell || checkup === 'overdue' || checkup === 'due',
  }
}

// Ordering for "needs attention": the sickest first, then the most overdue,
// then the soonest due. Lower sorts first.
function urgency(s) {
  const sick = UNWELL_RANK[s.status] || 0
  const due  = s.checkup === 'overdue' || s.checkup === 'due' ? s.nextDays : 1e9
  return [-sick, due]
}

/**
 * The animals that need someone to act, most urgent first.
 * Each entry: { animal, summary }. Only active animals are considered.
 */
export function attentionList(animals = [], logs = [], today = localIsoDate()) {
  return animals
    .filter(a => (a.status || 'active') === 'active')
    .map(animal => ({ animal, summary: healthSummary(animal, logs, today) }))
    .filter(e => e.summary.attention)
    .sort((x, y) => {
      const [a1, a2] = urgency(x.summary), [b1, b2] = urgency(y.summary)
      return a1 - b1 || a2 - b2
    })
}

/** The Health tab's head figures over a set of animals. */
export function healthCounts(animals = [], logs = [], today = localIsoDate()) {
  const active = animals.filter(a => (a.status || 'active') === 'active')
  const out = { unwell: 0, overdue: 0, dueSoon: 0, neverSeen: 0, visits: 0 }
  const ids = new Set(active.map(a => a.id))
  for (const a of active) {
    const s = healthSummary(a, logs, today)
    if (s.unwell) out.unwell++
    if (s.checkup === 'overdue') out.overdue++
    if (s.checkup === 'due') out.dueSoon++
    if (s.visits === 0) out.neverSeen++
  }
  out.visits = logs.filter(h => ids.has(h.livestockId)).length
  return out
}

/** "in 5d" / "today" / "3d overdue" — the one wording for a checkup date. */
export function checkupWords(days) {
  if (days == null) return ''
  if (days === 0) return 'due today'
  if (days < 0) return `${Math.abs(days)}d overdue`
  return days < 60 ? `in ${days}d` : `in ${Math.floor(days / 30)} mo`
}

/** "today" / "yesterday" / "12d ago" / "3 mo ago" / "1 yr ago". */
export function agoWords(days) {
  if (days == null) return ''
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 60) return `${days}d ago`
  if (days < 365) return `${Math.floor(days / 30)} mo ago`
  return `${Math.floor(days / 365)} yr ago`
}

/** Age from a date of birth: "2 yr 3 mo", "7 mo", "12 days". '' when unknown. */
export function ageWords(dob, today = localIsoDate()) {
  if (!dob) return ''
  const [by, bm, bd] = dob.split('-').map(Number)
  const [ty, tm, td] = today.split('-').map(Number)
  if (!by || !ty) return ''
  let months = (ty - by) * 12 + (tm - bm) - (td < bd ? 1 : 0)
  if (months < 0) return ''
  if (months === 0) {
    const days = -daysUntil(dob, today)
    return days >= 0 ? `${days} ${days === 1 ? 'day' : 'days'}` : ''
  }
  const y = Math.floor(months / 12), m = months % 12
  if (!y) return `${m} mo`
  return m ? `${y} yr ${m} mo` : `${y} yr`
}

/**
 * A flock's count over time, newest first, each row carrying the count it LEFT
 * the flock at. Walked back from today's count, so the trail always ends on the
 * figure the card shows. Rows: { ...log, delta, after }.
 */
export function countTrail(currentCount, logs = [], flockId) {
  const rows = logs
    .filter(l => flockId == null || l.livestockId === flockId)
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  let after = Number(currentCount) || 0
  return rows.map(l => {
    const delta = (l.changeType === 'add' ? 1 : -1) * (Number(l.quantity) || 0)
    const row = { ...l, delta, after }
    after -= delta
    return row
  })
}

/**
 * What one animal has earned and cost. Only money TAGGED to it counts — a shared
 * feed bill belongs to the herd, not to any one animal.
 *   bought  — purchase price (0 when born here / not set)
 *   spent   — tagged livestock expenses
 *   earned  — tagged revenue (a sale included)
 *   net     — earned − bought − spent
 *   entries — revenue (+) and expenses (−) together, newest first:
 *             { id, kind: 'in'|'out', date, amount, row }
 */
export function animalMoney(animal, revenue = [], expenses = []) {
  const ins  = revenue.filter(r => r.livestockId === animal.id)
  const outs = expenses.filter(e => e.attributedTo === 'livestock' && e.livestockId === animal.id)
  const bought = Number(animal.purchasePrice) || 0
  const spent  = outs.reduce((s, e) => s + (Number(e.amount) || 0), 0)
  const earned = ins.reduce((s, r) => s + (Number(r.amount) || 0), 0)
  const entries = [
    ...ins.map(r => ({ id: `in-${r.id}`, kind: 'in', date: r.revenueDate, amount: Number(r.amount) || 0, row: r })),
    ...outs.map(e => ({ id: `out-${e.id}`, kind: 'out', date: e.expenseDate, amount: Number(e.amount) || 0, row: e })),
  ].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  return { bought, spent, earned, net: earned - bought - spent, entries }
}

const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
/** "2026-11-17" → "17 Nov 26", the app's date shape; anything else passes through. */
export function dayLabel(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''))
  if (!m) return iso || ''
  return `${Number(m[3])} ${MON[Number(m[2]) - 1]} ${m[1].slice(2)}`
}
// The Resources page's summaries and its two histories, in one tested place.
//
// Owner, 7 Dec: "purchase history and issue history placed better. details
// below stock and book value placed properly and see if more details can be
// shown". Every figure the Inventory, Machinery and Assets tabs print beneath
// the head — and the grouping and period filter of the two logs — is computed
// here, never in a component. Dates are ISO strings compared lexically; "today"
// is always passed in (built from LOCAL parts by the caller), never read here.

import { stockSummary, registerValue } from './resourceValue'

const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0)
const pad = n => String(n).padStart(2, '0')

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** '2026-12-07' → '2026-12' */
export const monthOf = iso => String(iso || '').slice(0, 7)

/** '2026-12' → '2026-11' (and '2026-01' → '2025-12'), n months back. */
export function shiftMonthKey(ym, n = -1) {
  const [y, m] = ym.split('-').map(Number)
  const t = y * 12 + (m - 1) + n
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`
}

/** Last calendar day of a 'YYYY-MM' month, as an ISO date. */
function monthEndIso(ym) {
  const [y, m] = ym.split('-').map(Number)
  return `${ym}-${pad(new Date(y, m, 0).getDate())}`
}

/** '2026-12' → 'December 2026' */
export function monthLabel(ym) {
  const [y, m] = String(ym).split('-').map(Number)
  return MONTHS[m - 1] ? `${MONTHS[m - 1]} ${y}` : String(ym)
}

/** '2026-12-05' → 'Sat 5 Dec' */
export function dayLabel(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  if (Number.isNaN(dt.getTime())) return String(iso || '')
  return `${DAYS[dt.getDay()]} ${d} ${MONTHS[m - 1].slice(0, 3)}`
}

// ── The logs' period filter ─────────────────────────────────────────────────

/** The choices the logs' period dropdown offers, in order. */
export const LOG_PERIODS = [
  ['all',    'All time'],
  ['this',   'This month'],
  ['last',   'Last month'],
  ['3m',     'Last 3 months'],
  ['custom', 'Pick dates'],
]

/**
 * A period key → { from, to } (inclusive ISO dates, either may be '' = open).
 * 'custom' uses the range given; an unknown key or 'all' is wide open.
 */
export function periodBounds(key, todayIso, custom = {}) {
  const ym = monthOf(todayIso)
  switch (key) {
    case 'this': return { from: `${ym}-01`, to: todayIso }
    case 'last': { const p = shiftMonthKey(ym, -1); return { from: `${p}-01`, to: monthEndIso(p) } }
    case '3m':   return { from: `${shiftMonthKey(ym, -2)}-01`, to: todayIso }
    case 'custom': return { from: custom.from || '', to: custom.to || '' }
    default:     return { from: '', to: '' }
  }
}

/** Is an ISO date inside { from, to }? Open ends always pass. */
export function inBounds(iso, { from = '', to = '' } = {}) {
  const d = String(iso || '').slice(0, 10)
  if (from && d < from) return false
  if (to && d > to) return false
  return true
}

// ── Inventory ───────────────────────────────────────────────────────────────

/**
 * What the Inventory tab prints under the head:
 *   value       — stock on the shelf at weighted-average cost (resourceValue)
 *   items       — shelves in the register
 *   inStock     — shelves holding anything
 *   low         — above zero but under its minimum (the "Low" chip's rule)
 *   out         — zero or below
 *   bought      — ₹ purchased this month, by bill date; `bills` = documents
 *                 (lines sharing a billId count once, a loose line counts alone)
 *   issued      — ₹ issued this month at the cost recorded on each issue;
 *                 `issues` = issue rows
 */
export function inventoryFacts(items = [], purchases = [], issues = [], todayIso) {
  const s  = stockSummary(items)
  const ym = monthOf(todayIso)
  let low = 0, out = 0
  for (const i of items) {
    const stock = num(i.currentStock)
    if (stock <= 0) out++
    else if (num(i.minThreshold) > 0 && stock < num(i.minThreshold)) low++
  }
  const boughtRows = purchases.filter(p => monthOf(p.date) === ym)
  const billKeys   = new Set(boughtRows.map(p => p.billId || `line:${p.id}`))
  const issuedRows = issues.filter(i => monthOf(i.date) === ym)
  return {
    value: s.value, items: s.items, inStock: s.inStock, low, out,
    bought: Math.round(boughtRows.reduce((t, p) => t + num(p.totalCost), 0)),
    bills:  billKeys.size,
    issued: Math.round(issuedRows.reduce((t, i) => t + num(i.totalCost), 0)),
    issues: issuedRows.length,
  }
}

// ── Machinery and assets ────────────────────────────────────────────────────

/**
 * What the Machinery / Assets tab prints under the head. Money is
 * resourceValue's registerValue — in service only, price × quantity:
 *   book, cost  — today's book value and what the same items cost
 *   worn        — cost − book: depreciation so far; `wornPct` of cost, whole %
 *   inService   — not sold or scrapped; `retired` the rest
 *   unpriced    — in service with no purchase price, so absent from the money
 */
export function registerFacts(items = [], asOfIso) {
  const r = registerValue(items, asOfIso)
  const unpriced = items.filter(i => !['sold', 'disposed'].includes(i.status) && !(num(i.purchasePrice) > 0)).length
  const worn = Math.max(0, r.cost - r.book)
  return {
    book: r.book, cost: r.cost, worn,
    wornPct: r.cost > 0 ? Math.round((worn / r.cost) * 100) : 0,
    inService: r.inUse, retired: r.retired, unpriced,
  }
}

// ── The two logs ────────────────────────────────────────────────────────────

/**
 * Purchase lines → documents. Lines sharing a billId become one
 * { type:'bill', key, date, vendor, invoiceNo, entryDate, billFileUrl, items, total };
 * a line without one stands alone as { type:'single', key, date, purchase, total }.
 * Newest first; a bill takes the date of its first line.
 */
export function groupBills(purchases = []) {
  const out = []
  const bills = new Map()
  for (const p of purchases) {
    if (!p.billId) {
      out.push({ type: 'single', key: p.id, date: p.date, purchase: p, total: num(p.totalCost) })
      continue
    }
    let b = bills.get(p.billId)
    if (!b) {
      b = { type: 'bill', key: p.billId, date: p.date, vendor: p.vendor, invoiceNo: p.invoiceNo,
            entryDate: p.entryDate, billFileUrl: p.billFileUrl, items: [], total: 0 }
      bills.set(p.billId, b)
      out.push(b)
    }
    b.items.push(p)
    b.total += num(p.totalCost)
  }
  return out.sort((a, b) => String(b.date).localeCompare(String(a.date)))
}

/**
 * Rows → [{ key, label, rows, total }] newest first, grouped by `by`:
 * 'month' ('2026-12' · 'December 2026') or 'day' ('2026-12-05' · 'Sat 5 Dec').
 * Within a group the rows keep their newest-first order. `total` sums `total`
 * (documents) or else `totalCost` (rows).
 */
export function groupByPeriod(rows = [], by = 'month') {
  const keyOf = r => (by === 'day' ? String(r.date || '').slice(0, 10) : monthOf(r.date))
  const map = new Map()
  for (const r of [...rows].sort((a, b) => String(b.date).localeCompare(String(a.date)))) {
    const k = keyOf(r)
    if (!map.has(k)) map.set(k, { key: k, label: by === 'day' ? dayLabel(k) : monthLabel(k), rows: [], total: 0 })
    const g = map.get(k)
    g.rows.push(r)
    g.total += num(r.total ?? r.totalCost)
  }
  return [...map.values()].map(g => ({ ...g, total: Math.round(g.total) }))
}

/** A log's headline: ₹ total, rows, and how many distinct `field` values. */
export function logTotals(rows = [], field) {
  const distinct = field ? new Set(rows.map(r => r[field]).filter(Boolean)).size : 0
  return {
    total: Math.round(rows.reduce((t, r) => t + num(r.totalCost), 0)),
    count: rows.length,
    distinct,
  }
}

/** Issue stages, for the Issue History chips. */
export const ISSUE_STAGE_QUICK = [
  { key: 'active',      label: 'Active crop', color: '#8A9A5B', test: i => (i.stage || 'active') === 'active' },
  { key: 'preparation', label: 'Preparation', color: '#BA7517', test: i => i.stage === 'preparation' },
  { key: 'farm_wide',   label: 'Farm-wide',   color: '#4169E1', test: i => i.stage === 'farm_wide' },
]

/** Item categories, for the Purchase History chips (rows carry `category`). */
export const PURCHASE_CAT_QUICK = [
  { key: 'seed',       label: 'Seeds',       color: '#8A9A5B', test: p => p.category === 'seed' },
  { key: 'fertilizer', label: 'Fertilizers', color: '#4169E1', test: p => p.category === 'fertilizer' },
  { key: 'chemical',   label: 'Chemicals',   color: '#BA7517', test: p => p.category === 'chemical' },
  { key: 'fuel',       label: 'Fuel',        color: '#E24B4A', test: p => p.category === 'fuel' },
  { key: 'other',      label: 'Other',       color: '#888888', test: p => !['seed', 'fertilizer', 'chemical', 'fuel'].includes(p.category) },
]

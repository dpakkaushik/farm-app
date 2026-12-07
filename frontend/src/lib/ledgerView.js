// Presentation shaping for the Ledger's tabs — grouping and totals only.
//
// Every figure here is a SUM of rows the views already produce (v_cash_book,
// v_income_ledger, v_expense_ledger, v_crop_pnl). Nothing is re-derived: the
// screens group what the database said, so a tab redesign cannot move a rupee.
// It lives here, not in LedgerPage.jsx, because a total computed inside a
// component has no test (CLAUDE.md §7).

import { salaryTotals } from './salaryLedger'

const num = (v) => Number(v || 0)

// ── Cash Book ────────────────────────────────────────────────────────────────

/** Rows (any order) → one group per calendar month, in the order the rows
 *  arrive, each with what came in and went out that month. A month key is the
 *  date string's own 'YYYY-MM' — never a Date, so no UTC shift. */
export function cashBookByMonth(rows = []) {
  const out = []
  const byMonth = new Map()
  for (const r of rows) {
    const month = String(r.entry_date || '').slice(0, 7) || '—'
    let g = byMonth.get(month)
    if (!g) { g = { month, in: 0, out: 0, rows: [] }; byMonth.set(month, g); out.push(g) }
    g.in  += num(r.receipt_amount)
    g.out += num(r.payment_amount)
    g.rows.push(r)
  }
  return out
}

// ── Money In ─────────────────────────────────────────────────────────────────

// Anything unrecognised reads as Crop — the rule the old source badge had, kept
// so a new source_type is never silently dropped from the totals.
export const INCOME_SOURCES = [
  { key: 'crop',          label: 'Crop Sales',  emoji: '🌾', color: '#BA7517' },
  { key: 'tree',          label: 'Tree Sales',  emoji: '🌳', color: '#65a30d' },
  { key: 'livestock',     label: 'Livestock',   emoji: '🐄', color: '#8A9A5B' },
  { key: 'crop_residual', label: 'Residuals',   emoji: '♻️', color: '#7c3aed' },
]
export const incomeSourceOf = (type) =>
  INCOME_SOURCES.some(s => s.key === type) ? type : 'crop'

/** { total, collected, pending } — amount_received is the view's own figure
 *  (full when paid, the partial otherwise), so a part-paid deal is not ₹0. */
export function incomeTotals(rows = []) {
  const total     = rows.reduce((s, r) => s + num(r.amount), 0)
  const collected = rows.reduce((s, r) => s + num(r.amount_received), 0)
  return { total, collected, pending: total - collected }
}

/** Income rows → one section per source, newest first inside each, empty
 *  sources dropped. Section totals add up to incomeTotals(rows) exactly. */
export function incomeSections(rows = []) {
  return INCOME_SOURCES.map(src => {
    const list = rows
      .filter(r => incomeSourceOf(r.source_type) === src.key)
      .sort((a, b) => String(b.entry_date || '').localeCompare(String(a.entry_date || '')))
    return { ...src, rows: list, ...incomeTotals(list) }
  }).filter(s => s.rows.length > 0)
}

/** Paid / part / pending for one income row. */
export function incomeStatus(row) {
  const paid = (row.payment_status || 'paid') === 'paid'
  if (paid) return 'paid'
  return num(row.amount_received) > 0 ? 'part' : 'pending'
}

// ── Money Out ────────────────────────────────────────────────────────────────

/** Expense ledger rows → groups by expense_type/category, in first-seen order.
 *  Moved verbatim from the Expenses tab:
 *   · vendor purchases carry no real is_paid flag (a payment settles the
 *     vendor, not one invoice), so their Paid is the cash paid to vendors,
 *     clamped to the group's total;
 *   · salary is NOT a payable: total and paid come from salaryTotals over the
 *     month rows (lib/salaryLedger.js), never from a per-row flag. */
export function expenseGroups({ expenseLedger = [], vendorPayments = [], salaryRows = [] } = {}) {
  const totalVendorPaid = vendorPayments.reduce((s, p) => s + num(p.amount), 0)
  const grouped = {}
  const order = []
  for (const row of expenseLedger) {
    const key = row.expense_type || row.category || 'other'
    if (!grouped[key]) { grouped[key] = { key, total: 0, paid: 0, rows: [] }; order.push(key) }
    grouped[key].total += num(row.amount)
    if (row.is_paid) grouped[key].paid += num(row.amount)
    grouped[key].rows.push(row)
  }
  if (grouped.vendor_purchase) {
    grouped.vendor_purchase.paid = Math.min(grouped.vendor_purchase.total, totalVendorPaid)
  }
  if (grouped.salary) {
    const salary = salaryTotals(salaryRows)
    grouped.salary.total = salary.earned
    grouped.salary.paid  = salary.paid
  }
  return order.map(k => ({ ...grouped[k], pending: grouped[k].total - grouped[k].paid }))
}

/** The tab's head figures: the groups summed. */
export function expenseTotals(groups = []) {
  const total = groups.reduce((s, g) => s + g.total, 0)
  const paid  = groups.reduce((s, g) => s + g.paid, 0)
  return { total, paid, pending: total - paid }
}

// ── P&L ──────────────────────────────────────────────────────────────────────

/** One crop can stand in five plots; at crop level those cycles merge into a
 *  single line, biggest cost first. Moved from the P&L tab unchanged. */
export function mergeByCrop(cropPnl = []) {
  const byCrop = {}
  for (const row of cropPnl) {
    const key = row.crop_name || '—'
    const agg = byCrop[key] || { crop: key, cycles: 0, acres: 0, cost: 0, revenue: 0, expected: 0 }
    byCrop[key] = {
      ...agg,
      cycles:   agg.cycles + 1,
      acres:    agg.acres + num(row.acres),
      cost:     agg.cost + num(row.total_cost),
      revenue:  agg.revenue + num(row.revenue),
      expected: agg.expected + num(row.expected_revenue),
    }
  }
  return Object.values(byCrop).sort((a, b) => b.cost - a.cost)
}

/** A merged crop line's margin: actual once revenue exists, expected until
 *  then. pct to one decimal — the rule the tab has always printed. */
export function cropMargin({ cost = 0, revenue = 0, expected = 0 }) {
  const isActual = num(revenue) > 0
  const rev = isActual ? num(revenue) : num(expected)
  const pct = rev > 0 ? Math.round((rev - num(cost)) / rev * 1000) / 10 : 0
  return { isActual, rev, amount: rev - num(cost), pct }
}

/** One v_crop_pnl row's margin. The percentage is the VIEW's (margin_pct /
 *  expected_margin_pct); only the rupee gap is a subtraction. */
export function cycleMargin(row) {
  const isActual = num(row.revenue) > 0
  const rev = isActual ? num(row.revenue) : num(row.expected_revenue)
  const pct = isActual ? num(row.margin_pct) : num(row.expected_margin_pct)
  return { isActual, rev, amount: rev - num(row.total_cost), pct }
}

/** Totals across crop lines (merged or not): cost, expected, revenue. */
export function cropTotals(lines = []) {
  return lines.reduce((t, l) => ({
    cost:     t.cost     + num(l.cost ?? l.total_cost),
    expected: t.expected + num(l.expected ?? l.expected_revenue),
    revenue:  t.revenue  + num(l.revenue),
  }), { cost: 0, expected: 0, revenue: 0 })
}

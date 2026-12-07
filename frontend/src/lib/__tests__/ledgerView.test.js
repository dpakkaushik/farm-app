import { describe, it, expect } from 'vitest'
import {
  cashBookByMonth, incomeTotals, incomeSections, incomeStatus, incomeSourceOf,
  expenseGroups, expenseTotals, mergeByCrop, cropMargin, cycleMargin, cropTotals,
} from '../ledgerView'

describe('cashBookByMonth', () => {
  it('groups by the date string month, keeping row order, with in and out', () => {
    const rows = [
      { entry_date: '2026-09-02', receipt_amount: 0, payment_amount: 500 },
      { entry_date: '2026-08-31', receipt_amount: 1000, payment_amount: 0 },
      { entry_date: '2026-08-01', receipt_amount: 0, payment_amount: 200 },
    ]
    const g = cashBookByMonth(rows)
    expect(g.map(x => x.month)).toEqual(['2026-09', '2026-08'])
    expect(g[1]).toMatchObject({ in: 1000, out: 200 })
    expect(g[1].rows).toHaveLength(2)
  })
})

describe('income', () => {
  const rows = [
    { source_type: 'crop', amount: 1000, amount_received: 1000, entry_date: '2026-08-01' },
    { source_type: 'crop', amount: 500, amount_received: 200, entry_date: '2026-08-09', payment_status: 'partial' },
    { source_type: 'tree', amount: 85000, amount_received: 40000, entry_date: '2026-07-01', payment_status: 'pending' },
    { source_type: 'mystery', amount: 10, amount_received: 0, entry_date: '2026-08-02', payment_status: 'pending' },
  ]
  it('totals collected from amount_received, not status', () => {
    expect(incomeTotals(rows)).toEqual({ total: 86510, collected: 41200, pending: 45310 })
  })
  it('folds an unknown source into Crop and sections add to the whole', () => {
    expect(incomeSourceOf('mystery')).toBe('crop')
    const s = incomeSections(rows)
    expect(s.map(x => x.key)).toEqual(['crop', 'tree'])
    expect(s[0].rows.map(r => r.entry_date)).toEqual(['2026-08-09', '2026-08-02', '2026-08-01'])
    expect(s.reduce((n, x) => n + x.total, 0)).toBe(incomeTotals(rows).total)
  })
  it('reads paid, part and pending', () => {
    expect(incomeStatus(rows[0])).toBe('paid')
    expect(incomeStatus(rows[1])).toBe('part')
    expect(incomeStatus(rows[3])).toBe('pending')
  })
})

describe('expenseGroups', () => {
  const ledger = [
    { id: 'a', expense_type: 'vendor_purchase', amount: 1800, is_paid: false },
    { id: 'b', expense_type: 'vendor_purchase', amount: 700, is_paid: false },
    { id: 'c', expense_type: 'farm_expense', amount: 2400, is_paid: true },
    { id: 'd', expense_type: 'farm_expense', amount: 900, is_paid: false },
    { id: 'e', expense_type: 'salary', amount: 999, is_paid: false },
  ]
  it('clamps vendor paid to the group total and takes salary from its months', () => {
    const g = expenseGroups({
      expenseLedger: ledger,
      vendorPayments: [{ amount: 5000 }],
      salaryRows: [{ earned: 78400, paid: 75750, pending: 2650 }],
    })
    expect(g.map(x => x.key)).toEqual(['vendor_purchase', 'farm_expense', 'salary'])
    expect(g[0]).toMatchObject({ total: 2500, paid: 2500, pending: 0 })
    expect(g[1]).toMatchObject({ total: 3300, paid: 2400, pending: 900 })
    expect(g[2]).toMatchObject({ total: 78400, paid: 75750, pending: 2650 })
    expect(expenseTotals(g)).toEqual({ total: 84200, paid: 80650, pending: 3550 })
  })
})

describe('P&L lines', () => {
  const pnl = [
    { crop_name: 'Paddy', acres: 6, total_cost: 18539, revenue: 0, expected_revenue: 50200, margin_pct: 0, expected_margin_pct: 63.1 },
    { crop_name: 'Paddy', acres: 4, total_cost: 525868, revenue: 1332950, expected_revenue: 1332950, margin_pct: 60.5, expected_margin_pct: 59.2 },
    { crop_name: 'Sugarcane', acres: 4.5, total_cost: 159109, revenue: 0, expected_revenue: 2516150, margin_pct: 0, expected_margin_pct: 79.9 },
  ]
  it('merges cycles by crop, biggest cost first', () => {
    const m = mergeByCrop(pnl)
    expect(m.map(x => x.crop)).toEqual(['Paddy', 'Sugarcane'])
    expect(m[0]).toMatchObject({ cycles: 2, acres: 10, cost: 544407, revenue: 1332950, expected: 1383150 })
  })
  it('margin is actual once sold, expected until then', () => {
    expect(cropMargin({ cost: 159109, revenue: 0, expected: 2516150 }))
      .toEqual({ isActual: false, rev: 2516150, amount: 2357041, pct: 93.7 })
    expect(cropMargin({ cost: 100, revenue: 0, expected: 0 }).pct).toBe(0)
  })
  it('a cycle margin keeps the view percentage', () => {
    expect(cycleMargin(pnl[1])).toEqual({ isActual: true, rev: 1332950, amount: 807082, pct: 60.5 })
    expect(cycleMargin(pnl[0]).pct).toBe(63.1)
  })
  it('totals read merged and raw lines alike', () => {
    expect(cropTotals(mergeByCrop(pnl))).toEqual(cropTotals(pnl))
    expect(cropTotals(pnl)).toEqual({ cost: 703516, expected: 3899300, revenue: 1332950 })
  })
})

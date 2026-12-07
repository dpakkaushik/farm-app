import { describe, it, expect } from 'vitest'
import {
  shiftMonthKey, monthLabel, dayLabel, periodBounds, inBounds,
  inventoryFacts, registerFacts, groupBills, groupByPeriod, logTotals,
  ISSUE_STAGE_QUICK, PURCHASE_CAT_QUICK,
} from '../resourceLogs'
import { applyQuick } from '../quickFilters'

const TODAY = '2026-12-07'

describe('months and days', () => {
  it('steps back across a year boundary', () => {
    expect(shiftMonthKey('2026-01', -1)).toBe('2025-12')
    expect(shiftMonthKey('2026-03', -2)).toBe('2026-01')
  })
  it('names a month and a day', () => {
    expect(monthLabel('2026-12')).toBe('December 2026')
    expect(dayLabel('2026-12-05')).toBe('Sat 5 Dec')
  })
})

describe('periodBounds', () => {
  it('this month runs from the 1st to today', () => {
    expect(periodBounds('this', TODAY)).toEqual({ from: '2026-12-01', to: TODAY })
  })
  it('last month ends on its real last day, never the 31st of a 30-day month', () => {
    expect(periodBounds('last', TODAY)).toEqual({ from: '2026-11-01', to: '2026-11-30' })
    expect(periodBounds('last', '2026-03-10').to).toBe('2026-02-28')
  })
  it('three months covers this month and the two before', () => {
    expect(periodBounds('3m', TODAY).from).toBe('2026-10-01')
  })
  it('all and custom', () => {
    expect(periodBounds('all', TODAY)).toEqual({ from: '', to: '' })
    expect(periodBounds('custom', TODAY, { from: '2026-06-01' })).toEqual({ from: '2026-06-01', to: '' })
  })
  it('inBounds leaves open ends open', () => {
    expect(inBounds('2026-05-01', { from: '', to: '' })).toBe(true)
    expect(inBounds('2026-05-01', { from: '2026-06-01', to: '' })).toBe(false)
    expect(inBounds('2026-11-30', periodBounds('last', TODAY))).toBe(true)
  })
})

describe('inventoryFacts', () => {
  const items = [
    { currentStock: 12, costPerUnit: 266, minThreshold: 20 },  // low
    { currentStock: 0,  costPerUnit: 94,  minThreshold: 100 }, // out — not also low
    { currentStock: 40, costPerUnit: 1350 },
  ]
  const purchases = [
    { id: 'a', billId: 'b1', date: '2026-12-02', totalCost: 1000 },
    { id: 'b', billId: 'b1', date: '2026-12-02', totalCost: 500 },
    { id: 'c', billId: null, date: '2026-12-03', totalCost: 200 },
    { id: 'd', billId: 'b2', date: '2026-11-28', totalCost: 9999 },  // last month
  ]
  const issues = [
    { date: '2026-12-05', totalCost: 2128 },
    { date: '2026-11-30', totalCost: 50 },
  ]
  it('splits low from out and keeps the shelf value', () => {
    const f = inventoryFacts(items, purchases, issues, TODAY)
    expect(f).toMatchObject({ value: 12 * 266 + 40 * 1350, items: 3, inStock: 2, low: 1, out: 1 })
  })
  it('counts this month only: a bill once however many lines', () => {
    const f = inventoryFacts(items, purchases, issues, TODAY)
    expect(f.bought).toBe(1700)
    expect(f.bills).toBe(2)
    expect(f.issued).toBe(2128)
    expect(f.issues).toBe(1)
  })
})

describe('registerFacts', () => {
  it('reports depreciation so far and its share of cost', () => {
    const f = registerFacts([
      { purchasePrice: 100000, quantity: 1, usefulLife: 10, purchaseDate: '2021-12-07' },
      { purchasePrice: 0, quantity: 1 },                         // unpriced
      { purchasePrice: 5000, quantity: 1, status: 'sold' },      // retired, not unpriced
    ], TODAY)
    expect(f.cost).toBe(100000)
    expect(f.worn).toBe(f.cost - f.book)
    expect(f.wornPct).toBe(50)
    expect(f).toMatchObject({ inService: 2, retired: 1, unpriced: 1 })
  })
  it('a register with no prices wears nothing', () => {
    expect(registerFacts([{ quantity: 1 }], TODAY)).toMatchObject({ cost: 0, book: 0, worn: 0, wornPct: 0 })
  })
})

describe('the logs', () => {
  it('folds a bill’s lines into one document, newest first', () => {
    const g = groupBills([
      { id: '1', billId: 'b1', date: '2026-11-02', vendor: 'Ankur', totalCost: 100 },
      { id: '2', billId: null, date: '2026-12-01', totalCost: 50 },
      { id: '3', billId: 'b1', date: '2026-11-02', vendor: 'Ankur', totalCost: 300 },
    ])
    expect(g.map(x => x.type)).toEqual(['single', 'bill'])
    expect(g[1]).toMatchObject({ vendor: 'Ankur', total: 400 })
    expect(g[1].items).toHaveLength(2)
  })
  it('groups by month and by day with their totals', () => {
    const rows = [
      { date: '2026-11-02', totalCost: 10 },
      { date: '2026-12-05', totalCost: 20 },
      { date: '2026-12-05', totalCost: 5 },
    ]
    const m = groupByPeriod(rows, 'month')
    expect(m.map(g => [g.key, g.total])).toEqual([['2026-12', 25], ['2026-11', 10]])
    const d = groupByPeriod(rows, 'day')
    expect(d[0]).toMatchObject({ key: '2026-12-05', label: 'Sat 5 Dec', total: 25 })
    expect(groupByPeriod([{ date: '2026-12-01', total: 400 }])[0].total).toBe(400)
  })
  it('totals a log and counts distinct values', () => {
    expect(logTotals([{ totalCost: 10, plotId: 'a' }, { totalCost: 5, plotId: 'a' }, { totalCost: 1 }], 'plotId'))
      .toEqual({ total: 16, count: 3, distinct: 1 })
  })
  it('chips: an issue with no stage is an active-crop issue; unknown categories are Other', () => {
    expect(applyQuick([{ stage: undefined }, { stage: 'farm_wide' }], ISSUE_STAGE_QUICK, 'active')).toHaveLength(1)
    expect(applyQuick([{ category: 'tools' }, { category: 'seed' }], PURCHASE_CAT_QUICK, 'other')).toHaveLength(1)
  })
})

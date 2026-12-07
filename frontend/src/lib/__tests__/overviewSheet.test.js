import { describe, it, expect } from 'vitest'
import {
  receivedByCycle, cropSheet, plotSheet, livestockSheet, labourSheet, stockSheet,
} from '../overviewSheet'
import { summarizeCropPnl } from '../farmOverview'

const PNL = [
  { cycle_id: 'y1', plot_name: 'Plot E1', crop_name: 'Sugarcane', cycle_status: 'active', acres: 4.5, total_cost: 159109, revenue: 0, expected_revenue: 2516150 },
  { cycle_id: 'y2', plot_name: 'Plot F', crop_name: 'Paddy', cycle_status: 'active', acres: 6, total_cost: 18539, revenue: 0, expected_revenue: 50200 },
  { cycle_id: 'y4', plot_name: 'Plot F', crop_name: 'Paddy', cycle_status: 'harvested', acres: 6, total_cost: 525868, revenue: 336000, expected_revenue: 345000 },
]
const SESSIONS = [{ id: 's1', cycleId: 'y4' }, { id: 's2', cycleId: 'y4' }]
const SALES = [
  { sessionId: 's1', paymentStatus: 'paid', netAmount: 200000 },
  { sessionId: 's2', paymentStatus: 'pending', netAmount: 136000 },
  { sessionId: 'nope', paymentStatus: 'paid', netAmount: 5 },
]

describe('crop and plot sheets', () => {
  it('received counts only paid sales, through the session', () => {
    expect(receivedByCycle(SALES, SESSIONS).get('y4')).toBe(200000)
  })
  it('crop totals equal summarizeCropPnl — the head figures', () => {
    const { rows, total } = cropSheet(PNL, { sales: SALES, harvestSessions: SESSIONS })
    const s = summarizeCropPnl(PNL)
    expect(total).toMatchObject({ spent: s.spent, expected: s.expected, net: s.net, received: 200000, acres: 16.5 })
    expect(rows.map(r => r.name)).toEqual(['Paddy', 'Sugarcane'])
    expect(rows[0]).toMatchObject({ cycles: 2, acres: 12, spent: 544407, expected: 50200 + 336000 })
  })
  it('plot rows sort by name and use the cycle expected rule', () => {
    const { rows } = plotSheet(PNL, { sales: SALES, harvestSessions: SESSIONS })
    expect(rows.map(r => r.name)).toEqual(['Plot E1', 'Plot F', 'Plot F'])
    const done = rows.find(r => r.cycleId === 'y4')
    expect(done).toMatchObject({ expected: 336000, received: 200000, net: 336000 - 525868 })
  })
})

describe('livestockSheet', () => {
  it('groups by species and drops pets', () => {
    const { rows, total } = livestockSheet([
      { species: 'cow', total_cost: 100, total_revenue: 300, profit_loss: 200 },
      { species: 'cow', total_cost: 50, total_revenue: 0, profit_loss: -50 },
      { species: 'dog', total_cost: 900, total_revenue: 0, profit_loss: -900 },
    ], r => r.species === 'dog')
    expect(rows).toEqual([{ name: 'cow', animals: 2, head: 2, cost: 150, revenue: 300, net: 150 }])
    expect(total).toMatchObject({ animals: 2, head: 2, cost: 150, net: 150 })
  })
  it('counts head from active register rows — a batch adds its count', () => {
    const { rows } = livestockSheet(
      [{ species: 'poultry', total_cost: 5116, total_revenue: 0, profit_loss: -5116 }],
      () => false,
      [{ species: 'poultry', trackingMode: 'count', currentCount: 120, isActive: true },
       { species: 'poultry', trackingMode: 'individual', isActive: false }])
    expect(rows[0].head).toBe(120)
  })
})

describe('labourSheet', () => {
  it('keeps both sides apart, never netted', () => {
    const { rows, total } = labourSheet([
      { sub_type: 'permanent', total_earned: 10000, balance_due: 3080 },
      { sub_type: 'regular', total_earned: 11000, balance_due: -13933 },
      { sub_type: 'regular', total_earned: 0, balance_due: 0.4 },
    ])
    expect(rows.map(r => r.name)).toEqual(['Staff', 'Regular'])
    expect(rows[1]).toMatchObject({ workers: 2, earned: 11000, farmOwes: 0, workersOwe: 13933 })
    expect(total).toMatchObject({ workers: 3, earned: 21000, farmOwes: 3080, workersOwe: 13933 })
  })
})

describe('stockSheet', () => {
  it('values stock by category with a stockSummary total', () => {
    const { rows, total } = stockSheet([
      { category: 'fertilizer', currentStock: 12, costPerUnit: 266, minThreshold: 20 },
      { category: 'fertilizer', currentStock: 40, costPerUnit: 1350 },
      { category: 'fuel', currentStock: -3, costPerUnit: 94 },
    ])
    expect(rows[0]).toEqual({ name: 'fertilizer', items: 2, value: 57192, low: 1 })
    expect(rows[1]).toEqual({ name: 'fuel', items: 1, value: 0, low: 1 })
    expect(total).toEqual({ name: 'Total', items: 3, value: 57192, low: 2 })
  })
})

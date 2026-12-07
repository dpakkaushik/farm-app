import { describe, it, expect } from 'vitest'
import { stockLevel, itemDetail, fuelRows, machineUsage } from '../resourceLogs'
import { assetDetail } from '../resourceValue'

describe('stockLevel', () => {
  it('reads out, low and ok the way the cards do', () => {
    expect(stockLevel({ currentStock: 0, minThreshold: 10 }).state).toBe('out')
    expect(stockLevel({ currentStock: -2 }).state).toBe('out')
    expect(stockLevel({ currentStock: 5, minThreshold: 10 }).state).toBe('low')
    expect(stockLevel({ currentStock: 5, minThreshold: 0 }).state).toBe('ok')
  })
  it('runs the bar to twice the minimum, so the tick sits mid-bar', () => {
    const l = stockLevel({ currentStock: 12, minThreshold: 20 })
    expect(l.pct).toBe(30)
    expect(l.minPct).toBe(50)
  })
  it('fills the bar when stock is past twice the minimum, and has no tick without one', () => {
    expect(stockLevel({ currentStock: 40, minThreshold: 10 }).pct).toBe(100)
    expect(stockLevel({ currentStock: 40 }).minPct).toBeNull()
    expect(stockLevel({ currentStock: -5, minThreshold: 10 }).pct).toBe(0)
  })
})

describe('itemDetail', () => {
  const item = { id: 'i1', currentStock: 12, costPerUnit: 266, minThreshold: 20 }
  const plots = [{ id: 'p1', name: 'Plot E1' }, { id: 'p2', name: 'Plot F' }]
  const purchases = [
    { id: 'a', itemId: 'i1', date: '2026-11-01', qty: 40, unitPrice: 260, totalCost: 10400, vendor: 'Ankur' },
    { id: 'b', itemId: 'i1', date: '2026-12-01', qty: 10, unitPrice: 290, totalCost: 2900, vendor: 'Kisan' },
    { id: 'c', itemId: 'i9', date: '2026-12-02', qty: 99, unitPrice: 1, totalCost: 99, vendor: 'Other' },
  ]
  const issues = [
    { id: 'x', itemId: 'i1', date: '2026-11-05', qty: 8, totalCost: 2080, plotId: 'p1' },
    { id: 'y', itemId: 'i1', date: '2026-11-20', qty: 20, totalCost: 5200, plotId: 'p2' },
    { id: 'z', itemId: 'i1', date: '2026-12-03', qty: 10, totalCost: 2660, plotId: null, plotLabel: 'Farm-wide', stage: 'farm_wide' },
  ]
  const d = itemDetail(item, purchases, issues, plots)

  it('values the shelf at weighted-average cost', () => {
    expect(d.value).toBe(3192)
    expect(d.avgCost).toBe(266)
  })
  it('totals only this item, and takes the newest price as last paid', () => {
    expect(d.bought).toEqual({ qty: 50, cost: 13300, count: 2, avgPaid: 266 })
    expect(d.lastPaid).toBe(290)
    expect(d.purchases.map(p => p.id)).toEqual(['b', 'a'])
  })
  it('sums use per plot, most first, with an unplotted issue under its label', () => {
    expect(d.used).toEqual({ qty: 38, cost: 9940, count: 3 })
    expect(d.byPlot.map(g => [g.name, g.qty, g.share])).toEqual([
      ['Plot F', 20, 53], ['Farm-wide', 10, 26], ['Plot E1', 8, 21],
    ])
    expect(d.issues[0]).toMatchObject({ id: 'z', plotName: 'Farm-wide' })
  })
  it('ranks vendors by money and caps the recent lists', () => {
    expect(d.vendors.map(v => v.name)).toEqual(['Ankur', 'Kisan'])
    expect(itemDetail(item, purchases, issues, plots, 1).issues).toHaveLength(1)
  })
  it('survives an item never bought or issued', () => {
    const e = itemDetail({ id: 'n', currentStock: 0 }, purchases, issues, plots)
    expect(e.bought.avgPaid).toBeNull()
    expect(e.lastPaid).toBeNull()
    expect(e.byPlot).toEqual([])
  })
})

describe('machine fuel and work', () => {
  const fuel = fuelRows(
    [{ id: 1, issue_date: '2026-12-01', quantity: '20', total_cost: '1880', purpose: 'Ploughing',
       plots: { name: 'Plot F' }, inventory_items: { name: 'Diesel', unit: 'ltr' } }],
    [{ id: 2, fill_date: '2026-11-15', quantity_litres: '30', cost_per_litre: '90', total_cost: null }],
  )
  it('reads both fuel sources into one shape, costing a log without a total', () => {
    expect(fuel).toEqual([
      { id: 'i:1', date: '2026-12-01', qty: 20, unit: 'ltr', cost: 1880, item: 'Diesel', plot: 'Plot F', purpose: 'Ploughing' },
      { id: 'd:2', date: '2026-11-15', qty: 30, unit: 'ltr', cost: 2700, item: 'Diesel', plot: '', purpose: '' },
    ])
  })
  it('merges fuel with the jobs this machine did, newest first', () => {
    const u = machineUsage({ fuel, machineId: 'm1', activities: [
      { id: 'a1', machineryId: 'm1', type: 'ploughing', date: '2026-12-04', plotLabel: 'Plot E1' },
      { id: 'a2', machineryId: 'm2', type: 'ploughing', date: '2026-12-05' },
    ] })
    expect(u).toMatchObject({ fuelQty: 50, fuelCost: 4580, fills: 2, jobs: 1, last: '2026-12-04', total: 3 })
    expect(u.rows.map(r => r.kind)).toEqual(['job', 'fuel', 'fuel'])
    expect(u.rows[0].title).toBe('Ploughing')
  })
  it('caps the rows but keeps the count', () => {
    const u = machineUsage({ fuel, machineId: 'm1', limit: 1 })
    expect(u.rows).toHaveLength(1)
    expect(u.total).toBe(2)
  })
  it('is empty, not broken, with nothing recorded', () => {
    expect(machineUsage({ machineId: 'm1' })).toMatchObject({ fuelQty: 0, fills: 0, jobs: 0, last: null, rows: [] })
  })
})

describe('assetDetail', () => {
  it('ages a priced machine over its life', () => {
    const a = assetDetail({ purchasePrice: 100000, quantity: 1, usefulLife: 10, purchaseDate: '2021-12-07', status: 'in_use' }, '2026-12-07')
    expect(a.cost).toBe(100000)
    expect(a.ageYears).toBe(5)
    expect(a.usedPct).toBe(50)
    expect(a.leftYears).toBe(5)
    expect(a.wornPct).toBe(50)
  })
  it('leaves life figures null when the life or the date is missing', () => {
    const a = assetDetail({ purchasePrice: 5000, purchaseDate: '2025-12-07' }, '2026-12-07')
    expect(a.ageYears).toBe(1)
    expect(a.life).toBeNull()
    expect(a.usedPct).toBeNull()
    expect(a.worn).toBe(0)
    expect(assetDetail({ usefulLife: 5 }, '2026-12-07').ageYears).toBeNull()
  })
  it('caps the life used at 100% for a machine past its life', () => {
    const a = assetDetail({ purchasePrice: 1000, usefulLife: 2, purchaseDate: '2020-01-01' }, '2026-12-07')
    expect(a.usedPct).toBe(100)
    expect(a.leftYears).toBe(0)
    expect(a.book).toBe(0)
  })
})

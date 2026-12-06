import { describe, it, expect } from 'vitest'
import { shelfValue, stockSummary, itemValue, registerValue, resourcesOverview } from '../resourceValue'

describe('stock', () => {
  it('values a shelf at stock × weighted-average cost', () => {
    expect(shelfValue({ currentStock: 12, costPerUnit: 266 })).toBe(3192)
  })
  it('never lets a negative stock subtract value', () => {
    expect(shelfValue({ currentStock: -3, costPerUnit: 100 })).toBe(0)
  })
  it('counts what is on the shelf, what is empty, and what is low', () => {
    const s = stockSummary([
      { currentStock: 12, costPerUnit: 266, minThreshold: 20 },   // low
      { currentStock: 0,  costPerUnit: 50 },                       // empty (and low)
      { currentStock: 5,  costPerUnit: 10 },
    ])
    expect(s).toEqual({ value: 3242, items: 3, inStock: 2, empty: 1, low: 2 })
  })
})

describe('machinery and assets', () => {
  it('multiplies the unit price by the quantity', () => {
    expect(itemValue({ purchasePrice: 5000, quantity: 4 }, '2026-12-07')).toEqual({ cost: 20000, book: 20000 })
  })
  it('wears the cost down straight-line over the useful life', () => {
    const v = itemValue({ purchasePrice: 100000, quantity: 1, usefulLife: 10, purchaseDate: '2021-12-07' }, '2026-12-07')
    expect(v.cost).toBe(100000)
    expect(v.book).toBeGreaterThan(49900)
    expect(v.book).toBeLessThan(50100)
  })
  it('never goes below zero past its life', () => {
    expect(itemValue({ purchasePrice: 1000, usefulLife: 2, purchaseDate: '2010-01-01' }, '2026-12-07').book).toBe(0)
  })
  it('keeps the cost when the age or the life is unknown', () => {
    expect(itemValue({ purchasePrice: 9000, usefulLife: 5 }, '2026-12-07').book).toBe(9000)
    expect(itemValue({ purchasePrice: 9000, purchaseDate: '2020-01-01' }, '2026-12-07').book).toBe(9000)
  })
  it('leaves sold and scrapped items out entirely', () => {
    const r = registerValue([
      { purchasePrice: 1000, quantity: 1 },
      { purchasePrice: 5000, quantity: 1, status: 'sold' },
      { purchasePrice: 7000, quantity: 1, status: 'disposed' },
    ], '2026-12-07')
    expect(r).toEqual({ cost: 1000, book: 1000, inUse: 1, retired: 2 })
  })
})

describe('resourcesOverview', () => {
  it('totals stock value and the two book values', () => {
    const o = resourcesOverview({
      inventory: [{ currentStock: 2, costPerUnit: 100 }],
      machinery: [{ purchasePrice: 1000 }],
      assets:    [{ purchasePrice: 300, quantity: 2 }],
    }, '2026-12-07')
    expect(o.total).toBe(200 + 1000 + 600)
    expect(o.stock.value).toBe(200)
    expect(o.assets.book).toBe(600)
  })
})

import { describe, it, expect } from 'vitest'
import {
  standingStage, HARVEST_QUICK, harvestRows, estYield, caneTotals,
  supplyOverdueDays, supplyStatus, harvestTotals, shortInr, shortDate, windowOpensOn,
} from '../harvestCards'

const NOW = new Date(2026, 11, 7) // 7 Dec 2026, local

describe('standingStage', () => {
  it('reads the clock', () => {
    expect(standingStage({ isReady: true })).toBe('ready')
    expect(standingStage({ isNear: true })).toBe('soon')
    expect(standingStage({})).toBe('growing')
  })
})

describe('harvestRows', () => {
  const crop = { duration_days: 120, harvest_window_days: 14 }
  it('orders standing by days to window, then selling, then sold', () => {
    const rows = harvestRows({
      active: [
        { id: 'far',  sowDate: '2026-11-30' },
        { id: 'ripe', sowDate: '2026-07-01' },
      ],
      selling: [{ id: 's' }], sold: [{ id: 'd' }],
      cropOf: () => crop, now: NOW,
    })
    expect(rows.map(r => r.cycle.id)).toEqual(['ripe', 'far', 's', 'd'])
    expect(rows.map(r => r.stage)).toEqual(['ready', 'growing', 'selling', 'sold'])
  })
  it("uses the cycle's own harvest date, not the crop's duration", () => {
    const [r] = harvestRows({
      active: [{ id: 'own', sowDate: '2026-06-15', harvestDate: '2026-10-15' }],
      cropOf: () => ({ duration_days: 300, harvest_window_days: 14 }), now: NOW,
    })
    expect(r.stage).toBe('ready')
  })
  it('quick chips count by stage', () => {
    const def = HARVEST_QUICK.find(d => d.key === 'selling')
    expect([{ stage: 'selling' }, { stage: 'sold' }].filter(def.test)).toHaveLength(1)
  })
})

describe('estYield', () => {
  it('needs a per-acre yield and acres', () => {
    expect(estYield({}, 4)).toBeNull()
    expect(estYield({ yieldPerAcre: 20 }, 0)).toBeNull()
  })
  it('gives quintals and value', () => {
    expect(estYield({ yieldPerAcre: 25, pricePerQtl: 2300 }, 6)).toEqual({ qtl: 150, value: 345000 })
    expect(estYield({ yieldPerAcre: 25 }, 6)).toEqual({ qtl: 150, value: null })
  })
})

describe('cane', () => {
  const sales = {
    a: { grossAmount: 1000, netAmount: 950, paymentStatus: 'paid', date: '2026-11-01' },
    b: { grossAmount: 2000, netAmount: 2000, paymentStatus: 'pending', date: '2026-11-01' },
  }
  it('rolls supplies up', () => {
    expect(caneTotals([{ id: 'a', qtyQtl: 10 }, { id: 'b', qtyQtl: 20.5 }, { id: 'c', qtyQtl: 1 }], id => sales[id]))
      .toEqual({ qtl: 31.5, gross: 3000, received: 950, arrears: 2000 })
  })
  it('counts lateness after 14 days of grace', () => {
    expect(supplyOverdueDays(sales.b, NOW)).toBe(22)
    expect(supplyOverdueDays(sales.a, NOW)).toBe(0)
    expect(supplyOverdueDays({ paymentStatus: 'pending', date: '2026-12-01' }, NOW)).toBe(0)
    expect(supplyStatus(sales.b, NOW).text).toBe('22d late')
    expect(supplyStatus(sales.a, NOW).text).toBe('Paid')
    expect(supplyStatus(null, NOW).text).toBe('Pending')
  })
})

describe('harvestTotals', () => {
  it('sums standing acres and what is still to collect', () => {
    const rows = [
      { cycle: { id: 1, acres: 4.5 }, clock: {}, stage: 'ready' },
      { cycle: { id: 2, acres: 6 },   clock: {}, stage: 'growing' },
      { cycle: { id: 3, acres: 6 },   clock: null, stage: 'selling' },
      { cycle: { id: 4, acres: 2 },   clock: null, stage: 'sold' },
    ]
    const t = harvestTotals(rows, {
      saleOfCycle: c => (c.id === 3 ? { grossAmount: 5000, paymentStatus: 'pending' } : null),
      caneArrearsOf: c => (c.id === 1 ? 1200 : 0),
    })
    expect(t).toEqual({ standing: 2, acres: 10.5, ready: 1, soon: 0, selling: 1, toCollect: 6200, unpaid: 2 })
  })
})

describe('windowOpensOn', () => {
  it('adds the window-open day to the sow date across a month end', () => {
    expect(windowOpensOn('2026-06-15', { windowOpenDay: 108 })).toBe('2026-10-01')
    expect(windowOpensOn('', { windowOpenDay: 3 })).toBeNull()
  })
})

describe('format', () => {
  it('shortInr', () => {
    expect(shortInr(950)).toBe('₹950')
    expect(shortInr(12400)).toBe('₹12.4k')
    expect(shortInr(340400)).toBe('₹3.4L')
    expect(shortInr(12000000)).toBe('₹1.2Cr')
  })
  it('shortDate', () => {
    expect(shortDate('2026-08-12', NOW)).toBe('12 Aug')
    expect(shortDate('2025-10-15', NOW)).toBe('15 Oct 25')
    expect(shortDate('', NOW)).toBe('')
  })
})

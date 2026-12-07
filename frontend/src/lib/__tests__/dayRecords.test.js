import { describe, it, expect } from 'vitest'
import { inr, humanize, qtyUnit, plotList, daySections, recordCount } from '../dayRecords'

const EMPTY = { farmActivity: [], harvestSales: [], inventory: { purchases: [], issues: [] },
  livestock: [], expensesPayroll: [], media: { count: 0, plotLabels: [], photoCount: 0, videoCount: 0 } }
const bundle = o => ({ ...EMPTY, ...o })

describe('words and numbers', () => {
  it('rupees in Indian grouping, whole, never signed', () => {
    expect(inr(1234567)).toBe('₹12,34,567')
    expect(inr(6519.98)).toBe('₹6,520')
    expect(inr(-500)).toBe('₹500')
    expect(inr(undefined)).toBe('₹0')
  })
  it('snake case and lower case become Title Case', () => {
    expect(humanize('fruit_lease')).toBe('Fruit Lease')
    expect(humanize('  milk ')).toBe('Milk')
    expect(humanize(null)).toBe('')
  })
  it('quantities carry their unit, plural only where it counts', () => {
    expect(qtyUnit(40, 'bag')).toBe('40 bags')
    expect(qtyUnit(1, 'bag')).toBe('1 bag')
    expect(qtyUnit(3, 'Bags')).toBe('3 bags')
    expect(qtyUnit(2, 'box')).toBe('2 boxes')
    expect(qtyUnit(250, 'kg')).toBe('250 kg')
    expect(qtyUnit(2.5, 'ltr')).toBe('2.5 L')
    expect(qtyUnit(1200, 'qtl')).toBe('1,200 qtl')
    expect(qtyUnit(7, '')).toBe('7')
  })
  it('plot lists drop the word Plot and the no-plot dash', () => {
    expect(plotList(['Plot E1', 'Plot F', '—'])).toBe('E1, F')
    expect(plotList(['Back field'])).toBe('Back field')
  })
})

describe('day sections', () => {
  it('an empty day has no sections', () => {
    expect(daySections(EMPTY)).toEqual([])
    expect(daySections(null)).toEqual([])
  })

  it('field work names plots and people; contract labour joins it as one job', () => {
    const s = daySections(bundle({
      farmActivity: [{ type: 'irrigation', label: 'Irrigation', plotLabels: ['E1', 'F'], namedWorkerCount: 2, outsideWorkerCount: 3, notes: [] }],
      expensesPayroll: [{ kind: 'labour', workerName: 'Ramesh gang', purpose: 'spraying', plotLabel: 'Plot E1, Plot F',
        contractType: 'tank_wise', contractQty: 163, rate: 40, amount: 6520, isPaid: false }],
    }))
    expect(s.map(x => x.key)).toEqual(['work'])
    expect(s[0].rows[0]).toMatchObject({ icon: 'act:irrigation', title: 'Irrigation', detail: 'Plots E1, F · 5 workers · 3 outside' })
    expect(s[0].rows[1]).toMatchObject({ icon: 'labour', title: 'Spraying', detail: 'Ramesh gang · Plots E1, F · 163 tanks @ ₹40',
      amount: 6520, dir: 'out', badge: { text: 'Unpaid', tone: 'warn' } })
  })

  it('stock says bought or issued, with units, vendor and bill', () => {
    const [stock] = daySections(bundle({ inventory: {
      purchases: [{ itemName: 'Urea', unit: 'bag', qty: 40, vendor: 'Ankur Traders', invoiceNo: '4348', totalCost: 10640 }],
      issues: [{ itemName: 'Urea', unit: 'bag', qty: 8, plotLabels: ['Plot E1'], purposes: ['Top dressing'], totalCost: 2128 }],
    } }))
    expect(stock.rows[0]).toMatchObject({ icon: 'purchase', title: 'Urea', detail: 'Bought 40 bags · Ankur Traders · Bill 4348', amount: 10640, dir: 'out' })
    expect(stock.rows[1]).toMatchObject({ icon: 'issue', detail: 'Issued 8 bags · to Plot E1 · Top dressing', side: '₹2,128' })
    expect(stock.rows[1].amount).toBeUndefined()   // an issue is stock used, not money paid
  })

  it('money: a negative advance reads as a recovery, money in', () => {
    const [money] = daySections(bundle({ expensesPayroll: [
      { kind: 'advance', workerName: 'Deepak', amount: -5000, reason: '', paymentMode: 'cash' },
      { kind: 'advance', workerName: 'Harinder', amount: 2000, reason: 'Medical', paymentMode: 'upi' },
      { kind: 'salary', workerName: 'Ram Bachan', amount: 9210, month: '2026-08', paymentMode: 'bank' },
      { kind: 'expense', category: 'veterinary', description: '', amount: 600, paidTo: 'Dr. Ramesh', paymentMode: 'cash' },
    ] }))
    expect(money.rows[0]).toMatchObject({ icon: 'recovery', detail: 'Recovered · Cash', amount: 5000, dir: 'in' })
    expect(money.rows[1]).toMatchObject({ icon: 'advance', detail: 'Advance · Medical · UPI', dir: 'out' })
    expect(money.rows[2]).toMatchObject({ title: 'Ram Bachan', detail: 'Salary for Aug 2026 · Bank' })
    expect(money.rows[3]).toMatchObject({ title: 'Veterinary', detail: 'Dr. Ramesh · Cash' })
  })

  it('harvest, livestock and media read in words, sections in order', () => {
    const s = daySections(bundle({
      media: { count: 2, plotLabels: ['Plot F'], photoCount: 1, videoCount: 1 },
      harvestSales: [{ kind: 'harvest', plotLabel: 'Plot F', cropName: 'Paddy', qtyQtl: 148, quality: 'A' },
        { kind: 'sale', plotLabel: 'Plot F', cropName: 'Paddy', buyerName: 'Ankur Traders', amount: 336000, paymentStatus: 'pending' }],
      livestock: [{ kind: 'count', animalName: 'Broiler — Batch 1', changeType: 'reduce', reason: 'dead', quantity: 4 },
        { kind: 'revenue', animalName: 'Ganga', revenueType: 'milk', amount: 2400, quantity: 40, unit: 'litres' },
        { kind: 'health', animalName: 'Kaali', healthStatus: 'sick', symptoms: 'Fever', treatment: 'Antibiotic', vetName: 'Dr. Ramesh' }],
    }))
    expect(s.map(x => x.key)).toEqual(['harvest', 'livestock', 'media'])
    expect(s[0].rows[0]).toMatchObject({ title: 'Paddy Harvested', detail: 'Plot F · Grade A', side: '148 qtl' })
    expect(s[0].rows[1]).toMatchObject({ title: 'Paddy Sold', dir: 'in', badge: { text: 'Payment Due' } })
    expect(s[1].rows[0]).toMatchObject({ detail: 'Reduced 4 · Dead', side: '−4' })
    expect(s[1].rows[1]).toMatchObject({ icon: 'milk', title: 'Milk', detail: 'Ganga · 40 L', dir: 'in' })
    expect(s[1].rows[2]).toMatchObject({ title: 'Vet Visit', badge: { text: 'Sick', tone: 'danger' } })
    expect(s[2].rows[0]).toMatchObject({ title: '1 Photo · 1 Video', detail: 'Plot F' })
    expect(recordCount(s)).toBe(6)
  })
})

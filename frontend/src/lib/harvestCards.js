// What the Harvest page's cards and chips say — pure, so the page only draws.
//
// One stage per cycle, in the order the crop lives it:
//   ready   — standing, harvest window open (cycleClock.isReady)
//   soon    — standing, window opens within cycleClock's near days
//   growing — standing, further out
//   selling — harvested (not cane), sale not yet paid
//   sold    — harvested, sale paid
// The clock is always lib/harvestWindow's cycleClock — the cycle's OWN date.

import { cycleClock } from './harvestWindow'

export const STAGE = {
  ready:   { label: 'Ready',   color: '#8A9A5B' },
  soon:    { label: 'Soon',    color: '#BA7517' },
  growing: { label: 'Growing', color: '#4169E1' },
  selling: { label: 'To sell', color: '#E24B4A' },
  sold:    { label: 'Sold',    color: '#888888' },
}

/** The stage of a standing cycle from its clock. */
export function standingStage(clock) {
  if (clock?.isReady) return 'ready'
  if (clock?.isNear)  return 'soon'
  return 'growing'
}

/** Quick-chip defs over rows shaped { stage }. */
export const HARVEST_QUICK = ['ready', 'soon', 'growing', 'selling', 'sold']
  .map(key => ({ key, label: STAGE[key].label, color: STAGE[key].color, test: r => r.stage === key }))

/**
 * Every cycle the page can show, as { cycle, crop, stage, clock }.
 * Standing first, nearest harvest first; then selling; then sold.
 */
export function harvestRows({ active = [], selling = [], sold = [], cropOf = () => null, now = new Date() }) {
  const standing = active.map(cycle => {
    const crop  = cropOf(cycle)
    const clock = cycleClock(cycle, crop, now)
    return { cycle, crop, clock, stage: standingStage(clock) }
  }).sort((a, b) => a.clock.daysToWindow - b.clock.daysToWindow)
  return [
    ...standing,
    ...selling.map(cycle => ({ cycle, crop: cropOf(cycle), clock: null, stage: 'selling' })),
    ...sold.map(cycle => ({ cycle, crop: cropOf(cycle), clock: null, stage: 'sold' })),
  ]
}

/** Expected yield and value from the crop's per-acre figures; null when unknown. */
export function estYield(crop, acres) {
  const per = Number(crop?.yieldPerAcre) || 0
  const a   = Number(acres) || 0
  if (!(per > 0) || !(a > 0)) return null
  const qtl   = Math.round(per * a)
  const price = Number(crop?.pricePerQtl) || 0
  return { qtl, value: price > 0 ? Math.round(per * a * price) : null }
}

/** Cane supplies rolled up: quintals, gross at SAP, received (net), arrears (gross unpaid). */
export function caneTotals(supplies = [], saleOf = () => null) {
  const sales = supplies.map(s => saleOf(s.id)).filter(Boolean)
  return {
    qtl:      supplies.reduce((n, s) => n + (Number(s.qtyQtl) || 0), 0),
    gross:    sales.reduce((n, s) => n + (Number(s.grossAmount) || 0), 0),
    received: sales.filter(s => s.paymentStatus === 'paid').reduce((n, s) => n + (Number(s.netAmount) || 0), 0),
    arrears:  sales.filter(s => s.paymentStatus !== 'paid').reduce((n, s) => n + (Number(s.grossAmount) || 0), 0),
  }
}

/** Days a mill payment is past its 14-day grace; 0 when paid or not yet due. */
export function supplyOverdueDays(sale, now = new Date()) {
  if (!sale || sale.paymentStatus === 'paid' || !sale.date) return 0
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(sale.date)
  if (!m) return 0
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.max(0, Math.round((today - d) / 86400000) - 14)
}

/** One supply's payment state for its row. */
export function supplyStatus(sale, now = new Date()) {
  if (sale?.paymentStatus === 'paid') return { text: 'Paid', color: '#8A9A5B' }
  const overdue = supplyOverdueDays(sale, now)
  if (overdue > 0) return { text: `${overdue}d late`, color: '#E24B4A' }
  return { text: 'Pending', color: '#BA7517' }
}

/**
 * The page's totals over the rows it shows.
 * `toCollect` = unpaid crop sales (gross) + unpaid cane supplies (gross).
 */
export function harvestTotals(rows = [], { saleOfCycle = () => null, caneArrearsOf = () => 0 } = {}) {
  const standing = rows.filter(r => r.clock)
  const acres    = standing.reduce((n, r) => n + (Number(r.cycle.acres) || 0), 0)
  let toCollect = 0, unpaid = 0
  for (const r of rows) {
    if (r.stage === 'selling') {
      const sale = saleOfCycle(r.cycle)
      if (sale && sale.paymentStatus !== 'paid') { toCollect += Number(sale.grossAmount) || 0; unpaid++ }
    } else if (r.clock) {
      const a = Number(caneArrearsOf(r.cycle)) || 0
      if (a > 0) { toCollect += a; unpaid++ }
    }
  }
  return {
    standing: standing.length,
    acres:    Math.round(acres * 10) / 10,
    ready:    rows.filter(r => r.stage === 'ready').length,
    soon:     rows.filter(r => r.stage === 'soon').length,
    selling:  rows.filter(r => r.stage === 'selling').length,
    toCollect,
    unpaid,
  }
}

/** The day the harvest window opens: sow date + clock.windowOpenDay, from local parts. */
export function windowOpensOn(sowDate, clock) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(sowDate || '')
  if (!m || !clock) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + (Number(clock.windowOpenDay) || 0))
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** ₹ in Indian short form: ₹950 · ₹12.4k · ₹3.4L · ₹1.2Cr. */
export function shortInr(n) {
  const v = Math.round(Number(n) || 0)
  const a = Math.abs(v), s = v < 0 ? '−' : ''
  const trim = x => String(Number(x.toFixed(1)))
  if (a >= 1e7) return `${s}₹${trim(a / 1e7)}Cr`
  if (a >= 1e5) return `${s}₹${trim(a / 1e5)}L`
  if (a >= 1e3) return `${s}₹${trim(a / 1e3)}k`
  return `${s}₹${a}`
}

/** 'YYYY-MM-DD' → '12 Aug' (or '12 Aug 25' when not this year). Local parts only. */
export function shortDate(str, now = new Date()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str || '')
  if (!m) return ''
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const y = Number(m[1])
  return `${Number(m[3])} ${MON[Number(m[2]) - 1]}${y !== now.getFullYear() ? ` ${String(y).slice(2)}` : ''}`
}

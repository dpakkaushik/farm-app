// The Ledger's Overview tab as a sheet: one table per kind of overview, each
// with a totals row. Grouping only — every figure is a sum of rows a view or
// an existing tested lib already produces:
//   crops / plots   v_crop_pnl, through summarizeCropPnl / cycleExpected
//                   (lib/farmOverview.js — the Dashboard's own rule), so the
//                   table's totals row equals the head figures by construction
//   received        sales marked paid, netAmount — the Received card's rule
//   livestock       v_livestock_pnl, pets dropped (no revenue side)
//   labour          v_salary_dues through khataPosition — NEVER netted: one
//                   man's debt cannot pay another man's wage
//   stock           inventory through stockSummary (lib/resourceValue.js)

import { summarizeCropPnl, cycleExpected } from './farmOverview'
import { khataPosition } from './workerRecovery'
import { stockSummary } from './resourceValue'

const num = (v) => Number(v || 0)

/** cycle_id → money received (paid sales, net) through the harvest sessions. */
export function receivedByCycle(sales = [], harvestSessions = []) {
  const cycleOfSession = new Map(harvestSessions.map(s => [s.id, s.cycleId]))
  const out = new Map()
  for (const s of sales) {
    if (s.paymentStatus !== 'paid') continue
    const cycleId = cycleOfSession.get(s.sessionId)
    if (!cycleId) continue
    out.set(cycleId, (out.get(cycleId) || 0) + num(s.netAmount))
  }
  return out
}

const cropLine = (name, rows, received) => {
  const sum = summarizeCropPnl(rows)
  return {
    name,
    cycles:   rows.length,
    acres:    rows.reduce((s, r) => s + num(r.acres), 0),
    spent:    sum.spent,
    expected: sum.expected,
    received: rows.reduce((s, r) => s + (received.get(r.cycle_id) || 0), 0),
    net:      sum.net,
  }
}

/** Crop · Acres · Spent · Expected · Received · Margin, biggest spend first. */
export function cropSheet(cropPnl = [], { sales = [], harvestSessions = [] } = {}) {
  const received = receivedByCycle(sales, harvestSessions)
  const byCrop = new Map()
  for (const r of cropPnl) {
    const k = r.crop_name || '—'
    if (!byCrop.has(k)) byCrop.set(k, [])
    byCrop.get(k).push(r)
  }
  const rows = [...byCrop.entries()]
    .map(([name, list]) => cropLine(name, list, received))
    .sort((a, b) => b.spent - a.spent)
  return { rows, total: cropLine('Total', cropPnl, received) }
}

/** One line per cycle (a plot's crop), by plot name. */
export function plotSheet(cropPnl = [], { sales = [], harvestSessions = [] } = {}) {
  const received = receivedByCycle(sales, harvestSessions)
  const rows = cropPnl.map(r => {
    const spent    = num(r.total_cost)
    const expected = cycleExpected(r)
    return {
      cycleId: r.cycle_id,
      name:    r.plot_name || '—',
      crop:    r.crop_name || '',
      status:  r.cycle_status || '',
      acres:   num(r.acres),
      spent, expected,
      received: received.get(r.cycle_id) || 0,
      net:      expected - spent,
    }
  }).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  return { rows, total: cropLine('Total', cropPnl, received) }
}

/** Livestock by species: head · cost · revenue · net (pets excluded).
 *  Head comes from the register's ACTIVE animals (a counted batch adds its
 *  count, an individual adds one); without a register row a species falls back
 *  to its number of P&L rows. */
export function livestockSheet(livestockPnl = [], isPet = () => false, livestockMaster = []) {
  const headOf = new Map()
  for (const a of livestockMaster) {
    if (a.isActive === false || isPet(a)) continue
    const k = a.species || '—'
    headOf.set(k, (headOf.get(k) || 0) + (a.trackingMode === 'count' ? num(a.currentCount) : 1))
  }
  const bySpecies = new Map()
  for (const r of livestockPnl) {
    if (isPet(r)) continue
    const k = r.species || '—'
    const g = bySpecies.get(k) || { name: k, animals: 0, cost: 0, revenue: 0, net: 0 }
    g.animals += 1
    g.cost    += num(r.total_cost)
    g.revenue += num(r.total_revenue)
    g.net     += num(r.profit_loss)
    bySpecies.set(k, g)
  }
  const rows = [...bySpecies.values()]
    .map(g => ({ ...g, head: headOf.has(g.name) ? headOf.get(g.name) : g.animals }))
    .sort((a, b) => b.cost - a.cost)
  const total = rows.reduce((t, g) => ({
    name: 'Total', animals: t.animals + g.animals, head: t.head + g.head, cost: t.cost + g.cost,
    revenue: t.revenue + g.revenue, net: t.net + g.net,
  }), { name: 'Total', animals: 0, head: 0, cost: 0, revenue: 0, net: 0 })
  return { rows, total }
}

const LABOUR_TYPES = [
  { key: 'permanent', name: 'Staff' },
  { key: 'regular',   name: 'Regular' },
]
const labourLine = (name, list) => {
  const p = khataPosition(list)
  return {
    name,
    workers:    list.length,
    earned:     list.reduce((s, w) => s + num(w.total_earned), 0),
    farmOwes:   p.farmOwes,
    workersOwe: p.workersOwe,
  }
}

/** Staff / Regular: workers · earned · farm owes · workers owe. Two sides,
 *  never one net figure. */
export function labourSheet(salaryDues = []) {
  const typeOf = (w) => (w.sub_type === 'permanent' ? 'permanent' : 'regular')
  const rows = LABOUR_TYPES
    .map(t => labourLine(t.name, salaryDues.filter(w => typeOf(w) === t.key)))
    .filter(r => r.workers > 0)
  return { rows, total: labourLine('Total', salaryDues) }
}

/** Stock by category: items · value · low, biggest value first. */
export function stockSheet(inventory = []) {
  const byCat = new Map()
  for (const i of inventory) {
    const k = i.category || 'other'
    if (!byCat.has(k)) byCat.set(k, [])
    byCat.get(k).push(i)
  }
  const line = (name, list) => {
    const s = stockSummary(list)
    return { name, items: s.items, value: s.value, low: s.low }
  }
  const rows = [...byCat.entries()].map(([k, list]) => line(k, list)).sort((a, b) => b.value - a.value)
  return { rows, total: line('Total', inventory) }
}

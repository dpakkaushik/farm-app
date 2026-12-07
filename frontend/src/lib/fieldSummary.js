// The Field map's Active Crops panel, as data (owner, 7 Dec: "active crops panel
// reimagined and with more info and divisions").
//
// Input: Field's live plot rows (one per plot with a boundary; `mixedCycles` holds
// one entry per standing cycle with its OWN acres, cost, yield and clock).
//
// Fixed on the way in: the old inline summary credited every crop on a mixed plot
// with the WHOLE plot's acres, so a 4-acre cane + mustard plot counted 8 acres.
// A crop's acres are its cycle's acres.

export const SOON_DAYS = 30

/** One group per crop, sorted by soonest harvest then acres. */
export function cropGroups(plots = []) {
  const g = {}
  for (const p of plots) {
    for (const c of p.mixedCycles || []) {
      const k = c.cropName
      if (!g[k]) g[k] = {
        crop: k, emoji: c.cropEmoji, color: c.cropColor,
        acres: 0, cost: 0, estYield: 0, estRevenue: 0,
        nearestDays: null, ready: 0, progressSum: 0, plots: [],
      }
      const x = g[k]
      x.acres      += Number(c.acres) || 0
      x.cost       += Number(c.seasonCost) || 0
      x.estYield   += Number(c.estYield) || 0
      x.estRevenue += Number(c.estRevenue) || 0
      x.progressSum += Number(c.progressPct) || 0
      if (c.isReady) x.ready++
      const d = c.isReady ? 0 : c.daysToWindow
      if (d != null && (x.nearestDays === null || d < x.nearestDays)) x.nearestDays = d
      x.plots.push({ id: p.id, name: p.label, days: d, ready: !!c.isReady })
    }
  }
  return Object.values(g).map(({ progressSum, ...x }) => ({
    ...x,
    acres: Math.round(x.acres * 100) / 100,
    progress: x.plots.length ? Math.round(progressSum / x.plots.length) : 0,
    stage: x.ready > 0 ? 'ready' : x.nearestDays != null && x.nearestDays <= SOON_DAYS ? 'soon' : 'growing',
    plots: x.plots.sort((a, b) => (a.days ?? 1e9) - (b.days ?? 1e9)),
  })).sort((a, b) => (a.nearestDays ?? 1e9) - (b.nearestDays ?? 1e9) || b.acres - a.acres)
}

/** Whole-farm figures for the panel's head. */
export function farmTotals(plots = []) {
  let cropped = 0, fallowAcres = 0, cost = 0, revenue = 0
  const fallow = []
  for (const p of plots) {
    const cycles = p.mixedCycles || []
    if (!cycles.length) { fallowAcres += Number(p.acres) || 0; fallow.push({ id: p.id, name: p.label, acres: p.acres }); continue }
    cropped += Number(p.acres) || 0
    for (const c of cycles) { cost += Number(c.seasonCost) || 0; revenue += Number(c.estRevenue) || 0 }
  }
  const r = n => Math.round(n * 100) / 100
  return { plots: plots.length, cropped: r(cropped), fallowAcres: r(fallowAcres), fallow, cost, revenue, margin: revenue - cost }
}

/** Splits groups into the panel's three divisions. */
export function divideGroups(groups = []) {
  return {
    ready:   groups.filter(g => g.stage === 'ready'),
    soon:    groups.filter(g => g.stage === 'soon'),
    growing: groups.filter(g => g.stage === 'growing'),
  }
}

// ── Trees on one plot (owner, 7 Dec: "clicking on plot should show tree details
// properly with icons and position") ─────────────────────────────────────────
//
// One row per species: its icon, its count, and WHERE on the plot — inside it,
// or along which boundary sides. A boundary planting with several sides spreads
// its count over them evenly only for the diagram; the row's count is the
// planting's own, never invented per side.

export const TREE_SIDES = ['north', 'east', 'south', 'west']

export function treesOnPlot(plantings = [], species = [], plotId, iconOf = () => '🌳') {
  const byId = Object.fromEntries(species.map(s => [s.id, s]))
  const rows = {}
  for (const p of plantings) {
    if (p.plotId !== plotId || !(p.count > 0)) continue
    const sp = byId[p.speciesId]
    const r = rows[p.speciesId] || (rows[p.speciesId] = {
      id: p.speciesId,
      name: sp?.nameEn || sp?.nameLocal || 'Tree',
      local: sp?.nameEn && sp?.nameLocal && sp.nameLocal !== sp.nameEn ? sp.nameLocal : null,
      emoji: iconOf(sp || {}),
      purpose: sp?.purpose === 'timber' ? 'timber' : 'fruit',
      count: 0, inside: 0, sides: [], plantedOn: null,
    })
    r.count += p.count
    const sides = (p.boundarySides || []).filter(s => TREE_SIDES.includes(s))
    if (p.locationType === 'boundary' && sides.length) {
      for (const s of sides) if (!r.sides.includes(s)) r.sides.push(s)
    } else {
      r.inside += p.count
    }
    if (p.plantedOn && (!r.plantedOn || p.plantedOn < r.plantedOn)) r.plantedOn = p.plantedOn
  }
  return Object.values(rows)
    .map(r => ({ ...r, sides: TREE_SIDES.filter(s => r.sides.includes(s)) }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

/** "Inside" · "North & east edge" · "Inside · west edge" */
export function treePosition(row) {
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1)
  const edge = row.sides.length === 4 ? 'All edges'
    : row.sides.length ? `${row.sides.map((s, i) => i ? s : cap(s)).join(' & ')} edge` : ''
  if (row.inside > 0 && edge) return `Inside · ${edge.toLowerCase()}`
  return edge || 'Inside'
}

// The Field head's second line: "68 acres · 17 plots". The farm's own stated
// area wins; without one, its plots' areas summed. Never "68 ac" — the owner
// asked for the area "written properly".
export function farmAreaLabel(totalAcres, plots = []) {
  const n = plots.length
  const stated = Number(totalAcres)
  const acres = stated > 0 ? stated : plots.reduce((s, p) => s + (Number(p.area_acres ?? p.areaAcres) || 0), 0)
  const parts = []
  if (acres > 0) {
    const a = Math.round(acres * 10) / 10
    parts.push(`${a.toLocaleString('en-IN')} ${a === 1 ? 'acre' : 'acres'}`)
  }
  if (n) parts.push(`${n} ${n === 1 ? 'plot' : 'plots'}`)
  return parts.join(' · ') || 'No plots yet'
}
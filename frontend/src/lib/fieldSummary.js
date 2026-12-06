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

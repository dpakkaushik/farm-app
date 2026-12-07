// ── Pure data-shaping logic for the Today page's day-wise activity feed ────────
// No React/JSX here — takes raw store slices + resolvers, returns a plain object
// per calendar day. Used identically for "today" and for each day in a History
// date-range fetch, so both render through the same <DayCard>.

export const ACT_EMOJI = {
  irrigation: '💧', weeding: '🌿', fertilizer: '🧪', spray: '🧴',
  pesticide: '🧴', ploughing: '🚜', sowing: '🌱', harvesting: '🌾',
  harvest: '🌾', intercultural: '🔧', crop_ops: '🌻', events: '📅', other: '📋',
}
export const ACT_COLOR = {
  irrigation: '#3b82f6', weeding: '#f97316', fertilizer: '#a855f7',
  spray: '#ef4444', pesticide: '#ef4444', ploughing: '#f59e0b',
  sowing: '#34d399', harvesting: '#8A9A5B', harvest: '#8A9A5B',
  intercultural: '#64748b', crop_ops: '#22c55e', events: '#ec4899', other: '#6b7280',
}

// Plots are almost always named "Plot E1", "Plot F", … — repeating that word for
// every entry in a merged row reads as "Plots Plot E1, Plot E2". Strip the prefix
// for the list; a custom-named plot ("Back field") passes through untouched.
export function shortPlotLabel(label) {
  const short = label.replace(/^plot\s+/i, '')
  return short || label
}

// Group same-day activities by TYPE (not plot) — merges "Plot A fertilized" and
// "Plot B fertilized" into one row listing both plots, per the owner's spec.
function buildFarmActivityRows(dayActivities, activityTypes) {
  const byType = new Map()

  for (const a of dayActivities) {
    if (!byType.has(a.type)) {
      byType.set(a.type, { plotLabels: new Set(), namedIds: new Set(), outside: 0, notes: [], noteKeys: new Set() })
    }
    const g = byType.get(a.type)
    if (a.plotLabel) g.plotLabels.add(a.plotLabel)
    ;(a.regularWorkerIds || []).forEach(id => g.namedIds.add(id))
    g.outside += (a.outsideLabourCount || 0)
    // Merged rows used to concatenate every note, so eight plots sprayed with the
    // same note printed it eight times. Identical notes (trim/case-insensitive)
    // now appear once; genuinely different notes still all show.
    if (a.notes) {
      const key = a.notes.trim().toLowerCase()
      if (key && !g.noteKeys.has(key)) {
        g.noteKeys.add(key)
        g.notes.push(a.notes.trim())
      }
    }
  }

  return [...byType.entries()].map(([type, g]) => {
    const label = activityTypes.find(t => t.name === type)?.label || type
    // A note that merely echoes the row — "Irrigation" under Irrigation — says
    // nothing. Done on a scheduled task writes the task's name as the note, so
    // every plain task produced one. "First weeding" under Weeding survives:
    // it says which weeding.
    const echo  = new Set([label, type, type.replace(/_/g, ' ')].map(s => s.toLowerCase()))
    const notes = g.notes.filter(n => !echo.has(n.toLowerCase()))
    return {
      type,
      label,
      emoji:              ACT_EMOJI[type] || '📋',
      color:              ACT_COLOR[type] || '#6b7280',
      plotLabels:         [...g.plotLabels].map(shortPlotLabel).sort(),
      namedWorkerCount:   g.namedIds.size,
      outsideWorkerCount: g.outside,
      notes,
    }
  }).sort((a, b) => a.label.localeCompare(b.label))
}

function resolveCropCycle(cropCycles, cycleId) {
  return cropCycles.find(c => c.id === cycleId) || null
}
function cropNameFor(cropMaster, cropId) {
  return cropMaster.find(c => c.id === cropId)?.name || ''
}
function plotCropLabel(cropCycles, cropMaster, cycleId) {
  const cycle = resolveCropCycle(cropCycles, cycleId)
  if (!cycle) return { plotLabel: '—', cropName: '' }
  return { plotLabel: cycle.plotLabel || '—', cropName: cropNameFor(cropMaster, cycle.cropId) }
}

function buildHarvestSalesRows(dateStr, { harvestSessions, sales, cropResiduals }, { cropCycles, cropMaster }) {
  const rows = []

  harvestSessions.filter(h => h.date === dateStr).forEach(h => {
    const { plotLabel, cropName } = plotCropLabel(cropCycles, cropMaster, h.cycleId)
    rows.push({ kind: 'harvest', plotLabel, cropName, qtyQtl: h.qtyQtl, quality: h.quality })
  })

  sales.filter(s => s.date === dateStr).forEach(s => {
    const session = harvestSessions.find(h => h.id === s.sessionId)
    const { plotLabel, cropName } = session
      ? plotCropLabel(cropCycles, cropMaster, session.cycleId)
      : { plotLabel: '—', cropName: '' }
    rows.push({ kind: 'sale', plotLabel, cropName, buyerName: s.buyerName, amount: s.netAmount, paymentStatus: s.paymentStatus, qtyQtl: s.qtyQtl ?? null })
  })

  cropResiduals.filter(r => r.saleDate === dateStr).forEach(r => {
    const { plotLabel, cropName } = plotCropLabel(cropCycles, cropMaster, r.cropCycleId)
    rows.push({ kind: 'residual', plotLabel, cropName, productName: r.productName, buyerName: r.buyerName, amount: r.actualRevenue })
  })

  return rows
}

function animalNameFor(livestockMaster, livestockId) {
  const a = livestockMaster.find(x => x.id === livestockId)
  return a ? (a.name || a.tagId) : '—'
}

function buildLivestockRows(dateStr, { livestockCountLogs, livestockRevenue, livestockHealthLogs = [] }, { livestockMaster }) {
  const rows = []
  livestockCountLogs.filter(l => l.date === dateStr).forEach(l => {
    rows.push({ kind: 'count', animalName: animalNameFor(livestockMaster, l.livestockId), changeType: l.changeType, reason: l.reason, quantity: l.quantity })
  })
  livestockRevenue.filter(r => r.revenueDate === dateStr).forEach(r => {
    rows.push({ kind: 'revenue', animalName: r.livestockId ? animalNameFor(livestockMaster, r.livestockId) : null, revenueType: r.revenueType, buyerName: r.buyerName, amount: r.amount, isSale: r.isSale, quantity: r.quantity ?? null, unit: r.unit || '' })
  })
  livestockHealthLogs.filter(h => h.date === dateStr).forEach(h => {
    rows.push({ kind: 'health', animalName: animalNameFor(livestockMaster, h.livestockId), healthStatus: h.healthStatus, symptoms: h.symptoms, treatment: h.treatment, vetName: h.vetName })
  })
  return rows
}

function workerNameFor(workerMap, id) {
  return workerMap[id] || 'Unknown'
}

function buildExpensePayrollRows(dateStr, { farmExpenses, salaryPayments, advances, labourLogs }, { workerMap }) {
  const rows = []
  farmExpenses.filter(e => e.expenseDate === dateStr).forEach(e => {
    rows.push({ kind: 'expense', category: e.category, description: e.description, amount: e.amount, paidTo: e.paidTo || '', paymentMode: e.paymentMode || '' })
  })
  salaryPayments.filter(p => p.date === dateStr).forEach(p => {
    rows.push({ kind: 'salary', workerName: workerNameFor(workerMap, p.labourerId), amount: p.amount, month: p.month || '', paymentMode: p.paymentMode || '' })
  })
  advances.filter(a => a.date === dateStr).forEach(a => {
    rows.push({ kind: 'advance', workerName: workerNameFor(workerMap, a.labourerId), reason: a.reason, amount: a.amount, paymentMode: a.paymentMode || '' })
  })
  // Contractual only (no labourMasterId) — named regular/staff work-logs are already
  // represented via the Farm Activity category through the crop-activity log flow.
  // One job spanning plots is one log per plot (the per-plot cost split); on the
  // card it reads as one job, plots listed, cost summed — a display fold only.
  const jobs = new Map()
  labourLogs.filter(l => l.date === dateStr && !l.labourMasterId).forEach(l => {
    const key = [l.labourName, l.purpose, l.contractType, l.ratePerDay, l.contractQty, l.isPaid].join('|')
    if (!jobs.has(key)) {
      jobs.set(key, { kind: 'labour', workerName: l.labourName || 'Contract Labour', purpose: l.purpose,
        plotLabels: [], amount: 0, workers: Number(l.workers) || 0, contractType: l.contractType || null,
        contractQty: Number(l.contractQty) || 0, rate: Number(l.ratePerDay) || 0, isPaid: l.isPaid === true })
    }
    const j = jobs.get(key)
    j.amount = round2(j.amount + (Number(l.totalCost) || 0))
    if (l.plotLabel && l.plotLabel !== '—' && !j.plotLabels.includes(l.plotLabel)) j.plotLabels.push(l.plotLabel)
  })
  jobs.forEach(j => rows.push({ ...j, plotLabel: j.plotLabels.join(', ') }))
  return rows
}

function buildMediaSummary(dateStr, mediaItems) {
  const dayItems = mediaItems.filter(m => m.date === dateStr)
  const plotLabels = [...new Set(dayItems.map(m => m.plotLabel).filter(Boolean))]
  return { count: dayItems.length, plotLabels, photoCount: dayItems.filter(m => m.type === 'photo').length, videoCount: dayItems.filter(m => m.type === 'video').length }
}

// Two decimals is enough for every unit the farm issues (bags, litres, kg), and
// it clears the float dust that summing them leaves behind — 0.1 + 0.2 = 0.30000000000000004.
const round2 = n => Math.round(n * 100) / 100

// One inventory_issues row per plot is correct in the database — plot-wise rows are
// what make plot-wise cost attribution possible, and they stay. But they read badly
// on the card: urea issued to six plots became six near-identical lines. So for the
// card, group by item — name once, quantity and cost combined, plots listed. This is
// a display fold only; it changes nothing about how issues are stored or costed.
function groupIssuesByItem(dayIssues, itemName, itemUnit = () => '') {
  const byItem = new Map()

  for (const i of dayIssues) {
    if (!byItem.has(i.itemId)) {
      byItem.set(i.itemId, { itemName: itemName(i.itemId), unit: itemUnit(i.itemId), qty: 0, totalCost: 0, plotLabels: new Set(), purposes: new Set() })
    }
    const g = byItem.get(i.itemId)
    g.qty       += Number(i.qty)       || 0
    g.totalCost += Number(i.totalCost) || 0
    // '—' is the store's stand-in for an issue with no plot. Naming it adds nothing.
    if (i.plotLabel && i.plotLabel !== '—') g.plotLabels.add(i.plotLabel)
    if (i.purpose) g.purposes.add(i.purpose)
  }

  return [...byItem.values()]
    .map(g => ({
      itemName:   g.itemName,
      unit:       g.unit,
      qty:        round2(g.qty),
      totalCost:  round2(g.totalCost),
      plotLabels: [...g.plotLabels].sort(),
      purposes:   [...g.purposes],
    }))
    .sort((a, b) => a.itemName.localeCompare(b.itemName))
}

function buildInventoryRows(dateStr, { purchases, issues }, { inventoryMaster }) {
  const itemName = id => inventoryMaster.find(i => i.id === id)?.name || 'Item'
  const itemUnit = id => inventoryMaster.find(i => i.id === id)?.unit || ''
  return {
    purchases: purchases.filter(p => p.date === dateStr).map(p => ({ itemName: itemName(p.itemId), unit: itemUnit(p.itemId), qty: p.qty, vendor: p.vendor, invoiceNo: p.invoiceNo || '', totalCost: p.totalCost })),
    issues:    groupIssuesByItem(issues.filter(i => i.date === dateStr), itemName, itemUnit),
  }
}

/**
 * slices: { activities, purchases, issues, harvestSessions, sales, cropResiduals,
 *           labourLogs, advances, salaryPayments, livestockCountLogs, farmExpenses,
 *           livestockRevenue, mediaItems }
 *   `advances` should be the store's live (unrecovered-only) array for "today",
 *   or a dedicated full range fetch (recovered + unrecovered) for History.
 * resolvers: { cropCycles, cropMaster, livestockMaster, inventoryMaster, workerMap, activityTypes }
 */
export function buildDayBundle(dateStr, slices, resolvers) {
  const farmActivity    = buildFarmActivityRows(slices.activities.filter(a => a.date === dateStr), resolvers.activityTypes)
  const inventory       = buildInventoryRows(dateStr, slices, resolvers)
  const harvestSales    = buildHarvestSalesRows(dateStr, slices, resolvers)
  const livestock       = buildLivestockRows(dateStr, slices, resolvers)
  const expensesPayroll = buildExpensePayrollRows(dateStr, slices, resolvers)
  const media           = buildMediaSummary(dateStr, slices.mediaItems)

  const isEmpty =
    farmActivity.length === 0 &&
    inventory.purchases.length === 0 && inventory.issues.length === 0 &&
    harvestSales.length === 0 &&
    livestock.length === 0 &&
    expensesPayroll.length === 0 &&
    media.count === 0

  return { date: dateStr, isEmpty, farmActivity, inventory, harvestSales, livestock, expensesPayroll, media }
}

// Distinct date strings (descending) that have at least one event across any slice,
// restricted to [start, end] inclusive. Used to know which days to render in History.
export function datesInRange(slices, start, end) {
  const inRange = d => !!d && d >= start && d <= end
  const set = new Set()
  slices.activities.forEach(a => inRange(a.date) && set.add(a.date))
  slices.purchases.forEach(p => inRange(p.date) && set.add(p.date))
  slices.issues.forEach(i => inRange(i.date) && set.add(i.date))
  slices.harvestSessions.forEach(h => inRange(h.date) && set.add(h.date))
  slices.sales.forEach(s => inRange(s.date) && set.add(s.date))
  slices.cropResiduals.forEach(r => inRange(r.saleDate) && set.add(r.saleDate))
  slices.labourLogs.forEach(l => inRange(l.date) && set.add(l.date))
  slices.advances.forEach(a => inRange(a.date) && set.add(a.date))
  slices.salaryPayments.forEach(p => inRange(p.date) && set.add(p.date))
  slices.livestockCountLogs.forEach(l => inRange(l.date) && set.add(l.date))
  slices.farmExpenses.forEach(e => inRange(e.expenseDate) && set.add(e.expenseDate))
  slices.livestockRevenue.forEach(r => inRange(r.revenueDate) && set.add(r.revenueDate))
  ;(slices.livestockHealthLogs || []).forEach(h => inRange(h.date) && set.add(h.date))
  slices.mediaItems.forEach(m => inRange(m.date) && set.add(m.date))
  return [...set].sort((a, b) => b.localeCompare(a))
}

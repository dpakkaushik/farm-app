// The few lines at the top of Today that say what needs you (17th round,
// suggestion 10: "2 tasks overdue · rain tomorrow · ₹12k owed to Ankur").
// Pure: the counts come in, at most FOUR lines go out, most urgent first. Each
// line names its own door (`to`) so tapping it does the job, not explains it.
// Nothing to say → an empty list, and the card does not draw.

const fmtK = n => {
  const v = Math.round(Number(n) || 0)
  if (v >= 100000) return `₹${(v / 100000).toFixed(v >= 1000000 ? 0 : 1).replace(/\.0$/, '')}L`
  if (v >= 1000) return `₹${Math.round(v / 1000)}k`
  return `₹${v}`
}
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/**
 * @param {{ overdue?: number, dueToday?: number, rainTomorrowPct?: number|null,
 *           unwell?: number, checkupsOverdue?: number, outOfStock?: number,
 *           vendorDues?: {name?: string, balance?: number}[] }} facts
 * @returns {{ key: string, tone: 'danger'|'warn'|'info'|'ok', text: string, to?: string }[]}
 */
export function morningBrief(facts = {}) {
  const out = []
  const { overdue = 0, dueToday = 0, rainTomorrowPct = null, unwell = 0, checkupsOverdue = 0, outOfStock = 0, vendorDues = [] } = facts

  if (overdue > 0) out.push({ key: 'overdue', tone: 'danger', text: `${plural(overdue, 'task')} overdue`, to: 'calendar' })
  else if (dueToday > 0) out.push({ key: 'today', tone: 'warn', text: `${plural(dueToday, 'task')} due today`, to: 'calendar' })

  if (rainTomorrowPct != null && rainTomorrowPct >= 50) {
    out.push({ key: 'rain', tone: 'info', text: `Rain likely tomorrow · ${Math.round(rainTomorrowPct)}%`, to: 'weather' })
  }

  if (unwell > 0) out.push({ key: 'unwell', tone: 'danger', text: `${plural(unwell, 'animal')} unwell`, to: '/livestock?tab=health' })
  else if (checkupsOverdue > 0) out.push({ key: 'checkup', tone: 'warn', text: `${plural(checkupsOverdue, 'checkup')} overdue`, to: '/livestock?tab=health' })

  if (outOfStock > 0) out.push({ key: 'stock', tone: 'warn', text: `${plural(outOfStock, 'item')} running low`, to: '/resources' })

  const top = [...vendorDues].filter(v => Number(v.balance) > 0).sort((a, b) => b.balance - a.balance)[0]
  if (top) out.push({ key: 'dues', tone: 'warn', text: `${fmtK(top.balance)} owed to ${top.name || 'a vendor'}`, to: '/ledger?tab=moneyout' })

  return out.slice(0, 4)
}

export { fmtK as briefAmount }

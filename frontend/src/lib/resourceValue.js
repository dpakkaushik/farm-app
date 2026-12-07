// What the Resources page's money figures mean, in one tested place.
//
// Owner, 7 Dec: "fix resources stock value, book value … make sure they make
// sense … give overall figures separately". Three things were wrong with the
// figures the page printed:
//
//   1. "Book value" summed `purchasePrice` once per row — but a row can hold
//      several of a thing (quantity 4 sprayers) and the add form charges the
//      vendor price × quantity, so the register understated what it holds.
//   2. It counted machines that had already been SOLD or SCRAPPED.
//   3. It was called book value but was the purchase price, untouched by age.
//
// Now: COST is what the farm paid for what it still has (price × quantity, in
// service only). BOOK value is that cost worn down straight-line over the
// item's useful life, from its purchase date — and where either is missing,
// the cost stands, because inventing an age would be worse than not ageing it.
// Stock value is weighted-average cost × what is on the shelf, never negative.

const DAY = 86400000
const RETIRED = new Set(['disposed', 'sold'])

const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0)

export const isRetiredItem = item => RETIRED.has(item?.status)

/** What one shelf is worth: stock × weighted-average cost. A negative stock is 0. */
export function shelfValue(item) {
  return Math.max(0, num(item?.currentStock)) * Math.max(0, num(item?.costPerUnit))
}

/** Inventory: { value, items, inStock, empty, low } */
export function stockSummary(items = []) {
  let value = 0, inStock = 0, empty = 0, low = 0
  for (const i of items) {
    value += shelfValue(i)
    const stock = num(i.currentStock)
    if (stock > 0) inStock++; else empty++
    if (stock <= 0 || (num(i.minThreshold) > 0 && stock < num(i.minThreshold))) low++
  }
  return { value: Math.round(value), items: items.length, inStock, empty, low }
}

/** Years between two ISO dates, by local calendar days. */
function yearsBetween(fromIso, toIso) {
  const a = new Date(`${String(fromIso).slice(0, 10)}T00:00:00`)
  const b = new Date(`${String(toIso).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null
  return Math.max(0, (b - a) / DAY / 365.25)
}

/** One machine or asset: { cost, book } — both 0 once it has left the farm. */
export function itemValue(item, asOfIso) {
  if (!item || isRetiredItem(item)) return { cost: 0, book: 0 }
  const qty  = Math.max(1, Math.round(num(item.quantity)) || 1)
  const cost = Math.max(0, num(item.purchasePrice)) * qty
  const life = num(item.usefulLife)
  const age  = item.purchaseDate ? yearsBetween(item.purchaseDate, asOfIso) : null
  if (!(life > 0) || age === null) return { cost, book: cost }
  const left = Math.max(0, 1 - age / life)
  return { cost, book: Math.round(cost * left) }
}

/**
 * One machine or asset, for its detail page: the money and its age.
 *   cost, book   — itemValue (both 0 once retired)
 *   worn         — cost − book; `wornPct` of cost, whole %
 *   ageYears     — since purchase, one decimal; null without a purchase date
 *   life         — useful life in years; null when not set
 *   usedPct      — age as % of life, capped at 100; null unless both known
 *   leftYears    — life − age, never below 0; null unless both known
 */
export function assetDetail(item, asOfIso) {
  const { cost, book } = itemValue(item, asOfIso)
  const worn = Math.max(0, cost - book)
  const age  = item?.purchaseDate ? yearsBetween(item.purchaseDate, asOfIso) : null
  const life = num(item?.usefulLife) > 0 ? num(item.usefulLife) : null
  const both = life !== null && age !== null
  return {
    cost, book, worn,
    wornPct:   cost > 0 ? Math.round((worn / cost) * 100) : 0,
    ageYears:  age === null ? null : Math.round(age * 10) / 10,
    life,
    usedPct:   both ? Math.min(100, Math.round((age / life) * 100)) : null,
    leftYears: both ? Math.max(0, Math.round((life - age) * 10) / 10) : null,
  }
}

/** A register (machinery or farm assets): { cost, book, inUse, retired } */
export function registerValue(items = [], asOfIso) {
  let cost = 0, book = 0, inUse = 0, retired = 0
  for (const it of items) {
    if (isRetiredItem(it)) { retired++; continue }
    inUse++
    const v = itemValue(it, asOfIso)
    cost += v.cost
    book += v.book
  }
  return { cost: Math.round(cost), book: Math.round(book), inUse, retired }
}

/** The whole page: each part on its own, and their total. */
export function resourcesOverview({ inventory = [], machinery = [], assets = [] }, asOfIso) {
  const stock = stockSummary(inventory)
  const mach  = registerValue(machinery, asOfIso)
  const asst  = registerValue(assets, asOfIso)
  return {
    stock, machinery: mach, assets: asst,
    total: stock.value + mach.book + asst.book,
  }
}

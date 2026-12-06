// Quick filters — the one-tap chips under a register's Add button (owner, 7 Dec:
// "give better filters and quick filters for livestock, resources and trees").
//
// A chip is { key, label, test, color? }. The page draws them with counts so the
// owner sees "Unwell 2" before he taps, and a chip with nothing in it hides
// itself — a filter that can only ever show an empty list is noise. 'all' is
// always first and always shown.
//
// Pure: data in, data out. The definitions per register live here too, so the
// rule "what counts as low stock" is written once and tested.

const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0)

export const ALL = { key: 'all', label: 'All', test: () => true }

/** Chips with their counts; empty ones dropped except 'all'. */
export function quickCounts(items = [], defs = []) {
  return [ALL, ...defs]
    .map(d => ({ ...d, count: items.filter(d.test).length }))
    .filter(d => d.key === 'all' || d.count > 0)
}

/** The items under the chosen chip. An unknown key means all. */
export function applyQuick(items = [], defs = [], key = 'all') {
  const d = defs.find(x => x.key === key)
  return d ? items.filter(d.test) : items
}

/** Case-blind match of a query against any of the given fields. */
export function matchesQuery(item, query, fields = ['name']) {
  const q = String(query || '').trim().toLowerCase()
  if (!q) return true
  return fields.some(f => String(item?.[f] ?? '').toLowerCase().includes(q))
}

// ── Per register ────────────────────────────────────────────────────────────

/** Inventory: on the shelf · low (above 0, under its minimum) · out. */
export const INVENTORY_QUICK = [
  { key: 'in',  label: 'In stock', color: '#8A9A5B', test: i => num(i.currentStock) > 0 },
  { key: 'low', label: 'Low',      color: '#BA7517',
    test: i => num(i.currentStock) > 0 && num(i.minThreshold) > 0 && num(i.currentStock) < num(i.minThreshold) },
  { key: 'out', label: 'Out',      color: '#E24B4A', test: i => num(i.currentStock) <= 0 },
]

/** Machinery and assets, by status. Sold and disposed share one chip. */
export const ASSET_QUICK = [
  { key: 'in_use',  label: 'In use',       color: '#8A9A5B', test: i => (i.status || 'in_use') === 'in_use' },
  { key: 'spare',   label: 'Spare',        color: '#4169E1', test: i => i.status === 'spare' },
  { key: 'repair',  label: 'Under repair', color: '#BA7517', test: i => i.status === 'under_repair' },
  { key: 'gone',    label: 'Sold / scrapped', color: '#888', test: i => i.status === 'sold' || i.status === 'disposed' },
]

/** Livestock: who needs looking at. `dueIds` = animals with a checkup due or overdue. */
export function livestockQuick(dueIds = new Set()) {
  return [
    { key: 'unwell', label: 'Unwell',      color: '#E24B4A',
      test: l => !!l.healthStatus && l.healthStatus !== 'healthy' },
    { key: 'due',    label: 'Checkup due', color: '#BA7517', test: l => dueIds.has(l.id) },
    { key: 'female', label: 'Female',      color: '#8A9A5B', test: l => l.gender === 'female' },
    { key: 'male',   label: 'Male',        color: '#4169E1', test: l => l.gender === 'male' },
  ]
}

/** Tree species: fruit · timber · not yet planted anywhere. */
export function treeQuick(plantedIds = new Set()) {
  return [
    { key: 'fruit',  label: 'Fruiting',   color: '#8A9A5B', test: s => s.purpose !== 'timber' },
    { key: 'timber', label: 'Timber',     color: '#BA7517', test: s => s.purpose === 'timber' },
    { key: 'unplanted', label: 'Not planted', color: '#888', test: s => !plantedIds.has(s.id) },
  ]
}

/** Tree sales by kind, alongside the payment chips. */
export const SALE_KIND_QUICK = [
  { key: 'fruit_lease', label: 'Fruit leases', color: '#BA7517', test: r => r.revenueType === 'fruit_lease' },
  { key: 'timber_sale', label: 'Timber',       color: '#8A9A5B', test: r => r.revenueType === 'timber_sale' },
]

/** Sales and revenue rows, by what is still owed. */
export const PAYMENT_QUICK = [
  { key: 'pending', label: 'Unpaid',    color: '#E24B4A', test: r => (r.paymentStatus || r.status) === 'pending' },
  { key: 'partial', label: 'Part paid', color: '#BA7517', test: r => (r.paymentStatus || r.status) === 'partial' },
  { key: 'paid',    label: 'Paid',      color: '#8A9A5B', test: r => (r.paymentStatus || r.status) === 'paid' },
]

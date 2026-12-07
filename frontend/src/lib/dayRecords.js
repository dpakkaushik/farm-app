// How a day's records READ on the Today feed: one row per record — a title, a
// muted detail line, an amount on the right — grouped into a few sections.
//
// Input is the bundle from pages/today/dayBundle.js; output is plain rows, so
// every word the day card prints is decided (and tested) here, not in JSX. The
// component only maps a row's `icon` key to a lucide icon and draws it.
//
//   row = { id, icon, title, detail, note?, amount?, dir?: 'in'|'out', side?, badge? }
//     icon   — a key: 'act:<type>' for field work, else the record kind
//     amount — rupees, always positive; `dir` says which way the money went
//     side   — a non-money figure for the right edge ("148 qtl", "+130")
//     badge  — { text, tone: 'warn'|'danger'|'ok' } beside the title

const nf = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })

/** ₹ in the Indian grouping, whole rupees: 6519.98 → '₹6,520'. */
export function inr(n) {
  const v = Math.round(Math.abs(Number(n) || 0))
  return `₹${v.toLocaleString('en-IN')}`
}

/** 'fruit_lease' → 'Fruit Lease'; '  milk ' → 'Milk'. */
export function humanize(s) {
  return String(s ?? '').trim().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ')
    .split(' ').map(w => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(' ')
}

// Units as a person writes them. Countable units take a plural; measures don't.
const UNIT_ALIAS = {
  ltr: 'L', ltrs: 'L', litre: 'L', litres: 'L', liter: 'L', liters: 'L', l: 'L',
  kgs: 'kg', kg: 'kg', g: 'g', gm: 'g', ml: 'ml', qtl: 'qtl', quintal: 'qtl', quintals: 'qtl',
  ton: 't', tons: 't', tonne: 't', nos: 'nos', no: 'nos', pcs: 'pcs',
}
const COUNTABLE = new Set(['bag', 'packet', 'bottle', 'can', 'piece', 'box', 'tin', 'drum', 'bundle',
  'sack', 'tank', 'unit', 'plant', 'sapling', 'tray', 'roll', 'pouch', 'jar', 'bucket'])

/** 40, 'bag' → '40 bags'; 250, 'kg' → '250 kg'; 2.5, 'ltr' → '2.5 L'; 7, '' → '7'. */
export function qtyUnit(qty, unit) {
  const n = Number(qty)
  const num = Number.isFinite(n) ? nf.format(n) : String(qty ?? '')
  const raw = String(unit || '').trim()
  if (!raw) return num
  const low = raw.toLowerCase()
  if (UNIT_ALIAS[low]) return `${num} ${UNIT_ALIAS[low]}`
  const single = low.endsWith('s') && COUNTABLE.has(low.slice(0, -1)) ? low.slice(0, -1) : low
  if (COUNTABLE.has(single)) {
    const plural = n === 1 ? single : /(x|s|ch|sh)$/.test(single) ? `${single}es` : `${single}s`
    return `${num} ${plural}`
  }
  return `${num} ${raw}`
}

/** 'Plot E1', 'Plot F' → 'E1, F'; a custom name stays whole. */
export function plotList(labels = []) {
  const list = (labels || []).filter(l => l && l !== '—').map(l => l.replace(/^plot\s+/i, '') || l)
  return list.join(', ')
}

const PAY_MODE = { cash: 'Cash', upi: 'UPI', bank: 'Bank', cheque: 'Cheque', neft: 'Bank', card: 'Card' }
const payMode = m => (m ? PAY_MODE[String(m).toLowerCase()] || humanize(m) : '')

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const monthName = ym => {
  const [y, m] = String(ym || '').split('-').map(Number)
  return y && m ? `${MONTHS[m - 1]} ${y}` : ''
}

const CONTRACT_UNIT = { area_wise: 'acres', bag_wise: 'bags', tank_wise: 'tanks', per_day: 'days', kg_wise: 'kg', rate_wise: 'units' }

const workers = n => (n > 0 ? `${n} worker${n === 1 ? '' : 's'}` : '')
const join = parts => parts.filter(Boolean).join(' · ')

// A note that merely repeats the title says nothing.
const noteUnlessEcho = (note, title) => {
  const t = String(note || '').trim()
  return t && t.toLowerCase() !== String(title || '').toLowerCase() ? t : ''
}

function activityRows(rows = []) {
  return rows.map(r => {
    const people = (r.namedWorkerCount || 0) + (r.outsideWorkerCount || 0)
    const plots = plotList(r.plotLabels)
    return {
      id: `act-${r.type}`,
      icon: `act:${r.type}`,
      title: humanize(r.label),
      detail: join([plots && `${r.plotLabels.length > 1 ? 'Plots' : 'Plot'} ${plots}`, workers(people),
        r.outsideWorkerCount > 0 && r.namedWorkerCount > 0 ? `${r.outsideWorkerCount} outside` : '']),
      note: (r.notes || []).join('; '),
    }
  })
}

function labourRow(r, i) {
  const unit = CONTRACT_UNIT[r.contractType]
  const job = unit && r.contractQty ? `${nf.format(r.contractQty)} ${unit}${r.rate ? ` @ ₹${nf.format(r.rate)}` : ''}` : ''
  const labels = String(r.plotLabel || '').split(', ').filter(Boolean)
  const plots = plotList(labels)
  return {
    id: `lab-${i}`, icon: 'labour',
    title: humanize(r.purpose) || 'Contract Work',
    detail: join([r.workerName, plots && `${labels.length > 1 ? 'Plots' : 'Plot'} ${plots}`, job || workers(r.workers)]),
    amount: r.amount || 0, dir: 'out',
    badge: r.isPaid === false ? { text: 'Unpaid', tone: 'warn' } : null,
  }
}

function harvestRows(rows = []) {
  return rows.map((r, i) => {
    const plot = r.plotLabel && r.plotLabel !== '—' ? `Plot ${plotList([r.plotLabel])}` : ''
    if (r.kind === 'harvest') return {
      id: `hv-${i}`, icon: 'harvest',
      title: `${r.cropName || 'Crop'} Harvested`,
      detail: join([plot, r.quality && `Grade ${r.quality}`]),
      side: r.qtyQtl != null ? qtyUnit(r.qtyQtl, 'qtl') : null,
    }
    if (r.kind === 'sale') return {
      id: `sl-${i}`, icon: 'sale',
      title: `${r.cropName || 'Crop'} Sold`,
      detail: join([r.buyerName, plot, r.qtyQtl ? qtyUnit(r.qtyQtl, 'qtl') : '']),
      amount: r.amount || 0, dir: 'in',
      badge: r.paymentStatus && r.paymentStatus !== 'paid' ? { text: 'Payment Due', tone: 'warn' } : null,
    }
    return {
      id: `rs-${i}`, icon: 'residual',
      title: `${humanize(r.productName) || 'By-Product'} Sold`,
      detail: join([r.buyerName, plot, r.cropName]),
      amount: r.amount || 0, dir: 'in',
    }
  })
}

function stockRows({ purchases = [], issues = [] } = {}) {
  return [
    ...purchases.map((p, i) => ({
      id: `pu-${i}`, icon: 'purchase',
      title: p.itemName,
      detail: join([`Bought ${qtyUnit(p.qty, p.unit)}`, p.vendor, p.invoiceNo && `Bill ${p.invoiceNo}`]),
      amount: p.totalCost || 0, dir: 'out',
    })),
    ...issues.map((s, i) => {
      const plots = plotList(s.plotLabels)
      return {
        id: `is-${i}`, icon: 'issue',
        title: s.itemName,
        detail: join([`Issued ${qtyUnit(s.qty, s.unit)}`, plots && `to ${s.plotLabels.length > 1 ? 'Plots' : 'Plot'} ${plots}`,
          (s.purposes || []).join(', ')]),
        side: s.totalCost ? inr(s.totalCost) : null,
      }
    }),
  ]
}

const COUNT_WORD = { add: 'Added', reduce: 'Reduced', birth: 'Born', death: 'Died' }
const HEALTH_TONE = { healthy: 'ok', recovering: 'warn', sick: 'danger', critical: 'danger', injured: 'danger' }

function livestockRows(rows = []) {
  return rows.map((r, i) => {
    if (r.kind === 'count') {
      const sign = r.changeType === 'reduce' ? '−' : '+'
      return {
        id: `lc-${i}`, icon: 'count',
        title: r.animalName,
        detail: join([`${COUNT_WORD[r.changeType] || humanize(r.changeType)} ${nf.format(r.quantity || 0)}`, humanize(r.reason)]),
        side: `${sign}${nf.format(r.quantity || 0)}`,
      }
    }
    if (r.kind === 'health') return {
      id: `lh-${i}`, icon: 'health',
      title: r.vetName ? 'Vet Visit' : 'Health Check',
      detail: join([r.animalName, r.vetName, r.symptoms]),
      note: r.treatment || '',
      badge: r.healthStatus ? { text: humanize(r.healthStatus), tone: HEALTH_TONE[r.healthStatus] || 'warn' } : null,
    }
    const kind = String(r.revenueType || '').toLowerCase()
    return {
      id: `lr-${i}`, icon: kind === 'milk' ? 'milk' : r.isSale ? 'sale' : 'revenue',
      title: `${humanize(r.revenueType) || 'Revenue'}${r.isSale ? ' Sale' : ''}`,
      detail: join([r.animalName, r.quantity ? qtyUnit(r.quantity, r.unit) : '', r.buyerName]),
      amount: r.amount || 0, dir: 'in',
    }
  })
}

function moneyRows(rows = []) {
  return rows.filter(r => r.kind !== 'labour').map((r, i) => {
    if (r.kind === 'expense') {
      const cat = humanize(r.category)
      const title = String(r.description || '').trim() || cat || 'Expense'
      return {
        id: `ex-${i}`, icon: 'expense',
        title: title[0].toUpperCase() + title.slice(1),
        detail: join([title === cat ? '' : cat, r.paidTo, payMode(r.paymentMode)]),
        amount: r.amount || 0, dir: 'out',
      }
    }
    if (r.kind === 'salary') return {
      id: `sa-${i}`, icon: 'salary',
      title: r.workerName,
      detail: join([`Salary${r.month ? ` for ${monthName(r.month)}` : ''}`, payMode(r.paymentMode)]),
      amount: r.amount || 0, dir: 'out',
    }
    // advance — a NEGATIVE amount is money recovered from the worker (0033)
    const back = Number(r.amount) < 0
    return {
      id: `ad-${i}`, icon: back ? 'recovery' : 'advance',
      title: r.workerName,
      detail: join([back ? 'Recovered' : 'Advance', noteUnlessEcho(r.reason, back ? 'recovered' : 'advance'), payMode(r.paymentMode)]),
      amount: Math.abs(Number(r.amount) || 0), dir: back ? 'in' : 'out',
    }
  })
}

function mediaRows(media) {
  if (!media || !media.count) return []
  const parts = []
  if (media.photoCount) parts.push(`${media.photoCount} Photo${media.photoCount > 1 ? 's' : ''}`)
  if (media.videoCount) parts.push(`${media.videoCount} Video${media.videoCount > 1 ? 's' : ''}`)
  const plots = plotList(media.plotLabels)
  return [{ id: 'media', icon: 'media', title: parts.join(' · ') || 'Media', detail: plots && `Plot ${plots}` }]
}

/**
 * The bundle as sections, in reading order, empty sections dropped:
 * Field Work · Harvest & Sales · Stock · Livestock · Money · Media.
 */
export function daySections(bundle) {
  if (!bundle) return []
  const labour = (bundle.expensesPayroll || []).filter(r => r.kind === 'labour').map(labourRow)
  return [
    { key: 'work',      label: 'Field Work',      rows: [...activityRows(bundle.farmActivity), ...labour] },
    { key: 'harvest',   label: 'Harvest & Sales', rows: harvestRows(bundle.harvestSales) },
    { key: 'stock',     label: 'Stock',           rows: stockRows(bundle.inventory) },
    { key: 'livestock', label: 'Livestock',       rows: livestockRows(bundle.livestock) },
    { key: 'money',     label: 'Money',           rows: moneyRows(bundle.expensesPayroll) },
    { key: 'media',     label: 'Media',           rows: mediaRows(bundle.media) },
  ].filter(s => s.rows.length > 0)
}

/** How many records a day holds — the count beside its date. */
export const recordCount = sections => sections.reduce((n, s) => n + s.rows.length, 0)

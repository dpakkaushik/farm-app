// Media page filters (owner, 7 Dec: "better quick filters for media").
//
// Two kinds of narrowing:
//   • the STRIP — search, type (All · Photos · Videos) and activity chips, one tap
//   • the FUNNEL — plot, year, month, sort: rarer, behind FilterSheet
//
// A chip's count is taken with every OTHER filter applied but not its own, so
// "Videos 3" always means "tap me and you get 3". A chip with nothing under it
// hides — except the one that is on, so it can be tapped off again.
//
// Pure: data in, data out.

export const MEDIA_ACTIVITIES = ['irrigation', 'weeding', 'fertilizer', 'pesticide', 'harvesting', 'ploughing', 'sowing', 'events', 'other']

export const MEDIA_TYPES = [
  { key: 'all',   label: 'All' },
  { key: 'photo', label: 'Photos' },
  { key: 'video', label: 'Videos' },
]

export const MAX_VIDEO_BYTES = 100 * 1024 * 1024 // 100 MB

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '')

export const EMPTY_MEDIA_FILTER = {
  query: '', type: 'all', activity: 'all',
  plot: 'all', year: 'all', month: 'all', sort: 'newest',
}

/** Case-blind search over what a person would remember about a photo. */
export function matchesMediaQuery(m, query) {
  const q = String(query || '').trim().toLowerCase()
  if (!q) return true
  return [m.caption, m.plotLabel, m.activity, m.uploadedBy]
    .some(v => String(v ?? '').toLowerCase().includes(q))
}

/** Does one item survive the filter? `skip` names one dimension to ignore. */
export function matchesMedia(m, f = {}, skip = null) {
  const v = { ...EMPTY_MEDIA_FILTER, ...f }
  return (skip === 'query'    || matchesMediaQuery(m, v.query)) &&
    (skip === 'type'     || v.type === 'all'     || (m.type === 'video' ? 'video' : 'photo') === v.type) &&
    (skip === 'activity' || v.activity === 'all' || m.activity === v.activity) &&
    (skip === 'plot'     || v.plot === 'all'     || m.plotId === v.plot) &&
    (skip === 'year'     || v.year === 'all'     || !!m.date?.startsWith(v.year)) &&
    (skip === 'month'    || v.month === 'all'    || m.date?.slice(5, 7) === v.month)
}

/** The list on screen: filtered and sorted by date (ties keep their order). */
export function filterMedia(items = [], f = {}) {
  const sort = f.sort || 'newest'
  return items
    .filter(m => matchesMedia(m, f))
    .map((m, i) => [m, i])
    .sort(([a, ia], [b, ib]) => {
      const d = String(a.date || '').localeCompare(String(b.date || ''))
      if (d !== 0) return sort === 'newest' ? -d : d
      return ia - ib
    })
    .map(([m]) => m)
}

/** Type chips with counts (every other filter applied). 'all' always shown. */
export function typeChips(items = [], f = {}) {
  const base = items.filter(m => matchesMedia(m, f, 'type'))
  return MEDIA_TYPES
    .map(t => ({
      ...t,
      count: t.key === 'all' ? base.length
        : base.filter(m => (m.type === 'video' ? 'video' : 'photo') === t.key).length,
    }))
    .filter(t => t.key === 'all' || t.count > 0 || t.key === f.type)
}

/** Activity chips with counts, most-used first; empty ones hide unless chosen. */
export function activityChips(items = [], f = {}) {
  const base = items.filter(m => matchesMedia(m, f, 'activity'))
  const counts = {}
  for (const m of base) if (m.activity) counts[m.activity] = (counts[m.activity] || 0) + 1
  const keys = new Set(Object.keys(counts))
  if (f.activity && f.activity !== 'all') keys.add(f.activity)
  const order = (k) => { const i = MEDIA_ACTIVITIES.indexOf(k); return i < 0 ? 99 : i }
  return [...keys]
    .map(k => ({ key: k, label: cap(k), count: counts[k] || 0 }))
    .sort((a, b) => b.count - a.count || order(a.key) - order(b.key))
}

/** Years that have media, newest first. */
export function mediaYears(items = []) {
  return [...new Set(items.map(m => m.date?.slice(0, 4)).filter(Boolean))].sort().reverse()
}

/** Months ('01'..'12') that have media inside the chosen year. */
export function mediaMonths(items = [], year = 'all') {
  return [...new Set(
    items.filter(m => year === 'all' || m.date?.startsWith(year))
      .map(m => m.date?.slice(5, 7)).filter(Boolean),
  )].sort()
}

/** True when the strip (search/type/activity) narrows anything. */
export function stripActive(f = {}) {
  return !!String(f.query || '').trim() || (f.type || 'all') !== 'all' || (f.activity || 'all') !== 'all'
}

/**
 * What a picked file is, and whether it can be saved.
 * → { kind: 'photo' | 'video' | null, error: string | null }
 */
export function checkMediaFile(file) {
  if (!file) return { kind: null, error: null }
  const t = String(file.type || '')
  const kind = t.startsWith('image/') ? 'photo' : t.startsWith('video/') ? 'video' : null
  if (!kind) return { kind: null, error: 'Unsupported file type' }
  if (kind === 'video' && Number(file.size) > MAX_VIDEO_BYTES) return { kind, error: 'Video too large. Max 100 MB.' }
  return { kind, error: null }
}

// The harvest clock for one crop cycle: how far along it is, and how far from
// its harvest window.
//
// The clock ends on the CYCLE's own expected harvest date, not the crop's
// duration in Admin. That duration is the default a NEW cycle is stamped with;
// read live, it let one edit move every standing crop. 21 Oct 26: Paddy had
// been raised to 150 days, so seven plots sown 15 Jun — their own date 15 Oct,
// already past — still read "window opens in 7 days".
//
// A window that has not opened is information, never a lock. Crops ripen early
// with weather and variety, and the app records what happened.

const DAY_MS           = 86400000
const DEFAULT_DURATION = 120
const DEFAULT_WINDOW   = 14
const NEAR_DAYS        = 14

/** 'YYYY-MM-DD' → local midnight, or null. Never `new Date(str)`, which is UTC. */
function parseLocalDate(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str || '')
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null
}

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const daysFrom   = (a, b) => Math.round((b - a) / DAY_MS)

/** Today (or `now`) as 'YYYY-MM-DD' from LOCAL parts — `toISOString()` is UTC. */
export function localIsoDate(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/**
 * @param {{ sowDate: string, harvestDate?: string|null }} cycle
 * @param {{ duration_days?: number, harvest_window_days?: number }} [crop]
 * @param {Date} [now]
 */
export function cycleClock(cycle, crop, now = new Date()) {
  const sow   = parseLocalDate(cycle?.sowDate)
  const end   = parseLocalDate(cycle?.harvestDate)
  const today = startOfDay(now)

  const daysSown  = sow ? daysFrom(sow, today) : 0
  const ownDays   = sow && end ? daysFrom(sow, end) : 0
  const totalDays = ownDays > 0 ? ownDays : (crop?.duration_days || DEFAULT_DURATION)

  const windowOpenDay = Math.max(0, totalDays - (crop?.harvest_window_days || DEFAULT_WINDOW))
  const daysToWindow  = windowOpenDay - daysSown
  const isReady       = daysToWindow <= 0
  const isNear        = !isReady && daysToWindow <= NEAR_DAYS
  const pct           = Math.max(0, Math.min(100, Math.round(daysSown / totalDays * 100)))

  return { daysSown, totalDays, windowOpenDay, daysToWindow, isReady, isNear, pct }
}

/** The line a harvest recorded before its window carries; null once it is open. */
export function earlyHarvestNote(daysToWindow) {
  if (!(daysToWindow > 0)) return null
  return `${daysToWindow} day${daysToWindow === 1 ? '' : 's'} before the expected window`
}

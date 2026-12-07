// Weather, in the two forms the app shows it: an emoji and a word.
//
// WMO weather codes, as returned by Open-Meteo (open-meteo.com/en/docs) — the
// service needs no key, which is why it is used. The farm's coordinates are
// fixed here: there is no lat/long column on `farms`, and every screen that
// shows weather shows THIS farm's. When a farm gets coordinates of its own,
// this is the one place to read them from.
export const FARM_LAT = 28.5073
export const FARM_LON = 80.4863

export const forecastUrl = (lat = FARM_LAT, lon = FARM_LON) =>
  'https://api.open-meteo.com/v1/forecast'
  + `?latitude=${lat}&longitude=${lon}`
  + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation,is_day'
  + '&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,relative_humidity_2m'
  + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,precipitation_hours,sunrise,sunset,uv_index_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,et0_fao_evapotranspiration'
  + '&timezone=Asia/Kolkata&forecast_days=7'

// ── The weather sheet's details (owner, 7 Dec: "weather widget … reimagined
// with proper details of weather") ─────────────────────────────────────────

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
/** 225 → 'SW'. Wind direction is where it blows FROM. */
export function windCompass(deg) {
  const d = Number(deg)
  if (!Number.isFinite(d)) return ''
  return COMPASS[Math.round((((d % 360) + 360) % 360) / 45) % 8]
}

// One hour of Open-Meteo's parallel arrays as one object. Missing series read
// as 0 (rain, wind) or undefined (temperature) — never NaN in the UI.
function hourAt(hourly, i) {
  const t = hourly.time[i]
  return {
    time: t,
    date: t.slice(0, 10),
    hour: Number(t.slice(11, 13)),
    temp: hourly.temperature_2m?.[i],
    rain: hourly.precipitation_probability?.[i] ?? 0,
    mm:   Number(hourly.precipitation?.[i] ?? 0),
    code: hourly.weather_code?.[i] ?? 0,
    wind: hourly.wind_speed_10m?.[i] ?? 0,
    gust: hourly.wind_gusts_10m?.[i] ?? null,
    dir:  hourly.wind_direction_10m?.[i] ?? null,
    humidity: hourly.relative_humidity_2m?.[i] ?? null,
  }
}

/** The next `n` hours from the hour containing `nowIso` (local "YYYY-MM-DDTHH:mm"). */
export function nextHours(hourly, nowIso, n = 24) {
  if (!hourly?.time?.length) return []
  const hourKey = String(nowIso).slice(0, 13)
  const start = hourly.time.findIndex(t => t.slice(0, 13) >= hourKey)
  if (start < 0) return []
  const out = []
  for (let i = start; i < Math.min(hourly.time.length, start + n); i++) out.push(hourAt(hourly, i))
  return out
}

/**
 * The hours of one day ('YYYY-MM-DD'). With `nowIso` on that same day the list
 * starts at the current hour — the hours already gone are not a forecast.
 */
export function dayHours(hourly, dateStr, nowIso = '') {
  if (!hourly?.time?.length) return []
  const fromKey = String(nowIso).slice(0, 10) === dateStr ? String(nowIso).slice(0, 13) : ''
  const out = []
  hourly.time.forEach((t, i) => {
    if (t.slice(0, 10) === dateStr && t.slice(0, 13) >= fromKey) out.push(hourAt(hourly, i))
  })
  return out
}

/** One day of the daily arrays as one object; null past the end. */
export function dayDetail(daily, i) {
  const date = daily?.time?.[i]
  if (!date) return null
  const at = k => daily[k]?.[i]
  return {
    date,
    code:       at('weather_code') ?? 0,
    max:        at('temperature_2m_max'),
    min:        at('temperature_2m_min'),
    rainChance: at('precipitation_probability_max') ?? 0,
    rainMm:     Number(at('precipitation_sum') ?? 0),
    rainHours:  at('precipitation_hours') ?? null,
    sunrise:    clockOf(at('sunrise')),
    sunset:     clockOf(at('sunset')),
    uv:         at('uv_index_max') ?? null,
    et0:        at('et0_fao_evapotranspiration') ?? null,
    windMax:    at('wind_speed_10m_max') ?? null,
    gustMax:    at('wind_gusts_10m_max') ?? null,
    windDir:    at('wind_direction_10m_dominant') ?? null,
  }
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const dayDiff = (a, b) => {
  const [y1, m1, d1] = a.split('-').map(Number)
  const [y2, m2, d2] = b.split('-').map(Number)
  return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 86400000)
}

/** 'Today' · 'Tomorrow' · 'Wed 9' — the day toggle's labels. Local parts only. */
export function dayLabel(dateStr, todayStr) {
  const diff = dayDiff(todayStr, dateStr)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  const [y, m, d] = dateStr.split('-').map(Number)
  return `${WEEKDAYS[new Date(y, m - 1, d).getDay()]} ${d}`
}

/** "Today 14:00" / "Tomorrow 06:00" / "Wed 9, 09:00" for a local ISO hour. */
export function whenLabel(iso, todayStr) {
  const day = dayLabel(String(iso).slice(0, 10), todayStr)
  const sep = day === 'Today' || day === 'Tomorrow' ? ' ' : ', '
  return `${day}${sep}${clockOf(iso)}`
}

/**
 * The first hour that is likely wet: a ≥50% chance, or a measurable 0.2 mm.
 * Null when the forecast holds no rain.
 */
export function nextRain(hours, { minChance = 50, minMm = 0.2 } = {}) {
  const h = (hours || []).find(x => (x.rain ?? 0) >= minChance || (x.mm ?? 0) >= minMm)
  return h ? { time: h.time, chance: h.rain ?? 0, mm: h.mm ?? 0 } : null
}

// What makes an hour fit for spraying: calm (wind < 15 km/h, gusts < 25), dry
// (rain chance < 40%) and daylight (06:00–18:00).
export const SPRAY_LIMITS = { wind: 15, gust: 25, rain: 40, from: 6, to: 18 }
export function sprayOk(h) {
  return !!h && h.hour >= SPRAY_LIMITS.from && h.hour < SPRAY_LIMITS.to
    && (h.wind ?? 0) < SPRAY_LIMITS.wind
    && (h.gust ?? 0) < SPRAY_LIMITS.gust
    && (h.rain ?? 0) < SPRAY_LIMITS.rain
}

/**
 * The first run of at least `minRun` consecutive spray-fit hours, on one day.
 * { start: 'HH:00', end: 'HH:00', date, hours } — end is when the run stops —
 * or null when there is none.
 */
export function sprayWindow(hours, { minRun = 2 } = {}) {
  const list = hours || []
  for (let i = 0; i < list.length; i++) {
    if (!sprayOk(list[i])) continue
    let j = i
    while (j + 1 < list.length && sprayOk(list[j + 1]) && list[j + 1].date === list[i].date
      && list[j + 1].hour === list[j].hour + 1) j++
    const run = j - i + 1
    if (run >= minRun) {
      const pad = n => `${String(n).padStart(2, '0')}:00`
      return { date: list[i].date, start: pad(list[i].hour), end: pad(list[j].hour + 1), hours: run }
    }
    i = j
  }
  return null
}

/** A UV index in words. */
export function uvLabel(uv) {
  const n = Number(uv)
  if (uv == null || !Number.isFinite(n)) return ''
  if (n >= 11) return 'Extreme'
  if (n >= 8)  return 'Very High'
  if (n >= 6)  return 'High'
  if (n >= 3)  return 'Moderate'
  return 'Low'
}

/**
 * Which picture a weather code draws, as a key the screens map to an icon:
 * clear · partly · cloudy · fog · drizzle · rain · snow · storm. At night
 * clear and partly read as their moon forms.
 */
export function weatherIconKey(code, isDay = 1) {
  const c = Number(code) || 0
  const night = isDay === 0
  if (c === 0)  return night ? 'clear-night' : 'clear'
  if (c <= 2)   return night ? 'partly-night' : 'partly'
  if (c === 3)  return 'cloudy'
  if (c <= 48)  return 'fog'
  if (c <= 57)  return 'drizzle'
  if (c <= 67)  return 'rain'
  if (c <= 77)  return 'snow'
  if (c <= 82)  return 'rain'
  if (c <= 86)  return 'snow'
  return 'storm'
}

/** "06:12" from an ISO local time. */
export const clockOf = iso => (iso ? String(iso).slice(11, 16) : '')

/**
 * What the weather means for the field today — the reason a farm app shows it.
 * Spraying wants calm air and no rain for a few hours; irrigation can wait when
 * real rain is coming. Each call is { key, ok, text }.
 */
export function farmCalls({ current, hours = [], daily } = {}) {
  const calls = []
  const wind = Number(current?.wind_speed_10m ?? 0)
  const gust = Number(current?.wind_gusts_10m ?? 0)
  const rain6 = Math.max(0, ...hours.slice(0, 6).map(h => h.rain || 0))
  if (current) {
    const ok = wind < 15 && gust < 25 && rain6 < 40
    calls.push({ key: 'spray', ok,
      text: ok ? 'Good for spraying' : wind >= 15 || gust >= 25 ? 'Too windy to spray' : 'Rain likely — hold spraying' })
  }
  const rainToday = Number(daily?.precipitation_sum?.[0] ?? 0)
  const probToday = Number(daily?.precipitation_probability_max?.[0] ?? 0)
  if (daily) {
    const wet = rainToday >= 5 || probToday >= 70
    calls.push({ key: 'water', ok: !wet, text: wet ? 'Rain coming — irrigation can wait' : 'No real rain today' })
  }
  const max = Number(daily?.temperature_2m_max?.[0])
  if (Number.isFinite(max) && max >= 40) calls.push({ key: 'heat', ok: false, text: 'Heat stress — water early' })
  if (Number.isFinite(Number(daily?.temperature_2m_min?.[0])) && Number(daily.temperature_2m_min[0]) <= 3)
    calls.push({ key: 'frost', ok: false, text: 'Frost risk tonight' })
  return calls
}

export function weatherEmoji(code) {
  if (code === 0)  return '☀️'
  if (code <= 2)   return '🌤️'
  if (code <= 3)   return '☁️'
  if (code <= 48)  return '🌫️'
  if (code <= 57)  return '🌦️'
  if (code <= 65)  return '🌧️'
  if (code <= 77)  return '🌨️'
  if (code <= 82)  return '🌦️'
  return '⛈️'
}

export function weatherCondition(code) {
  if (code === 0)  return 'Clear Sky'
  if (code <= 2)   return 'Partly Cloudy'
  if (code === 3)  return 'Overcast'
  if (code <= 48)  return 'Foggy'
  if (code <= 57)  return 'Drizzle'
  if (code <= 65)  return 'Rainy'
  if (code <= 82)  return 'Showers'
  return 'Thunderstorm'
}

// "☀️ 34° · Clear Sky" — the one-line form the Today header carries.
export function weatherLine(current) {
  if (!current) return null
  return `${weatherEmoji(current.weather_code)} ${Math.round(current.temperature_2m)}° · ${weatherCondition(current.weather_code)}`
}

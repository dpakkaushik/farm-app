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
  + '&hourly=temperature_2m,precipitation_probability,weather_code,wind_speed_10m'
  + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset,uv_index_max,wind_speed_10m_max,et0_fao_evapotranspiration'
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

/** The next `n` hours from the hour containing `nowIso` (local "YYYY-MM-DDTHH:mm"). */
export function nextHours(hourly, nowIso, n = 24) {
  if (!hourly?.time?.length) return []
  const hourKey = String(nowIso).slice(0, 13)
  let start = hourly.time.findIndex(t => t.slice(0, 13) >= hourKey)
  if (start < 0) return []
  return hourly.time.slice(start, start + n).map((t, i) => ({
    time: t,
    hour: Number(t.slice(11, 13)),
    temp: hourly.temperature_2m?.[start + i],
    rain: hourly.precipitation_probability?.[start + i] ?? 0,
    code: hourly.weather_code?.[start + i] ?? 0,
    wind: hourly.wind_speed_10m?.[start + i] ?? 0,
  }))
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

import { useEffect, useMemo, useState } from 'react'
import {
  Droplets, Wind, Sun, CloudRain, Check, AlertTriangle, MapPin, Umbrella,
  Moon, CloudSun, CloudMoon, Cloud, CloudFog, CloudDrizzle, CloudSnow, CloudLightning, SprayCan, Navigation2,
} from 'lucide-react'
import { reversePlace, formatCoords } from '../lib/geocode'
import BottomSheet from './BottomSheet'
import {
  weatherCondition, windCompass, nextHours, farmCalls, dayHours, dayDetail, dayLabel, clockOf,
  nextRain, sprayWindow, uvLabel, weatherIconKey, SPRAY_LIMITS,
} from '../lib/weather'
import { localIsoDate } from '../lib/harvestWindow'

// The farm's weather, opened from the Field map's chip and Today's weather strip.
// Owner, 7 Dec: "make weather detail more detailed with toggles for days and
// rain and wind details in priority". Top to bottom:
//
//   where — the named place nearest the forecast point, coordinates beneath
//   now   — icon, temperature, condition, feels like, warnings (heat, frost)
//   rain  — chance and mm today, when rain is next expected, 24 hourly bars
//   wind  — speed, gusts, a compass, and whether / when it is fit to spray
//   days  — Today · Tomorrow · Wed 9 …; a tapped day shows its hours (temp,
//           rain, wind), high/low, sunrise/sunset, UV and water loss (ET₀)
//
// Pure presentation over useWeather's { current, daily, hourly }; every rule is
// in lib/weather.js.

const r = n => (Number.isFinite(Number(n)) ? Math.round(Number(n)) : '–')
const BLUE = '#4169E1'

const ICONS = {
  clear: [Sun, '#F5A524'], 'clear-night': [Moon, '#A5B4FC'], partly: [CloudSun, '#F5A524'],
  'partly-night': [CloudMoon, '#A5B4FC'], cloudy: [Cloud, '#94A3B8'], fog: [CloudFog, '#94A3B8'],
  drizzle: [CloudDrizzle, BLUE], rain: [CloudRain, BLUE], snow: [CloudSnow, '#7DD3FC'], storm: [CloudLightning, '#8B5CF6'],
}
/** A weather code as a coloured lucide icon. `color` overrides (white on the hero). */
export function WeatherIcon({ code, isDay = 1, size = 18, color }) {
  const [Icon, c] = ICONS[weatherIconKey(code, isDay)] || ICONS.cloudy
  return <Icon size={size} strokeWidth={2} style={{ color: color || c }} />
}

function nowLocalIso() {
  const d = new Date()
  const p = n => String(n).padStart(2, '0')
  return `${localIsoDate()}T${p(d.getHours())}:${p(d.getMinutes())}`
}

function Card({ Icon, color, title, right, children }) {
  return (
    <div className="rounded-2xl border p-3.5" style={{ background: 'var(--c-card)', borderColor: 'var(--c-border)' }}>
      <div className="flex items-center gap-2 mb-2.5">
        <span className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: color + '1F', color }}>
          <Icon size={15} strokeWidth={2.2} />
        </span>
        <p className="text-[14px] font-bold" style={{ color: 'var(--c-text)' }}>{title}</p>
        {right && <span className="ml-auto">{right}</span>}
      </div>
      {children}
    </div>
  )
}

function Stat({ label, value, sub, tone }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--c-faint)' }}>{label}</p>
      <p className="text-[17px] font-bold tabular-nums leading-tight truncate" style={{ color: tone || 'var(--c-text)' }}>{value}</p>
      {sub && <p className="text-[11.5px] truncate" style={{ color: 'var(--c-muted)' }}>{sub}</p>}
    </div>
  )
}

function Verdict({ ok, children }) {
  const c = ok ? '#8A9A5B' : '#BA7517'
  return (
    <p className="flex items-center gap-1.5 text-[12.5px] font-semibold rounded-xl px-2.5 py-2 mt-3"
      style={{ background: c + '1A', color: c }}>
      {ok ? <Check size={14} /> : <AlertTriangle size={14} />}{children}
    </p>
  )
}

// Bars for a run of hours: height = rain chance, a label every third hour.
function RainBars({ hours }) {
  return (
    <div data-no-ptr>
      <div className="flex items-end gap-[3px] h-14">
        {hours.map(h => (
          <div key={h.time} className="flex-1 h-full flex flex-col justify-end" title={`${h.rain}% · ${h.mm} mm`}>
            <div className="w-full rounded-t-[3px]"
              style={{ height: `${Math.max(4, h.rain)}%`, background: h.rain >= 50 || h.mm >= 0.2 ? BLUE : BLUE + '55' }} />
          </div>
        ))}
      </div>
      <div className="flex gap-[3px] mt-1">
        {hours.map((h, i) => (
          <span key={h.time} className="flex-1 text-[10px] tabular-nums text-center overflow-visible whitespace-nowrap"
            style={{ color: 'var(--c-faint)' }}>
            {i % 3 === 0 ? String(h.hour).padStart(2, '0') : ''}
          </span>
        ))}
      </div>
    </div>
  )
}

// Where the wind comes FROM; the arrow points where it blows TO.
function Compass({ deg }) {
  const ok = Number.isFinite(Number(deg))
  return (
    <div className="relative w-[72px] h-[72px] rounded-full border shrink-0" style={{ borderColor: 'var(--c-border-md)' }}>
      {['N', 'E', 'S', 'W'].map((d, i) => (
        <span key={d} className="absolute text-[10px] font-bold" style={{
          color: d === 'N' ? '#E24B4A' : 'var(--c-faint)',
          ...[{ top: 2, left: '50%', transform: 'translateX(-50%)' }, { right: 4, top: '50%', transform: 'translateY(-50%)' },
              { bottom: 2, left: '50%', transform: 'translateX(-50%)' }, { left: 4, top: '50%', transform: 'translateY(-50%)' }][i],
        }}>{d}</span>
      ))}
      {ok && (
        <span className="absolute inset-0 flex items-center justify-center" style={{ transform: `rotate(${Number(deg) + 180}deg)` }}>
          <Navigation2 size={22} style={{ color: '#8A9A5B', fill: '#8A9A5B' }} />
        </span>
      )}
    </div>
  )
}

export default function WeatherSheet({ current, daily, hourly, farmName, typedPlace, lat, lon, onClose }) {
  const [found, setFound] = useState('')
  const [dayIdx, setDayIdx] = useState(0)
  useEffect(() => {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return
    const ctl = new AbortController()
    reversePlace(lat, lon, { signal: ctl.signal }).then(setFound).catch(() => {})
    return () => ctl.abort()
  }, [lat, lon])

  const nowIso   = nowLocalIso()
  const todayStr = localIsoDate()
  const ahead    = useMemo(() => nextHours(hourly, nowIso, 24 * 7), [hourly, nowIso])
  const next24   = ahead.slice(0, 24)
  if (!current) return null

  const placeName = found || typedPlace || ''
  const calls  = farmCalls({ current, hours: next24, daily })
  const today  = dayDetail(daily, 0)
  const rainAt = nextRain(ahead)
  const spray  = sprayWindow(ahead.slice(0, 48))
  const sprayNow = calls.find(c => c.key === 'spray')
  const water    = calls.find(c => c.key === 'water')
  const warnings = calls.filter(c => c.key === 'heat' || c.key === 'frost')

  const days  = (daily?.time || []).map((_, i) => dayDetail(daily, i))
  const day   = days[dayIdx] || today
  const hours = day ? dayHours(hourly, day.date, nowIso) : []
  const humid = hours.filter(h => h.humidity != null)
  const dayHumidity = humid.length ? Math.round(humid.reduce((s, h) => s + h.humidity, 0) / humid.length) : null

  return (
    <BottomSheet title={farmName ? `Weather · ${farmName}` : 'Weather'} onClose={onClose} maxHeight="90vh">
      <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-3 pb-6 space-y-3">

        {/* Where */}
        <div className="flex items-center gap-3 rounded-2xl border px-3 py-2.5"
          style={{ borderColor: 'var(--c-border)', background: 'var(--c-card)' }}>
          <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: '#E24B4A1F', color: '#E24B4A' }}>
            <MapPin size={18} />
          </span>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold leading-snug" style={{ color: 'var(--c-text)' }}>{placeName || 'Your Farm'}</p>
            <p className="text-[12px] tabular-nums" style={{ color: 'var(--c-muted)' }}>{formatCoords(lat, lon)}</p>
          </div>
        </div>

        {/* Now */}
        <div className="rounded-2xl p-4 flex items-center gap-4"
          style={{ background: current.is_day === 0
            ? 'linear-gradient(135deg, #2b3550 0%, #1a2032 100%)'
            : 'linear-gradient(135deg, #8A9A5B 0%, #6f7d45 100%)' }}>
          <WeatherIcon code={current.weather_code} isDay={current.is_day} size={52} color="#fff" />
          <div className="min-w-0 flex-1">
            <p className="text-[38px] font-extrabold leading-none text-white tabular-nums">{r(current.temperature_2m)}°</p>
            <p className="text-[14px] font-semibold text-white/90 mt-1">{weatherCondition(current.weather_code)}</p>
            <p className="text-[12px] text-white/75">
              Feels {r(current.apparent_temperature)}° · H {r(today?.max)}° L {r(today?.min)}° · {r(current.relative_humidity_2m)}% humid
            </p>
          </div>
        </div>
        {warnings.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {warnings.map(c => (
              <span key={c.key} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[12px] font-semibold"
                style={{ background: '#E24B4A1F', color: '#E24B4A' }}>
                <AlertTriangle size={13} />{c.text}
              </span>
            ))}
          </div>
        )}

        {/* Rain — first, it decides the day's work */}
        <Card Icon={Umbrella} color={BLUE} title="Rain">
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Chance" value={`${r(today?.rainChance ?? 0)}%`} sub="Today" tone={(today?.rainChance ?? 0) >= 50 ? BLUE : undefined} />
            <Stat label="Amount" value={`${today?.rainMm ?? 0} mm`} sub="Today" />
            <Stat label="Next Rain" value={rainAt ? dayLabel(rainAt.time.slice(0, 10), todayStr) : 'None'}
              sub={rainAt ? `${clockOf(rainAt.time)} · ${rainAt.chance}%` : 'This week'} tone={rainAt ? BLUE : undefined} />
          </div>
          {next24.some(h => h.rain >= 5 || h.mm > 0) && (
            <div className="mt-3">
              <p className="text-[11px] font-semibold mb-1" style={{ color: 'var(--c-faint)' }}>Next 24 Hours · Rain Chance</p>
              <RainBars hours={next24} />
            </div>
          )}
          {water && <Verdict ok={water.ok}>{water.text}</Verdict>}
        </Card>

        {/* Wind — second: it decides whether to spray */}
        <Card Icon={Wind} color="#8A9A5B" title="Wind">
          <div className="flex items-center gap-4">
            <Compass deg={current.wind_direction_10m} />
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 flex-1 min-w-0">
              <Stat label="Speed" value={`${r(current.wind_speed_10m)} km/h`} tone={Number(current.wind_speed_10m) >= SPRAY_LIMITS.wind ? '#BA7517' : undefined} />
              <Stat label="Gusts" value={current.wind_gusts_10m != null ? `${r(current.wind_gusts_10m)} km/h` : '–'}
                tone={Number(current.wind_gusts_10m) >= SPRAY_LIMITS.gust ? '#BA7517' : undefined} />
              <Stat label="From" value={windCompass(current.wind_direction_10m) || '–'} />
              <Stat label="Today Max" value={today?.windMax != null ? `${r(today.windMax)} km/h` : '–'} />
            </div>
          </div>
          {sprayNow && <Verdict ok={sprayNow.ok}>{sprayNow.text}</Verdict>}
          <p className="flex items-center gap-1.5 text-[12.5px] mt-2" style={{ color: 'var(--c-muted)' }}>
            <SprayCan size={13} />
            {spray
              ? <>Spray Window: <b style={{ color: 'var(--c-text)' }}>{dayLabel(spray.date, todayStr)} {spray.start}–{spray.end}</b></>
              : 'No spray window in the next 48 hours'}
          </p>
        </Card>

        {/* Days */}
        {days.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4" data-no-ptr>
              {days.map((d, i) => (
                <button key={d.date} onClick={() => setDayIdx(i)}
                  className="shrink-0 min-w-[64px] rounded-xl border px-2 py-1.5 flex flex-col items-center gap-0.5"
                  style={i === dayIdx
                    ? { background: '#8A9A5B', borderColor: '#8A9A5B', color: '#fff' }
                    : { background: 'var(--c-card)', borderColor: 'var(--c-border)', color: 'var(--c-sub)' }}>
                  <span className="text-[12px] font-bold whitespace-nowrap">{dayLabel(d.date, todayStr)}</span>
                  <WeatherIcon code={d.code} size={18} color={i === dayIdx ? '#fff' : undefined} />
                  <span className="text-[11px] font-semibold tabular-nums">{r(d.max)}° / {r(d.min)}°</span>
                  <span className="text-[10px] font-semibold tabular-nums"
                    style={{ color: i === dayIdx ? '#fff' : d.rainChance >= 30 ? BLUE : 'var(--c-faint)' }}>
                    {d.rainChance}% rain
                  </span>
                </button>
              ))}
            </div>

            {day && (
              <div className="rounded-2xl border p-3.5 space-y-3" style={{ background: 'var(--c-card)', borderColor: 'var(--c-border)' }}>
                <div className="flex items-center gap-3">
                  <WeatherIcon code={day.code} size={30} />
                  <div className="min-w-0">
                    <p className="text-[15px] font-bold" style={{ color: 'var(--c-text)' }}>
                      {dayLabel(day.date, todayStr)} · {weatherCondition(day.code)}
                    </p>
                    <p className="text-[12.5px]" style={{ color: 'var(--c-muted)' }}>
                      High {r(day.max)}° · Low {r(day.min)}° · {day.rainChance}% rain{day.rainMm ? `, ${day.rainMm} mm` : ''}
                    </p>
                  </div>
                </div>

                {hours.length > 0 && (
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-3.5 px-3.5 pb-0.5" data-no-ptr>
                    {hours.map(h => (
                      <div key={h.time} className="shrink-0 w-[54px] rounded-xl py-2 flex flex-col items-center gap-0.5"
                        style={{ background: 'var(--c-ghost)' }}>
                        <span className="text-[11px] font-semibold" style={{ color: 'var(--c-muted)' }}>
                          {String(h.hour).padStart(2, '0')}:00
                        </span>
                        <WeatherIcon code={h.code} isDay={h.hour >= 6 && h.hour < 18 ? 1 : 0} size={17} />
                        <span className="text-[13px] font-bold tabular-nums" style={{ color: 'var(--c-text)' }}>{r(h.temp)}°</span>
                        <span className="flex items-center gap-0.5 text-[10px] font-semibold tabular-nums"
                          style={{ color: h.rain >= 30 ? BLUE : 'var(--c-faint)' }}>
                          <Droplets size={9} />{h.rain}%
                        </span>
                        <span className="flex items-center gap-0.5 text-[10px] font-semibold tabular-nums"
                          style={{ color: h.wind >= SPRAY_LIMITS.wind ? '#BA7517' : 'var(--c-faint)' }}>
                          <Wind size={9} />{r(h.wind)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-x-3 gap-y-3 pt-1">
                  <Stat label="Sunrise" value={day.sunrise || '–'} />
                  <Stat label="Sunset" value={day.sunset || '–'} />
                  <Stat label="UV" value={r(day.uv)} sub={uvLabel(day.uv)} tone={Number(day.uv) >= 8 ? '#BA7517' : undefined} />
                  <Stat label="Water Loss" value={day.et0 != null ? `${day.et0} mm` : '–'} sub="ET₀" />
                  <Stat label="Wind Max" value={day.windMax != null ? `${r(day.windMax)} km/h` : '–'}
                    sub={[windCompass(day.windDir), day.gustMax != null && `Gusts ${r(day.gustMax)}`].filter(Boolean).join(' · ')} />
                  <Stat label="Humidity" value={dayHumidity != null ? `${dayHumidity}%` : '–'} sub="Average" />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </BottomSheet>
  )
}

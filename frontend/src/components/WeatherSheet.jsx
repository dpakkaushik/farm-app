import { useEffect, useState } from 'react'
import { Droplets, Wind, Sunrise, Sunset, Sun, CloudRain, CloudSun as Thermometer, Gauge, Check, AlertTriangle, MapPin } from 'lucide-react'
import { reversePlace, formatCoords } from '../lib/geocode'
import BottomSheet from './BottomSheet'
import {
  weatherEmoji, weatherCondition, windCompass, nextHours, farmCalls, clockOf,
} from '../lib/weather'
import { localIsoDate } from '../lib/harvestWindow'

// The farm's weather, opened from the Field map's header chip (owner, 7 Dec:
// "weather widget open and should be reimagined … with proper details"):
//
//   hero — big icon, temperature, condition, feels like, today's high/low
//   farm calls — spray? irrigate? heat? frost?  (lib/weather farmCalls)
//   next 24 hours — a scrolling strip, rain chance under each hour
//   details — humidity, wind + direction, gusts, rain today, UV, water loss (ET₀),
//             sunrise / sunset
//   7 days — one row each, a rain-chance bar and the day's range
//
// Pure presentation over useWeather's { current, daily, hourly }.

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const r = n => (Number.isFinite(Number(n)) ? Math.round(Number(n)) : '–')

function nowLocalIso() {
  const d = new Date()
  const p = n => String(n).padStart(2, '0')
  return `${localIsoDate()}T${p(d.getHours())}:${p(d.getMinutes())}`
}

function Detail({ Icon, label, value, sub }) {
  return (
    <div className="rounded-xl border p-3 min-w-0" style={{ background: 'var(--c-card)', borderColor: 'var(--c-border)' }}>
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--c-faint)' }}>
        <Icon size={12} /> {label}
      </p>
      <p className="mt-1 text-[16px] font-bold tabular-nums truncate" style={{ color: 'var(--c-text)' }}>{value}</p>
      {sub && <p className="text-[11px] truncate" style={{ color: 'var(--c-muted)' }}>{sub}</p>}
    </div>
  )
}

// Where the forecast is FOR (owner, 7 Dec: "location mentioned properly in
// detailed weather"): the nearest named place to the point the forecast was
// fetched at, looked up from that point — the farm's typed location is only the
// fallback while that loads or if Photon fails — with the coordinates beneath.
export default function WeatherSheet({ current, daily, hourly, farmName, typedPlace, lat, lon, onClose }) {
  const [found, setFound] = useState('')
  useEffect(() => {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return
    const ctl = new AbortController()
    reversePlace(lat, lon, { signal: ctl.signal }).then(setFound).catch(() => {})
    return () => ctl.abort()
  }, [lat, lon])
  if (!current) return null
  const placeName = found || typedPlace || ''
  const hours = nextHours(hourly, nowLocalIso(), 24)
  const calls = farmCalls({ current, hours, daily })
  const hi = daily?.temperature_2m_max?.[0], lo = daily?.temperature_2m_min?.[0]
  const maxDay = Math.max(...(daily?.temperature_2m_max || [0]))
  const minDay = Math.min(...(daily?.temperature_2m_min || [0]))
  const span = Math.max(1, maxDay - minDay)

  return (
    <BottomSheet title={farmName ? `Weather · ${farmName}` : 'Weather'} onClose={onClose} maxHeight="88vh">
      <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-3 pb-6 space-y-4">

        {/* Where */}
        <div className="flex items-center gap-3 rounded-2xl border px-3 py-2.5"
          style={{ borderColor: 'var(--c-border)', background: 'var(--c-card)' }}>
          <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: '#E24B4A1F', color: '#E24B4A' }}>
            <MapPin size={18} />
          </span>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold leading-snug" style={{ color: 'var(--c-text)' }}>{placeName || 'Your farm'}</p>
            <p className="text-[12px] tabular-nums" style={{ color: 'var(--c-muted)' }}>{formatCoords(lat, lon)}</p>
          </div>
        </div>

        {/* Hero */}
        <div className="rounded-2xl p-4 flex items-center gap-4"
          style={{ background: current.is_day === 0
            ? 'linear-gradient(135deg, #2b3550 0%, #1a2032 100%)'
            : 'linear-gradient(135deg, #8A9A5B 0%, #6f7d45 100%)' }}>
          <span className="text-[56px] leading-none">{weatherEmoji(current.weather_code)}</span>
          <div className="min-w-0">
            <p className="text-[40px] font-extrabold leading-none text-white tabular-nums">{r(current.temperature_2m)}°</p>
            <p className="text-[14px] font-semibold text-white/90 mt-1">{weatherCondition(current.weather_code)}</p>
            <p className="text-[12px] text-white/75">
              Feels {r(current.apparent_temperature)}° · H {r(hi)}° L {r(lo)}°
            </p>
          </div>
        </div>

        {/* What it means for the field */}
        {calls.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {calls.map(c => (
              <span key={c.key} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[12px] font-semibold"
                style={{ background: c.ok ? '#8A9A5B1F' : '#BA75171F', color: c.ok ? '#8A9A5B' : '#BA7517' }}>
                {c.ok ? <Check size={13} /> : <AlertTriangle size={13} />}{c.text}
              </span>
            ))}
          </div>
        )}

        {/* Next 24 hours */}
        {hours.length > 0 && (
          <div>
            <p className="form-label">Next 24 hours</p>
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1" data-no-ptr>
              {hours.map((h, i) => (
                <div key={h.time} className="shrink-0 w-[52px] rounded-xl border py-2 flex flex-col items-center gap-0.5"
                  style={{ background: i === 0 ? '#8A9A5B1A' : 'var(--c-card)', borderColor: i === 0 ? '#8A9A5B55' : 'var(--c-border)' }}>
                  <span className="text-[11px] font-semibold" style={{ color: 'var(--c-muted)' }}>
                    {i === 0 ? 'Now' : `${String(h.hour).padStart(2, '0')}:00`}
                  </span>
                  <span className="text-[18px] leading-tight">{weatherEmoji(h.code)}</span>
                  <span className="text-[13px] font-bold tabular-nums" style={{ color: 'var(--c-text)' }}>{r(h.temp)}°</span>
                  <span className="text-[10px] font-semibold tabular-nums" style={{ color: h.rain >= 30 ? '#4169E1' : 'var(--c-faint)' }}>
                    {h.rain}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Details */}
        <div className="grid grid-cols-2 gap-2">
          <Detail Icon={Droplets} label="Humidity" value={`${r(current.relative_humidity_2m)}%`} />
          <Detail Icon={Wind} label="Wind" value={`${r(current.wind_speed_10m)} km/h`}
            sub={[windCompass(current.wind_direction_10m) && `from ${windCompass(current.wind_direction_10m)}`,
                  current.wind_gusts_10m != null && `gusts ${r(current.wind_gusts_10m)}`].filter(Boolean).join(' · ')} />
          <Detail Icon={CloudRain} label="Rain today" value={`${daily?.precipitation_sum?.[0] ?? 0} mm`}
            sub={`${daily?.precipitation_probability_max?.[0] ?? 0}% chance`} />
          <Detail Icon={Sun} label="UV index" value={r(daily?.uv_index_max?.[0])}
            sub={Number(daily?.uv_index_max?.[0]) >= 8 ? 'Very high' : Number(daily?.uv_index_max?.[0]) >= 6 ? 'High' : 'Moderate or low'} />
          <Detail Icon={Gauge} label="Water loss" value={`${daily?.et0_fao_evapotranspiration?.[0] ?? '–'} mm`} sub="Evapotranspiration today" />
          <Detail Icon={Thermometer} label="Rain this week"
            value={`${Math.round((daily?.precipitation_sum || []).reduce((s, v) => s + (Number(v) || 0), 0) * 10) / 10} mm`}
            sub={`${(daily?.precipitation_probability_max || []).filter(p => p >= 50).length} wet days likely`} />
          <Detail Icon={Sunrise} label="Sunrise" value={clockOf(daily?.sunrise?.[0]) || '–'} />
          <Detail Icon={Sunset}  label="Sunset"  value={clockOf(daily?.sunset?.[0]) || '–'} />
        </div>

        {/* 7 days */}
        {daily?.time?.length > 0 && (
          <div>
            <p className="form-label">7 days</p>
            <div className="rounded-xl border overflow-hidden" style={{ background: 'var(--c-card)', borderColor: 'var(--c-border)' }}>
              {daily.time.map((d, i) => {
                const mx = daily.temperature_2m_max?.[i], mn = daily.temperature_2m_min?.[i]
                const rain = daily.precipitation_probability_max?.[i] ?? 0
                const left = ((mn - minDay) / span) * 100, width = ((mx - mn) / span) * 100
                return (
                  <div key={d} className="flex items-center gap-2.5 px-3 h-11 border-b last:border-b-0" style={{ borderColor: 'var(--c-border)' }}>
                    <span className="w-10 text-[13px] font-semibold" style={{ color: 'var(--c-text)' }}>
                      {i === 0 ? 'Today' : DAYS[new Date(d + 'T00:00:00').getDay()]}
                    </span>
                    <span className="text-[18px] w-6 text-center">{weatherEmoji(daily.weather_code?.[i] ?? 0)}</span>
                    <span className="w-9 text-[11px] font-semibold tabular-nums" style={{ color: rain >= 30 ? '#4169E1' : 'var(--c-faint)' }}>
                      {rain}%
                    </span>
                    <span className="w-7 text-right text-[12px] tabular-nums" style={{ color: 'var(--c-muted)' }}>{r(mn)}°</span>
                    <span className="flex-1 h-1.5 rounded-full relative" style={{ background: 'var(--c-ghost)' }}>
                      <span className="absolute top-0 bottom-0 rounded-full"
                        style={{ left: `${left}%`, width: `${Math.max(6, width)}%`, background: 'linear-gradient(90deg, #4169E1, #BA7517)' }} />
                    </span>
                    <span className="w-7 text-[12px] font-bold tabular-nums" style={{ color: 'var(--c-text)' }}>{r(mx)}°</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  )
}

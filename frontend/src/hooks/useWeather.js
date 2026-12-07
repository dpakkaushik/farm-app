import { useEffect, useState } from 'react'
import { forecastUrl, FARM_LAT, FARM_LON } from '../lib/weather'

// The farm's weather, fetched once per mount: { current, daily }. Both null
// until it lands, and both stay null if the call fails — weather is decoration
// on every screen that shows it, so a failure must never break the page.
//
// Two screens read it (the Field map's pill, the Today header's line), which is
// why it is a hook rather than two copies of the same fetch.
//
// `center` ([lng, lat], the farm's saved map centre) makes it the ACTIVE farm's
// weather; without one it falls back to the fixed point in lib/weather. The
// point used is returned as { lat, lon } so the sheet can say where it is for.
export default function useWeather(center) {
  const [data, setData] = useState({ current: null, daily: null, hourly: null })
  const ok  = Array.isArray(center) && Number.isFinite(Number(center[0])) && Number.isFinite(Number(center[1]))
  const lat = ok ? Number(Number(center[1]).toFixed(4)) : FARM_LAT
  const lon = ok ? Number(Number(center[0]).toFixed(4)) : FARM_LON

  useEffect(() => {
    let cancelled = false
    fetch(forecastUrl(lat, lon))
      .then(r => r.json())
      .then(d => { if (!cancelled) setData({ current: d.current, daily: d.daily, hourly: d.hourly }) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [lat, lon])

  return { ...data, lat, lon }
}

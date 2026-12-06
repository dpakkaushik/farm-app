import { describe, it, expect } from 'vitest'
import { cropGroups, farmTotals, divideGroups } from '../fieldSummary'
import { windCompass, nextHours, farmCalls, clockOf } from '../weather'

const cyc = (o) => ({ cropName: 'Cane', cropEmoji: '🎋', cropColor: '#0a0', acres: 2, seasonCost: 100,
  estYield: 10, estRevenue: 500, progressPct: 50, isReady: false, daysToWindow: 60, ...o })

describe('field crop summary', () => {
  const plots = [
    { id: 'a', label: 'A', acres: 4, mixedCycles: [cyc({ acres: 3 }), cyc({ cropName: 'Mustard', acres: 1, daysToWindow: 10 })] },
    { id: 'b', label: 'B', acres: 2, mixedCycles: [cyc({ acres: 2, isReady: true, daysToWindow: 0, progressPct: 100 })] },
    { id: 'c', label: 'C', acres: 5, mixedCycles: [] },
  ]

  it("credits a mixed plot's crops with their own acres, not the plot's", () => {
    const g = cropGroups(plots)
    expect(g.find(x => x.crop === 'Cane').acres).toBe(5)
    expect(g.find(x => x.crop === 'Mustard').acres).toBe(1)
  })

  it('a ready cycle makes the crop ready, nearest days 0, sorted first', () => {
    const g = cropGroups(plots)
    expect(g[0].crop).toBe('Cane')
    expect(g[0]).toMatchObject({ stage: 'ready', nearestDays: 0, ready: 1, progress: 75 })
    expect(g[0].plots.map(p => p.id)).toEqual(['b', 'a'])
  })

  it('within 30 days is soon; divisions split by stage', () => {
    const d = divideGroups(cropGroups(plots))
    expect(d.ready.map(x => x.crop)).toEqual(['Cane'])
    expect(d.soon.map(x => x.crop)).toEqual(['Mustard'])
    expect(d.growing).toEqual([])
  })

  it('farm totals: cropped vs fallow acres, money summed per cycle', () => {
    const t = farmTotals(plots)
    expect(t).toMatchObject({ plots: 3, cropped: 6, fallowAcres: 5, cost: 300, revenue: 1500, margin: 1200 })
    expect(t.fallow.map(f => f.id)).toEqual(['c'])
  })
})

describe('weather details', () => {
  it('compass from degrees, wrapping', () => {
    expect(windCompass(0)).toBe('N')
    expect(windCompass(225)).toBe('SW')
    expect(windCompass(359)).toBe('N')
    expect(windCompass(undefined)).toBe('')
  })

  it('next hours start at the current hour', () => {
    const hourly = { time: ['2026-12-07T09:00', '2026-12-07T10:00', '2026-12-07T11:00'],
      temperature_2m: [10, 12, 14], precipitation_probability: [0, 20, 80], weather_code: [0, 1, 61] }
    const h = nextHours(hourly, '2026-12-07T10:35', 5)
    expect(h.map(x => x.hour)).toEqual([10, 11])
    expect(h[1]).toMatchObject({ temp: 14, rain: 80, code: 61 })
    expect(clockOf('2026-12-07T06:12')).toBe('06:12')
  })

  it('farm calls: calm and dry is good to spray; wind or rain says why not', () => {
    const calm = farmCalls({ current: { wind_speed_10m: 6, wind_gusts_10m: 10 }, hours: [{ rain: 10 }],
      daily: { precipitation_sum: [0], precipitation_probability_max: [10], temperature_2m_max: [24], temperature_2m_min: [9] } })
    expect(calm.find(c => c.key === 'spray')).toMatchObject({ ok: true })
    expect(calm.find(c => c.key === 'water')).toMatchObject({ ok: true })
    const windy = farmCalls({ current: { wind_speed_10m: 22 }, hours: [] })
    expect(windy[0].text).toMatch(/windy/)
    const wet = farmCalls({ current: { wind_speed_10m: 3 }, hours: [{ rain: 70 }],
      daily: { precipitation_sum: [12], precipitation_probability_max: [90], temperature_2m_max: [41], temperature_2m_min: [2] } })
    expect(wet.find(c => c.key === 'spray').text).toMatch(/Rain/)
    expect(wet.map(c => c.key)).toEqual(['spray', 'water', 'heat', 'frost'])
  })
})

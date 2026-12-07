import { describe, it, expect } from 'vitest'
import {
  forecastUrl, dayHours, dayDetail, dayLabel, whenLabel, nextRain, sprayOk, sprayWindow,
  uvLabel, weatherIconKey, nextHours,
} from '../weather'

// Two days of hourly data, 06:00–11:00 each, built from small tables.
const mk = (rows) => ({
  time: rows.map(r => r[0]),
  temperature_2m: rows.map(r => r[1]),
  precipitation_probability: rows.map(r => r[2]),
  precipitation: rows.map(r => r[3]),
  wind_speed_10m: rows.map(r => r[4]),
  wind_gusts_10m: rows.map(r => r[5]),
  wind_direction_10m: rows.map(() => 225),
  weather_code: rows.map(() => 1),
})
const HOURLY = mk([
  ['2026-12-07T06:00', 10, 0, 0, 20, 30],   // windy
  ['2026-12-07T07:00', 11, 0, 0, 8, 12],
  ['2026-12-07T08:00', 13, 10, 0, 6, 10],
  ['2026-12-07T09:00', 15, 20, 0, 9, 14],
  ['2026-12-07T10:00', 16, 60, 1.2, 10, 18], // wet
  ['2026-12-08T06:00', 9, 0, 0, 4, 6],
])

describe('forecast url', () => {
  it('asks for the rain and wind fields the sheet draws', () => {
    const u = forecastUrl(28.5, 80.4)
    for (const f of ['precipitation,', 'wind_gusts_10m', 'wind_direction_10m', 'relative_humidity_2m',
      'wind_gusts_10m_max', 'wind_direction_10m_dominant', 'precipitation_hours']) expect(u).toContain(f)
    expect(u).toContain('forecast_days=7')
  })
})

describe('hours of a day', () => {
  it('slices one date, and starts at the current hour when that date is today', () => {
    expect(dayHours(HOURLY, '2026-12-07').map(h => h.hour)).toEqual([6, 7, 8, 9, 10])
    expect(dayHours(HOURLY, '2026-12-07', '2026-12-07T08:40').map(h => h.hour)).toEqual([8, 9, 10])
    expect(dayHours(HOURLY, '2026-12-08', '2026-12-07T08:40').map(h => h.hour)).toEqual([6])
    expect(dayHours(null, '2026-12-07')).toEqual([])
  })
  it('carries mm, gusts and direction per hour', () => {
    expect(nextHours(HOURLY, '2026-12-07T10:05', 1)[0]).toMatchObject({ mm: 1.2, gust: 18, dir: 225, rain: 60 })
  })
})

describe('a day of the daily arrays', () => {
  const daily = { time: ['2026-12-07'], temperature_2m_max: [24], temperature_2m_min: [9], precipitation_sum: [3.4],
    precipitation_probability_max: [70], sunrise: ['2026-12-07T06:41'], sunset: ['2026-12-07T17:12'], uv_index_max: [5] }
  it('reads one index into one object, null past the end', () => {
    expect(dayDetail(daily, 0)).toMatchObject({ date: '2026-12-07', max: 24, min: 9, rainMm: 3.4, rainChance: 70,
      sunrise: '06:41', sunset: '17:12', uv: 5, gustMax: null })
    expect(dayDetail(daily, 1)).toBeNull()
  })
})

describe('day labels', () => {
  it('names today and tomorrow, then weekday and date', () => {
    expect(dayLabel('2026-12-07', '2026-12-07')).toBe('Today')
    expect(dayLabel('2026-12-08', '2026-12-07')).toBe('Tomorrow')
    expect(dayLabel('2026-12-09', '2026-12-07')).toBe('Wed 9')
    expect(dayLabel('2027-01-01', '2026-12-31')).toBe('Tomorrow')
  })
  it('puts a clock after the day', () => {
    expect(whenLabel('2026-12-07T14:00', '2026-12-07')).toBe('Today 14:00')
    expect(whenLabel('2026-12-10T09:00', '2026-12-07')).toBe('Thu 10, 09:00')
  })
})

describe('next rain', () => {
  it('is the first hour with a real chance or measurable rain', () => {
    expect(nextRain(nextHours(HOURLY, '2026-12-07T06:00', 48))).toEqual({ time: '2026-12-07T10:00', chance: 60, mm: 1.2 })
  })
  it('a measurable 0.2 mm counts even at a low chance', () => {
    expect(nextRain([{ time: 'x', rain: 10, mm: 0.3 }])).toMatchObject({ time: 'x' })
  })
  it('none in the forecast is null', () => {
    expect(nextRain([{ time: 'x', rain: 10, mm: 0 }])).toBeNull()
    expect(nextRain(undefined)).toBeNull()
  })
})

describe('spray window', () => {
  it('an hour must be daylight, calm and dry', () => {
    expect(sprayOk({ hour: 7, wind: 8, gust: 12, rain: 0 })).toBe(true)
    expect(sprayOk({ hour: 5, wind: 2, gust: 2, rain: 0 })).toBe(false)
    expect(sprayOk({ hour: 9, wind: 16, gust: 2, rain: 0 })).toBe(false)
    expect(sprayOk({ hour: 9, wind: 5, gust: 26, rain: 0 })).toBe(false)
    expect(sprayOk({ hour: 9, wind: 5, gust: 5, rain: 40 })).toBe(false)
  })
  it('finds the first calm run, skipping the windy start and stopping at the rain', () => {
    expect(sprayWindow(dayHours(HOURLY, '2026-12-07'))).toEqual({ date: '2026-12-07', start: '07:00', end: '10:00', hours: 3 })
  })
  it('a single calm hour is not a window', () => {
    expect(sprayWindow([{ date: 'd', hour: 7, wind: 1, gust: 1, rain: 0 }])).toBeNull()
  })
  it('a run never spans two days', () => {
    const h = [{ date: 'a', hour: 17, wind: 1, gust: 1, rain: 0 }, { date: 'b', hour: 6, wind: 1, gust: 1, rain: 0 }]
    expect(sprayWindow(h)).toBeNull()
  })
})

describe('words and icons', () => {
  it('UV in words', () => {
    expect(uvLabel(2)).toBe('Low')
    expect(uvLabel(5)).toBe('Moderate')
    expect(uvLabel(9)).toBe('Very High')
    expect(uvLabel(null)).toBe('')
  })
  it('icon keys by code, moon forms at night', () => {
    expect(weatherIconKey(0)).toBe('clear')
    expect(weatherIconKey(0, 0)).toBe('clear-night')
    expect(weatherIconKey(2)).toBe('partly')
    expect(weatherIconKey(45)).toBe('fog')
    expect(weatherIconKey(63)).toBe('rain')
    expect(weatherIconKey(73)).toBe('snow')
    expect(weatherIconKey(95)).toBe('storm')
  })
})

import { describe, it, expect } from 'vitest'
import { cycleClock, earlyHarvestNote, localIsoDate } from '../harvestWindow'

const PADDY = { duration_days: 150, harvest_window_days: 15 }
const at = (y, m, d) => new Date(y, m - 1, d, 20, 30) // an Indian evening

describe('cycleClock', () => {
  it("counts to the cycle's own harvest date, not the crop's current duration", () => {
    // Pallia, 21 Oct 26: sown 15 Jun with a 15 Oct date, Paddy since raised to 150 days.
    const clock = cycleClock({ sowDate: '2026-06-15', harvestDate: '2026-10-15' }, PADDY, at(2026, 10, 21))
    expect(clock.totalDays).toBe(122)
    expect(clock.daysSown).toBe(128)
    expect(clock.isReady).toBe(true)
  })

  it('a crop setting changed later does not move a standing cycle', () => {
    const cycle = { sowDate: '2026-06-15', harvestDate: '2026-10-15' }
    const now   = at(2026, 9, 1)
    expect(cycleClock(cycle, { duration_days: 120, harvest_window_days: 15 }, now))
      .toEqual(cycleClock(cycle, PADDY, now))
  })

  it('counts down to the window opening', () => {
    // Plot H: sown 16 Jul, own date 13 Dec (150 days), window opens on day 135.
    const clock = cycleClock({ sowDate: '2026-07-16', harvestDate: '2026-12-13' }, PADDY, at(2026, 10, 21))
    expect(clock.windowOpenDay).toBe(135)
    expect(clock.daysToWindow).toBe(38)
    expect(clock.isReady).toBe(false)
    expect(clock.isNear).toBe(false)
  })

  it('is near within 14 days of the window, ready on the day it opens', () => {
    const cycle = { sowDate: '2026-06-15', harvestDate: '2026-10-15' } // window opens 30 Sep
    expect(cycleClock(cycle, PADDY, at(2026, 9, 16)).isNear).toBe(true)
    expect(cycleClock(cycle, PADDY, at(2026, 9, 29)).daysToWindow).toBe(1)
    expect(cycleClock(cycle, PADDY, at(2026, 9, 30)).isReady).toBe(true)
  })

  it("falls back to the crop's duration when the cycle has no harvest date", () => {
    const clock = cycleClock({ sowDate: '2026-07-16', harvestDate: null }, PADDY, at(2026, 10, 21))
    expect(clock.totalDays).toBe(150)
    expect(clock.daysToWindow).toBe(38)
  })

  it('ignores a harvest date on or before sowing', () => {
    const clock = cycleClock({ sowDate: '2026-07-16', harvestDate: '2026-07-16' }, PADDY, at(2026, 10, 21))
    expect(clock.totalDays).toBe(150)
  })

  it('uses the defaults when the crop is unknown', () => {
    const clock = cycleClock({ sowDate: '2026-07-16' }, undefined, at(2026, 7, 16))
    expect(clock.totalDays).toBe(120)
    expect(clock.windowOpenDay).toBe(106)
  })

  it('caps progress at 100%', () => {
    const clock = cycleClock({ sowDate: '2026-06-15', harvestDate: '2026-10-15' }, PADDY, at(2026, 12, 1))
    expect(clock.pct).toBe(100)
  })

  it('counts days by the local calendar, not UTC', () => {
    // 00:30 IST is still the previous day in UTC; the day count must not slip.
    const clock = cycleClock({ sowDate: '2026-10-20', harvestDate: '2027-02-17' }, PADDY, new Date(2026, 9, 21, 0, 30))
    expect(clock.daysSown).toBe(1)
  })
})

describe('earlyHarvestNote', () => {
  it('says how early a harvest is', () => {
    expect(earlyHarvestNote(7)).toBe('7 days before the expected window')
    expect(earlyHarvestNote(1)).toBe('1 day before the expected window')
  })

  it('says nothing once the window is open', () => {
    expect(earlyHarvestNote(0)).toBeNull()
    expect(earlyHarvestNote(-5)).toBeNull()
  })
})

describe('localIsoDate', () => {
  it('reads the local date, not the UTC one', () => {
    expect(localIsoDate(new Date(2026, 9, 21, 0, 30))).toBe('2026-10-21')
    expect(localIsoDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
})

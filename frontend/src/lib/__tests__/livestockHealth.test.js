import { describe, it, expect } from 'vitest'
import {
  daysUntil, visitsOf, healthSummary, attentionList, healthCounts,
  checkupWords, agoWords, ageWords, countTrail, animalMoney, isUnwell,
} from '../livestockHealth'

const TODAY = '2026-12-07'
const a = (id, extra = {}) => ({ id, name: id, status: 'active', healthStatus: 'healthy', ...extra })
const v = (id, livestockId, date, extra = {}) => ({ id, livestockId, date, healthStatus: 'healthy', nextCheckup: null, ...extra })

describe('daysUntil', () => {
  it('counts whole days, negative in the past, null without a date', () => {
    expect(daysUntil('2026-12-12', TODAY)).toBe(5)
    expect(daysUntil('2026-12-01', TODAY)).toBe(-6)
    expect(daysUntil(TODAY, TODAY)).toBe(0)
    expect(daysUntil(null, TODAY)).toBeNull()
  })
})

describe('healthSummary', () => {
  it('reads the checkup off the LATEST visit — a later visit supersedes', () => {
    const logs = [
      v('1', 'x', '2026-10-01', { nextCheckup: '2026-11-01' }),   // would be overdue
      v('2', 'x', '2026-11-20', { nextCheckup: '2027-02-01' }),
    ]
    const s = healthSummary(a('x'), logs, TODAY)
    expect(s.lastVisit.id).toBe('2')
    expect(s.lastDays).toBe(17)
    expect(s.checkup).toBe('later')
    expect(s.attention).toBe(false)
    expect(s.visits).toBe(2)
  })

  it('a latest visit with no next date clears the checkup', () => {
    const logs = [v('1', 'x', '2026-10-01', { nextCheckup: '2026-11-01' }), v('2', 'x', '2026-11-20')]
    expect(healthSummary(a('x'), logs, TODAY).checkup).toBe('none')
  })

  it('overdue, due within 14 days, and never seen', () => {
    expect(healthSummary(a('x'), [v('1', 'x', '2026-11-01', { nextCheckup: '2026-12-05' })], TODAY))
      .toMatchObject({ checkup: 'overdue', nextDays: -2, attention: true })
    expect(healthSummary(a('x'), [v('1', 'x', '2026-11-01', { nextCheckup: '2026-12-21' })], TODAY))
      .toMatchObject({ checkup: 'due', nextDays: 14, attention: true })
    expect(healthSummary(a('x'), [], TODAY))
      .toMatchObject({ checkup: 'none', lastVisit: null, lastDays: null, visits: 0, attention: false })
  })

  it('an unwell animal needs attention with no checkup at all', () => {
    expect(healthSummary(a('x', { healthStatus: 'recovering' }), [], TODAY).attention).toBe(true)
    expect(isUnwell('healthy')).toBe(false)
    expect(isUnwell(undefined)).toBe(false)
  })
})

describe('attentionList', () => {
  it('sickest first, then most overdue, then soonest due; healthy and closed left out', () => {
    const animals = [
      a('fine'),
      a('soon'),
      a('late'),
      a('recov', { healthStatus: 'recovering' }),
      a('sick',  { healthStatus: 'sick' }),
      a('gone',  { healthStatus: 'sick', status: 'sold' }),
    ]
    const logs = [
      v('1', 'soon', '2026-11-01', { nextCheckup: '2026-12-10' }),
      v('2', 'late', '2026-11-01', { nextCheckup: '2026-12-01' }),
    ]
    expect(attentionList(animals, logs, TODAY).map(e => e.animal.id))
      .toEqual(['sick', 'recov', 'late', 'soon'])
  })
})

describe('healthCounts', () => {
  it('counts unwell, overdue, due soon, never seen, and visits in scope only', () => {
    const animals = [a('x', { healthStatus: 'sick' }), a('y'), a('z')]
    const logs = [
      v('1', 'y', '2026-11-01', { nextCheckup: '2026-12-01' }),
      v('2', 'x', '2026-11-01', { nextCheckup: '2026-12-09' }),
      v('3', 'other', '2026-11-01'),
    ]
    expect(healthCounts(animals, logs, TODAY))
      .toEqual({ unwell: 1, overdue: 1, dueSoon: 1, neverSeen: 1, visits: 2 })
  })
})

describe('words', () => {
  it('checkup, ago and age', () => {
    expect(checkupWords(0)).toBe('due today')
    expect(checkupWords(-3)).toBe('3d overdue')
    expect(checkupWords(5)).toBe('in 5d')
    expect(checkupWords(275)).toBe('in 9 mo')
    expect(agoWords(0)).toBe('today')
    expect(agoWords(1)).toBe('yesterday')
    expect(agoWords(20)).toBe('20d ago')
    expect(agoWords(90)).toBe('3 mo ago')
    expect(agoWords(400)).toBe('1 yr ago')
    expect(ageWords('2024-09-07', TODAY)).toBe('2 yr 3 mo')
    expect(ageWords('2025-12-07', TODAY)).toBe('1 yr')
    expect(ageWords('2026-05-10', TODAY)).toBe('6 mo')
    expect(ageWords('2026-11-27', TODAY)).toBe('10 days')
    expect(ageWords(null, TODAY)).toBe('')
    expect(ageWords('2027-01-01', TODAY)).toBe('')
  })
})

describe('visitsOf', () => {
  it('only that animal, newest first', () => {
    const logs = [v('1', 'x', '2026-01-01'), v('2', 'y', '2026-06-01'), v('3', 'x', '2026-03-01')]
    expect(visitsOf('x', logs).map(h => h.id)).toEqual(['3', '1'])
  })
})

describe('countTrail', () => {
  it('walks back from today\'s count so the newest row ends on it', () => {
    const logs = [
      { id: 'a', livestockId: 'f', date: '2026-10-01', changeType: 'add',    quantity: 100 },
      { id: 'b', livestockId: 'f', date: '2026-11-01', changeType: 'reduce', quantity: 5 },
      { id: 'c', livestockId: 'f', date: '2026-12-01', changeType: 'add',    quantity: 25 },
      { id: 'd', livestockId: 'g', date: '2026-12-02', changeType: 'add',    quantity: 9 },
    ]
    const t = countTrail(120, logs, 'f')
    expect(t.map(r => [r.id, r.delta, r.after])).toEqual([['c', 25, 120], ['b', -5, 95], ['a', 100, 100]])
  })
})

describe('animalMoney', () => {
  it('tagged money only; net is earned less price and spend; entries newest first', () => {
    const cow = { id: 'c', purchasePrice: 60000 }
    const revenue  = [
      { id: 'r1', livestockId: 'c', revenueDate: '2026-11-03', amount: 2400 },
      { id: 'r2', livestockId: null, revenueDate: '2026-11-04', amount: 999 },
    ]
    const expenses = [
      { id: 'e1', attributedTo: 'livestock', livestockId: 'c', expenseDate: '2026-11-05', amount: 500 },
      { id: 'e2', attributedTo: 'livestock', livestockId: null, expenseDate: '2026-11-06', amount: 3200 },
      { id: 'e3', attributedTo: 'general',   livestockId: 'c', expenseDate: '2026-11-07', amount: 7 },
    ]
    const m = animalMoney(cow, revenue, expenses)
    expect(m).toMatchObject({ bought: 60000, spent: 500, earned: 2400, net: 2400 - 60000 - 500 })
    expect(m.entries.map(e => e.id)).toEqual(['out-e1', 'in-r1'])
  })
})

import { dayLabel } from '../livestockHealth'
describe('dayLabel', () => {
  it('prints ISO dates the app way', () => {
    expect(dayLabel('2026-11-17')).toBe('17 Nov 26')
    expect(dayLabel('2026-01-05T10:00')).toBe('5 Jan 26')
    expect(dayLabel('')).toBe('')
  })
})
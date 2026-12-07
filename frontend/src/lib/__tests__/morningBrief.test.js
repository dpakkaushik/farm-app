import { describe, it, expect } from 'vitest'
import { morningBrief, briefAmount } from '../morningBrief'

describe('morningBrief', () => {
  it('says nothing on a quiet day', () => {
    expect(morningBrief({})).toEqual([])
    expect(morningBrief({ rainTomorrowPct: 20, vendorDues: [{ name: 'A', balance: 0 }] })).toEqual([])
  })

  it('leads with what is overdue, then what is due today', () => {
    const b = morningBrief({ overdue: 2, dueToday: 3 })
    expect(b[0]).toMatchObject({ key: 'overdue', text: '2 tasks overdue' })
    expect(b[1]).toMatchObject({ key: 'today', text: '3 tasks due today' })
    expect(morningBrief({ dueToday: 1 })[0]).toMatchObject({ key: 'today', text: '1 task due today' })
  })

  it('names the biggest vendor due, in short money', () => {
    const b = morningBrief({ vendorDues: [{ name: 'Small', balance: 900 }, { name: 'Ankur', balance: 294385 }] })
    expect(b[0].text).toBe('₹2.9L owed to Ankur')
    expect(briefAmount(12400)).toBe('₹12k')
  })

  it('keeps it to four lines', () => {
    const b = morningBrief({ overdue: 1, rainTomorrowPct: 80, unwell: 1, outOfStock: 2, vendorDues: [{ name: 'A', balance: 5000 }] })
    expect(b).toHaveLength(4)
    expect(b.map(l => l.key)).toEqual(['overdue', 'rain', 'unwell', 'stock'])
  })
})

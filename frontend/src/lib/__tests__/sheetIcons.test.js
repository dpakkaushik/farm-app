import { describe, it, expect } from 'vitest'
import { sheetIconFor } from '../sheetIcons'

describe('sheetIconFor — a form heading picks its icon from its title', () => {
  it('maps the common forms', () => {
    expect(sheetIconFor('Log Expense').key).toBe('receipt')
    expect(sheetIconFor('Record Harvest').key).toBe('wheat')
    expect(sheetIconFor('New Cycle').key).toBe('sprout')
    expect(sheetIconFor('Log a vet visit').key).toBe('stethoscope')
    expect(sheetIconFor('Move Money').key).toBe('transfer')
    expect(sheetIconFor('Invite someone').key).toBe('user')
  })

  it('lets the specific word win over the general one', () => {
    // "Pay Vendor" is a payment before it is a vendor
    expect(sheetIconFor('Pay Vendor').key).toBe('cash-out')
    // deleting a plot is a delete
    expect(sheetIconFor('Delete plot').key).toBe('trash')
  })

  it('returns null for no title or no match, so the sheet draws no tile', () => {
    expect(sheetIconFor('')).toBe(null)
    expect(sheetIconFor(undefined)).toBe(null)
    expect(sheetIconFor('Zzz')).toBe(null)
  })
})

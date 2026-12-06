import { describe, it, expect } from 'vitest'
import { adminTabFor } from '../adminSections'

describe('adminTabFor', () => {
  it('reads the page from the path', () => {
    expect(adminTabFor('plots', '')).toBe('Plots')
    expect(adminTabFor('manpower', '')).toBe('Manpower')
  })
  it('keeps the old ?tab= links working — Add Plot uses ?tab=Plots&new=1', () => {
    expect(adminTabFor(undefined, '?tab=Plots&new=1')).toBe('Plots')
    expect(adminTabFor(undefined, '?tab=Cycles')).toBe('Cycles')
  })
  it('falls back to Crops for a bare /admin or anything unknown', () => {
    expect(adminTabFor(undefined, '')).toBe('Crops')
    expect(adminTabFor('nope', '?tab=Nope')).toBe('Crops')
  })
  it('the path wins over a stale query', () => {
    expect(adminTabFor('buyers', '?tab=Plots')).toBe('Buyers')
  })
})

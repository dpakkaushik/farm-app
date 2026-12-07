import { describe, it, expect } from 'vitest'
import { groupHeadlines, resolveTab, kindQuick } from '../livestockGroups'

const groupOf = l => l.g

describe('groupHeadlines', () => {
  it('counts head and pets, but birds by the flock count', () => {
    const h = groupHeadlines([
      { g: 'animals' }, { g: 'animals' },
      { g: 'birds', currentCount: 120 }, { g: 'birds', currentCount: '30' },
      { g: 'pets' },
    ], groupOf)
    expect(h.animals).toEqual({ value: 2, unit: 'head' })
    expect(h.birds).toEqual({ value: 150, unit: 'birds' })
    expect(h.pets).toEqual({ value: 1, unit: 'pet' })
  })

  it('is all zeros with nothing on the farm, and ignores unknown groups', () => {
    const h = groupHeadlines([{ g: 'fish' }, { g: 'birds' }], groupOf)
    expect(h.animals.value).toBe(0)
    expect(h.birds.value).toBe(0)
    expect(h.pets).toEqual({ value: 0, unit: 'pets' })
  })
})

describe('kindQuick', () => {
  const kinds = [['feed', '🌾', 'Feed'], ['sale', '💰', 'Sale (closes animal)'], ['other', '📦', 'Other']]
  const defs = kindQuick(kinds, 'category')
  const pick = k => defs.find(d => d.key === k)
  it('one chip per kind, emoji kept, form-only notes stripped from the label', () => {
    expect(defs.map(d => d.key)).toEqual(['feed', 'sale', 'other'])
    expect(pick('sale').label).toBe('Sale')
    expect(pick('feed').emoji).toBe('🌾')
  })
  it('an unknown or missing kind falls under Other', () => {
    expect(pick('other').test({ category: 'plants' })).toBe(true)
    expect(pick('other').test({})).toBe(true)
    expect(pick('other').test({ category: 'feed' })).toBe(false)
    expect(pick('feed').test({ category: 'feed' })).toBe(true)
  })
})

describe('resolveTab', () => {
  const herd = ['animals', 'health', 'revenue', 'expenses']
  const pets = ['animals', 'health', 'expenses']
  it('keeps a tab the group has', () => {
    expect(resolveTab(herd, 'revenue')).toBe('revenue')
    expect(resolveTab(pets, 'health')).toBe('health')
  })
  it('falls back to the list for a tab the group lacks or nothing', () => {
    expect(resolveTab(pets, 'revenue')).toBe('animals')
    expect(resolveTab(herd, null)).toBe('animals')
  })
  it('maps the pre-split finance tab to the money half the group has', () => {
    expect(resolveTab(herd, 'finance')).toBe('revenue')
    expect(resolveTab(pets, 'finance')).toBe('expenses')
  })
})

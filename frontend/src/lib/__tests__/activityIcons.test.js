import { describe, it, expect } from 'vitest'
import { activityIconFor, activityTypeIcon, chosenEmoji } from '../activityIcons'

const key = s => activityIconFor(s).key

describe('activityIconFor', () => {
  it('reads the built-in codes', () => {
    expect(key('irrigation')).toBe('water')
    expect(key('weeding')).toBe('weed')
    expect(key('fertilizer')).toBe('flask')
    expect(key('spray')).toBe('spray')
    expect(key('pesticide')).toBe('spray')
    expect(key('ploughing')).toBe('tractor')
    expect(key('sowing')).toBe('sow')
    expect(key('harvesting')).toBe('harvest')
    expect(key('intercultural')).toBe('leaf')
    expect(key('crop_ops')).toBe('leaf')
    expect(key('events')).toBe('calendar')
    expect(key('other')).toBe('other')
  })

  it('reads the Hindi a farm types', () => {
    expect(key('Paani')).toBe('water')
    expect(key('Sinchai')).toBe('water')
    expect(key('Dawai Chhidkav')).toBe('spray')
    expect(key('Khad dalna')).toBe('flask')
    expect(key('Nirai Gudai')).toBe('weed')
    expect(key('Gehun Katai')).toBe('harvest')
    expect(key('Dhan Ropai')).toBe('sow')
    expect(key('Buvai')).toBe('sow')
    expect(key('Jutai')).toBe('tractor')
    expect(key('Ganna Dhulai')).toBe('truck')
    expect(key('Chara')).toBe('feed')
    expect(key('Safai')).toBe('clean')
    expect(key('Marammat')).toBe('repair')
  })

  it('lets the specific word lead', () => {
    expect(key('Urea Spray')).toBe('spray')
    expect(key('Seed treatment')).toBe('spray')
    expect(key('Land Levelling')).toBe('tractor')
    expect(key('Pruning')).toBe('prune')
    expect(key('Transport')).toBe('truck')
  })

  it('matches whole words only and falls back to other', () => {
    expect(key('Update records')).toBe('other') // 'dap' inside a word is not DAP
    expect(key('')).toBe('other')
    expect(key(null)).toBe('other')
    expect(activityIconFor('xyz')).toEqual({ key: 'other', color: '#6b7280' })
  })

  it('gives every built-in a colour', () => {
    expect(activityIconFor('irrigation').color).toBe('#3b82f6')
    expect(activityIconFor('harvesting').color).toBe('#8A9A5B')
  })
})

describe('activityTypeIcon', () => {
  it('reads the label, then the code', () => {
    expect(activityTypeIcon({ name: 'x1', label: 'Paani' }).key).toBe('water')
    expect(activityTypeIcon({ name: 'irrigation', label: 'Mera kaam' }).key).toBe('water')
    expect(activityTypeIcon(null).key).toBe('other')
  })
})

describe('chosenEmoji', () => {
  it('keeps a custom type\'s own pick only', () => {
    expect(chosenEmoji({ isSystem: false, emoji: '🪣' })).toBe('🪣')
    expect(chosenEmoji({ isSystem: false, emoji: '📋' })).toBeNull()
    expect(chosenEmoji({ isSystem: false, emoji: '' })).toBeNull()
    expect(chosenEmoji({ isSystem: true, emoji: '💧' })).toBeNull()
    expect(chosenEmoji(undefined)).toBeNull()
  })
})

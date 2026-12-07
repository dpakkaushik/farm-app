import { describe, it, expect } from 'vitest'
import { assetEmoji } from '../assetIcon'

describe('assetEmoji', () => {
  it('reads the name before the category — the Trolly is not a barrel', () => {
    expect(assetEmoji('Trolly', 'equipment')).toBe('🛒')
    expect(assetEmoji('Mahindra 575 Tractor', 'tractor')).toBe('🚜')
    expect(assetEmoji('Kirloskar water motor', 'equipment')).toBe('🚰')
    expect(assetEmoji('Kutti machine', 'equipment')).toBe('🪚')
  })
  it('falls back to the category, then a toolbox — never a guess', () => {
    expect(assetEmoji('Big blue thing', 'generator')).toBe('⚡')
    expect(assetEmoji('Something', 'equipment')).toBe('🧰')
    expect(assetEmoji('', undefined)).toBe('🧰')
  })
})

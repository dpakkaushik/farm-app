import { describe, it, expect } from 'vitest'
import { treeEmoji } from '../treeIcon'

describe('treeEmoji', () => {
  it('matches the English name', () => {
    expect(treeEmoji({ nameEn: 'Mango', purpose: 'fruit' })).toBe('🥭')
    expect(treeEmoji({ nameEn: 'Lemon', purpose: 'fruit' })).toBe('🍋')
    expect(treeEmoji({ nameEn: 'Banana', purpose: 'fruit' })).toBe('🍌')
  })
  it('matches the local name when the English one is blank', () => {
    expect(treeEmoji({ nameEn: '', nameLocal: 'आम', purpose: 'fruit' })).toBe('🥭')
    expect(treeEmoji({ nameLocal: 'Safeda', purpose: 'timber' })).toBe('🌲')
  })
  it('is case-insensitive and finds the word inside a longer name', () => {
    expect(treeEmoji({ nameEn: 'Dasheri MANGO', purpose: 'fruit' })).toBe('🥭')
  })
  it('does not read "ber" inside another word', () => {
    expect(treeEmoji({ nameEn: 'Timber mix', purpose: 'timber' })).toBe('🪵')
  })
  it('falls back by purpose, never to a guessed fruit', () => {
    expect(treeEmoji({ nameEn: 'Unknownfruit', purpose: 'fruit' })).toBe('🌳')
    expect(treeEmoji({ nameEn: 'Something', purpose: 'timber' })).toBe('🪵')
    expect(treeEmoji(null)).toBe('🌳')
  })
})

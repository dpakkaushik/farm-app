import { describe, it, expect } from 'vitest'
import { formatCoords, reverseLabel } from '../geocode'
import { farmAreaLabel } from '../fieldSummary'

describe('where the weather is for', () => {
  it('prints coordinates with their hemisphere', () => {
    expect(formatCoords(28.50734, 80.48631)).toBe('28.507° N, 80.486° E')
    expect(formatCoords(-33.9, -70.6)).toBe('33.900° S, 70.600° W')
    expect(formatCoords('x', 1)).toBe('')
  })

  it('builds the place from area parts, skipping a street name and the country', () => {
    expect(reverseLabel({ features: [{ properties: {
      type: 'street', name: 'NH 730', city: 'Palia Kalan', county: 'Lakhimpur Kheri', state: 'Uttar Pradesh', country: 'India',
    } }] })).toBe('Palia Kalan, Lakhimpur Kheri, Uttar Pradesh')
    expect(reverseLabel({ features: [{ properties: {
      type: 'city', name: 'Gurgaon', county: 'Gurgaon', state: 'Haryana',
    } }] })).toBe('Gurgaon, Haryana')
    expect(reverseLabel({ features: [] })).toBe('')
  })
})
describe('the Field head area line', () => {
  it('spells the area out, stated figure first, else the plots summed', () => {
    expect(farmAreaLabel(68, [{}, {}])).toBe('68 acres · 2 plots')
    expect(farmAreaLabel(null, [{ area_acres: 4.5 }, { area_acres: '2.25' }])).toBe('6.8 acres · 2 plots')
    expect(farmAreaLabel(1, [{}])).toBe('1 acre · 1 plot')
    expect(farmAreaLabel(0, [])).toBe('No plots yet')
  })
})
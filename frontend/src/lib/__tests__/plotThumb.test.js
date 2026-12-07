import { describe, it, expect } from 'vitest'
import { plotThumb, plotLayout, scaleBar, metresBetween, project } from '../plotThumb'
import { treesOnPlot, treePosition } from '../fieldSummary'

// A ~200 m × 100 m field near Pallia.
const field = [
  { lat: 28.5070, lng: 80.4850 },
  { lat: 28.5070, lng: 80.48705 },
  { lat: 28.5061, lng: 80.48705 },
  { lat: 28.5061, lng: 80.4850 },
]

describe('plot thumbnail', () => {
  it('needs three corners', () => {
    expect(plotThumb([])).toBeNull()
    expect(plotThumb(field.slice(0, 2))).toBeNull()
    expect(plotThumb([{ lat: NaN, lng: 1 }, ...field.slice(0, 2)])).toBeNull()
  })

  it('picks the deepest zoom that fits inside the padding, centred', () => {
    const t = plotThumb(field, { width: 144, height: 144, pad: 16 })
    const xs = t.points.map(p => p[0]), ys = t.points.map(p => p[1])
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(16)
    expect(Math.max(...xs)).toBeLessThanOrEqual(128)
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(16)
    // one zoom deeper would not fit
    const deeper = field.map(p => project(p.lng, p.lat, t.zoom + 1)[0])
    expect(Math.max(...deeper) - Math.min(...deeper)).toBeGreaterThan(112)
    // centred
    expect(Math.round((Math.min(...xs) + Math.max(...xs)) / 2)).toBe(72)
  })

  it('lists the tiles that cover the frame, placed in frame pixels', () => {
    const t = plotThumb(field)
    expect(t.tiles.length).toBeGreaterThan(0)
    expect(t.tiles.length).toBeLessThanOrEqual(4)
    for (const tile of t.tiles) {
      expect(tile.url).toMatch(new RegExp(`/tile/${t.zoom}/\\d+/\\d+$`))
      expect(tile.x).toBeLessThan(144)
      expect(tile.x + 256).toBeGreaterThan(0)
    }
    expect(t.path.startsWith('M')).toBe(true)
    expect(t.path.endsWith('Z')).toBe(true)
  })
})

describe('plot layout', () => {
  it('sides, length × width, perimeter in metres', () => {
    const l = plotLayout(field)
    expect(l.sides).toHaveLength(4)
    expect(l.length).toBeGreaterThan(190)
    expect(l.length).toBeLessThan(215)
    expect(l.width).toBeGreaterThan(95)
    expect(l.width).toBeLessThan(105)
    expect(l.perimeter).toBe(l.sides.reduce((s, v) => s + v, 0))
  })

  it('a triangle has a perimeter but no length × width', () => {
    expect(plotLayout(field.slice(0, 3))).toMatchObject({ length: null, width: null })
    expect(plotLayout(null)).toBeNull()
  })

  it('a degree of latitude is about 111 km', () => {
    expect(Math.round(metresBetween({ lat: 28, lng: 80 }, { lat: 29, lng: 80 }) / 1000)).toBe(111)
  })
})

describe('scale bar', () => {
  it('a round distance that fits', () => {
    const s = scaleBar(28.5, 16, 72)
    expect([1, 2, 5].some(m => [1, 10, 100, 1000].some(p => m * p === s.metres))).toBe(true)
    expect(s.px).toBeLessThanOrEqual(72)
    expect(s.px).toBeGreaterThan(14)
    expect(s.label).toMatch(/ m$/)
  })

  it('km once it reaches a thousand metres, null without a position', () => {
    expect(scaleBar(28.5, 9, 72).label).toMatch(/km$/)
    expect(scaleBar(undefined, 9)).toBeNull()
  })
})

describe('trees on a plot', () => {
  const species = [
    { id: 'm', nameEn: 'Mango', nameLocal: 'आम', purpose: 'fruit' },
    { id: 's', nameEn: 'Safeda', nameLocal: 'Safeda', purpose: 'timber' },
  ]
  const plantings = [
    { plotId: 'A', speciesId: 's', count: 40, locationType: 'boundary', boundarySides: ['west', 'north'] },
    { plotId: 'A', speciesId: 's', count: 10, locationType: 'boundary', boundarySides: ['north'] },
    { plotId: 'A', speciesId: 'm', count: 12, locationType: 'plot', plantedOn: '2024-07-01' },
    { plotId: 'B', speciesId: 'm', count: 99, locationType: 'plot' },
    { plotId: 'A', speciesId: 'm', count: 0,  locationType: 'plot' },
  ]

  it('one row per species with its count, sides in compass order, biggest first', () => {
    const rows = treesOnPlot(plantings, species, 'A', s => (s.purpose === 'timber' ? '🌲' : '🥭'))
    expect(rows.map(r => r.name)).toEqual(['Safeda', 'Mango'])
    expect(rows[0]).toMatchObject({ count: 50, inside: 0, sides: ['north', 'west'], emoji: '🌲', purpose: 'timber', local: null })
    expect(rows[1]).toMatchObject({ count: 12, inside: 12, sides: [], local: 'आम', plantedOn: '2024-07-01' })
  })

  it('reads the position in words', () => {
    expect(treePosition({ inside: 5, sides: [] })).toBe('Inside')
    expect(treePosition({ inside: 0, sides: ['north', 'west'] })).toBe('North & west edge')
    expect(treePosition({ inside: 3, sides: ['east'] })).toBe('Inside · east edge')
    expect(treePosition({ inside: 0, sides: ['north', 'east', 'south', 'west'] })).toBe('All edges')
  })
})

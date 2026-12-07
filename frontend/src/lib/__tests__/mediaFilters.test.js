import { describe, it, expect } from 'vitest'
import {
  matchesMedia, filterMedia, typeChips, activityChips, mediaYears, mediaMonths,
  stripActive, checkMediaFile, MAX_VIDEO_BYTES,
} from '../mediaFilters'

const M = [
  { id: 1, type: 'photo', plotId: 'p1', plotLabel: 'Plot E1', activity: 'irrigation', date: '2026-12-05', caption: 'Channel full' },
  { id: 2, type: 'video', plotId: 'p2', plotLabel: 'Plot F',  activity: 'weeding',    date: '2026-12-06', caption: '' },
  { id: 3, type: 'photo', plotId: 'p1', plotLabel: 'Plot E1', activity: 'weeding',    date: '2026-11-20', caption: 'Spray done', uploadedBy: 'Ramesh' },
  { id: 4, type: 'photo', plotId: null, plotLabel: 'Event',   activity: 'events',     date: '2025-03-01', caption: '' },
]
const ids = (xs) => xs.map(x => x.id)

describe('mediaFilters', () => {
  it('filters by type, activity, plot, year, month together', () => {
    expect(ids(filterMedia(M, { type: 'photo' }))).toEqual([1, 3, 4])
    expect(ids(filterMedia(M, { type: 'video' }))).toEqual([2])
    expect(ids(filterMedia(M, { activity: 'weeding', plot: 'p1' }))).toEqual([3])
    expect(ids(filterMedia(M, { year: '2026', month: '12' }))).toEqual([2, 1])
  })

  it('sorts newest first by default and oldest first on request', () => {
    expect(ids(filterMedia(M))).toEqual([2, 1, 3, 4])
    expect(ids(filterMedia(M, { sort: 'oldest' }))).toEqual([4, 3, 1, 2])
  })

  it('searches caption, plot, activity and uploader, case-blind', () => {
    expect(ids(filterMedia(M, { query: 'SPRAY' }))).toEqual([3])
    expect(ids(filterMedia(M, { query: 'plot f' }))).toEqual([2])
    expect(ids(filterMedia(M, { query: 'ramesh' }))).toEqual([3])
    expect(ids(filterMedia(M, { query: '  ' }))).toEqual([2, 1, 3, 4])
  })

  it('type chip counts ignore the type pick but honour every other filter', () => {
    const chips = typeChips(M, { type: 'video', activity: 'weeding' })
    expect(chips.map(c => [c.key, c.count])).toEqual([['all', 2], ['photo', 1], ['video', 1]])
  })

  it('hides an empty type chip unless it is the one picked', () => {
    expect(typeChips(M, { activity: 'irrigation' }).map(c => c.key)).toEqual(['all', 'photo'])
    expect(typeChips(M, { activity: 'irrigation', type: 'video' }).map(c => c.key)).toEqual(['all', 'photo', 'video'])
  })

  it('activity chips: most used first, counts ignore their own pick', () => {
    const chips = activityChips(M, { activity: 'events' })
    expect(chips.map(c => [c.key, c.count])).toEqual([['weeding', 2], ['irrigation', 1], ['events', 1]])
    expect(activityChips(M, { type: 'video' }).map(c => c.key)).toEqual(['weeding'])
  })

  it('keeps the picked activity chip even when another filter empties it', () => {
    const chips = activityChips(M, { activity: 'events', type: 'video' })
    expect(chips.find(c => c.key === 'events')).toEqual({ key: 'events', label: 'Events', count: 0 })
  })

  it('matchesMedia can skip one dimension', () => {
    expect(matchesMedia(M[1], { type: 'photo' })).toBe(false)
    expect(matchesMedia(M[1], { type: 'photo' }, 'type')).toBe(true)
  })

  it('years and months come from the media that exists', () => {
    expect(mediaYears(M)).toEqual(['2026', '2025'])
    expect(mediaMonths(M, '2026')).toEqual(['11', '12'])
    expect(mediaMonths(M)).toEqual(['03', '11', '12'])
  })

  it('stripActive is true only when search, type or activity narrows', () => {
    expect(stripActive({})).toBe(false)
    expect(stripActive({ plot: 'p1' })).toBe(false)
    expect(stripActive({ query: 'x' })).toBe(true)
    expect(stripActive({ type: 'video' })).toBe(true)
  })

  it('checkMediaFile names the kind and refuses what cannot be saved', () => {
    expect(checkMediaFile({ type: 'image/jpeg', size: 10 })).toEqual({ kind: 'photo', error: null })
    expect(checkMediaFile({ type: 'video/mp4', size: 10 })).toEqual({ kind: 'video', error: null })
    expect(checkMediaFile({ type: 'video/mp4', size: MAX_VIDEO_BYTES + 1 }).error).toMatch(/100 MB/)
    expect(checkMediaFile({ type: 'application/pdf', size: 10 }).kind).toBe(null)
    expect(checkMediaFile(null)).toEqual({ kind: null, error: null })
  })
})

import { describe, it, expect } from 'vitest'
import { canStartPull, pullDistance, shouldRefresh, abandonsPull, PTR_THRESHOLD, PTR_MAX } from '../pullToRefresh'

describe('abandonsPull — a real finger jitters as it lands', () => {
  it('a pixel or two upward does NOT cancel the pull (the phone bug)', () => {
    expect(abandonsPull(-1)).toBe(false)
    expect(abandonsPull(-6)).toBe(false)
  })
  it('a clear upward move does — that is a scroll', () => {
    expect(abandonsPull(-25)).toBe(true)
  })
})

const box = (o = {}) => ({ scrollTop: 0, fixed: false, map: false, noPtr: false, ...o })

describe('canStartPull', () => {
  it('starts on a page already at its top', () => {
    expect(canStartPull([box(), box()])).toBe(true)
    expect(canStartPull([])).toBe(true)
  })
  it('never starts while the page is scrolled — that swipe means scroll up', () => {
    expect(canStartPull([box(), box({ scrollTop: 40 })])).toBe(false)
  })
  it('never starts inside a sheet or modal — a reload would lose the form', () => {
    expect(canStartPull([box({ fixed: true }), box()])).toBe(false)
  })
  it('never starts on the map — dragging it down is panning', () => {
    expect(canStartPull([box({ map: true })])).toBe(false)
  })
  it('honours an explicit opt-out', () => {
    expect(canStartPull([box({ noPtr: true })])).toBe(false)
  })
})

describe('pullDistance', () => {
  it('is elastic — half the finger travel', () => {
    expect(pullDistance(100)).toBe(50)
  })
  it('caps the travel', () => {
    expect(pullDistance(1000)).toBe(PTR_MAX)
  })
  it('ignores an upward or mostly-sideways swipe', () => {
    expect(pullDistance(-30)).toBe(0)
    expect(pullDistance(40, 90)).toBe(0)
  })
})

describe('shouldRefresh', () => {
  it('commits only past the threshold', () => {
    expect(shouldRefresh(PTR_THRESHOLD - 1)).toBe(false)
    expect(shouldRefresh(PTR_THRESHOLD)).toBe(true)
  })
  it('a full-length pull clears the threshold', () => {
    expect(shouldRefresh(pullDistance(2 * PTR_THRESHOLD))).toBe(true)
  })
})

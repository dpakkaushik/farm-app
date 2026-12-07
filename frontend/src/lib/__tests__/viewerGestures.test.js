import { describe, it, expect } from 'vitest'
import {
  clampScale, pinchScale, toggleZoom, isDoubleTap, clampPan, swipeIntent, stepIndex, MAX_SCALE, TAP_ZOOM,
} from '../viewerGestures'

describe('viewer gestures', () => {
  it('scale stays between fitted and the maximum', () => {
    expect(clampScale(0.3)).toBe(1)
    expect(clampScale(9)).toBe(MAX_SCALE)
    expect(clampScale('x')).toBe(1)
  })

  it('pinch scales by how far the fingers spread', () => {
    expect(pinchScale(1, 100, 200)).toBe(2)
    expect(pinchScale(2, 100, 50)).toBe(1)
    expect(pinchScale(1.5, 0, 300)).toBe(1.5)
  })

  it('double tap toggles zoom, within the time window only', () => {
    expect(toggleZoom(1)).toBe(TAP_ZOOM)
    expect(toggleZoom(3)).toBe(1)
    expect(isDoubleTap(1000, 1200)).toBe(true)
    expect(isDoubleTap(1000, 1500)).toBe(false)
    expect(isDoubleTap(0, 100)).toBe(false)
  })

  it('a zoomed photo pans only as far as it overflows the frame', () => {
    expect(clampPan({ x: 500, y: -500 }, 2, 300, 400)).toEqual({ x: 150, y: -200 })
    expect(clampPan({ x: 40, y: 40 }, 1, 300, 400)).toEqual({ x: 0, y: 0 })
  })

  it('a sideways drag is a swipe only when not zoomed and mostly horizontal', () => {
    expect(swipeIntent(-90, 10, 1)).toBe('next')
    expect(swipeIntent(90, 10, 1)).toBe('prev')
    expect(swipeIntent(-90, 10, 2)).toBeNull()
    expect(swipeIntent(-30, 0, 1)).toBeNull()
    expect(swipeIntent(-90, 120, 1)).toBeNull()
  })

  it('stepping stops at either end', () => {
    expect(stepIndex(0, 'prev', 3)).toBe(0)
    expect(stepIndex(2, 'next', 3)).toBe(2)
    expect(stepIndex(1, 'next', 3)).toBe(2)
  })
})

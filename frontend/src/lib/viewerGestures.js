// The photo viewer's gestures as plain arithmetic (12th round: "better photo and
// video viewer"): pinch to zoom, double-tap to zoom, drag to pan once zoomed,
// swipe sideways to the next photo when not. The component only feeds it numbers.

export const MIN_SCALE = 1
export const MAX_SCALE = 4
export const TAP_ZOOM  = 2.5
export const SWIPE_PX  = 60     // sideways travel that turns a drag into "next"
export const DOUBLE_TAP_MS = 280

export const clampScale = s => Math.min(MAX_SCALE, Math.max(MIN_SCALE, Number(s) || MIN_SCALE))

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

/** Scale after a pinch: the start scale times how far the fingers spread. */
export function pinchScale(startScale, startDist, dist) {
  if (!(startDist > 0)) return clampScale(startScale)
  return clampScale(startScale * (dist / startDist))
}

/** Double-tap toggles between fitted and TAP_ZOOM. */
export const toggleZoom = scale => (scale > 1.01 ? 1 : TAP_ZOOM)

/** Is this tap the second of a double tap? */
export const isDoubleTap = (lastAt, now) => lastAt > 0 && now - lastAt <= DOUBLE_TAP_MS

/**
 * Keep a zoomed image from being dragged off screen: the image may move only as
 * far as its overflow beyond the frame. At scale 1 it does not move at all.
 */
export function clampPan(pan, scale, frameW, frameH) {
  const maxX = Math.max(0, (frameW * scale - frameW) / 2)
  const maxY = Math.max(0, (frameH * scale - frameH) / 2)
  const c = (v, m) => Math.min(m, Math.max(-m, v))
  return { x: c(pan.x, maxX), y: c(pan.y, maxY) }
}

/** What a finished one-finger drag means: 'next', 'prev', or nothing. */
export function swipeIntent(dx, dy, scale) {
  if (scale > 1.01) return null                       // zoomed: a drag pans
  if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy) * 1.2) return null
  return dx < 0 ? 'next' : 'prev'
}

/** Step through n items without wrapping past either end. */
export const stepIndex = (i, dir, n) =>
  Math.min(n - 1, Math.max(0, i + (dir === 'next' ? 1 : dir === 'prev' ? -1 : 0)))

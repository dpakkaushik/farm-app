import { useEffect, useRef, useState } from 'react'
import { canStartPull, pullDistance, shouldRefresh, abandonsPull } from '../lib/pullToRefresh'

// Wires the pull-to-refresh rules (lib/pullToRefresh.js) to a page root's
// touches. Returns the indicator's travel and whether a refresh is running.
// Listeners are passive: we never block the browser's own scrolling.
//
// The refresh is a full reload on purpose — every screen fetches some of its
// data in its own effects, so a reload is the one refresh that is never stale.
//
// Takes the root ELEMENT (from a callback ref held in state), not a ref object:
// App renders its <main> only after login, and an effect keyed on a ref object
// would never notice it appear.
const reload = () => window.location.reload()

export default function usePullToRefresh(root, onRefresh = reload) {
  const [distance, setDistance]     = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const start = useRef(null)          // { x, y } while a pull is possible
  const dist  = useRef(0)

  useEffect(() => {
    if (!root) return

    // The boxes between the finger and the root, described for canStartPull.
    const chainFrom = (el) => {
      const chain = []
      for (let n = el; n && n !== root; n = n.parentElement) {
        const cs = window.getComputedStyle(n)
        chain.push({
          scrollTop: n.scrollTop || 0,
          fixed: cs.position === 'fixed',
          map: n.classList?.contains('maplibregl-map') || false,
          noPtr: n.hasAttribute?.('data-no-ptr') || false,
        })
      }
      return chain
    }

    const onStart = (e) => {
      if (refreshing || e.touches.length !== 1) { start.current = null; return }
      start.current = canStartPull(chainFrom(e.target))
        ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null
    }
    const onMove = (e) => {
      if (!start.current) return
      const t = e.touches[0]
      const dy = t.clientY - start.current.y
      const d = pullDistance(dy, t.clientX - start.current.x)
      // A clear upward move means the user is scrolling — drop the pull. A
      // pixel or two of landing jitter does not count (abandonsPull).
      if (abandonsPull(dy)) start.current = null
      dist.current = d
      setDistance(d)
    }
    const onEnd = () => {
      if (!start.current) { if (dist.current) { dist.current = 0; setDistance(0) } return }
      start.current = null
      if (shouldRefresh(dist.current)) {
        setRefreshing(true)
        setDistance(56)
        // A beat so the spinner is seen before the page goes.
        setTimeout(() => onRefresh(), 250)
      } else {
        setDistance(0)
      }
      dist.current = 0
    }

    root.addEventListener('touchstart', onStart, { passive: true })
    root.addEventListener('touchmove',  onMove,  { passive: true })
    root.addEventListener('touchend',   onEnd,   { passive: true })
    root.addEventListener('touchcancel', onEnd,  { passive: true })
    return () => {
      root.removeEventListener('touchstart', onStart)
      root.removeEventListener('touchmove',  onMove)
      root.removeEventListener('touchend',   onEnd)
      root.removeEventListener('touchcancel', onEnd)
    }
  }, [root, refreshing, onRefresh])

  return { distance, refreshing }
}

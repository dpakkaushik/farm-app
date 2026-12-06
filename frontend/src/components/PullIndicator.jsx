import { RefreshCw } from 'lucide-react'
import { PTR_THRESHOLD } from '../lib/pullToRefresh'

// The circle that drops in from under the top bar while you pull. Its arrow
// turns as you pull and goes sage once a release would refresh; then it spins.
export default function PullIndicator({ distance, refreshing }) {
  if (!distance && !refreshing) return null
  const ready = refreshing || distance >= PTR_THRESHOLD
  return (
    <div className="pointer-events-none absolute left-1/2 z-30 -translate-x-1/2"
      style={{ top: 0, transform: `translate(-50%, ${distance - 40}px)`,
               transition: distance === 0 || refreshing ? 'transform .2s ease' : 'none' }}>
      <div className="w-9 h-9 rounded-full flex items-center justify-center shadow-lg"
        style={{ background: 'var(--c-nav)', border: '1px solid var(--c-border-md)' }}>
        <RefreshCw size={17} strokeWidth={2.4}
          className={refreshing ? 'ptr-spin' : ''}
          style={{ color: ready ? '#8A9A5B' : 'var(--c-muted)',
                   transform: refreshing ? undefined : `rotate(${distance * 3}deg)`,
                   opacity: Math.min(1, distance / 40) }} />
      </div>
    </div>
  )
}

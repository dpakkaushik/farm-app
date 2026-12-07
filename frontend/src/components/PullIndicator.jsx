import { ArrowDown, RefreshCw } from 'lucide-react'
import { PTR_THRESHOLD } from '../lib/pullToRefresh'

// The circle that drops in from under the top bar while you pull (17th round,
// suggestion 8): a ring fills as you pull, the arrow turns over once a release
// would refresh and the circle goes sage; then it spins. It is a direct child of
// <main>, so the page-root padding rule puts it just under the floating bar.
const R = 16, C = 2 * Math.PI * R

export default function PullIndicator({ distance, refreshing }) {
  if (!distance && !refreshing) return null
  const ready = refreshing || distance >= PTR_THRESHOLD
  const frac = refreshing ? 1 : Math.min(1, distance / PTR_THRESHOLD)
  return (
    <div className="pointer-events-none absolute left-1/2 z-30 -translate-x-1/2"
      style={{ top: 0, transform: `translate(-50%, ${Math.min(distance, PTR_THRESHOLD * 1.3) - 44}px)`,
               transition: distance === 0 || refreshing ? 'transform .2s ease' : 'none' }}>
      <div className="relative w-10 h-10 rounded-full flex items-center justify-center shadow-lg"
        style={{ background: ready ? '#8A9A5B' : 'var(--c-nav)', border: '1px solid var(--c-border-md)',
                 transition: 'background-color .2s ease' }}>
        <svg className={`absolute inset-0 ${refreshing ? 'ptr-spin' : ''}`} viewBox="0 0 40 40" aria-hidden="true">
          <circle cx="20" cy="20" r={R} fill="none" stroke={ready ? 'rgba(255,255,255,0.35)' : 'var(--c-border-md)'} strokeWidth="2.5" />
          <circle cx="20" cy="20" r={R} fill="none" stroke={ready ? '#fff' : '#8A9A5B'} strokeWidth="2.5"
            strokeLinecap="round" strokeDasharray={`${C * (refreshing ? 0.3 : frac)} ${C}`}
            transform="rotate(-90 20 20)" />
        </svg>
        {refreshing
          ? <RefreshCw size={15} strokeWidth={2.6} className="ptr-spin" style={{ color: '#fff' }} />
          : <ArrowDown size={16} strokeWidth={2.6}
              style={{ color: ready ? '#fff' : 'var(--c-muted)', transform: `rotate(${ready ? 180 : 0}deg)`,
                       transition: 'transform .2s ease' }} />}
      </div>
    </div>
  )
}

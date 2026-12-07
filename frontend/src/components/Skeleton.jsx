// Loading placeholders in the layout of what is coming (owner, 7 Dec, 17th
// round — suggestion 2: grey shapes instead of an empty page or a spinner).
// `.skeleton` (index.css) is a theme-aware shimmer; off under reduced motion.

export function SkeletonBlock({ className = '', style }) {
  return <div className={`skeleton rounded-xl ${className}`} style={style} />
}

/** N card-shaped placeholders — the shape of a RegisterCard list. */
export function SkeletonCards({ count = 3, thumb = true }) {
  return (
    <div className="space-y-2.5" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-2xl border p-4 flex items-center gap-3"
          style={{ background: 'var(--c-nav)', borderColor: 'var(--c-border)' }}>
          {thumb && <div className="skeleton w-12 h-12 rounded-xl shrink-0" />}
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3.5 rounded-md" style={{ width: `${60 - i * 8}%` }} />
            <div className="skeleton h-3 rounded-md w-2/5" />
          </div>
          <div className="skeleton w-12 h-6 rounded-md" />
        </div>
      ))}
    </div>
  )
}

/** A page's opening shape: a stat row then cards. */
export function SkeletonPage({ cards = 4 }) {
  return (
    <div className="px-4 pt-4 space-y-3" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-7 w-40 rounded-lg" />
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map(i => <div key={i} className="skeleton h-16 rounded-2xl" />)}
      </div>
      <SkeletonCards count={cards} />
    </div>
  )
}

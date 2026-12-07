import { useId } from 'react'
import { plotThumb, plotLayout } from '../lib/plotThumb'

// The plot cut out of its satellite photo: the field itself in full colour, its
// surroundings dimmed, the boundary drawn in the crop's colour with a dot at each
// corner. Pure SVG over Esri tiles (lib/plotThumb does the maths). A plot with no
// corners yet gets a dashed tile saying so, which is itself the call to draw one.
//
// `large` renders it for the full-screen viewer: four times the pixels (so the
// tiles come from a deeper zoom and stay sharp), corners lettered A–D and each
// side's length in metres at its middle.
export default function PlotThumb({ points, color = '#8A9A5B', size = 76, emptyLabel = 'No map', large = false, onClick }) {
  const res = large ? 512 : 144
  const t = plotThumb(points, { width: res, height: res, pad: large ? 70 : 20 })
  const id = 'pt' + useId().replace(/[^a-zA-Z0-9]/g, '')

  if (!t) {
    return (
      <div className="shrink-0 rounded-xl border border-dashed flex items-center justify-center text-center px-1"
        style={{ width: size, height: size, borderColor: '#BA751766', background: '#BA75170F', color: '#BA7517' }}>
        <span className="text-[11px] font-semibold leading-tight">{emptyLabel}</span>
      </div>
    )
  }

  const tiles = t.tiles.map(tile => (
    <image key={tile.url} href={tile.url} x={tile.x} y={tile.y} width={tile.size} height={tile.size}
      preserveAspectRatio="none" />
  ))
  const layout = large ? plotLayout(points) : null
  const cx = t.points.reduce((s, p) => s + p[0], 0) / t.points.length
  const cy = t.points.reduce((s, p) => s + p[1], 0) / t.points.length
  const out = ([x, y], d) => {          // a point pushed d px away from the centre
    const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1
    return [x + dx / l * d, y + dy / l * d]
  }

  const body = (
    <div className={`shrink-0 overflow-hidden ${large ? 'rounded-2xl' : 'rounded-xl'}`} style={{ width: size, height: size, background: '#1b2016' }}>
      <svg viewBox={`0 0 ${t.width} ${t.height}`} width={size} height={size} aria-hidden="true">
        <defs><clipPath id={id}><path d={t.path} /></clipPath></defs>
        {/* the neighbourhood, dimmed — context, not the subject */}
        <g style={{ filter: 'grayscale(0.85) brightness(0.42)' }}>{tiles}</g>
        {/* the field itself */}
        <g clipPath={`url(#${id})`} style={{ filter: 'saturate(1.25) brightness(1.12)' }}>{tiles}</g>
        <path d={t.path} fill={color} fillOpacity="0.12" stroke={color} strokeWidth={3.5 * (large ? 1.6 : 1)} strokeLinejoin="round" />
        {large && layout && t.points.map((p, i) => {
          const q = t.points[(i + 1) % t.points.length]
          const [mx, my] = out([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], 22)
          return (
            <g key={'s' + i}>
              <rect x={mx - 30} y={my - 12} width="60" height="24" rx="12" fill="rgba(0,0,0,0.72)" />
              <text x={mx} y={my + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill="#fff">{layout.sides[i]} m</text>
            </g>
          )
        })}
        {t.points.map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r={large ? 11 : 4.5} fill="#fff" stroke={color} strokeWidth={large ? 3 : 2} />
            {large && <text x={x} y={y + 5} textAnchor="middle" fontSize="13" fontWeight="800" fill="#111">{'ABCDEFGH'[i]}</text>}
          </g>
        ))}
      </svg>
    </div>
  )
  return onClick
    ? <button type="button" onClick={e => { e.stopPropagation(); onClick() }} aria-label="View the plot's photo" className="shrink-0">{body}</button>
    : body
}

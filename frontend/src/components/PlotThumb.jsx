import { useId } from 'react'
import { plotThumb } from '../lib/plotThumb'

// The plot cut out of its satellite photo: the field itself in full colour, its
// surroundings dimmed, the boundary drawn in the crop's colour with a dot at each
// corner. Pure SVG over Esri tiles (lib/plotThumb does the maths). A plot with no
// corners yet gets a dashed tile saying so, which is itself the call to draw one.
export default function PlotThumb({ points, color = '#8A9A5B', size = 76, emptyLabel = 'No map' }) {
  const t = plotThumb(points, { width: 144, height: 144, pad: 20 })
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

  return (
    <div className="shrink-0 rounded-xl overflow-hidden" style={{ width: size, height: size, background: '#1b2016' }}>
      <svg viewBox={`0 0 ${t.width} ${t.height}`} width={size} height={size} aria-hidden="true">
        <defs><clipPath id={id}><path d={t.path} /></clipPath></defs>
        {/* the neighbourhood, dimmed — context, not the subject */}
        <g style={{ filter: 'grayscale(0.85) brightness(0.42)' }}>{tiles}</g>
        {/* the field itself */}
        <g clipPath={`url(#${id})`} style={{ filter: 'saturate(1.25) brightness(1.12)' }}>{tiles}</g>
        <path d={t.path} fill={color} fillOpacity="0.14" stroke={color} strokeWidth="3.5" strokeLinejoin="round" />
        {t.points.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="4.5" fill="#fff" stroke={color} strokeWidth="2" />
        ))}
      </svg>
    </div>
  )
}

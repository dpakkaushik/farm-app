// A plot's own satellite cutout, for its card in Masters → Plots (owner, 7 Dec:
// "reimagine their cards with proper cutout of the plot with photo on map …
// should show proper layout of the plot").
//
// No map library, no canvas: the card draws an SVG of the few Esri World Imagery
// tiles that cover the plot (the same imagery the Field map shows) and clips them
// to the plot's corners. This module does the arithmetic — Web Mercator, the
// zoom that fits, which tiles, and where the corners land — so it is tested and
// the component only draws.
//
// Also here: the plot's LAYOUT in metres (its sides, length × width, perimeter)
// and the map's scale bar. All three are the same projection maths.

const TILE = 256
const R_EARTH = 6371008.8

export const esriTile = (z, x, y) =>
  `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`

const valid = p => Number.isFinite(p?.lat) && Number.isFinite(p?.lng)
const r1 = n => Math.round(n * 10) / 10

/** Web Mercator world pixels at zoom z (256px tiles). */
export function project(lng, lat, z) {
  const size = TILE * 2 ** z
  const rad = lat * Math.PI / 180
  const x = (lng + 180) / 360 * size
  const y = (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2 * size
  return [x, y]
}

/**
 * The thumbnail for a polygon of { lat, lng } points.
 * Returns null under three points. Otherwise:
 *   { zoom, width, height, tiles: [{ url, x, y, size }], points: [[x, y]], path }
 * with everything in the thumbnail's own pixel space (0,0 top-left).
 */
export function plotThumb(points, { width = 144, height = 144, pad = 16, maxZoom = 19, minZoom = 1 } = {}) {
  const pts = (points || []).filter(valid)
  if (pts.length < 3) return null

  // The deepest zoom at which the whole plot still fits inside the padding.
  let z = maxZoom, xy = []
  for (; z >= minZoom; z--) {
    xy = pts.map(p => project(p.lng, p.lat, z))
    const xs = xy.map(a => a[0]), ys = xy.map(a => a[1])
    if (Math.max(...xs) - Math.min(...xs) <= width - 2 * pad &&
        Math.max(...ys) - Math.min(...ys) <= height - 2 * pad) break
  }
  z = Math.max(z, minZoom)
  xy = pts.map(p => project(p.lng, p.lat, z))

  const xs = xy.map(a => a[0]), ys = xy.map(a => a[1])
  const ox = (Math.min(...xs) + Math.max(...xs)) / 2 - width / 2
  const oy = (Math.min(...ys) + Math.max(...ys)) / 2 - height / 2

  const n = 2 ** z
  const tiles = []
  for (let ty = Math.floor(oy / TILE); ty <= Math.floor((oy + height - 1) / TILE); ty++) {
    if (ty < 0 || ty >= n) continue
    for (let tx = Math.floor(ox / TILE); tx <= Math.floor((ox + width - 1) / TILE); tx++) {
      const wx = ((tx % n) + n) % n   // the antimeridian wraps; a farm never will, but a bad corner might
      tiles.push({ url: esriTile(z, wx, ty), x: r1(tx * TILE - ox), y: r1(ty * TILE - oy), size: TILE })
    }
  }

  const local = xy.map(([x, y]) => [r1(x - ox), r1(y - oy)])
  const path = 'M' + local.map(p => p.join(',')).join('L') + 'Z'
  return { zoom: z, width, height, tiles, points: local, path }
}

/** Great-circle metres between two { lat, lng }. */
export function metresBetween(a, b) {
  const toR = d => d * Math.PI / 180
  const dLat = toR(b.lat - a.lat), dLng = toR(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R_EARTH * Math.asin(Math.sqrt(h))
}

/**
 * The plot's layout: each side in metres (A→B, B→C …), the perimeter, and for a
 * four-cornered plot its length × width — the average of opposite sides, long
 * side first. Null under three points.
 */
export function plotLayout(points) {
  const pts = (points || []).filter(valid)
  if (pts.length < 3) return null
  const sides = pts.map((p, i) => Math.round(metresBetween(p, pts[(i + 1) % pts.length])))
  const perimeter = sides.reduce((s, v) => s + v, 0)
  if (pts.length !== 4) return { sides, perimeter, length: null, width: null }
  const a = Math.round((sides[0] + sides[2]) / 2), b = Math.round((sides[1] + sides[3]) / 2)
  return { sides, perimeter, length: Math.max(a, b), width: Math.min(a, b) }
}

/**
 * MapLibre's scale bar, ours to draw: the longest round distance (1, 2 or 5 ×
 * 10ⁿ metres) that fits in maxPx at this latitude and zoom. MapLibre zooms on
 * 512px tiles, hence its metres-per-pixel constant.
 */
export function scaleBar(lat, zoom, maxPx = 72) {
  if (!Number.isFinite(lat) || !Number.isFinite(zoom)) return null
  const mpp = 78271.51696 * Math.cos(lat * Math.PI / 180) / 2 ** zoom
  const max = mpp * maxPx
  const pow = 10 ** Math.floor(Math.log10(max))
  const nice = [5, 2, 1].map(m => m * pow).find(v => v <= max) || pow
  return { px: Math.round(nice / mpp), metres: nice, label: nice >= 1000 ? `${nice / 1000} km` : `${nice} m` }
}

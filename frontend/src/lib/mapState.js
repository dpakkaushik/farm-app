// The Field map remembers where you left it, per farm (farms.map_state). Saving
// that is debounced a second after you stop moving, and the debounce is where it
// went wrong: the save read the active farm id when the TIMER FIRED, not when
// the position was captured. Move the map on one farm, switch or delete inside
// that second, and the first farm's coordinates were written onto the second
// farm's row.
//
// That is not hypothetical — it happened to the live database on 21 Sep, and
// left Pallia Farm pointing at a Delhi centre 350km from its own plots. The map
// then flew exactly where it had been told to, which reads as "stuck".
//
// So a position belongs to the farm it was captured on, and to no other.

/**
 * May this captured map position be written to the farm that is active now?
 *
 * Fails safe on a missing id: not remembering where the map was is a trivial
 * loss, writing it to the wrong farm is data corruption.
 *
 * @param {{capturedFarmId?: string, activeFarmId?: string}} ids
 * @returns {boolean}
 */
export function canSaveMapState({ capturedFarmId, activeFarmId } = {}) {
  if (!capturedFarmId || !activeFarmId) return false
  return capturedFarmId === activeFarmId
}

// ── The view you left, kept on this device too ──────────────────────────────
// Owner, 7 Dec: "fields should show map in the saved view they select …
// whenever it appears or loads." The farm row alone could not promise that:
// the save waits a second and was CANCELLED if you left Field inside it, a
// non-admin's save is refused by RLS, and the open flew in from elsewhere
// instead of simply being there. So the last view is also kept per farm in
// localStorage, written at once, and the map opens AT it with no flight.

const KEY = farmId => `fieldView:${farmId}`

/** A view worth opening on: a finite [lng, lat] and a zoom. */
export function isUsableView(v) {
  return !!v && Array.isArray(v.center) && v.center.length === 2
    && v.center.every(n => Number.isFinite(Number(n)))
    && Math.abs(Number(v.center[1])) <= 90 && Math.abs(Number(v.center[0])) <= 180
    && Number.isFinite(Number(v.zoom))
}

/** The view to open a farm on: this device's last view, else the farm's saved
 *  one, else null. Bearing and pitch default to flat north-up. */
export function pickView(local, saved) {
  const v = isUsableView(local) ? local : isUsableView(saved) ? saved : null
  if (!v) return null
  return {
    center: [Number(v.center[0]), Number(v.center[1])],
    zoom: Number(v.zoom),
    bearing: Number(v.bearing) || 0,
    pitch: Number(v.pitch) || 0,
  }
}

export function readLocalView(farmId, storage = globalThis.localStorage) {
  if (!farmId || !storage) return null
  try { return JSON.parse(storage.getItem(KEY(farmId)) || 'null') } catch { return null }
}

export function writeLocalView(farmId, view, storage = globalThis.localStorage) {
  if (!farmId || !storage || !isUsableView(view)) return
  try { storage.setItem(KEY(farmId), JSON.stringify(view)) } catch { /* full or blocked */ }
}

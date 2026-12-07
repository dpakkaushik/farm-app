import { describe, it, expect } from 'vitest'
import { canSaveMapState, pickView, isUsableView, readLocalView, writeLocalView } from '../mapState'

// The bug this pins, in the owner's words: "i deleted my newly created farm …
// my field screen is still stuck at newly added farm screen … even when i am
// clicking over pallia farm i cant move to the farm on map."
//
// It was not stuck. The Field map saves its position one second after you stop
// moving it, and that save read the active farm id AT THE MOMENT IT FIRED. Move
// the map on farm B, switch or delete within that second, and B's coordinates
// were written onto farm A's row. Pallia Farm's centre really had been replaced
// with a Delhi one, 350km from its plots, so the map was flying exactly where it
// had been told to.
describe('canSaveMapState', () => {
  it('saves when the farm that was on screen is still the active one', () => {
    expect(canSaveMapState({ capturedFarmId: 'farm-a', activeFarmId: 'farm-a' })).toBe(true)
  })

  // The regression. Without this the save lands on whichever farm won the race.
  it('refuses when the active farm changed while the save was pending', () => {
    expect(canSaveMapState({ capturedFarmId: 'farm-b', activeFarmId: 'farm-a' })).toBe(false)
  })

  // Deleting the active farm is the same race with a different trigger — it was
  // how the live data actually got corrupted.
  it('refuses after the captured farm has been deleted', () => {
    expect(canSaveMapState({ capturedFarmId: 'deleted-farm', activeFarmId: 'pallia' })).toBe(false)
  })

  // Fails safe: a caller that forgot to capture cannot write anywhere. Losing a
  // remembered map position is trivial; writing it to the wrong farm is not.
  it('refuses when either id is missing', () => {
    expect(canSaveMapState({ capturedFarmId: 'farm-a', activeFarmId: null })).toBe(false)
    expect(canSaveMapState({ capturedFarmId: undefined, activeFarmId: 'farm-a' })).toBe(false)
    expect(canSaveMapState({})).toBe(false)
    expect(canSaveMapState()).toBe(false)
  })
})

describe('the view the Field map opens on', () => {
  const memStore = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v } } }
  const saved = { center: [80.48, 28.5], zoom: 16, bearing: 0, pitch: 0 }

  it('prefers this device’s last view over the farm row', () => {
    const local = { center: [80.49, 28.51], zoom: 17.5, bearing: 20, pitch: 10 }
    expect(pickView(local, saved)).toEqual(local)
  })

  it('falls back to the farm row, then to nothing', () => {
    expect(pickView(null, saved)).toEqual(saved)
    expect(pickView(null, null)).toBe(null)
  })

  it('ignores a broken or impossible view rather than flying to it', () => {
    expect(pickView({ center: ['x', 1], zoom: 3 }, saved)).toEqual(saved)
    expect(pickView({ center: [10, 95], zoom: 3 }, null)).toBe(null)
    expect(isUsableView({ center: [10, 20] })).toBe(false)
  })

  it('keeps one view per farm on the device', () => {
    const s = memStore()
    writeLocalView('a', { center: [1, 2], zoom: 15 }, s)
    writeLocalView('b', { center: [3, 4], zoom: 12 }, s)
    expect(readLocalView('a', s).center).toEqual([1, 2])
    expect(readLocalView('b', s).zoom).toBe(12)
    expect(readLocalView(null, s)).toBe(null)
  })
})

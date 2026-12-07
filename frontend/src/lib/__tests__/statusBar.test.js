import { describe, it, expect } from 'vitest'
import { resolveStatusInset, overlayStatusBar, STATUS_BAR_FALLBACK_PX } from '../statusBar'

describe('resolveStatusInset', () => {
  it('leaves env() alone when the WebView reports the height', () => {
    expect(resolveStatusInset({ envPx: 24, injectedPx: 0, overlaid: true })).toBe(null)
  })
  it('takes Capacitor’s injected figure when it is the larger', () => {
    expect(resolveStatusInset({ envPx: 0, injectedPx: 32, overlaid: true })).toBe(32)
  })
  it('falls back to a typical height when both say 0 but the bar overlays', () => {
    expect(resolveStatusInset({ envPx: 0, injectedPx: 0, overlaid: true })).toBe(STATUS_BAR_FALLBACK_PX)
  })
  it('adds nothing when the bar could not be overlaid (it is still its own strip)', () => {
    expect(resolveStatusInset({ envPx: 0, injectedPx: 0, overlaid: false })).toBe(null)
  })
})

describe('overlayStatusBar', () => {
  const base = { setLightIcons: async () => {}, measureEnv: () => 0, measureInjected: () => 0, wait: async () => {} }
  it('does nothing on the web', async () => {
    let sat = null
    await overlayStatusBar({ ...base, isNative: () => false, setOverlay: async () => {}, setSat: v => { sat = v } })
    expect(sat).toBe(null)
  })
  it('sets the fallback in an old WebView', async () => {
    let sat = null
    await overlayStatusBar({ ...base, isNative: () => true, setOverlay: async () => {}, setSat: v => { sat = v } })
    expect(sat).toBe(STATUS_BAR_FALLBACK_PX)
  })
  it('keeps the page clear of a bar it could not overlay', async () => {
    let sat = null
    await overlayStatusBar({ ...base, isNative: () => true, setOverlay: async () => { throw new Error('no plugin') }, setSat: v => { sat = v } })
    expect(sat).toBe(null)
  })
})

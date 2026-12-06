import { describe, it, expect, vi } from 'vitest'
import { hapticTarget, registerHaptics, TAP_MS } from '../haptics'

// A minimal element: `control` is what closest(CONTROL) resolves to (itself,
// an ancestor, or null); `inDisabledFieldset` answers the fieldset check.
const el = ({ attrs = {}, disabled = false, inDisabledFieldset = false } = {}) => {
  const node = {
    disabled,
    getAttribute: (k) => (k in attrs ? attrs[k] : null),
    closest: (sel) => sel === 'fieldset[disabled]' ? (inDisabledFieldset ? {} : null) : node,
  }
  return node
}
const plain = { closest: () => null }   // a <div>/<p> with no control above it

describe('hapticTarget', () => {
  it('returns the control a click landed on', () => {
    const b = el()
    expect(hapticTarget(b)).toBe(b)
  })
  it('ignores a click on plain content', () => {
    expect(hapticTarget(plain)).toBeNull()
    expect(hapticTarget(null)).toBeNull()
  })
  it('stays silent on a disabled control — a dead button must not buzz', () => {
    expect(hapticTarget(el({ disabled: true }))).toBeNull()
    expect(hapticTarget(el({ attrs: { 'aria-disabled': 'true' } }))).toBeNull()
    expect(hapticTarget(el({ inDisabledFieldset: true }))).toBeNull()
  })
  it('honours an explicit opt-out', () => {
    expect(hapticTarget(el({ attrs: { 'data-haptic': 'off' } }))).toBeNull()
  })
})

describe('registerHaptics', () => {
  const wire = (env) => {
    let handler = null
    registerHaptics({ ...env, listen: (fn) => { handler = fn } })
    return (target) => handler?.({ target })
  }

  const settle = () => new Promise(r => setTimeout(r, 0))

  it('uses the native impact inside the app', async () => {
    const impact = vi.fn(); const vibrate = vi.fn()
    const click = wire({ isNative: () => true, impact, vibrate })
    click(el()); await settle()
    expect(impact).toHaveBeenCalledTimes(1)
    expect(vibrate).not.toHaveBeenCalled()
  })
  it('falls back to vibrate when the native plugin is missing from the APK', async () => {
    const vibrate = vi.fn()
    const click = wire({ isNative: () => true,
      impact: () => Promise.reject(new Error('not implemented')), vibrate })
    click(el()); await settle()
    expect(vibrate).toHaveBeenCalledWith(TAP_MS)
  })
  it('buzzes long enough to feel on the web — 8ms was imperceptible', () => {
    const vibrate = vi.fn()
    const click = wire({ isNative: () => false, impact: vi.fn(), vibrate })
    click(el())
    expect(vibrate).toHaveBeenCalledWith(TAP_MS)
    expect(TAP_MS).toBeGreaterThanOrEqual(20)
  })
  it('does nothing for a click that is not on a control', async () => {
    const impact = vi.fn()
    const click = wire({ isNative: () => true, impact })
    click(plain); await settle()
    expect(impact).not.toHaveBeenCalled()
  })
  it('registers no listener where there is no motor at all', () => {
    const listen = vi.fn()
    registerHaptics({ isNative: () => false, impact: vi.fn(), listen })
    expect(listen).not.toHaveBeenCalled()
  })
  it('never lets a motor failure escape into the click', async () => {
    const click = wire({ isNative: () => true, impact: () => { throw new Error('no motor') },
      vibrate: () => { throw new Error('no motor either') } })
    expect(() => click(el())).not.toThrow()
    await settle()
  })
})

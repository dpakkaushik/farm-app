// A light tap under the finger for every control in the app (owner, 7 Dec:
// "add haptics to the entire app for all things and clicks").
//
// ONE listener on the document, not a call in each of ~400 onClick handlers:
// a button written next month gets the tap for free, and no screen can forget.
// It listens on `click` (not pointerdown) so a scroll that starts on a button
// does not buzz — only a press that actually lands does.
//
// What counts as a control is decided here, purely, so it is tested:
//   - button, a[href], [role=button|tab|switch|menuitem|option|checkbox|radio],
//     summary, checkbox/radio inputs, and a <label> (it toggles its input)
//   - NOT text fields — typing into a box should not buzz on every focus
//   - NOT anything disabled or aria-disabled — a dead button that buzzes lies
//
// Native: @capacitor/haptics (a real Taptic-style impact). Web: navigator.vibrate,
// where the browser has it. Both are injected so this runs under vitest's node env.

const CONTROL = [
  'button', 'a[href]', 'summary', 'label',
  'input[type=checkbox]', 'input[type=radio]',
  '[role=button]', '[role=tab]', '[role=switch]', '[role=menuitem]',
  '[role=option]', '[role=checkbox]', '[role=radio]',
  '[data-haptic]',
].join(',')

/** The control a click landed on, or null when it is not one that should buzz.
 *  @param {Element|null} target */
export function hapticTarget(target) {
  const el = target?.closest?.(CONTROL)
  if (!el) return null
  if (el.getAttribute('data-haptic') === 'off') return null
  if (el.disabled || el.getAttribute('aria-disabled') === 'true') return null
  if (el.closest('fieldset[disabled]')) return null
  return el
}

// How long the web/fallback buzz lasts. 8ms (the first cut) was below what most
// phone motors can even spin up to — the owner felt nothing ("haptics not
// working properly, make it stronger", 7 Dec). 30ms is a firm, short tick.
export const TAP_MS = 30

/** @param {{isNative: ()=>boolean, impact: ()=>(Promise<void>|void),
 *           vibrate?: (ms:number)=>void,
 *           listen: (fn:(e:{target:Element})=>void)=>void}} env */
export function registerHaptics(env) {
  const buzz = env.vibrate ? () => env.vibrate(TAP_MS) : null
  // Native first; if the plugin is not compiled into the installed APK (an
  // older build), the call REJECTS — fall back to the plain vibrate instead of
  // going silent.
  const tap = env.isNative()
    ? () => Promise.resolve()
        .then(() => env.impact())
        .catch(() => { try { buzz?.() } catch { /* no motor */ } })
    : buzz
  if (!tap) return
  env.listen((e) => {
    if (!hapticTarget(e.target)) return
    try { tap() } catch { /* a missing motor is never worth an error */ }
  })
}

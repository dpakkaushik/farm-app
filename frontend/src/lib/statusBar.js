// The top bar runs up under the phone's status bar (17th round). For that the
// WebView must be told the status bar's height, and Android WebViews disagree:
//   - newer ones report env(safe-area-inset-top) once the bar overlays the page;
//   - Capacitor 8's SystemBars injects --safe-area-inset-top on Android 15+;
//   - older ones report 0 for both, though the clock and battery now sit over
//     the page.
// So --sat takes the larger of the two reports, and when BOTH say 0 inside the
// app (where the bar certainly overlays), a typical status-bar height. 28px
// over-shoots a 24dp bar by a little, which reads as breathing room; guessing
// low would put the clock on top of the avatar.

export const STATUS_BAR_FALLBACK_PX = 28

/** px to use for --sat, or null to leave the CSS default (env()) alone. */
export function resolveStatusInset({ envPx = 0, injectedPx = 0, overlaid = false, fallback = STATUS_BAR_FALLBACK_PX } = {}) {
  const env = Number(envPx) || 0, inj = Number(injectedPx) || 0
  if (inj > env) return inj
  if (env > 0) return null
  return overlaid ? fallback : null
}

/** Make the status bar overlay the app with light icons, then settle --sat.
 *  All browser/native plumbing is injected so this stays testable. */
export async function overlayStatusBar({ isNative, setOverlay, setLightIcons, measureEnv, measureInjected, setSat, wait }) {
  if (!isNative()) return
  let overlaid = false
  try { await setOverlay(); overlaid = true } catch { /* plugin missing → stays a separate strip */ }
  try { await setLightIcons() } catch { /* cosmetic */ }
  await wait()
  const px = resolveStatusInset({ envPx: measureEnv(), injectedPx: measureInjected(), overlaid })
  if (px != null) setSat(px)
}

import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { App as CapacitorApp } from '@capacitor/app'
import App from './App'
import '@fontsource-variable/plus-jakarta-sans'
import './index.css'
import { registerNativeBack } from './lib/nativeBack'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { registerHaptics } from './lib/haptics'
import { StatusBar, Style } from '@capacitor/status-bar'
import { overlayStatusBar } from './lib/statusBar'

// In the installed Android app the back swipe arrives here, not as a browser
// back — route it into history so backTrap can close overlays. No-op on web.
registerNativeBack({
  isNative:    () => Capacitor.isNativePlatform(),
  addListener: (event, fn) => {
    // Registration is async over the native bridge; if it ever fails the swipe
    // would silently close the app again — make that loud enough to find.
    CapacitorApp.addListener(event, fn)
      .catch((err) => console.error('backButton listener failed to register', err))
  },
  back:        () => window.history.back(),
  minimize:    () => CapacitorApp.minimizeApp(),
})

// A light tap under the finger for every control in the app — one capture
// listener, so no screen can forget it. Native impact in the APK (needs the
// @capacitor/haptics plugin compiled in), navigator.vibrate on the web.
registerHaptics({
  isNative: () => Capacitor.isNativePlatform(),
  // Medium, not Light — Light was too faint to feel (owner, 7 Dec). A rejection
  // (plugin missing from an older APK) is caught in registerHaptics → vibrate.
  impact:   () => Haptics.impact({ style: ImpactStyle.Medium }),
  vibrate:  typeof navigator !== 'undefined' && navigator.vibrate
              ? (ms) => navigator.vibrate(ms) : undefined,
  listen:   (fn) => document.addEventListener('click', fn, true),
})

// The top bar runs up under the status bar (17th round): overlay it, light
// icons on the sage bar, and settle --sat (lib/statusBar.js says why).
const probePx = (value) => {
  const el = document.createElement('div')
  el.style.cssText = `position:fixed;visibility:hidden;height:${value}`
  document.body.appendChild(el)
  const h = el.getBoundingClientRect().height
  el.remove()
  return h
}
overlayStatusBar({
  isNative:        () => Capacitor.isNativePlatform(),
  setOverlay:      () => StatusBar.setOverlaysWebView({ overlay: true }),
  setLightIcons:   () => StatusBar.setStyle({ style: Style.Dark }),
  measureEnv:      () => probePx('env(safe-area-inset-top, 0px)'),
  measureInjected: () => parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--safe-area-inset-top')) || 0,
  setSat:          (px) => document.documentElement.style.setProperty('--sat', `${px}px`),
  wait:            () => new Promise(r => setTimeout(r, 350)),
}).catch(err => console.error('status bar overlay failed', err))

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>
)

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

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>
)

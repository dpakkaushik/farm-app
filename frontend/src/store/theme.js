import { create } from 'zustand'

const saved = localStorage.getItem('theme') || 'dark'
document.documentElement.setAttribute('data-theme', saved)

// Text size (17th round, suggestion 7: "a text-size setting for older eyes").
// The app sizes its type in px, so a root font-size would move nothing; the
// whole page is zoomed instead (`--zoom` on <body>, index.css) and every
// viewport-height length divides by it (App root, BottomSheet) — Chromium
// scales 100dvh by zoom. Three steps; Larger makes a 360px phone ~313px wide.
export const TEXT_SIZES = [
  { key: 'md', label: 'Normal', zoom: 1 },
  { key: 'lg', label: 'Large',  zoom: 1.08 },
  { key: 'xl', label: 'Larger', zoom: 1.15 },
]
const zoomFor = key => (TEXT_SIZES.find(s => s.key === key) || TEXT_SIZES[0]).zoom
const applyText = key => document.documentElement.style.setProperty('--zoom', String(zoomFor(key)))
const savedText = localStorage.getItem('textSize') || 'md'
applyText(savedText)

export const useThemeStore = create((set) => ({
  theme: saved,
  toggle: () => set(s => {
    const next = s.theme === 'dark' ? 'light' : 'dark'
    localStorage.setItem('theme', next)
    document.documentElement.setAttribute('data-theme', next)
    return { theme: next }
  }),
  textSize: savedText,
  setTextSize: (key) => {
    localStorage.setItem('textSize', key)
    applyText(key)
    set({ textSize: key })
  },
}))
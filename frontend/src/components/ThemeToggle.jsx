import { Sun, Moon } from 'lucide-react'
import { useThemeStore } from '../store/theme'

// Light/dark, reimagined as a switch in the top bar (owner, 7 Dec — it used to
// be a row buried in the profile drawer). A white knob slides across a glass
// track: sun on the left for light, moon on the right for dark, and the icon
// inside the knob spins into place as it travels. Drawn in fixed white/glass
// because it sits on the sage bar in BOTH themes — never --c-text here.
export default function ThemeToggle() {
  const { theme, toggle } = useThemeStore()
  const dark = theme === 'dark'
  return (
    <button onClick={toggle} role="switch" aria-checked={dark}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="relative shrink-0 w-[56px] h-[30px] rounded-full transition-colors duration-300"
      style={{
        background: dark ? 'rgba(20,24,12,0.45)' : 'rgba(255,255,255,0.28)',
        border: '1px solid rgba(255,255,255,0.30)',
      }}>
      {/* The two ends of the track, faint, so the switch says what it does */}
      <Sun  size={12} className="absolute left-[8px]  top-1/2 -translate-y-1/2" style={{ color: 'rgba(255,255,255,0.55)' }} />
      <Moon size={12} className="absolute right-[8px] top-1/2 -translate-y-1/2" style={{ color: 'rgba(255,255,255,0.55)' }} />
      {/* The knob */}
      <span className="absolute top-[3px] left-[3px] w-[22px] h-[22px] rounded-full flex items-center justify-center shadow-md theme-knob"
        style={{ background: '#fff', transform: `translateX(${dark ? 26 : 0}px)` }}>
        <span key={theme} className="theme-knob-icon flex">
          {dark
            ? <Moon size={13} strokeWidth={2.4} style={{ color: '#4B5563' }} />
            : <Sun  size={13} strokeWidth={2.4} style={{ color: '#E0A526' }} />}
        </span>
      </span>
    </button>
  )
}

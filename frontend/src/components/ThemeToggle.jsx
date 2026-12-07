import { Sun, Moon } from 'lucide-react'
import { useThemeStore } from '../store/theme'

// Light/dark — a day/night switch in the top bar (owner, 7 Dec; 17th round:
// "dark and light mode toggle bigger and better"). The track is a sky: blue
// with a cloud by day, deep navy with stars by night; the knob is the sun or
// the moon and glides across, its icon spinning into place. Fixed colours —
// it sits on the sage bar in BOTH themes, never --c-text here.
export default function ThemeToggle() {
  const { theme, toggle } = useThemeStore()
  const dark = theme === 'dark'
  return (
    <button onClick={toggle} role="switch" aria-checked={dark}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="relative shrink-0 w-[68px] h-[36px] rounded-full overflow-hidden"
      style={{
        background: dark
          ? 'linear-gradient(135deg, #24305A 0%, #0D1328 100%)'
          : 'linear-gradient(135deg, #8FD3FF 0%, #4BA3E3 100%)',
        border: '1.5px solid rgba(255,255,255,0.55)',
        boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.25), 0 2px 8px rgba(0,0,0,0.18)',
        transition: 'background .4s ease',
      }}>
      {/* Night sky: stars, on the left while the moon sits right */}
      <span className="absolute inset-0 transition-opacity duration-500" style={{ opacity: dark ? 1 : 0 }}>
        {[[10, 9, 2], [20, 20, 1.5], [14, 25, 1], [27, 8, 1.2], [33, 18, 1]].map(([x, y, s], i) => (
          <span key={i} className="absolute rounded-full bg-white"
            style={{ left: x, top: y, width: s * 1.6, height: s * 1.6, opacity: 0.85 }} />
        ))}
      </span>
      {/* Day sky: a cloud, on the right while the sun sits left */}
      <span className="absolute transition-all duration-500"
        style={{ right: 7, top: 12, opacity: dark ? 0 : 1, transform: `translateX(${dark ? 12 : 0}px)` }}>
        <span className="block w-[22px] h-[9px] rounded-full bg-white/90" />
        <span className="absolute -top-[5px] left-[5px] w-[10px] h-[10px] rounded-full bg-white/90" />
      </span>
      {/* The knob — the sun by day, the moon by night */}
      <span className="absolute top-[2.5px] left-[3px] w-[28px] h-[28px] rounded-full flex items-center justify-center theme-knob"
        style={{
          background: dark ? 'radial-gradient(circle at 35% 35%, #F4F6FB, #C9CFDD)' : 'radial-gradient(circle at 35% 35%, #FFE58A, #F5B82E)',
          boxShadow: dark ? '0 0 10px rgba(220,228,255,0.45)' : '0 0 12px rgba(255,205,60,0.75)',
          transform: `translateX(${dark ? 32 : 0}px)`,
        }}>
        <span key={theme} className="theme-knob-icon flex">
          {dark
            ? <Moon size={15} strokeWidth={2.4} style={{ color: '#5B6478' }} fill="#5B647833" />
            : <Sun  size={16} strokeWidth={2.4} style={{ color: '#C77A0A' }} />}
        </span>
      </span>
    </button>
  )
}

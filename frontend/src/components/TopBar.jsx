import ProfileMenu from './ProfileMenu'
import ThemeToggle from './ThemeToggle'
import FarmLogo from './FarmLogo'

// The app's top bar — a floating squircle card, inset from both sides, the Farm
// Manager mark and name in its centre, the profile drawer left, light/dark right
// (owner, 7 Dec, 16th round: "better cut from sides and a bit more bigger …
// logo … name in centre"). Its own component so /uikit?screen=shell can draw
// the real bar over a real page.
//
// NO z-index on it, deliberately: a z-index made the bar a stacking context,
// which trapped the drawer (it lives inside ProfileMenu, in here) BELOW the
// Field map's z-20 chrome — "fields overlapping with left panel". Without one,
// the drawer's own z-61 competes at the root.
export default function TopBar() {
  return (
    <div className="shrink-0 px-2.5 pb-1.5"
      style={{ paddingTop: 'calc(0.5rem + env(safe-area-inset-top, 0px))' }}>
      <div className="top-bar grid items-center px-2.5" style={{ gridTemplateColumns: '1fr auto 1fr' }}>
        <div className="justify-self-start"><ProfileMenu /></div>
        <div className="flex items-center gap-2 min-w-0 pointer-events-none select-none">
          <FarmLogo size={32} variant="light" />
          <span className="font-display text-[17px] font-extrabold tracking-tight text-white whitespace-nowrap">Farm Manager</span>
        </div>
        <div className="justify-self-end"><ThemeToggle /></div>
      </div>
    </div>
  )
}

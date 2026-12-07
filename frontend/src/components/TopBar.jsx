import ProfileMenu from './ProfileMenu'
import ThemeToggle from './ThemeToggle'
import FarmLogo from './FarmLogo'
import { useAuthStore } from '../store/auth'

// The app's top bar (owner, 7 Dec). 17th round: "top bar merged with upper safe
// space for battery icons etc and map displaying under the sides of top bar".
// So it is full width, runs up under the status bar (--sat), and FLOATS over the
// page — absolute, the page scrolling (or the map lying) beneath it, visible
// past its curved lower corners. Avatar left · mark, name and farm centred ·
// day/night switch right.
//
// z-[42]: above the map's chrome (z-30) and the bottom nav (z-40), below every
// page sheet and detail page (z-45+), which cover it. The drawer no longer
// lives in this stacking context — ProfileMenu portals it to <body>.
export default function TopBar() {
  const farmName = useAuthStore(s => s.activeFarm?.farm_name)
  return (
    <header className="top-bar absolute inset-x-0 top-0 z-[42]">
      <div className="h-[68px] grid items-center px-3.5" style={{ gridTemplateColumns: '1fr auto 1fr' }}>
        <div className="justify-self-start"><ProfileMenu /></div>
        <div className="flex items-center gap-2.5 min-w-0 pointer-events-none select-none">
          <FarmLogo size={36} variant="light" className="drop-shadow" />
          <div className="leading-none">
            <p className="font-display text-[18px] font-extrabold tracking-tight text-white whitespace-nowrap">Farm Manager</p>
            {farmName && (
              <p className="text-[11px] font-semibold mt-1 whitespace-nowrap truncate max-w-[150px]"
                style={{ color: 'rgba(255,255,255,0.78)' }}>{farmName}</p>
            )}
          </div>
        </div>
        <div className="justify-self-end"><ThemeToggle /></div>
      </div>
    </header>
  )
}

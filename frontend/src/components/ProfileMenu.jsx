import { useState, useRef, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { X, Database, Settings, Shield, Package, Users, PawPrint, Dog, Bird, Beef, TreePine, Wheat, BarChart3, LogOut, Pencil, Info, LifeBuoy, ClipboardList, ChevronDown, ChevronUp, Sprout, RefreshCw, LandPlot, Activity, UserCog, Handshake, Briefcase } from 'lucide-react'
import { useAuthStore, isAdmin, isManager } from '../store/auth'
import { useAppStore } from '../store'
import ManageFarmsModal from './ManageFarmsModal'
import AboutModal from './AboutModal'
import useBackClose from '../hooks/useBackClose'

const SUPPORT_EMAIL = 'deepakkaushik@pallitrans.com'

// A row with `children` expands in place instead of navigating; each child is a
// page of its own under the parent's path. Livestock has three kinds of animal
// that answer three different questions, so each gets its own page and this is
// the way in — /livestock/pets, /livestock/birds, /livestock/animals.
const NAV_ITEMS = [
  { to: '/resources', label: 'Resources', Icon: Package    },
  { to: '/labour',     label: 'People',    Icon: Users      },
  { to: '/livestock',  label: 'Livestock', Icon: PawPrint, param: 'group', defaultGroup: 'animals', children: [
      { group: 'pets',    label: 'Pets',    Icon: Dog  },
      { group: 'birds',   label: 'Birds',   Icon: Bird },
      { group: 'animals', label: 'Animals', Icon: Beef },
  ] },
  { to: '/trees',      label: 'Trees',     Icon: TreePine   },
  { to: '/harvest',    label: 'Harvest',   Icon: Wheat      },
  { to: '/reports',    label: 'Reports',   Icon: BarChart3  },
]

// Masters opens like Livestock: one page per master under /admin/<slug>
// (owner, 7 Dec). The old /admin?tab=Plots form still lands on the right child.
const MASTERS_ITEM = {
  to: '/admin', label: 'Masters', Icon: Database, param: 'tab', defaultGroup: 'crops', children: [
    { group: 'crops',     label: 'Crops',     Icon: Sprout    },
    { group: 'cycles',    label: 'Cycles',    Icon: RefreshCw },
    { group: 'plots',     label: 'Plots',     Icon: LandPlot  },
    { group: 'inventory', label: 'Inventory', Icon: Package   },
    { group: 'manpower',  label: 'Manpower',  Icon: Users     },
    { group: 'activity',  label: 'Activity',  Icon: Activity  },
    { group: 'users',     label: 'Users',     Icon: UserCog   },
    { group: 'buyers',    label: 'Buyers',    Icon: Handshake },
    { group: 'partners',  label: 'Partners',  Icon: Briefcase },
  ],
}

// Harvest and Reports are read-only views the owner needs — everything else in
// NAV_ITEMS is a manager-only workflow.
const VIEWER_PATHS = new Set(['/harvest', '/reports'])

// One line per row, nothing else (owner, 7 Dec: "reduce text in panel … give
// a refined look"). The subtitles that explained each row are gone — the label
// is the door. The current page wears a soft sage pill instead of a stripe and
// a chevron on every line. Kept narrow (owner, 26 Aug: "so much empty space on
// the right") — do not fill a row's right side with figures; he read that as noise.
function Row({ icon: Icon, label, onClick, active, danger, trailing, indent }) {
  const tint = danger ? '#E24B4A' : active ? '#8A9A5B' : null
  return (
    <button onClick={onClick}
      className="w-[calc(100%-1rem)] mx-2 flex items-center gap-3 h-10 rounded-xl text-left transition-colors active:bg-[var(--c-ghost)]"
      style={{
        paddingLeft: indent ? '2.5rem' : '0.75rem',
        paddingRight: '0.75rem',
        background: active ? '#8A9A5B1A' : 'transparent',
      }}>
      <Icon size={indent ? 15 : 16} strokeWidth={active ? 2.2 : 1.8}
        style={{ color: tint || 'var(--c-muted)' }} />
      <span className={`flex-1 min-w-0 truncate ${indent ? 'text-[13px]' : 'text-[14px]'} ${active ? 'font-semibold' : 'font-medium'}`}
        style={{ color: tint || 'var(--c-text)' }}>{label}</span>
      {trailing}
    </button>
  )
}

function SectionLabel({ children }) {
  return (
    <p className="px-5 pt-4 pb-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--c-faint)' }}>
      {children}
    </p>
  )
}

export default function ProfileMenu() {
  const [open, setOpen] = useState(false)
  const [showManage, setShowManage] = useState(false)
  const [showAbout, setShowAbout] = useState(false)
  const ref = useRef(null)
  const navigate = useNavigate()
  const location = useLocation()

  const { profile, farms, activeFarmId, switchFarm, logout } = useAuthStore()
  // Compute role directly — Zustand getters don't survive set() shallow-merge
  const activeFarmRole = farms.find(f => f.farm_id === activeFarmId)?.role || null
  const admin   = isAdmin(activeFarmRole)
  const manager = isManager(activeFarmRole)

  // Stays mounted behind the avatar, so the drawer's own flag says when it counts
  useBackClose(() => setOpen(false), open)

  useEffect(() => {
    const onMouseDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    const onKeyDown   = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  const go = (path) => { navigate(path); setOpen(false) }
  const initial = (profile?.full_name || profile?.email || '?')[0].toUpperCase()

  // An expandable row starts revealed when you're already on its page, and
  // toggles from there. '' is "explicitly closed", distinct from the null default.
  const [navOpen, setNavOpen] = useState(null)
  const onPath    = to => location.pathname === to || location.pathname.startsWith(to + '/')
  const isNavOpen = to => navOpen === null ? onPath(to) : navOpen === to
  const toggleNav = to => setNavOpen(isNavOpen(to) ? '' : to)

  // The child is a page, so it is current whenever you are on it — whichever of
  // its own tabs you happen to have open. A bare parent path falls back to its
  // query param (?group= / ?tab=), then to its default child — the page it renders.
  const isChildActive = (parent, child) => {
    if (location.pathname === `${parent.to}/${child.group}`) return true
    if (location.pathname !== parent.to) return false
    const q = new URLSearchParams(location.search).get(parent.param)
    return (q ? q.toLowerCase() : parent.defaultGroup) === child.group
  }

  // One renderer for a plain row and an expandable one, so Masters and
  // Livestock open the same way.
  const renderItem = (item) => {
    const { to, label, Icon, children } = item
    if (!children)
      return <Row key={to} icon={Icon} label={label} onClick={() => go(to)} active={location.pathname === to} />
    const expanded = isNavOpen(to)
    const Chevron  = expanded ? ChevronUp : ChevronDown
    return (
      <div key={to}>
        <Row icon={Icon} label={label} onClick={() => toggleNav(to)}
          active={onPath(to)}
          trailing={<Chevron size={14} className="shrink-0" style={{ color: 'var(--c-faint)' }} />} />
        {expanded && children.map(child => (
          <Row key={child.group} indent icon={child.Icon} label={child.label}
            onClick={() => go(`${to}/${child.group}`)}
            active={isChildActive(item, child)} />
        ))}
      </div>
    )
  }

  return (
    <div ref={ref}>
      <button onClick={() => setOpen(o => !o)}
        className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm shrink-0"
        style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }}>
        {initial}
      </button>

      {/* Scrim */}
      <div
        className={`fixed inset-0 z-[60] transition-opacity duration-300 ease-out ${open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
        style={{ background: 'rgba(0,0,0,0.5)' }}
        onClick={() => setOpen(false)}
      />

      {/* Sliding drawer */}
      <div
        className={`fixed top-0 bottom-0 left-0 z-[61] flex flex-col transition-transform duration-300 ease-out ${open ? 'translate-x-0' : '-translate-x-full'}`}
        style={{ width: '72%', maxWidth: '280px', background: 'var(--c-nav)',
                 paddingTop: 'env(safe-area-inset-top, 0px)' }}>

        {/* Header — the avatar and the name, nothing else. Tapping it opens
            the profile; the email and "Edit profile →" lines are gone. */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-4 pt-5 pb-3">
          <button onClick={() => go('/profile')} className="flex items-center gap-3 min-w-0 text-left">
            <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-base shrink-0 overflow-hidden"
              style={{ background: '#8A9A5B', color: '#fff' }}>
              {profile?.avatar_url
                ? <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
                : initial}
            </div>
            <p className="text-[15px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>
              {profile?.full_name || 'You'}
            </p>
          </button>
          <button onClick={() => setOpen(false)} aria-label="Close menu"
            className="w-8 h-8 flex items-center justify-center rounded-full shrink-0"
            style={{ color: 'var(--c-muted)', background: 'var(--c-ghost)' }}>
            <X size={15} />
          </button>
        </div>

        {/* Scrollable middle content */}
        <div className="flex-1 overflow-y-auto pb-2">

          <SectionLabel>Farms</SectionLabel>
          {farms.map(f => {
            const current = f.farm_id === activeFarmId
            return (
              <button key={f.farm_id} onClick={() => { switchFarm(f.farm_id); setOpen(false) }}
                className="w-[calc(100%-1rem)] mx-2 flex items-center gap-3 h-10 px-3 rounded-xl text-left"
                style={{ background: current ? '#8A9A5B1A' : 'transparent' }}>
                <span className="w-2 h-2 rounded-full shrink-0"
                  style={{ background: current ? '#8A9A5B' : 'var(--c-border-md)' }} />
                <span className={`flex-1 min-w-0 truncate text-[14px] ${current ? 'font-semibold' : 'font-medium'}`}
                  style={{ color: current ? '#8A9A5B' : 'var(--c-text)' }}>{f.farm_name}</span>
                {f.total_acres ? <span className="text-[12px] shrink-0" style={{ color: 'var(--c-faint)' }}>{f.total_acres} ac</span> : null}
              </button>
            )
          })}
          <Row icon={Pencil} label="Manage farms"
            onClick={() => { setShowManage(true); setOpen(false) }} />

          <SectionLabel>Go to</SectionLabel>
          {NAV_ITEMS.filter(item => VIEWER_PATHS.has(item.to) || manager).map(renderItem)}

          {admin && (
            <>
              <SectionLabel>Admin</SectionLabel>
              {renderItem(MASTERS_ITEM)}
              <Row icon={Settings} label="Settings"
                onClick={() => go('/settings')} active={location.pathname === '/settings'} />
              {/* Mid-year onboarding for a farm that's already set up — the
                  Field/Dashboard card auto-hides once cycles and stock exist,
                  so this is the way back in (e.g. to enter crop opening costs). */}
              <Row icon={ClipboardList} label="Opening balances"
                onClick={() => { go('/field'); useAppStore.getState().openSetupChecklist() }} />
              {/* The converse of the checklist: a farm that entered history and
                  wants it collapsed into opening balances from a chosen date. */}
              <Row icon={ClipboardList} label="Go-live reset"
                onClick={() => go('/go-live')} active={location.pathname === '/go-live'} />
              {profile?.is_super_admin && (
                <Row icon={Shield} label="Super admin"
                  onClick={() => go('/super-admin')} active={location.pathname === '/super-admin'} />
              )}
            </>
          )}

          {/* Support needs no heading — two plain rows. Light/dark moved to the
              top bar's switch (owner, 7 Dec). */}
          <div className="mx-5 my-3 border-t" style={{ borderColor: 'var(--c-border)' }} />
          <Row icon={Info} label="About" onClick={() => { setShowAbout(true); setOpen(false) }} />
          <Row icon={LifeBuoy} label="Help"
            onClick={() => { window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Farm Manager — help request')}` }} />
        </div>

        {/* Logout — pinned to bottom */}
        <div className="shrink-0 border-t pt-1.5 pb-2" style={{ borderColor: 'var(--c-border)', paddingBottom: 'max(env(safe-area-inset-bottom), 8px)' }}>
          <Row icon={LogOut} label="Log out" onClick={() => { logout(); setOpen(false) }} danger />
        </div>
      </div>

      {showManage && <ManageFarmsModal onClose={() => setShowManage(false)} />}
      {showAbout && <AboutModal onClose={() => setShowAbout(false)} />}
    </div>
  )
}

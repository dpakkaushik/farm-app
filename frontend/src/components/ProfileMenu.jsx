import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  X, Database, Shield, Package, Users, PawPrint, Dog, Bird, Beef, Wheat,
  LogOut, LifeBuoy, ChevronDown, ChevronUp, ChevronRight, ChevronLeft, Sprout, RefreshCw,
  LandPlot, Handshake, Tractor, UsersRound, Check, TreePine, Pencil, Plus,
  HardHat, Boxes, ListChecks, Landmark, Scale, Truck,
} from 'lucide-react'
import { useAuthStore, isAdmin, isManager } from '../store/auth'
import { useAppStore } from '../store'
import FarmSheet from './FarmSheet'
import TeamRoles from './TeamRoles'
import CreateFarmModal from './CreateFarmModal'
import { AboutContent } from './AboutModal'
import SetupChecklist from './SetupChecklist'
import Profile from '../pages/Profile'
import useBackClose from '../hooks/useBackClose'

// ── The profile drawer, reimagined (owner, 7 Dec) ────────────────────────────
// "some options and pages are repeating … remove redirects to different pages
// and handle all from the left panel." Two levels now:
//   ROOT   — who you are, which farm, the WORK pages, FARM SETUP, a footer.
//   PANEL  — Profile, Team & Roles, About & help slide in INSIDE the drawer
//            (like phone Settings), with a back arrow.
// What merged, so nothing is offered twice:
//   Manage farms + farm details + Farm panel → the farm switcher under your
//                                             name (list · pencil · Add farm)
//   Members/invites + Masters→Users          → Team & Roles
//   Opening balances + Go-live reset         → one Opening balances row; its
//                                             sheet carries Go-live reset (the
//                                             wizard stays a page — one-time,
//                                             multi-step)
// /settings and /profile open here (?panel=), /admin/users still renders.

// A row with `children` expands in place instead of navigating; each child is a
// page of its own under the parent's path.
const WORK_ITEMS = [
  { to: '/resources', label: 'Resources', Icon: Package    },
  { to: '/labour',     label: 'People',    Icon: Users      },
  { to: '/livestock',  label: 'Livestock', Icon: PawPrint   },
  { to: '/trees',      label: 'Trees',     Icon: TreePine   },
  { to: '/harvest',    label: 'Harvest',   Icon: Wheat      },
]

// Masters is ALL of farm setup (owner, 7 Dec: "teams and roles, opening balances
// also in masters … divide the sections into right parts"). Since the 12th
// round's correction the tiles sit ON the drawer's root — "just needed option
// visible on the outside of the left panel" — one compact grid, each section in
// its own colour. A `group` tile opens its master PAGE (/admin/<slug>); `panel`
// and `action` tiles open in place.
const MASTER_SECTIONS = [
  { title: 'Land & crops', color: '#8A9A5B', items: [
    { group: 'plots',     label: 'Plots',     Icon: LandPlot  },
    { group: 'crops',     label: 'Crops',     Icon: Sprout    },
    { group: 'cycles',    label: 'Cycles',    Icon: RefreshCw },
  ] },
  { title: 'People', color: '#4169E1', items: [
    { panel: 'team',      label: 'Team & Roles', Icon: UsersRound },
    { group: 'manpower',  label: 'Manpower',  Icon: HardHat   },
  ] },
  { title: 'Stock & work', color: '#BA7517', items: [
    { group: 'inventory', label: 'Inventory', Icon: Boxes      },
    { group: 'activity',  label: 'Activity',  Icon: ListChecks },
  ] },
  { title: 'Money', color: '#2AB5B5', items: [
    { group: 'buyers',    label: 'Buyers',    Icon: Handshake },
    { group: 'vendors',   label: 'Vendors',   Icon: Truck     },
    { group: 'partners',  label: 'Partners',  Icon: Landmark  },
    { action: 'opening',  label: 'Opening Balances', Icon: Scale },
  ] },
]

// Each group under its own small heading (owner, 7 Dec, 16th round: "masters
// listed with sub headings for groups"), tiles four to a row beneath it.
function MasterTiles({ current, onPage, onPanel, onOpening }) {
  return (
    <div className="px-3 space-y-2">
      {MASTER_SECTIONS.map(sec => (
        <div key={sec.title}>
          <p className="flex items-center gap-1.5 px-1 mb-0.5 text-[10.5px] font-bold uppercase tracking-wider"
            style={{ color: sec.color }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: sec.color }} />
            {sec.title}
          </p>
          <div className="grid grid-cols-4 gap-1">
            {sec.items.map(it => {
              const on = it.group && current === it.group
              const act = it.group ? () => onPage(it.group) : it.panel ? () => onPanel(it.panel) : onOpening
              return (
                <button key={it.label} onClick={act}
                  className="rounded-xl px-0.5 pt-1.5 pb-1 flex flex-col items-center gap-1 active:scale-95 transition-transform"
                  style={{ background: on ? `${sec.color}1F` : 'transparent' }}>
                  <span className="w-9 h-9 rounded-xl flex items-center justify-center"
                    style={{ background: `${sec.color}24`, color: sec.color }}>
                    <it.Icon size={18} strokeWidth={2} />
                  </span>
                  <span className="text-[10.5px] font-semibold text-center leading-tight" style={{ color: on ? sec.color : 'var(--c-sub)' }}>
                    {it.label}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
// Harvest is a read-only view the owner needs — everything else in WORK_ITEMS is
// a manager-only workflow. (Reports became the Ledger's Overview tab on 7 Dec;
// Trees was a Resources tab for one round and came back here the same day.)
const VIEWER_PATHS = new Set(['/harvest'])

// Pages that mount their own SetupChecklist (with its setup card). Off these,
// the drawer mounts a sheet-only copy so Opening balances opens in place.
const CHECKLIST_PAGES = new Set(['/field'])

const PANEL_TITLES = { profile: 'Your profile', team: 'Team & Roles', about: 'Help & Support' }
const panelTitle = p => PANEL_TITLES[p]

// One line per row — the label is the door (owner, 7 Dec: "reduce text").
// The current page wears a soft sage pill. A row that opens a panel ends in ›.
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

const Opens = () => <ChevronRight size={14} className="shrink-0" style={{ color: 'var(--c-faint)' }} />

function SectionLabel({ children }) {
  return (
    <p className="px-5 pt-4 pb-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--c-faint)' }}>
      {children}
    </p>
  )
}

export default function ProfileMenu() {
  const [open, setOpen]         = useState(false)
  const [panel, setPanel]       = useState(null)     // null | 'profile' | 'farm' | 'team' | 'about'
  const [farmsOpen, setFarmsOpen] = useState(false)  // the farm switcher under the header
  const [creatingFarm, setCreatingFarm] = useState(false)
  const [editingFarm, setEditingFarm]   = useState(null)   // a farm row, in FarmSheet
  const ref = useRef(null)
  // The drawer renders in a PORTAL on <body> (17th round): the top bar now floats
  // over the page with a z-index of its own, and a drawer left inside it would be
  // trapped in that stacking context — the 16th round's overlap bug again.
  const layerRef = useRef(null)
  const navigate = useNavigate()
  const location = useLocation()

  const { profile, farms, activeFarmId, switchFarm, logout } = useAuthStore()
  // Compute role directly — Zustand getters don't survive set() shallow-merge
  const activeFarmRole = farms.find(f => f.farm_id === activeFarmId)?.role || null
  const admin   = isAdmin(activeFarmRole)
  const manager = isManager(activeFarmRole)
  const activeFarm = farms.find(f => f.farm_id === activeFarmId)

  // Closing always lands back on the root next time — a drawer that reopens
  // inside a panel reads as stuck.
  const close = () => { setOpen(false); setPanel(null); setFarmsOpen(false) }

  // Back: out of a panel first, then out of the drawer. Both stay mounted, so
  // their flags say when each counts; the panel's trap is the newer one, so it
  // is the one a back gesture reaches first.
  useBackClose(close, open)
  useBackClose(() => setPanel(null), open && !!panel)

  // Any route change made from inside the drawer (a master's "New cycle" →
  // Harvest) closes it; the drawer is not a place to watch a page change under.
  const firstPath = useRef(true)
  useEffect(() => {
    if (firstPath.current) { firstPath.current = false; return }
    close()
  }, [location.pathname])

  useEffect(() => {
    const onMouseDown = (e) => {
      if (ref.current?.contains(e.target) || layerRef.current?.contains(e.target)) return
      if (ref.current) close()
    }
    const onKeyDown   = (e) => { if (e.key === 'Escape') close() }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  // ?panel=profile|farm|team|about opens the drawer straight on that panel —
  // how /profile and /settings land now that their pages are gone. The param
  // is dropped at once, so a reload does not reopen it.
  useEffect(() => {
    const q = new URLSearchParams(location.search)
    const want = q.get('panel')
    if (!want) return
    q.delete('panel')
    navigate({ pathname: location.pathname, search: q.toString() ? `?${q}` : '' }, { replace: true })
    // 'farm' has no panel any more — it opens the drawer on the farm list.
    if (want === 'farm') { setOpen(true); setFarmsOpen(true); return }
    if (!panelTitle(want) || (want === 'team' && !admin)) return
    setOpen(true); setPanel(want)
  }, [location.search])
  // replace, not push: the open drawer already holds a history entry (its back
  // trap), so a push left that entry behind the new page and the second back
  // press after it did nothing.
  const go = (path) => { navigate(path, { replace: open }); close() }
  const initial = (profile?.full_name || profile?.email || '?')[0].toUpperCase()

  // An expandable row starts revealed when you're already on its page, and
  // toggles from there. '' is "explicitly closed", distinct from the null default.
  const [navOpen, setNavOpen] = useState(null)
  const onPath    = to => location.pathname === to || location.pathname.startsWith(to + '/')
  const isNavOpen = to => navOpen === null ? onPath(to) : navOpen === to
  const toggleNav = to => setNavOpen(isNavOpen(to) ? '' : to)

  // The child is a page, so it is current whenever you are on it. A bare parent
  // path falls back to its query param (?group= / ?tab=), then its default child.
  const isChildActive = (parent, child) => {
    if (location.pathname === `${parent.to}/${child.group}`) return true
    if (location.pathname !== parent.to) return false
    const q = new URLSearchParams(location.search).get(parent.param)
    return (q ? q.toLowerCase() : parent.defaultGroup) === child.group
  }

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
        {expanded && children.map(child => {
          return (
            <Row key={child.group} indent icon={child.Icon} label={child.label}
              onClick={() => go(`${to}/${child.group}`)}
              active={isChildActive(item, child)} />
          )
        })}
      </div>
    )
  }

  // The checklist sheet opens over whatever page you are on — no trip to /field.
  const openOpening = () => { close(); useAppStore.getState().openSetupChecklist() }

  const wide = !!panel

  return (
    <div ref={ref}>
      <button onClick={() => (open ? close() : setOpen(true))} aria-label="Open menu"
        className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-base shrink-0 overflow-hidden"
        style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', boxShadow: '0 0 0 2px rgba(255,255,255,0.35)' }}>
        {profile?.avatar_url
          ? <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
          : initial}
      </button>

      {createPortal(<div ref={layerRef}>
      {/* Scrim */}
      <div
        className={`fixed inset-0 z-[60] transition-opacity duration-300 ease-out ${open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
        style={{ background: 'rgba(0,0,0,0.5)' }}
        onClick={close}
      />

      {/* Sliding drawer. transform is NONE while open, not translateX(0): any
          transform makes the drawer the containing block for position:fixed
          children, and the panels host full-screen pieces (the avatar cropper,
          the role picker sheet) that must cover the screen, not the drawer.
          It widens when a panel is open — forms need the room. */}
      <div
        className="fixed top-0 bottom-0 left-0 z-[61] flex flex-col overflow-hidden"
        style={{
          width: wide ? '100%' : '76%', maxWidth: wide ? '440px' : '290px',
          background: 'var(--c-nav)',
          paddingTop: 'var(--sat)',
          transform: open ? 'none' : 'translateX(-100%)',
          transition: 'transform .3s ease-out, max-width .25s ease-out, width .25s ease-out',
          boxShadow: open ? '8px 0 32px rgba(0,0,0,0.25)' : 'none',
        }}>

        {panel ? (
          /* ── PANEL ─────────────────────────────────────────────────────── */
          <>
            <div className="shrink-0 flex items-center gap-1 px-2 pt-3 pb-2 border-b" style={{ borderColor: 'var(--c-border)' }}>
              <button onClick={() => setPanel(null)} aria-label="Back"
                className="w-9 h-9 flex items-center justify-center rounded-full" style={{ color: 'var(--c-sub)' }}>
                <ChevronLeft size={20} />
              </button>
              <p className="flex-1 text-[15px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>{panelTitle(panel)}</p>
              <button onClick={close} aria-label="Close menu"
                className="w-8 h-8 flex items-center justify-center rounded-full"
                style={{ color: 'var(--c-muted)', background: 'var(--c-ghost)' }}>
                <X size={15} />
              </button>
            </div>
            <div key={panel} className="flex-1 overflow-y-auto px-4 pt-3 drawer-panel-in"
              style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 24px)' }}>
              {panel === 'profile' && <Profile embedded />}
              {panel === 'team' && <TeamRoles />}
              {panel === 'about' && <AboutContent />}

            </div>
          </>
        ) : (
          /* ── ROOT ──────────────────────────────────────────────────────── */
          <>
            {/* Header — you, and the farm you are in. Tap yourself for your
                profile; tap the farm to switch, right here. */}
            <div className="shrink-0 px-4 pt-5 pb-2">
              <div className="flex items-center justify-between gap-2">
                <button onClick={() => setPanel('profile')} className="flex items-center gap-3 min-w-0 text-left">
                  <div className="w-11 h-11 rounded-full flex items-center justify-center font-bold text-base shrink-0 overflow-hidden"
                    style={{ background: '#8A9A5B', color: '#fff' }}>
                    {profile?.avatar_url
                      ? <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
                      : initial}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>
                      {profile?.full_name || 'You'}
                    </p>
                    <p className="text-[12px]" style={{ color: 'var(--c-faint)' }}>View profile</p>
                  </div>
                </button>
                <button onClick={close} aria-label="Close menu"
                  className="w-8 h-8 flex items-center justify-center rounded-full shrink-0"
                  style={{ color: 'var(--c-muted)', background: 'var(--c-ghost)' }}>
                  <X size={15} />
                </button>
              </div>

              {/* The farm switcher — a pill that opens a short list beneath it */}
              <button onClick={() => setFarmsOpen(o => !o)}
                className="mt-3 w-full flex items-center gap-2 h-10 px-3 rounded-xl border text-left"
                style={{ borderColor: 'var(--c-border-md)', background: 'var(--c-card)' }}>
                <Tractor size={15} style={{ color: '#8A9A5B' }} />
                <span className="flex-1 min-w-0 truncate text-[14px] font-semibold" style={{ color: 'var(--c-text)' }}>
                  {activeFarm?.farm_name || 'Choose a farm'}
                </span>
                {activeFarm?.total_acres ? (
                  <span className="text-[12px] shrink-0" style={{ color: 'var(--c-faint)' }}>{activeFarm.total_acres} ac</span>
                ) : null}
                {farmsOpen
                  ? <ChevronUp size={14} style={{ color: 'var(--c-faint)' }} />
                  : <ChevronDown size={14} style={{ color: 'var(--c-faint)' }} />}
              </button>
              {/* The ONE home for farms (owner, 7 Dec: "merge farm option … with
                  the heading under view profile"): tap a farm to switch, its pencil
                  edits it (and deletes it, at the sheet's foot), Add farm is always
                  here — even with a single farm. */}
              {farmsOpen && (
                <div className="mt-1 rounded-xl border overflow-hidden drawer-panel-in" style={{ borderColor: 'var(--c-border)', background: 'var(--c-card)' }}>
                  {farms.map(f => {
                    const current = f.farm_id === activeFarmId
                    return (
                      <div key={f.farm_id} className="flex items-center"
                        style={{ background: current ? '#8A9A5B14' : 'transparent' }}>
                        <button onClick={() => { if (!current) switchFarm(f.farm_id); close() }}
                          className="flex-1 min-w-0 flex items-center gap-2 h-11 pl-3 text-left">
                          <span className="w-4 shrink-0 flex justify-center">
                            {current ? <Check size={14} style={{ color: '#8A9A5B' }} />
                                     : <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--c-border-md)' }} />}
                          </span>
                          <span className={`flex-1 min-w-0 truncate text-[13px] ${current ? 'font-semibold' : 'font-medium'}`}
                            style={{ color: current ? '#8A9A5B' : 'var(--c-text)' }}>{f.farm_name}</span>
                          {f.total_acres ? <span className="text-[12px] shrink-0" style={{ color: 'var(--c-faint)' }}>{f.total_acres} ac</span> : null}
                        </button>
                        {isAdmin(f.role) ? (
                          <button onClick={() => setEditingFarm(f)} aria-label={`Edit ${f.farm_name}`}
                            className="w-10 h-11 flex items-center justify-center shrink-0" style={{ color: 'var(--c-muted)' }}>
                            <Pencil size={14} />
                          </button>
                        ) : <span className="w-3 shrink-0" />}
                      </div>
                    )
                  })}
                  <button onClick={() => { close(); setCreatingFarm(true) }}
                    className="w-full flex items-center gap-2 h-11 px-3 text-left border-t text-[13px] font-semibold"
                    style={{ borderColor: 'var(--c-border)', color: '#8A9A5B' }}>
                    <span className="w-4 flex justify-center"><Plus size={15} /></span> Add farm
                  </button>
                </div>
              )}
            </div>

            {/* Scrollable middle */}
            <div className="flex-1 overflow-y-auto pb-2">
              <SectionLabel>Work</SectionLabel>
              {WORK_ITEMS.filter(item => VIEWER_PATHS.has(item.to) || manager).map(renderItem)}

              {admin && (
                <>
                  <SectionLabel>Masters</SectionLabel>
                  <MasterTiles
                    current={location.pathname.startsWith('/admin/') ? location.pathname.slice(7)
                      : location.pathname === '/admin' ? (new URLSearchParams(location.search).get('tab') || 'crops').toLowerCase() : null}
                    onPage={g => go(`/admin/${g}`)}
                    onPanel={p => setPanel(p)}
                    onOpening={openOpening} />
                  {profile?.is_super_admin && (
                    <Row icon={Shield} label="Super Admin"
                      onClick={() => go('/super-admin')} active={location.pathname === '/super-admin'} />
                  )}
                </>
              )}
            </div>

            {/* Footer — Help & Support and Log Out, one per line (owner, 7 Dec) */}
            <div className="shrink-0 border-t pt-1.5"
              style={{ borderColor: 'var(--c-border)', paddingBottom: 'max(env(safe-area-inset-bottom), 8px)' }}>
              <Row icon={LifeBuoy} label="Help & Support" onClick={() => setPanel('about')} trailing={<Opens />} />
              <Row icon={LogOut} label="Log Out" danger onClick={() => { logout(); close() }} />
            </div>
          </>
        )}
      </div>

      {/* Outside the drawer: full-screen pieces that must not be clipped by it */}
      {creatingFarm && <CreateFarmModal onClose={() => setCreatingFarm(false)} />}
      {editingFarm && <FarmSheet farm={editingFarm} onClose={() => setEditingFarm(null)} onDeleted={close} />}
      {admin && !CHECKLIST_PAGES.has(location.pathname) && <SetupChecklist sheetOnly />}
      </div>, document.body)}
    </div>
  )
}

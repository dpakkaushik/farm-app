import React, { useEffect, useState } from 'react'
import usePullToRefresh from './hooks/usePullToRefresh'
import PullIndicator from './components/PullIndicator'
import { Routes, Route, Navigate, NavLink, useLocation } from 'react-router-dom'
import { useAppStore } from './store'
import { useAuthStore, isAdmin } from './store/auth'
import { Map, ListChecks, Camera, BookOpen } from 'lucide-react'

import Field         from './pages/Field'
import Today         from './pages/Today'
import Labour        from './pages/Labour'
import Admin         from './pages/Admin'
import Media         from './pages/Media'
import Login         from './pages/Login'
import UiKit         from './pages/UiKit'
import ResourcesPage from './pages/ResourcesPage'
import Harvest       from './pages/Harvest'
import Livestock     from './pages/Livestock'
import Trees         from './pages/Trees'
import LedgerPage    from './pages/LedgerPage'
import FarmOnboarding from './pages/FarmOnboarding'
import GoLive        from './pages/GoLive'
import AcceptInvite  from './pages/AcceptInvite'
import ResetPassword from './pages/ResetPassword'
import SuperAdmin    from './pages/SuperAdmin'
import Profile       from './pages/Profile'
import FarmLogo      from './components/FarmLogo'
import TopBar        from './components/TopBar'
import { SkeletonPage } from './components/Skeleton'

const NAV = [
  { to: '/field', label: 'Fields', Icon: Map        },
  { to: '/today', label: 'Today',  Icon: ListChecks },
  { to: '/ledger',label: 'Ledger', Icon: BookOpen   },
  { to: '/media', label: 'Media',  Icon: Camera     },
]

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--c-bg)' }}>
      <div className="text-center">
        <FarmLogo size={72} className="mx-auto mb-3 animate-pulse" />
        <p className="font-display text-lg font-extrabold" style={{ color: 'var(--c-text)' }}>Farm Manager</p>
      </div>
    </div>
  )
}

// Shown when we could not read the user's farms at all. Deliberately not the
// onboarding wizard: this user may well have farms, and offering to create one
// invites a duplicate farm on top of a transient failure.
function FarmsUnavailable({ message }) {
  return (
    <div className="min-h-screen flex items-center justify-center px-6" style={{ background: 'var(--c-bg)' }}>
      <div className="text-center max-w-sm">
        <div className="text-4xl mb-3">🌾</div>
        <p className="text-sm font-semibold mb-1" style={{ color: 'var(--c-text)' }}>Could not load your farms</p>
        <p className="text-xs mb-4" style={{ color: 'var(--c-faint)' }}>{message}</p>
        <p className="text-xs mb-4" style={{ color: 'var(--c-faint)' }}>
          Your data is safe — this is a connection or setup problem, not missing farms.
        </p>
        <button onClick={() => window.location.reload()}
          className="px-4 py-2 rounded-xl text-sm font-semibold text-white" style={{ background: '#8A9A5B' }}>
          Try again
        </button>
      </div>
    </div>
  )
}

export default function App() {
  const { user, profile, loading, farms, activeFarmId, onboarding, farmsError, init } = useAuthStore()
  // Compute role directly — Zustand getters don't survive set() shallow-merge
  const activeFarmRole = farms.find(f => f.farm_id === activeFarmId)?.role || null
  const { mediaItems } = useAppStore()
  const location = useLocation()
  const firstLoad = useAppStore(s => s.loading && !s.initialized)
  const [mediaUnread, setMediaUnread] = useState(0)
  const [mainEl, setMainEl] = useState(null)   // callback ref — <main> mounts after login
  const ptr = usePullToRefresh(mainEl)

  useEffect(() => { init() }, [])

  useEffect(() => {
    if (user && activeFarmId) useAppStore.getState().loadAll()
  }, [user, activeFarmId])

  useEffect(() => {
    if (!mediaItems.length) return
    const seen = parseInt(localStorage.getItem('mediaSeenCount') || '0')
    setMediaUnread(Math.max(0, mediaItems.length - seen))
  }, [mediaItems])

  useEffect(() => {
    if (location.pathname === '/media') {
      localStorage.setItem('mediaSeenCount', String(mediaItems.length))
      setMediaUnread(0)
    }
  }, [location.pathname])

  // Invite route — must come before auth & onboarding guards
  // New users who click a magic link arrive here with 0 farms — show AcceptInvite, not FarmOnboarding
  // Must be rendered via <Route> so AcceptInvite's useParams() can read :token
  if (location.pathname.startsWith('/invite/')) {
    return (
      <Routes>
        <Route path="/invite/:token" element={<AcceptInvite />} />
      </Routes>
    )
  }

  // Password reset — must come before the auth & profile guards.
  // The recovery link establishes a session, so without this the user would be
  // let straight into the app (or captured by the profile gate) and never get
  // the chance to actually set a new password.
  if (location.pathname.startsWith('/reset-password')) {
    return <ResetPassword />
  }

  if (import.meta.env.DEV && location.pathname.startsWith('/uikit')) return <UiKit />

  if (loading) return <LoadingScreen />
  if (!user || !profile) return <Login />

  // Invited users arrive with only an email — no name, no mobile. Ask once,
  // before they can enter, so their name (not their email) appears on the
  // activity they log. Catches anyone who slipped in without a profile too.
  if (!profile.full_name || !profile.phone) return <Profile mustComplete />

  // The memberships query failed — we do not know what farms this user has, so
  // say so. Falling through would show the create-a-farm wizard to someone who
  // already has farms, which is how a bad deploy once looked like data loss.
  if (farmsError) return <FarmsUnavailable message={farmsError} />

  // New user — no farms yet → onboarding. `onboarding` keeps the wizard on screen
  // after the farm is created (farms.length becomes 1) so it can go on to plots.
  if (farms.length === 0 || onboarding) return <FarmOnboarding />

  const role  = activeFarmRole            // 'admin' | 'manager' | 'view_only'
  const admin = isAdmin(role)

  return (
    <div className="relative flex flex-col" style={{ height: 'calc(100dvh / var(--zoom, 1))', background: 'var(--c-bg)' }}>

      {/* Top bar — the profile drawer on the left, the light/dark switch on
          the right (owner, 7 Dec). Everything else lives in the drawer. */}
      {/* Floating squircle card, logo + name centred — see TopBar for why it
          carries no z-index. */}
      <TopBar />

      {/* Pull down from the top of any page to refresh (lib/pullToRefresh.js
          decides when a drag counts — never on the map, inside a sheet, or on
          a page that is scrolled). */}
      <main ref={setMainEl} className="relative flex-1 overflow-hidden min-h-0">
        <PullIndicator distance={ptr.distance} refreshing={ptr.refreshing} />
        {/* First load: grey shapes in the page's layout, not an empty page that
            then jumps (17th round). The map draws itself, so not on Field. */}
        {firstLoad && location.pathname !== '/field' && (
          <div className="absolute inset-0 z-[5] overflow-hidden" style={{ background: 'var(--c-bg)' }}><SkeletonPage /></div>
        )}
        <Routes>
          <Route path="/"             element={<Navigate to="/field" replace />} />
          <Route path="/field"        element={<Field />} />
          <Route path="/today"        element={<Today />} />
          <Route path="/resources"    element={<ResourcesPage />} />
          <Route path="/labour"       element={<Labour />} />
          <Route path="/harvest"      element={<Harvest />} />
          <Route path="/reports"      element={<Navigate to="/ledger?tab=overview" replace />} />
          {/* One page per species. They share a component because they share the
              data — the money and the vet record are farm-wide — but Pets, Birds
              and Herd are three separate pages in the URL and to the owner. */}
          {/* Bare /livestock still resolves — it falls back to ?group=, then to
              the herd — so links made before the split keep working. */}
          <Route path="/livestock"        element={<Livestock />} />
          <Route path="/livestock/:group" element={<Livestock />} />
          <Route path="/trees"        element={<Trees />} />
          <Route path="/ledger"       element={<LedgerPage />} />
          <Route path="/media"        element={<Media />} />
          {/* Both open their panel in the profile drawer — the pages were copies of it */}
          <Route path="/profile"      element={<Navigate to="/field?panel=profile" replace />} />
          <Route path="/settings"     element={<Navigate to={admin ? '/field?panel=farm' : '/field'} replace />} />
          <Route path="/go-live"      element={admin ? <GoLive /> : <Navigate to="/field" replace />} />
          <Route path="/super-admin"  element={profile?.is_super_admin ? <SuperAdmin /> : <Navigate to="/field" replace />} />
          <Route path="/admin"        element={admin ? <Admin /> : <Navigate to="/field" replace />} />
          <Route path="/admin/:section" element={admin ? <Admin /> : <Navigate to="/field" replace />} />
          {/* Legacy redirects */}
          <Route path="/inventory"    element={<Navigate to="/resources" replace />} />
          <Route path="/assets"       element={<Navigate to="/resources" replace />} />
          <Route path="/expenses"     element={<Navigate to="/today?log=expense" replace />} />
          <Route path="/owner"        element={<Navigate to="/ledger?tab=overview" replace />} />
          <Route path="/dashboard"    element={<Navigate to="/ledger?tab=overview" replace />} />
          <Route path="/diary"        element={<Navigate to="/today" replace />} />
        </Routes>
      </main>

      {/* Bottom nav — same 4 tabs for every role; everything else lives in the
          profile drawer. A floating pill at the owner's ask: icons only, except
          the tab you are on, which names itself inside a filled sage pill. It
          genuinely floats: absolutely positioned over the
          page, so the map runs underneath it instead of stopping at a white
          band. Every page root keeps its tail clear via the main > * rule in
          index.css; page-level bottom sheets and modals sit above it (z-50). */}
      {/* 7 Dec, two rounds: first "make it smaller" (32px pills, 16px icons),
          then "make navbar wider and animate the icons" — so it stays short but
          runs up to 380px, and the tab you pick POPS (scale + a small twist)
          while its label slides in; every icon dips when pressed. Keyframes in
          index.css (nav-pop / nav-label), off under prefers-reduced-motion. */}
      <nav className="absolute inset-x-0 bottom-0 z-40 px-4 pointer-events-none flex justify-center"
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 10px)' }}>
        {/* justify-BETWEEN, not around: around banks half a gap at each end, so
            the active pill floated off the bar's edge whenever the first or last
            tab was the one selected. Between puts every spare pixel between the
            tabs instead, and px-1 matches py-1 so the inset is the same 4px on
            all four sides — the pill reads as nested in the bar, not adrift in
            it. */}
        <div className="pointer-events-auto flex items-center justify-center gap-1 rounded-full p-1.5 shadow-2xl backdrop-blur-md"
          style={{ background: 'rgba(32,37,19,0.92)', border: '1px solid rgba(255,255,255,0.10)',
                   boxShadow: '0 8px 28px rgba(0,0,0,0.4)' }}>
          {NAV.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} aria-label={label} className="min-w-0">
              {({ isActive }) => (
                // The tab you are on NAMES itself, in a filled pill; the others
                // stay icon-only (owner, 27 Aug — he missed the labels, and the
                // bar had to get smaller, so only one label is ever drawn). The
                // label replaces the dot that used to mark the active tab.
                <div className="nav-tab flex items-center gap-2 h-12 rounded-full"
                  style={{ background: isActive ? '#8A9A5B' : 'transparent',
                           boxShadow: isActive ? '0 2px 10px rgba(138,154,91,0.45)' : 'none',
                           padding: isActive ? '0 18px 0 16px' : '0 15px' }}>
                  <span className={`relative flex items-center justify-center ${isActive ? 'nav-pop' : ''}`}>
                    <Icon size={22} strokeWidth={isActive ? 2.3 : 1.8}
                      style={{ color: isActive ? '#fff' : 'rgba(255,255,255,0.55)' }} />
                    {to === '/media' && mediaUnread > 0 && (
                      <span className="absolute -top-1.5 -right-2 min-w-[14px] h-[14px] bg-[#E24B4A] text-white text-[10px] font-bold rounded-full flex items-center justify-center px-0.5">
                        {mediaUnread > 9 ? '9+' : mediaUnread}
                      </span>
                    )}
                  </span>
                  {isActive && (
                    <span className="nav-label text-[14px] font-bold text-white whitespace-nowrap overflow-hidden">{label}</span>
                  )}
                </div>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}

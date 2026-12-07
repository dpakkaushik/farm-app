import { useState, useEffect } from 'react'
import {
  UserPlus, KeyRound, Share2, Copy, X, ShieldCheck, Trash2, Check, Mail, Phone, LogIn,
  UserCog, ClipboardList, Eye, Ban, IndianRupee, PenLine, SlidersHorizontal, Users, Info,
} from 'lucide-react'
import { useAuthStore } from '../store/auth'
import { loadMembershipsAcross } from '../api/teamAccess'
import StatGrid from './StatGrid'
import AddButton from './AddButton'
import QuickFilters from './QuickFilters'
import RegisterCard, { CardChip } from './RegisterCard'
import FormSheet from './FormSheet'
import BottomSheet from './BottomSheet'
import EmptyState from './EmptyState'
import {
  ROLE_ORDER, ROLE_META, PERMISSIONS, sortMembers, rosterCounts, membersInRole, otherLogins, inviteDaysLeft, memberName,
  ACCESS_META, ACCESS_COLUMNS, capabilitiesFor, otherFarmsByUser, noAccessReason,
} from '../lib/teamRoster'

// One icon per access type, and one per permission / capability.
const ACCESS_ICON = { admin: UserCog, manager: ClipboardList, view_only: Eye, invited: Mail, none: Ban }
const PERM_ICON   = { see: Eye, record: ClipboardList, pay: IndianRupee, edit: PenLine, delete: Trash2, setup: SlidersHorizontal, team: Users }
const CAP_ICON    = { see: Eye, add: PenLine, delete: Trash2, team: Users }

/** The access type as a chip: icon + label in its colour. */
function AccessChip({ access }) {
  const m = ACCESS_META[access] || ACCESS_META.none
  const Icon = ACCESS_ICON[access] || Ban
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap"
      style={{ background: `${m.color}1f`, color: m.color }}>
      <Icon size={11} strokeWidth={2.5} />{m.label}
    </span>
  )
}

/** A card's fused strip: what this role can do here — See · Add & Edit · Delete · Team. */
const capStats = role => capabilitiesFor(role).map(c => {
  const Icon = CAP_ICON[c.key]
  const color = c.allowed ? (ACCESS_META[role]?.color || '#8A9A5B') : 'var(--c-faint)'
  return {
    label: c.label,
    color,
    value: <span className="inline-flex items-center justify-center gap-0.5" aria-label={c.allowed ? 'Yes' : 'No'}>
      <Icon size={12} style={{ opacity: c.allowed ? 1 : 0.45 }} />
      {c.allowed ? <Check size={12} strokeWidth={3} /> : <X size={12} strokeWidth={2.5} style={{ opacity: 0.6 }} />}
    </span>,
  }
})

// Team & Roles (owner, 7 Dec: "reimagine team & access … proper totals … better
// cards, rename it to Team & Roles"). One panel in the profile drawer:
//
//   totals · Invite someone · role chips · member cards · pending invites ·
//   logins that are not on this farm
//
// It replaced FarmSettings' TeamSection and the Logins list (Admin's
// UsersMaster) that sat beneath it — two lists of the same people, in two card
// styles. Every sheet is z 70 so it covers the drawer it opens from.

const Z = 70
const linkFor = token => `${window.location.origin}/invite/${token}`

function Avatar({ name, color = '#8A9A5B' }) {
  return (
    <div className="w-11 h-11 rounded-xl flex items-center justify-center text-[16px] font-bold shrink-0"
      style={{ background: `${color}22`, color }}>
      {(name || '?')[0].toUpperCase()}
    </div>
  )
}

function Section({ children, count }) {
  return (
    <p className="pt-3 pb-0.5 text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--c-faint)' }}>
      {children}
      {count != null && <span className="px-1.5 rounded-full text-[10px]" style={{ background: 'var(--c-ghost)' }}>{count}</span>}
    </p>
  )
}

function RolePicker({ value, onPick }) {
  return (
    <div className="space-y-1.5">
      {ROLE_ORDER.map(r => {
        const m = ROLE_META[r], on = value === r, Icon = ACCESS_ICON[r]
        return (
          <button key={r} type="button" onClick={() => onPick(r)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left"
            style={{ borderColor: on ? `${m.color}99` : 'var(--c-border)', background: on ? `${m.color}14` : 'var(--c-card)' }}>
            <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${m.color}22`, color: m.color }}>
              <Icon size={16} />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-[13px] font-semibold" style={{ color: 'var(--c-text)' }}>{m.label}</span>
              <span className="block text-[12px]" style={{ color: 'var(--c-muted)' }}>{m.desc}</span>
            </span>
            {on && <Check size={15} style={{ color: m.color }} />}
          </button>
        )
      })}
    </div>
  )
}

// Who can do what — one row per permission, one column per access type: the
// three roles (lib/teamRoster PERMISSIONS, which mirrors the database's RLS)
// and No Access, which can do nothing. The role you are filtering on is lit.
const TABLE_COLS = 'grid-cols-[minmax(0,1fr)_repeat(4,44px)]'
function AccessTable({ focus }) {
  const lit = a => focus === 'all' || focus === a
  return (
    <div className="rounded-2xl border overflow-hidden" style={{ borderColor: 'var(--c-border)', background: 'var(--c-card)' }}>
      <div className={`grid ${TABLE_COLS} items-end px-3 pt-3 pb-2 gap-0.5`}>
        <p className="text-[13px] font-bold flex items-center gap-1.5 self-center" style={{ color: 'var(--c-text)' }}>
          <ShieldCheck size={15} style={{ color: '#8A9A5B' }} /> Who Can Do What
        </p>
        {ACCESS_COLUMNS.map(a => {
          const m = ACCESS_META[a], Icon = ACCESS_ICON[a]
          return (
            <div key={a} className="flex flex-col items-center gap-0.5" style={{ opacity: lit(a) || a === 'none' ? 1 : 0.4 }}>
              <span className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: `${m.color}22`, color: m.color }}>
                <Icon size={13} />
              </span>
              <p className="text-[9.5px] font-bold text-center leading-tight" style={{ color: m.color }}>{m.label}</p>
            </div>
          )
        })}
      </div>
      {PERMISSIONS.map(p => {
        const PIcon = PERM_ICON[p.key]
        return (
          <div key={p.key} className={`grid ${TABLE_COLS} items-center px-3 py-1.5 gap-0.5 border-t`} style={{ borderColor: 'var(--c-border)' }}>
            <p className="text-[12px] leading-tight flex items-center gap-1.5 min-w-0" style={{ color: 'var(--c-sub)' }} title={p.label}>
              <PIcon size={13} className="shrink-0" style={{ color: 'var(--c-muted)' }} />
              <span className="truncate">{p.short}</span>
            </p>
            {ACCESS_COLUMNS.map(a => {
              const yes = p.roles.includes(a), color = ACCESS_META[a].color
              return (
                <span key={a} className="flex justify-center" style={{ opacity: lit(a) || a === 'none' ? 1 : 0.35 }}>
                  {yes
                    ? <span className="w-5 h-5 rounded-full flex items-center justify-center" style={{ background: `${color}26` }}>
                        <Check size={12} strokeWidth={3} style={{ color }} /></span>
                    : <X size={13} strokeWidth={2.5} style={{ color: 'var(--c-faint)', opacity: 0.7 }} />}
                </span>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const joined = ts => { const d = ts ? new Date(ts) : null; return d && !isNaN(d) ? `${d.getDate()} ${MON[d.getMonth()]} ${String(d.getFullYear()).slice(2)}` : null }

function share(farmName, role, link) {
  const msg = `You've been invited to ${farmName || 'the farm'} as ${ROLE_META[role]?.label || role}.\n\n${link}`
  if (navigator.share) navigator.share({ title: 'Farm invitation', text: msg }).catch(() => {})
  else window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank')
}

export default function TeamRoles() {
  const {
    user, activeFarm, activeFarmId, farms,
    loadMembers, removeMember, updateMemberRole, addMember,
    loadInvitations, createInvitation, revokeInvitation,
    users, loadUsers, createUser,
  } = useAuthStore()
  // The store may provide its own loader (the /uikit harness stubs one).
  const loadAcross = useAuthStore(s => s.loadMembershipsAcross) || loadMembershipsAcross

  const [members, setMembers] = useState([])
  const [invites, setInvites] = useState([])
  const [across, setAcross]   = useState([])     // memberships on all my farms — to name a No Access login's farm
  const [loaded, setLoaded]   = useState(false)
  const [role, setRole]       = useState('all')
  const [error, setError]     = useState('')
  const [copied, setCopied]   = useState(null)
  const [sheet, setSheet]     = useState(null)  // {type:'invite'|'login'|'role'|'remove'|'add', member?|login?}

  useEffect(() => {
    if (!activeFarmId) return
    loadMembers().then(ms => { setMembers(ms); setLoaded(true) })
    loadInvitations().then(setInvites)
    loadUsers()
  }, [activeFarmId])

  const farmIds = (farms || []).map(f => f.farm_id).join(',')
  useEffect(() => {
    if (!farmIds) return
    Promise.resolve(loadAcross(farmIds.split(','))).then(r => setAcross(r || [])).catch(() => setAcross([]))
  }, [farmIds])

  const run = async (fn) => { setError(''); try { await fn() } catch (e) { setError(e.message || String(e)) } }
  const copy = (id, link) => { navigator.clipboard?.writeText(link); setCopied(id); setTimeout(() => setCopied(null), 1800) }

  const counts = rosterCounts(members, invites)
  const sorted = sortMembers(members, user?.id)
  const shown  = membersInRole(sorted, role)
  const others = otherLogins(users || [], members)
  const elsewhere = otherFarmsByUser(across, farms || [], activeFarmId)
  const roleDefs = ROLE_ORDER.map(r => ({ key: r, label: ROLE_META[r].label, color: ROLE_META[r].color, Icon: ACCESS_ICON[r], test: m => m.role === r }))

  return (
    <div className="space-y-3 pb-4">
      <StatGrid items={[
        { label: 'People',    value: counts.people,    color: '#8A9A5B',
          sub: counts.pending ? `${counts.pending} invited` : null },
        { label: 'Admins',    value: counts.admin,     color: ROLE_META.admin.color },
        { label: 'Managers',  value: counts.manager,   color: ROLE_META.manager.color },
        { label: 'View Only', value: counts.view_only, color: ROLE_META.view_only.color },
      ]} />

      <AddButton onClick={() => setSheet({ type: 'invite' })} icon={UserPlus}>Invite Someone</AddButton>
      <button onClick={() => setSheet({ type: 'login' })}
        className="w-full flex items-center justify-center gap-1.5 h-9 rounded-xl text-[13px] font-semibold"
        style={{ color: 'var(--c-sub)', background: 'var(--c-ghost)' }}>
        <KeyRound size={14} /> Create Login With Password
      </button>

      {error && (
        <div className="rounded-xl px-3 py-2 text-[13px]"
          style={{ background: 'rgba(226,75,74,0.1)', border: '1px solid rgba(226,75,74,0.35)', color: '#E24B4A' }}>{error}</div>
      )}

      <Section count={members.length}>Members</Section>
      <QuickFilters items={sorted} defs={roleDefs} value={role} onChange={setRole} />
      <AccessTable focus={role} />

      {loaded && shown.length === 0 && (
        <EmptyState compact icon={Users} title="No one here yet"
          action={{ label: 'Invite Someone', onClick: () => setSheet({ type: 'invite' }) }} />
      )}

      {shown.map(m => {
        const p = m.user_profiles || {}
        const isMe = m.user_id === user?.id
        const meta = ROLE_META[m.role] || ROLE_META.view_only
        return (
          <RegisterCard key={m.user_id}
            thumb={<Avatar name={memberName(m)} color={meta.color} />}
            title={`${p.full_name || p.email || 'Unnamed'}${isMe ? ' (you)' : ''}`}
            subline={[p.full_name ? p.email : null, joined(m.joined_at) && `Joined ${joined(m.joined_at)}`].filter(Boolean).join(' · ') || null}
            chips={<>
              <AccessChip access={ROLE_META[m.role] ? m.role : 'view_only'} />
              {p.is_active === false && <CardChip color="#E24B4A">Login Off</CardChip>}
            </>}
            stats={capStats(m.role)}
            actions={isMe ? undefined : [
              { label: 'Change Role', icon: <ShieldCheck size={12} />, grow: true, onClick: () => setSheet({ type: 'role', member: m }) },
              { label: 'Remove', icon: <Trash2 size={12} />, tone: 'danger', onClick: () => setSheet({ type: 'remove', member: m }) },
            ]} />
        )
      })}

      {invites.length > 0 && (
        <>
          <Section count={invites.length}>Invited, not joined</Section>
          {invites.map(inv => {
            const meta = ROLE_META[inv.role] || ROLE_META.view_only
            const days = inviteDaysLeft(inv.expires_at)
            return (
              <RegisterCard key={inv.id}
                thumb={<div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'var(--c-ghost)' }}>
                  {inv.email ? <Mail size={18} style={{ color: 'var(--c-muted)' }} /> : <Phone size={18} style={{ color: 'var(--c-muted)' }} />}
                </div>}
                title={inv.email || inv.invitee_phone || 'Open invite'}
                subline={days != null ? `Link valid ${days} more ${days === 1 ? 'day' : 'days'}` : null}
                chips={<>
                  <AccessChip access="invited" />
                  <CardChip color={meta.color}>As {meta.label}</CardChip>
                </>}
                stats={capStats(inv.role)}
                actions={[
                  inv.token && { label: 'Share', icon: <Share2 size={12} />, tone: 'primary', grow: true,
                    onClick: () => share(activeFarm?.farm_name, inv.role, linkFor(inv.token)) },
                  inv.token && { label: copied === inv.id ? 'Copied' : 'Copy Link', icon: <Copy size={12} />,
                    onClick: () => copy(inv.id, linkFor(inv.token)) },
                  { label: 'Revoke', icon: <X size={12} />, tone: 'danger',
                    onClick: () => run(async () => { await revokeInvitation(inv.id); setInvites(is => is.filter(i => i.id !== inv.id)) }) },
                ].filter(Boolean)} />
            )
          })}
        </>
      )}

      {others.length > 0 && (
        <>
          {/* Why these people are here, and it is the database's rule, not a
              guess: a profile is readable only by someone who shares an active
              farm with it (RLS profiles_select → shares_farm_with). So each of
              them IS on another of your farms, with no farm_memberships row on
              THIS one — and every table here is gated by is_farm_member, so they
              see nothing on it. Add To Farm writes that row. (Deactivate/
              Reactivate sat here until 7 Dec and could never work: RLS lets a
              user change only their own profile.) */}
          <Section count={others.length}>No Access To This Farm</Section>
          <p className="flex items-start gap-1.5 text-[12px] leading-snug -mt-1" style={{ color: 'var(--c-muted)' }}>
            <Info size={13} className="shrink-0 mt-px" />
            On another of your farms, with no role on this one — they see nothing here.
          </p>
          {others.map(u => {
            const active = u.is_active !== false
            const farmsElse = elsewhere[u.id] || []
            return (
              <RegisterCard key={u.id} dimmed={!active}
                thumb={<Avatar name={u.full_name || u.email} color={ACCESS_META.none.color} />}
                title={u.full_name || u.email}
                subline={u.full_name ? u.email : null}
                chips={<>
                  <AccessChip access="none" />
                  {!active && <CardChip color="#E24B4A">Login Off</CardChip>}
                  <span className="basis-full text-[11.5px] leading-snug" style={{ color: 'var(--c-muted)' }}>
                    {noAccessReason(u, farmsElse)}
                  </span>
                </>}
                actions={u.id === user?.id || !active ? undefined : [
                  { label: 'Add To Farm', icon: <LogIn size={12} />, tone: 'primary', grow: true, onClick: () => setSheet({ type: 'add', login: u }) },
                ]} />
            )
          })}
        </>
      )}

      {sheet?.type === 'invite' && (
        <InviteSheet farmName={activeFarm?.farm_name} onClose={() => setSheet(null)}
          create={async (payload) => { const inv = await createInvitation(payload); setInvites(is => [inv, ...is]); return inv }} />
      )}
      {sheet?.type === 'login' && <LoginSheet createUser={createUser} onClose={() => setSheet(null)} />}
      {sheet?.type === 'role' && (
        <BottomSheet z={Z} title="Change Role" subtitle={memberName(sheet.member)} onClose={() => setSheet(null)}>
          <div className="px-4 pt-3 pb-5">
            <RolePicker value={sheet.member.role} onPick={r => {
              const id = sheet.member.user_id
              setSheet(null)
              run(async () => { await updateMemberRole(id, r); setMembers(ms => ms.map(x => x.user_id === id ? { ...x, role: r } : x)) })
            }} />
          </div>
        </BottomSheet>
      )}
      {sheet?.type === 'add' && (
        <BottomSheet z={Z} title="Add To This Farm" subtitle={sheet.login.full_name || sheet.login.email} onClose={() => setSheet(null)}>
          <div className="px-4 pt-3 pb-5">
            <RolePicker value={null} onPick={r => {
              const u = sheet.login
              setSheet(null)
              run(async () => { await addMember(u.id, r); setMembers(await loadMembers()) })
            }} />
          </div>
        </BottomSheet>
      )}
      {sheet?.type === 'remove' && (
        <BottomSheet z={Z} title="Remove from farm?" subtitle={memberName(sheet.member)} onClose={() => setSheet(null)}>
          <div className="px-4 pt-3 pb-5 space-y-3">
            <p className="text-[13px]" style={{ color: 'var(--c-muted)' }}>They lose access to this farm. Their login stays.</p>
            <div className="flex gap-2">
              <button className="flex-1 btn-primary" style={{ background: '#E24B4A' }} onClick={() => {
                const id = sheet.member.user_id
                setSheet(null)
                run(async () => { await removeMember(id); setMembers(ms => ms.filter(x => x.user_id !== id)) })
              }}>Remove</button>
              <button className="btn-secondary" onClick={() => setSheet(null)}>Cancel</button>
            </div>
          </div>
        </BottomSheet>
      )}
    </div>
  )
}

function InviteSheet({ farmName, create, onClose }) {
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [role, setRole]   = useState('manager')
  const [busy, setBusy]   = useState(false)
  const [error, setError] = useState('')
  const [made, setMade]   = useState(null)
  const [copied, setCopied] = useState(false)

  const go = async () => {
    if (!email.trim() && !phone.trim()) return setError('Enter an email or a mobile number')
    setBusy(true); setError('')
    try { setMade(await create({ role, email: email.trim(), phone: phone.trim() })) }
    catch (e) { setError(e.message || 'Could not create the invite') }
    setBusy(false)
  }

  if (made) {
    const link = linkFor(made.token)
    return (
      <FormSheet z={Z} title="Invite ready" subtitle={made.email || made.invitee_phone} onClose={onClose} dismissOnBackdrop>
        <div className="rounded-xl px-3 py-2.5 text-[12px] break-all" style={{ background: 'var(--c-ghost)', color: 'var(--c-muted)' }}>{link}</div>
        <p className="text-[12px]" style={{ color: 'var(--c-faint)' }}>Valid 7 days · only this email or mobile can accept</p>
        <div className="flex gap-2">
          <button className="flex-1 btn-primary" style={{ background: '#25D366' }}
            onClick={() => share(farmName, role, link)}>Share</button>
          <button className="btn-secondary" onClick={() => { navigator.clipboard?.writeText(link); setCopied(true) }}>
            {copied ? 'Copied' : 'Copy Link'}
          </button>
        </div>
      </FormSheet>
    )
  }

  return (
    <FormSheet z={Z} title="Invite Someone" onClose={() => { if (!busy) onClose() }}>
      {error && <p className="text-[13px]" style={{ color: '#E24B4A' }}>{error}</p>}
      <div>
        <label className="form-label">Email</label>
        <input className="finput" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" />
      </div>
      <div>
        <label className="form-label">or mobile</label>
        <input className="finput" type="tel" inputMode="numeric" value={phone} onChange={e => setPhone(e.target.value)} placeholder="10-digit number" />
      </div>
      <div>
        <label className="form-label">Role</label>
        <RolePicker value={role} onPick={setRole} />
      </div>
      <button className="w-full btn-primary" disabled={busy} onClick={go}>{busy ? 'Creating…' : 'Get Invite Link'}</button>
    </FormSheet>
  )
}

function LoginSheet({ createUser, onClose }) {
  const [f, setF] = useState({ full_name: '', phone: '', email: '', password: '', role: 'manager' })
  const [busy, setBusy]   = useState(false)
  const [error, setError] = useState('')
  const u = (k, v) => setF(p => ({ ...p, [k]: v }))

  const save = async () => {
    if (!f.email || !f.password || !f.full_name) return setError('Name, email and password are required')
    if (f.password.length < 6) return setError('Password needs at least 6 characters')
    setBusy(true); setError('')
    try { await createUser(f); onClose() }
    catch (e) { setError(e.message || 'Could not create the login'); setBusy(false) }
  }

  return (
    <FormSheet z={Z} title="Create Login" onClose={() => { if (!busy) onClose() }}>
      {error && <p className="text-[13px]" style={{ color: '#E24B4A' }}>{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <div><label className="form-label">Name</label>
          <input className="finput" value={f.full_name} onChange={e => u('full_name', e.target.value)} /></div>
        <div><label className="form-label">Mobile</label>
          <input className="finput" type="tel" value={f.phone} onChange={e => u('phone', e.target.value)} /></div>
      </div>
      <div><label className="form-label">Email</label>
        <input className="finput" type="email" value={f.email} onChange={e => u('email', e.target.value)} /></div>
      <div><label className="form-label">Password</label>
        <input className="finput" type="password" value={f.password} placeholder="6+ characters" onChange={e => u('password', e.target.value)} /></div>
      <div><label className="form-label">Role</label><RolePicker value={f.role} onPick={r => u('role', r)} /></div>
      <div className="flex gap-2">
        <button className="flex-1 btn-primary" disabled={busy} onClick={save}>{busy ? 'Creating…' : 'Create Login'}</button>
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
      </div>
    </FormSheet>
  )
}

import { useState, useEffect } from 'react'
import { UserPlus, KeyRound, Share2, Copy, X, ShieldCheck, Trash2, Check, Mail, Phone, Minus, LogIn } from 'lucide-react'
import { useAuthStore } from '../store/auth'
import StatGrid from './StatGrid'
import AddButton from './AddButton'
import QuickFilters from './QuickFilters'
import RegisterCard, { CardChip } from './RegisterCard'
import FormSheet from './FormSheet'
import BottomSheet from './BottomSheet'
import {
  ROLE_ORDER, ROLE_META, PERMISSIONS, sortMembers, rosterCounts, membersInRole, otherLogins, inviteDaysLeft, memberName,
} from '../lib/teamRoster'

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
        const m = ROLE_META[r], on = value === r
        return (
          <button key={r} type="button" onClick={() => onPick(r)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left"
            style={{ borderColor: on ? `${m.color}99` : 'var(--c-border)', background: on ? `${m.color}14` : 'var(--c-card)' }}>
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: m.color }} />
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

// Who can do what — one row per permission, one column per role (lib/teamRoster
// PERMISSIONS, which mirrors the database's RLS). The role you are filtering
// on is highlighted.
function AccessTable({ focus }) {
  return (
    <div className="rounded-2xl border overflow-hidden" style={{ borderColor: 'var(--c-border)', background: 'var(--c-card)' }}>
      <div className="grid grid-cols-[1fr_repeat(3,52px)] items-end px-3 pt-3 pb-2 gap-1">
        <p className="text-[13px] font-bold flex items-center gap-1.5" style={{ color: 'var(--c-text)' }}>
          <ShieldCheck size={15} style={{ color: '#8A9A5B' }} /> Access
        </p>
        {ROLE_ORDER.map(r => (
          <p key={r} className="text-[10.5px] font-bold text-center leading-tight"
            style={{ color: focus === 'all' || focus === r ? ROLE_META[r].color : 'var(--c-faint)' }}>{ROLE_META[r].label}</p>
        ))}
      </div>
      {PERMISSIONS.map(p => (
        <div key={p.key} className="grid grid-cols-[1fr_repeat(3,52px)] items-center px-3 py-2 gap-1 border-t" style={{ borderColor: 'var(--c-border)' }}>
          <p className="text-[12.5px] leading-snug" style={{ color: 'var(--c-sub)' }}>{p.label}</p>
          {ROLE_ORDER.map(r => {
            const yes = p.roles.includes(r), dim = focus !== 'all' && focus !== r
            return (
              <span key={r} className="flex justify-center" style={{ opacity: dim ? 0.35 : 1 }}>
                {yes
                  ? <span className="w-5 h-5 rounded-full flex items-center justify-center" style={{ background: `${ROLE_META[r].color}26` }}>
                      <Check size={12} strokeWidth={3} style={{ color: ROLE_META[r].color }} /></span>
                  : <Minus size={14} style={{ color: 'var(--c-faint)' }} />}
              </span>
            )
          })}
        </div>
      ))}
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
    user, activeFarm, activeFarmId,
    loadMembers, removeMember, updateMemberRole, addMember,
    loadInvitations, createInvitation, revokeInvitation,
    users, loadUsers, createUser,
  } = useAuthStore()

  const [members, setMembers] = useState([])
  const [invites, setInvites] = useState([])
  const [role, setRole]       = useState('all')
  const [error, setError]     = useState('')
  const [copied, setCopied]   = useState(null)
  const [sheet, setSheet]     = useState(null)  // {type:'invite'|'login'|'role'|'remove'|'add', member?|login?}

  useEffect(() => {
    if (!activeFarmId) return
    loadMembers().then(setMembers)
    loadInvitations().then(setInvites)
    loadUsers()
  }, [activeFarmId])

  const run = async (fn) => { setError(''); try { await fn() } catch (e) { setError(e.message || String(e)) } }
  const copy = (id, link) => { navigator.clipboard?.writeText(link); setCopied(id); setTimeout(() => setCopied(null), 1800) }

  const counts = rosterCounts(members, invites)
  const sorted = sortMembers(members, user?.id)
  const shown  = membersInRole(sorted, role)
  const others = otherLogins(users || [], members)
  const roleDefs = ROLE_ORDER.map(r => ({ key: r, label: ROLE_META[r].label, color: ROLE_META[r].color, test: m => m.role === r }))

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
              <CardChip color={meta.color}>{meta.label}</CardChip>
              {p.is_active === false && <CardChip color="#E24B4A">Login Off</CardChip>}
              <span className="text-[11.5px]" style={{ color: 'var(--c-muted)' }}>{meta.desc}</span>
            </>}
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
                subline={days != null ? `${days} ${days === 1 ? 'day' : 'days'} left` : null}
                chips={<CardChip color={meta.color}>{meta.label}</CardChip>}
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
          {/* People who share another of your farms but have no access to this
              one. Add To Farm gives them a role here. (Deactivate/Reactivate sat
              here until 7 Dec and could never work: RLS lets a user change only
              their own profile, so the button changed the screen, not the login.) */}
          <Section count={others.length}>No access to this farm</Section>
          {others.map(u => {
            const active = u.is_active !== false
            return (
              <RegisterCard key={u.id} dimmed={!active}
                thumb={<Avatar name={u.full_name || u.email} color="#888888" />}
                title={u.full_name || u.email}
                subline={u.full_name ? u.email : null}
                chips={!active && <CardChip color="#E24B4A">Login Off</CardChip>}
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

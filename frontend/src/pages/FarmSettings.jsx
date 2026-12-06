import { useState, useEffect } from 'react'
import { useAuthStore, isAdmin } from '../store/auth'
import { supabase } from '../lib/supabase'
import SelectField from '../components/SelectField'

const ROLE_LABELS = { admin: 'Admin', manager: 'Manager', view_only: 'View Only' }

// Read on its own rather than with the memberships, so a farm setting can never
// hold up the query that decides whether the user has any farms at all. Returns
// null when the column is not there yet, and the field stays hidden.
async function fetchCapexThreshold(farmId) {
  const { data, error } = await supabase
    .from('farms').select('capex_threshold').eq('id', farmId).single()
  if (error || data?.capex_threshold == null) return null
  return Number(data.capex_threshold)
}

// Two sections, used in two places (7 Dec): the profile drawer's "Farm" and
// "Team & access" panels render them inline, and /settings still composes both
// so any old link keeps working. Theme vars throughout — this page used to be
// hard-coded white and glared in dark mode.
const card  = 'rounded-xl border p-4 mb-3'
const cardS = { background: 'var(--c-card)', borderColor: 'var(--c-border)' }
const labelC = 'block text-[11px] font-semibold uppercase tracking-wider mb-3'
const labelS = { color: 'var(--c-faint)' }
const btnGhost = 'px-3 py-1.5 rounded-lg border text-[13px] font-medium'
const btnGhostS = { borderColor: 'var(--c-border-md)', color: 'var(--c-sub)', background: 'transparent' }

function ErrorBox({ error }) {
  if (!error) return null
  return (
    <div className="rounded-lg px-3 py-2 mb-3 text-[13px]"
      style={{ background: 'rgba(226,75,74,0.1)', border: '1px solid rgba(226,75,74,0.35)', color: '#E24B4A' }}>
      {error}
    </div>
  )
}

// ── The active farm's details ────────────────────────────────────────────────
export function FarmDetailsSection() {
  const { activeFarm, activeFarmId, farms, updateFarmDetails } = useAuthStore()
  const [editFarm, setEditFarm] = useState(false)
  const [farmForm, setFarmForm] = useState({ name: '', location: '', total_acres: '', capex_threshold: '' })
  const [saving,   setSaving]   = useState(false)
  const [error,    setError]    = useState('')

  const amAdmin = isAdmin(farms.find(f => f.farm_id === activeFarmId)?.role || null)

  useEffect(() => {
    if (!activeFarm) return
    setFarmForm({
      name: activeFarm.farm_name || '', location: activeFarm.farm_location || '',
      total_acres: activeFarm.total_acres || '',
      capex_threshold: '',
    })
    fetchCapexThreshold(activeFarm.farm_id).then(v => {
      if (v === null) return
      setFarmForm(f => ({ ...f, capex_threshold: v }))
    })
  }, [activeFarm?.farm_id])

  const handleSaveFarm = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await updateFarmDetails(farmForm)
      setEditFarm(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={card} style={cardS}>
      <span className={labelC} style={labelS}>This farm</span>
      <ErrorBox error={error} />
      {editFarm ? (
        <form onSubmit={handleSaveFarm} className="flex flex-col gap-2.5">
          <input className="finput" placeholder="Farm name" value={farmForm.name} onChange={e => setFarmForm(f => ({ ...f, name: e.target.value }))} />
          <input className="finput" placeholder="Location" value={farmForm.location} onChange={e => setFarmForm(f => ({ ...f, location: e.target.value }))} />
          <input className="finput" type="number" placeholder="Total acres" value={farmForm.total_acres} onChange={e => setFarmForm(f => ({ ...f, total_acres: e.target.value }))} />
          {farmForm.capex_threshold !== '' && (
            <div>
              <input className="finput" type="number" placeholder="Capital threshold (₹)" value={farmForm.capex_threshold} onChange={e => setFarmForm(f => ({ ...f, capex_threshold: e.target.value }))} />
              <p className="text-[12px] mt-1 leading-snug" style={{ color: 'var(--c-faint)' }}>
                A machine or asset bought for less than this is an expense in the month
                it was bought. At or above it, it is capital and stays out of the P&amp;L.
              </p>
            </div>
          )}
          <div className="flex gap-2 mt-1">
            <button type="button" onClick={() => setEditFarm(false)} className={`flex-1 ${btnGhost}`} style={btnGhostS}>Cancel</button>
            <button type="submit" disabled={saving}
              className="flex-1 px-3 py-1.5 rounded-lg text-[13px] font-semibold text-white disabled:opacity-50"
              style={{ background: '#8A9A5B' }}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      ) : (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[16px] font-bold truncate" style={{ color: 'var(--c-text)' }}>{activeFarm?.farm_name}</p>
            <p className="text-[13px] mt-0.5" style={{ color: 'var(--c-muted)' }}>
              {[activeFarm?.farm_location, activeFarm?.total_acres ? `${activeFarm.total_acres} acres` : null].filter(Boolean).join(' · ')}
            </p>
          </div>
          {amAdmin && (
            <button onClick={() => setEditFarm(true)} className={btnGhost} style={btnGhostS}>Edit</button>
          )}
        </div>
      )}
    </div>
  )
}

// ── Members and invitations ──────────────────────────────────────────────────
export function TeamSection() {
  const {
    activeFarm, activeFarmId, farms,
    loadMembers, removeMember, updateMemberRole,
    loadInvitations, createInvitation, revokeInvitation,
    user,
  } = useAuthStore()

  const [members,     setMembers]     = useState([])
  const [invitations, setInvitations] = useState([])
  const [inviteRole,    setInviteRole]    = useState('manager')
  const [inviteeEmail,  setInviteeEmail]  = useState('')
  const [inviteePhone,  setInviteePhone]  = useState('')
  const [inviteLink,    setInviteLink]    = useState('')
  const [creating,      setCreating]      = useState(false)
  const [copied,        setCopied]        = useState(false)
  const [error,         setError]         = useState('')

  const amAdmin = isAdmin(farms.find(f => f.farm_id === activeFarmId)?.role || null)

  useEffect(() => {
    if (!activeFarm) return
    loadMembers().then(setMembers)
    loadInvitations().then(invs => {
      setInvitations(invs)
      if (invs.length > 0 && invs[0].token) {
        setInviteLink(`${window.location.origin}/invite/${invs[0].token}`)
      }
    })
  }, [activeFarm?.farm_id])

  const handleRoleChange = async (userId, role) => {
    try {
      await updateMemberRole(userId, role)
      setMembers(ms => ms.map(m => m.user_id === userId ? { ...m, role } : m))
    } catch (err) {
      setError(err.message)
    }
  }

  const handleRemove = async (userId) => {
    if (!window.confirm('Remove this member from the farm?')) return
    try {
      await removeMember(userId)
      setMembers(ms => ms.filter(m => m.user_id !== userId))
    } catch (err) {
      setError(err.message)
    }
  }

  const handleCreateInvite = async () => {
    if (!inviteeEmail.trim() && !inviteePhone.trim()) {
      setError('Enter the invitee\'s email or mobile number before generating the link.')
      return
    }
    setCreating(true)
    setInviteLink('')
    setError('')
    try {
      const inv = await createInvitation({ role: inviteRole, email: inviteeEmail.trim(), phone: inviteePhone.trim() })
      const link = `${window.location.origin}/invite/${inv.token}`
      setInviteLink(link)
      setInvitations(is => [inv, ...is])
      setInviteeEmail('')
      setInviteePhone('')
    } catch (err) {
      setError(err?.message || err?.details || JSON.stringify(err) || 'Failed to generate invite link')
    } finally {
      setCreating(false)
    }
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(inviteLink)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleRevoke = async (id) => {
    try {
      await revokeInvitation(id)
      setInvitations(is => is.filter(i => i.id !== id))
      if (inviteLink && invitations.find(i => i.id === id)) setInviteLink('')
    } catch (err) {
      setError(err.message)
    }
  }

  const shareInvite = () => {
    const msg = `You've been invited to join ${activeFarm?.farm_name || 'the farm'} on FarmApp as ${ROLE_LABELS[inviteRole]}.\n\nClick to accept:\n${inviteLink}`
    if (navigator.share) {
      navigator.share({ title: 'Farm Invitation', text: msg }).catch(() => {})
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank')
    }
  }

  return (
    <>
      <ErrorBox error={error} />

      {/* Members */}
      <div className={card} style={cardS}>
        <span className={labelC} style={labelS}>Members ({members.length})</span>
        <div className="flex flex-col gap-2">
          {members.map(m => {
            const isMe = m.user_id === user?.id
            const profile = m.user_profiles || {}
            return (
              <div key={m.user_id} className="flex items-center gap-2.5 p-2 rounded-lg" style={{ background: 'var(--c-ghost)' }}>
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-bold text-white shrink-0" style={{ background: '#8A9A5B' }}>
                  {(profile.full_name || profile.email || '?')[0].toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>
                    {profile.full_name || profile.email} {isMe ? '(you)' : ''}
                  </p>
                  <p className="text-[12px] truncate" style={{ color: 'var(--c-faint)' }}>{profile.email}</p>
                </div>
                {amAdmin && !isMe ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <SelectField value={m.role} title="Role"
                      onChange={e => handleRoleChange(m.user_id, e.target.value)}
                      className="text-[12px] px-2 py-1 rounded-md border"
                      style={{ borderColor: 'var(--c-border-md)', background: 'var(--c-card)', color: 'var(--c-text)' }}>
                      <option value="admin">Admin</option>
                      <option value="manager">Manager</option>
                      <option value="view_only">View Only</option>
                    </SelectField>
                    <button onClick={() => handleRemove(m.user_id)} aria-label="Remove member"
                      className="text-[12px] px-2 py-1 rounded-md border"
                      style={{ borderColor: 'rgba(226,75,74,0.45)', color: '#E24B4A' }}>
                      Remove
                    </button>
                  </div>
                ) : (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0" style={{ background: '#8A9A5B1F', color: '#8A9A5B' }}>
                    {ROLE_LABELS[m.role]}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Invite */}
      {amAdmin && (
        <div className={card} style={cardS}>
          <span className={labelC} style={labelS}>Invite someone</span>

          <div className="flex flex-col gap-2 mb-2">
            <input className="finput" value={inviteeEmail} onChange={e => setInviteeEmail(e.target.value)} placeholder="Email address" type="email" />
            <input className="finput" value={inviteePhone} onChange={e => setInviteePhone(e.target.value)} placeholder="Mobile number" type="tel" />
          </div>
          <p className="text-[12px] mb-2.5" style={{ color: 'var(--c-faint)' }}>
            🔒 Only someone with this email or mobile can accept the invite
          </p>

          <div className="flex gap-2 mb-3">
            <SelectField value={inviteRole} title="Invite as"
              onChange={e => setInviteRole(e.target.value)} className="finput flex-1">
              <option value="manager">Manager</option>
              <option value="admin">Admin</option>
              <option value="view_only">View Only</option>
            </SelectField>
            <button onClick={handleCreateInvite} disabled={creating}
              className="px-4 rounded-lg text-[13px] font-semibold text-white disabled:opacity-50 shrink-0"
              style={{ background: '#8A9A5B' }}>
              {creating ? '…' : 'Get link'}
            </button>
          </div>

          {inviteLink && (
            <div className="rounded-lg p-3" style={{ background: '#8A9A5B14', border: '1px solid #8A9A5B40' }}>
              <p className="text-[12px] font-semibold mb-2" style={{ color: '#8A9A5B' }}>
                Link ready — valid 7 days, locked to the contact above
              </p>
              <div className="flex gap-2">
                <button onClick={shareInvite}
                  className="flex-1 py-2 rounded-lg text-[13px] font-bold text-white" style={{ background: '#25D366' }}>
                  Share on WhatsApp
                </button>
                <button onClick={handleCopy}
                  className="px-3 py-2 rounded-lg text-[13px] font-semibold border"
                  style={{ borderColor: '#8A9A5B66', color: copied ? '#fff' : '#8A9A5B', background: copied ? '#8A9A5B' : 'transparent' }}>
                  {copied ? '✓ Copied' : 'Copy'}
                </button>
              </div>
            </div>
          )}

          {invitations.length > 0 && (
            <div className="mt-3">
              <p className="text-[12px] font-semibold mb-1.5" style={{ color: 'var(--c-muted)' }}>Pending</p>
              {invitations.map(inv => (
                <div key={inv.id} className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg mb-1.5" style={{ background: 'var(--c-ghost)' }}>
                  <div className="min-w-0 text-[12px]" style={{ color: 'var(--c-muted)' }}>
                    <span className="font-semibold" style={{ color: 'var(--c-text)' }}>{ROLE_LABELS[inv.role]}</span>
                    {inv.email && <span className="ml-1.5">→ {inv.email}</span>}
                    {inv.invitee_phone && <span className="ml-1.5">📱 {inv.invitee_phone}</span>}
                    <span className="ml-1.5" style={{ color: 'var(--c-faint)' }}>· till {new Date(inv.expires_at).toLocaleDateString('en-IN')}</span>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    {inv.token && (
                      <button onClick={() => {
                          const link = `${window.location.origin}/invite/${inv.token}`
                          navigator.clipboard.writeText(link)
                          setInviteLink(link)
                        }}
                        className="text-[12px] px-2 py-1 rounded-md border" style={{ borderColor: '#8A9A5B66', color: '#8A9A5B' }}>
                        Copy
                      </button>
                    )}
                    <button onClick={() => handleRevoke(inv.id)}
                      className="text-[12px] px-2 py-1 rounded-md border" style={{ borderColor: 'rgba(226,75,74,0.45)', color: '#E24B4A' }}>
                      Revoke
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  )
}

// /settings — kept so any old link still lands somewhere whole.
export default function FarmSettings() {
  return (
    <div className="h-full overflow-y-auto" style={{ background: 'var(--c-bg)' }}>
      <div className="mx-auto px-4 pt-5" style={{ maxWidth: '640px' }}>
        <h2 className="text-xl font-bold mb-4" style={{ color: 'var(--c-text)' }}>Farm Settings</h2>
        <FarmDetailsSection />
        <TeamSection />
      </div>
    </div>
  )
}

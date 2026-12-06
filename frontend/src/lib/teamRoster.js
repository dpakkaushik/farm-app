// Team & Roles — who is on this farm, in what role, and who else can log in.
//
// Three lists feed the panel: the farm's memberships (with their profile), its
// pending invitations, and every login (user_profiles). A login that is not a
// member of THIS farm is shown apart, so the owner can see someone who can sign
// in but sees nothing here — the two lists used to sit in one undivided scroll.

export const ROLE_ORDER = ['admin', 'manager', 'view_only']

export const ROLE_META = {
  admin:     { label: 'Admin',     color: '#8A9A5B', desc: 'Everything, including setup and money' },
  manager:   { label: 'Manager',   color: '#BA7517', desc: 'Logs work, stock, harvest and payments' },
  view_only: { label: 'View only', color: '#4169E1', desc: 'Sees the farm, adds photos' },
}

const rank = r => { const i = ROLE_ORDER.indexOf(r); return i < 0 ? ROLE_ORDER.length : i }
export const memberName = m => (m?.user_profiles?.full_name || m?.user_profiles?.email || '').trim()

/** Me first, then admins → managers → view only, then by name. Copies. */
export function sortMembers(members = [], meId) {
  return members.slice().sort((a, b) =>
    (a.user_id === meId ? -1 : 0) - (b.user_id === meId ? -1 : 0)
    || rank(a.role) - rank(b.role)
    || memberName(a).localeCompare(memberName(b)))
}

/** { people, admin, manager, view_only, pending } */
export function rosterCounts(members = [], invites = []) {
  const c = { people: members.length, admin: 0, manager: 0, view_only: 0, pending: invites.length }
  for (const m of members) if (m.role in c) c[m.role]++
  return c
}

/** 'all' or one role. */
export const membersInRole = (members = [], role = 'all') =>
  role === 'all' ? members : members.filter(m => m.role === role)

/** Logins with no membership on this farm, active first, then by name. */
export function otherLogins(users = [], members = []) {
  const on = new Set(members.map(m => m.user_id))
  return users
    .filter(u => !on.has(u.id))
    .sort((a, b) => (a.is_active === false ? 1 : 0) - (b.is_active === false ? 1 : 0)
      || String(a.full_name || a.email || '').localeCompare(String(b.full_name || b.email || '')))
}

/** Days until an invitation expires, by whole days, never negative. */
export function inviteDaysLeft(expiresAt, now = new Date()) {
  const t = new Date(expiresAt).getTime()
  if (!Number.isFinite(t)) return null
  return Math.max(0, Math.ceil((t - now.getTime()) / 86400000))
}

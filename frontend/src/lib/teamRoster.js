// Team & Roles — who is on this farm, in what role, and who else can log in.
//
// Three lists feed the panel: the farm's memberships (with their profile), its
// pending invitations, and every login (user_profiles). A login that is not a
// member of THIS farm is shown apart, so the owner can see someone who can sign
// in but sees nothing here — the two lists used to sit in one undivided scroll.

export const ROLE_ORDER = ['admin', 'manager', 'view_only']

export const ROLE_META = {
  admin:     { label: 'Admin',     color: '#8A9A5B', desc: 'Everything, including setup, team and deleting' },
  manager:   { label: 'Manager',   color: '#BA7517', desc: 'Records and edits the daily work' },
  view_only: { label: 'View Only', color: '#4169E1', desc: 'Sees the farm, changes nothing' },
}

// What each role may do — the database's own rules (RLS: SELECT for any member,
// INSERT/UPDATE from manager, DELETE and team/setup from admin), written for
// people. View only used to read "adds photos": media inserts need manager, so
// that was never true.
// `short` is the Access table's row label (a 360px phone leaves ~110px for it).
export const PERMISSIONS = [
  { key: 'see',    short: 'See everything',  label: 'See the farm, map, money and reports', roles: ['admin', 'manager', 'view_only'] },
  { key: 'record', short: 'Record work',     label: 'Record work, stock, harvest, photos',   roles: ['admin', 'manager'] },
  { key: 'pay',    short: 'Record payments', label: 'Record payments and expenses',          roles: ['admin', 'manager'] },
  { key: 'edit',   short: 'Edit records',    label: 'Edit records',                          roles: ['admin', 'manager'] },
  { key: 'delete', short: 'Delete records',  label: 'Delete records',                        roles: ['admin'] },
  { key: 'setup',  short: 'Masters & setup', label: 'Masters and opening balances',          roles: ['admin'] },
  { key: 'team',   short: 'Team & roles',    label: 'Invite people and change roles',        roles: ['admin'] },
]

/** Can this role do that? Unknown roles can do nothing. */
export const can = (role, key) => !!PERMISSIONS.find(p => p.key === key)?.roles.includes(role)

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

// ── Access type ─────────────────────────────────────────────────────────────
// Every person on the Team & Roles page wears ONE access type: their role on
// this farm, or Invited (a link not yet accepted), or No Access (a login with
// no role here). No Access is not a role in the database — it is the absence
// of a farm_memberships row — so it lives here, beside the three real roles.

export const ACCESS_META = {
  ...ROLE_META,
  invited: { label: 'Invited',   color: '#7C6FC4', desc: 'Gets the role once they open the link' },
  none:    { label: 'No Access', color: '#8A8A8A', desc: 'Can sign in, sees nothing on this farm' },
}

// The table's columns: the three roles, then No Access (which can do nothing).
export const ACCESS_COLUMNS = [...ROLE_ORDER, 'none']

// The seven permissions folded into four plain capabilities for a card's
// one-line summary. A capability is held only if EVERY permission in it is.
export const CAPABILITIES = [
  { key: 'see',    label: 'See',          perms: ['see'] },
  { key: 'add',    label: 'Add & Edit',   perms: ['record', 'pay', 'edit'] },
  { key: 'delete', label: 'Delete',       perms: ['delete'] },
  { key: 'team',   label: 'Team',         perms: ['setup', 'team'] },   // masters + people
]

/** [{ key, label, allowed }] — the four capabilities for a role (or 'none'). */
export const capabilitiesFor = role =>
  CAPABILITIES.map(c => ({ key: c.key, label: c.label, allowed: c.perms.every(k => can(role, k)) }))

/** How many of the seven permissions a role holds. */
export const permissionCount = role => PERMISSIONS.filter(p => can(role, p.key)).length

/**
 * Which of MY other farms a login is on, and in what role. `memberships` are
 * farm_memberships rows across every farm the caller can read (RLS shows an
 * admin every row on their farms, anyone else only their own); `farms` is the
 * auth store's list ({ farm_id, farm_name }). The active farm is left out.
 * → { [user_id]: [{ farm_id, farm_name, role }] }
 */
export function otherFarmsByUser(memberships = [], farms = [], activeFarmId) {
  const nameOf = new Map(farms.map(f => [f.farm_id, f.farm_name || f.name || 'Another farm']))
  const out = {}
  for (const m of memberships) {
    if (!m?.user_id || m.farm_id === activeFarmId || !nameOf.has(m.farm_id)) continue
    if (m.status && m.status !== 'active') continue
    const list = out[m.user_id] || (out[m.user_id] = [])
    if (!list.some(x => x.farm_id === m.farm_id)) list.push({ farm_id: m.farm_id, farm_name: nameOf.get(m.farm_id), role: m.role })
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => a.farm_name.localeCompare(b.farm_name))
  return out
}

/**
 * The one line a No Access card prints: why they can sign in yet see nothing.
 * The database only lets you read a profile of someone who shares a farm with
 * you, so every such login IS on another of your farms — when we can read that
 * farm's roster (you are its admin) we name it.
 */
export function noAccessReason(login = {}, otherFarms = []) {
  if (login.is_active === false) return 'Login switched off · not on this farm'
  if (otherFarms.length) {
    const [f, ...rest] = otherFarms
    const role = ROLE_META[f.role]?.label || 'member'
    return `${role} on ${f.farm_name}${rest.length ? ` +${rest.length} more` : ''} · not on this farm`
  }
  return 'Has a login, not on this farm'
}

/** Days until an invitation expires, by whole days, never negative. */
export function inviteDaysLeft(expiresAt, now = new Date()) {
  const t = new Date(expiresAt).getTime()
  if (!Number.isFinite(t)) return null
  return Math.max(0, Math.ceil((t - now.getTime()) / 86400000))
}

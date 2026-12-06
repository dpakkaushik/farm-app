import { describe, it, expect } from 'vitest'
import {
  quickCounts, applyQuick, matchesQuery,
  INVENTORY_QUICK, ASSET_QUICK, livestockQuick, treeQuick, PAYMENT_QUICK,
} from '../quickFilters'
import { sortMembers, rosterCounts, membersInRole, otherLogins, inviteDaysLeft } from '../teamRoster'

describe('quick filters', () => {
  const stock = [
    { id: 1, currentStock: 10, minThreshold: 5 },
    { id: 2, currentStock: 2,  minThreshold: 5 },
    { id: 3, currentStock: 0,  minThreshold: 5 },
    { id: 4, currentStock: -1 },
  ]

  it('counts each chip and keeps All first', () => {
    const c = quickCounts(stock, INVENTORY_QUICK)
    expect(c.map(x => [x.key, x.count])).toEqual([['all', 4], ['in', 2], ['low', 1], ['out', 2]])
  })

  it('drops a chip with nothing under it, never All', () => {
    expect(quickCounts([], INVENTORY_QUICK).map(x => x.key)).toEqual(['all'])
  })

  it('applies a chip, and an unknown key means all', () => {
    expect(applyQuick(stock, INVENTORY_QUICK, 'out').map(i => i.id)).toEqual([3, 4])
    expect(applyQuick(stock, INVENTORY_QUICK, 'nope')).toHaveLength(4)
  })

  it('assets: a missing status is in use; sold and disposed share a chip', () => {
    const a = [{ status: undefined }, { status: 'sold' }, { status: 'disposed' }, { status: 'under_repair' }]
    expect(applyQuick(a, ASSET_QUICK, 'in_use')).toHaveLength(1)
    expect(applyQuick(a, ASSET_QUICK, 'gone')).toHaveLength(2)
    expect(applyQuick(a, ASSET_QUICK, 'repair')).toHaveLength(1)
  })

  it('livestock: unwell is anything but healthy, due comes from the id set', () => {
    const l = [{ id: 'a', healthStatus: 'healthy' }, { id: 'b', healthStatus: 'sick' }, { id: 'c' }]
    const defs = livestockQuick(new Set(['c']))
    expect(applyQuick(l, defs, 'unwell').map(x => x.id)).toEqual(['b'])
    expect(applyQuick(l, defs, 'due').map(x => x.id)).toEqual(['c'])
  })

  it('trees: purpose decides fruit/timber; not planted from the id set', () => {
    const s = [{ id: 1, purpose: 'fruit' }, { id: 2, purpose: 'timber' }, { id: 3 }]
    const defs = treeQuick(new Set([1]))
    expect(applyQuick(s, defs, 'fruit').map(x => x.id)).toEqual([1, 3])
    expect(applyQuick(s, defs, 'unplanted').map(x => x.id)).toEqual([2, 3])
  })

  it('payments read paymentStatus', () => {
    const r = [{ paymentStatus: 'paid' }, { paymentStatus: 'partial' }, { paymentStatus: 'pending' }]
    expect(applyQuick(r, PAYMENT_QUICK, 'partial')).toHaveLength(1)
  })

  it('search is case-blind across the given fields; blank matches', () => {
    const x = { name: 'Murrah', breed: 'Desi' }
    expect(matchesQuery(x, 'mur')).toBe(true)
    expect(matchesQuery(x, 'desi', ['name', 'breed'])).toBe(true)
    expect(matchesQuery(x, 'desi')).toBe(false)
    expect(matchesQuery(x, '  ')).toBe(true)
  })
})

describe('team roster', () => {
  const m = (id, role, name) => ({ user_id: id, role, user_profiles: { full_name: name } })
  const members = [m('3', 'view_only', 'Zed'), m('2', 'manager', 'Bina'), m('1', 'admin', 'Asha'), m('4', 'admin', 'Ravi')]

  it('sorts me first, then by role, then name', () => {
    expect(sortMembers(members, '4').map(x => x.user_id)).toEqual(['4', '1', '2', '3'])
  })

  it('counts people, each role and pending invites', () => {
    expect(rosterCounts(members, [{}, {}])).toEqual({ people: 4, admin: 2, manager: 1, view_only: 1, pending: 2 })
  })

  it('filters by role', () => {
    expect(membersInRole(members, 'admin')).toHaveLength(2)
    expect(membersInRole(members, 'all')).toHaveLength(4)
  })

  it('other logins: not on this farm, inactive last', () => {
    const users = [{ id: '1' }, { id: '9', full_name: 'Bob', is_active: false }, { id: '8', full_name: 'Cat' }]
    expect(otherLogins(users, members).map(u => u.id)).toEqual(['8', '9'])
  })

  it('days left on an invite, never negative', () => {
    const now = new Date('2026-12-07T10:00:00')
    expect(inviteDaysLeft('2026-12-10T09:00:00', now)).toBe(3)
    expect(inviteDaysLeft('2026-12-01T00:00:00', now)).toBe(0)
    expect(inviteDaysLeft('garbage', now)).toBe(null)
  })
})

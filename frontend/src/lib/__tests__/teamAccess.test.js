import { describe, it, expect } from 'vitest'
import {
  ACCESS_META, ACCESS_COLUMNS, CAPABILITIES, PERMISSIONS, ROLE_ORDER,
  capabilitiesFor, permissionCount, otherFarmsByUser, noAccessReason,
} from '../teamRoster'

const allowed = role => capabilitiesFor(role).filter(c => c.allowed).map(c => c.key)

describe('access types', () => {
  it('every role plus Invited and No Access has a label and colour', () => {
    for (const k of [...ROLE_ORDER, 'invited', 'none']) {
      expect(ACCESS_META[k].label).toBeTruthy()
      expect(ACCESS_META[k].color).toMatch(/^#/)
    }
    expect(ACCESS_COLUMNS).toEqual(['admin', 'manager', 'view_only', 'none'])
  })

  it('folds the permissions into four capabilities, held only when all are held', () => {
    expect(allowed('admin')).toEqual(['see', 'add', 'delete', 'team'])
    expect(allowed('manager')).toEqual(['see', 'add'])
    expect(allowed('view_only')).toEqual(['see'])
    expect(allowed('none')).toEqual([])
    // every permission belongs to exactly one capability
    const covered = CAPABILITIES.flatMap(c => c.perms).sort()
    expect(covered).toEqual(PERMISSIONS.map(p => p.key).sort())
  })

  it('counts permissions per role; No Access has none', () => {
    expect(permissionCount('admin')).toBe(PERMISSIONS.length)
    expect(permissionCount('manager')).toBe(4)
    expect(permissionCount('view_only')).toBe(1)
    expect(permissionCount('none')).toBe(0)
  })

  it('every permission has a short label for the table', () => {
    expect(PERMISSIONS.every(p => p.short && p.short.length <= 16)).toBe(true)
  })
})

describe('otherFarmsByUser', () => {
  const farms = [
    { farm_id: 'f1', farm_name: 'Pallia Farm' },
    { farm_id: 'f2', farm_name: 'River Farm' },
    { farm_id: 'f3', farm_name: 'Amb Bagh' },
  ]

  it('names the other farms a login is on, active farm left out, sorted', () => {
    const rows = [
      { farm_id: 'f1', user_id: 'u9', role: 'admin', status: 'active' },
      { farm_id: 'f2', user_id: 'u9', role: 'manager', status: 'active' },
      { farm_id: 'f3', user_id: 'u9', role: 'view_only' },
      { farm_id: 'f2', user_id: 'u9', role: 'manager', status: 'active' }, // duplicate
    ]
    expect(otherFarmsByUser(rows, farms, 'f1')).toEqual({
      u9: [
        { farm_id: 'f3', farm_name: 'Amb Bagh', role: 'view_only' },
        { farm_id: 'f2', farm_name: 'River Farm', role: 'manager' },
      ],
    })
  })

  it('skips pending memberships and farms that are not mine', () => {
    const rows = [
      { farm_id: 'f2', user_id: 'u8', role: 'manager', status: 'pending' },
      { farm_id: 'fX', user_id: 'u8', role: 'admin', status: 'active' },
    ]
    expect(otherFarmsByUser(rows, farms, 'f1')).toEqual({})
    expect(otherFarmsByUser(undefined, undefined, 'f1')).toEqual({})
  })
})

describe('noAccessReason', () => {
  it('names the other farm and role when known', () => {
    expect(noAccessReason({}, [{ farm_name: 'River Farm', role: 'manager' }]))
      .toBe('Manager on River Farm · not on this farm')
    expect(noAccessReason({}, [{ farm_name: 'A', role: 'admin' }, { farm_name: 'B', role: 'view_only' }]))
      .toBe('Admin on A +1 more · not on this farm')
  })

  it('falls back to a plain line, and says when the login is off', () => {
    expect(noAccessReason({}, [])).toBe('Has a login, not on this farm')
    expect(noAccessReason({ is_active: false }, [{ farm_name: 'A', role: 'admin' }]))
      .toBe('Login switched off · not on this farm')
  })
})

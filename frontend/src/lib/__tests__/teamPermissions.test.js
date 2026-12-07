import { describe, it, expect } from 'vitest'
import { can, PERMISSIONS, ROLE_ORDER } from '../teamRoster'

describe('role permissions follow the database rules', () => {
  it('every member can see; only manager and up can record', () => {
    for (const r of ROLE_ORDER) expect(can(r, 'see')).toBe(true)
    expect(can('view_only', 'record')).toBe(false)
    expect(can('manager', 'record')).toBe(true)
  })

  it('deleting, setup and the team are admin only', () => {
    for (const k of ['delete', 'setup', 'team']) {
      expect(can('admin', k)).toBe(true)
      expect(can('manager', k)).toBe(false)
      expect(can('view_only', k)).toBe(false)
    }
  })

  it('an unknown role or permission grants nothing', () => {
    expect(can('owner', 'see')).toBe(false)
    expect(can('admin', 'fly')).toBe(false)
    expect(PERMISSIONS.every(p => p.roles.every(r => ROLE_ORDER.includes(r)))).toBe(true)
  })
})

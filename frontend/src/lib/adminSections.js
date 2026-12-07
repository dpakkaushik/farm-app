// Which Admin master a URL means. Each master is its own page at
// /admin/<slug> (owner, 7 Dec), but the older /admin?tab=Plots form must keep
// resolving — Field's Add Plot door and the opening-balances checklist use it.

export const ADMIN_TABS = ['Crops', 'Cycles', 'Inventory', 'Manpower', 'Activity', 'Plots', 'Users', 'Buyers', 'Vendors', 'Partners']

/** @param {string|undefined} sectionSlug  the :section route param
 *  @param {string} search                 location.search */
export function adminTabFor(sectionSlug, search = '') {
  const bySlug = ADMIN_TABS.find(t => t.toLowerCase() === String(sectionSlug || '').toLowerCase())
  if (bySlug) return bySlug
  const requested = new URLSearchParams(search).get('tab')
  return ADMIN_TABS.includes(requested) ? requested : 'Crops'
}

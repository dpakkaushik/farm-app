import { supabase } from '../lib/supabase'

// Team & Roles: who is on which of MY farms. RLS (memberships_select) returns
// every row on a farm where I am admin and only my own row elsewhere, so this
// can never show more than the database allows. Failure is not fatal — the
// page then just cannot name the other farm.
export async function loadMembershipsAcross(farmIds = []) {
  if (!farmIds.length) return []
  try {
    const { data, error } = await supabase
      .from('farm_memberships')
      .select('farm_id, user_id, role, status')
      .in('farm_id', farmIds)
    if (error) return []
    return data || []
  } catch { return [] }
}

import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../store/auth'
import PageHeader from '../components/PageHeader'

export default function SuperAdmin() {
  const { profile } = useAuthStore()
  const [farms, setFarms] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.is_super_admin) return
    supabase
      .from('farms')
      .select('*, farm_memberships(count)')
      .order('created_at', { ascending: false })
      .then(({ data }) => { setFarms(data || []); setLoading(false) })
  }, [profile?.is_super_admin])

  if (!profile?.is_super_admin) return (
    <div className="p-10 text-center" style={{ color: '#E24B4A' }}>
      <div className="text-[40px] mb-3">🚫</div>
      <div className="font-bold">Super admin access only</div>
    </div>
  )

  // Theme vars throughout — this page used hardcoded light colours and read
  // as a white sheet inside the dark app.
  return (
    <div className="h-full flex flex-col" style={{ background: 'var(--c-bg)' }}>
      <PageHeader title="Super admin" subtitle="All farms across the platform" />

      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-[720px] mx-auto px-4 pt-4 pb-20">
          {loading ? (
            <p className="text-center text-sm py-10" style={{ color: 'var(--c-muted)' }}>Loading…</p>
          ) : (
            <>
              {/* Page-level summary boxes: separate tinted cards, the house style */}
              <div className="grid grid-cols-3 gap-2 mb-4">
                {[
                  { label: 'Total Farms', value: farms.length },
                  { label: 'Total Acres', value: farms.reduce((s, f) => s + (Number(f.total_acres) || 0), 0).toFixed(1) },
                  { label: 'Total Members', value: farms.reduce((s, f) => s + (f.farm_memberships?.[0]?.count || 0), 0) },
                ].map(({ label, value }) => (
                  <div key={label} className="bg-[#8A9A5B]/10 border border-[#8A9A5B]/20 rounded-xl p-3 text-center">
                    <div className="text-[11px]" style={{ color: 'var(--c-muted)' }}>{label}</div>
                    <div className="text-sm font-bold" style={{ color: '#8A9A5B' }}>{value}</div>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                {farms.map(f => (
                  <div key={f.id} className="rounded-xl p-4"
                    style={{ background: 'var(--c-card)', border: '1px solid var(--c-border)' }}>
                    <div className="flex justify-between items-start gap-3">
                      <div className="min-w-0">
                        <div className="text-[15px] font-bold truncate" style={{ color: 'var(--c-text)' }}>{f.name}</div>
                        <div className="text-[12px] mt-0.5" style={{ color: 'var(--c-muted)' }}>
                          {f.location} · {f.total_acres} acres
                        </div>
                        <div className="text-[12px] mt-1 font-mono truncate" style={{ color: 'var(--c-faint)' }}>
                          {f.id}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[13px] font-semibold" style={{ color: 'var(--c-sub)' }}>
                          {f.farm_memberships?.[0]?.count || 0} member{(f.farm_memberships?.[0]?.count || 0) !== 1 ? 's' : ''}
                        </div>
                        <div className="text-[12px] mt-0.5" style={{ color: 'var(--c-faint)' }}>
                          {new Date(f.created_at).toLocaleDateString('en-IN')}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

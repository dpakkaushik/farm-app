import { useState, useEffect } from 'react'
import { Trash2, AlertTriangle } from 'lucide-react'
import { useAuthStore } from '../store/auth'
import { supabase } from '../lib/supabase'
import FormSheet from './FormSheet'

// One farm's details, edited from the drawer's farm switcher (owner, 7 Dec:
// "merge farm option … with the heading under view profile, should not be a
// separate page"). It replaced the drawer's Farm panel, Manage Farms and the old
// /settings card — three doors to the same four fields.
//
// Delete lives at the foot and turns the sheet into the typed-name check: it
// erases every record the farm holds, so the user spells out the act.
//
// z 70: the sheet opens from inside the drawer (z 61) and must cover it.

async function fetchCapex(farmId) {
  const { data, error } = await supabase.from('farms').select('capex_threshold').eq('id', farmId).single()
  if (error || data?.capex_threshold == null) return null
  return Number(data.capex_threshold)
}

const norm = s => (s || '').replace(/\s+/g, ' ').trim().toLowerCase()

export default function FarmSheet({ farm, onClose, onDeleted }) {
  const { updateFarm, deleteFarm } = useAuthStore()
  const [mode, setMode]   = useState('edit')          // edit | delete
  const [form, setForm]   = useState({
    name: farm.farm_name || '', location: farm.farm_location || '',
    total_acres: farm.total_acres || '', capex_threshold: '',
  })
  const [hasCapex, setHasCapex] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy]   = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchCapex(farm.farm_id).then(v => {
      if (v === null) return
      setHasCapex(true)
      setForm(f => ({ ...f, capex_threshold: v }))
    })
  }, [farm.farm_id])

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const save = async () => {
    if (!form.name.trim()) return setError('Farm name is required')
    setBusy(true); setError('')
    try {
      const { capex_threshold, ...rest } = form
      await updateFarm(farm.farm_id, hasCapex ? form : rest)
      onClose()
    } catch (e) { setError(e.message || 'Could not save') }
    setBusy(false)
  }

  const farmName = (farm.farm_name || '').replace(/\s+/g, ' ').trim()
  const phrase   = `delete ${farmName}`
  const confirmed = norm(typed) === norm(phrase)

  const remove = async () => {
    if (!confirmed) return
    setBusy(true); setError('')
    try {
      await deleteFarm(farm.farm_id)
      onDeleted?.()
      onClose()
    } catch (e) { setError(e.message || 'Could not delete'); setBusy(false) }
  }

  const errorBox = error && (
    <div className="rounded-xl px-3 py-2 text-[13px]"
      style={{ background: 'rgba(226,75,74,0.1)', border: '1px solid rgba(226,75,74,0.35)', color: '#E24B4A' }}>
      {error}
    </div>
  )

  if (mode === 'delete') return (
    <FormSheet z={70} title="Delete farm" subtitle={farmName} onClose={() => { if (!busy) setMode('edit') }}>
      <div className="flex gap-2.5 p-3 rounded-xl" style={{ background: 'rgba(226,75,74,0.08)', border: '1px solid rgba(226,75,74,0.3)' }}>
        <AlertTriangle size={18} className="shrink-0 mt-0.5" style={{ color: '#E24B4A' }} />
        <p className="text-[13px] leading-relaxed" style={{ color: 'var(--c-text)' }}>
          Erases this farm and <b>every record in it</b>. Cannot be undone.
        </p>
      </div>
      {errorBox}
      <div>
        <label className="form-label">Type <b style={{ color: '#E24B4A' }}>{phrase}</b></label>
        <input className="finput" value={typed} onChange={e => setTyped(e.target.value)} placeholder={phrase}
          autoCapitalize="off" autoCorrect="off" spellCheck={false} />
      </div>
      <div className="flex gap-2">
        <button onClick={remove} disabled={!confirmed || busy} className="flex-1 btn-primary"
          style={{ background: '#E24B4A', opacity: !confirmed || busy ? 0.5 : 1 }}>
          {busy ? 'Deleting…' : 'Delete farm'}
        </button>
        <button onClick={() => setMode('edit')} className="btn-secondary">Cancel</button>
      </div>
    </FormSheet>
  )

  return (
    <FormSheet z={70} title="Edit farm" onClose={() => { if (!busy) onClose() }}>
      {errorBox}
      <div>
        <label className="form-label">Name</label>
        <input className="finput" value={form.name} onChange={e => set('name', e.target.value)} />
      </div>
      <div>
        <label className="form-label">Location</label>
        <input className="finput" value={form.location} placeholder="e.g. Pilibhit, Uttar Pradesh"
          onChange={e => set('location', e.target.value)} />
      </div>
      <div className={hasCapex ? 'grid grid-cols-2 gap-2' : ''}>
        <div>
          <label className="form-label">Acres</label>
          <input className="finput" type="number" inputMode="decimal" value={form.total_acres}
            onChange={e => set('total_acres', e.target.value)} />
        </div>
        {hasCapex && (
          <div>
            <label className="form-label">Capital from (₹)</label>
            <input className="finput" type="number" inputMode="numeric" value={form.capex_threshold}
              onChange={e => set('capex_threshold', e.target.value)} />
          </div>
        )}
      </div>
      {hasCapex && (
        <p className="text-[12px] -mt-1.5" style={{ color: 'var(--c-faint)' }}>
          Assets at or above this are capital, below it an expense.
        </p>
      )}
      <div className="flex gap-2 pt-1">
        <button onClick={save} disabled={busy} className="flex-1 btn-primary">{busy ? 'Saving…' : 'Save'}</button>
        <button onClick={onClose} className="btn-secondary">Cancel</button>
      </div>
      <button onClick={() => { setError(''); setMode('delete') }}
        className="w-full flex items-center justify-center gap-2 h-10 rounded-xl text-[13px] font-semibold"
        style={{ color: '#E24B4A' }}>
        <Trash2 size={14} /> Delete this farm
      </button>
    </FormSheet>
  )
}

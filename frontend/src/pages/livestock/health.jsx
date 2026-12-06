// Livestock health: the vet-visit record and the checkup it leaves behind.
//
// The livestock_health_logs table and its next_checkup column already existed and
// already held real visits; nothing in the app read them, so a vaccination that
// fell due simply passed unnoticed. This is the surface for both halves — the
// history, and the warning that the next one is owed.
import React, { useState } from 'react'
import { Trash2, Stethoscope, AlertTriangle } from 'lucide-react'
import FilterSelect from '../../components/FilterSelect'
import AddButton from '../../components/AddButton'
import StatGrid from '../../components/StatGrid'
import { useAppStore } from '../../store'
import SelectField from '../../components/SelectField'
import {
  Modal, FRow, HealthPill, inp, TODAY, HEALTH_OPTIONS,
  animalLabel, daysFromToday, isActive,
} from './ui'

// An animal's outstanding checkup is the one on its most recent visit: a later
// visit supersedes whatever the previous one scheduled.
export function pendingCheckups(animals, logs) {
  return animals
    .filter(isActive)
    .map(a => {
      const latest = logs
        .filter(h => h.livestockId === a.id)
        .sort((x, y) => (x.date < y.date ? 1 : -1))[0]
      if (!latest?.nextCheckup) return null
      return { animal: a, date: latest.nextCheckup, days: daysFromToday(latest.nextCheckup) }
    })
    .filter(Boolean)
    .sort((x, y) => (x.date > y.date ? 1 : -1))
}

// Overdue, or falling due inside a fortnight — near enough to act on.
export const DUE_SOON_DAYS = 14
export const isDue = c => c.days <= DUE_SOON_DAYS

export function CheckupBanner({ checkups, onOpen }) {
  const due = checkups.filter(isDue)
  if (due.length === 0) return null
  const overdue = due.filter(c => c.days < 0)
  const worst   = overdue.length > 0 ? overdue[0] : due[0]
  const color   = overdue.length > 0 ? '#E24B4A' : '#BA7517'
  const text    = overdue.length > 0
    ? `${animalLabel(worst.animal)}'s checkup is ${Math.abs(worst.days)} days overdue`
    : `${animalLabel(worst.animal)}'s checkup is due in ${worst.days} day${worst.days === 1 ? '' : 's'}`

  return (
    <button onClick={onOpen}
      className="w-full mt-2 flex items-center gap-2 px-3 py-2 rounded-xl text-left"
      style={{ background: color + '14', border: `1px solid ${color}40` }}>
      <AlertTriangle size={14} style={{ color, flexShrink: 0 }} />
      <p className="text-[13px] font-semibold flex-1" style={{ color }}>
        {text}{due.length > 1 ? ` · +${due.length - 1} more` : ''}
      </p>
      <span className="text-[12px] font-bold" style={{ color }}>View</span>
    </button>
  )
}

// The cross-animal list of what is owed. It cannot sit on a single animal's card —
// a due list is inherently about several at once — so on the faces that have no
// Health tab it goes above the cards on the list tab, the only other surface that
// sees the whole group. Rows are tappable there and inert here, where the animal
// is already on screen.
export function DueList({ checkups, onPick }) {
  const due = checkups.filter(isDue)
  if (due.length === 0) return null

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ borderColor: '#BA751740', background: 'var(--c-nav)' }}>
      <p className="px-4 py-2 text-[12px] font-bold uppercase tracking-widest"
        style={{ color: '#BA7517', background: '#BA751710' }}>Checkups due</p>
      <div className="divide-y divide-[var(--c-border)]">
        {due.map(c => {
          const overdue = c.days < 0
          const Row     = onPick ? 'button' : 'div'
          return (
            <Row key={c.animal.id} onClick={onPick ? () => onPick(c.animal.id) : undefined}
              className="w-full flex items-center justify-between px-4 py-2.5 text-left">
              <div>
                <p className="text-sm font-semibold" style={{ color: 'var(--c-text)' }}>{animalLabel(c.animal)}</p>
                <p className="text-[12px]" style={{ color: 'var(--c-muted)' }}>Due {c.date}</p>
              </div>
              <span className="text-[12px] font-bold px-2 py-1 rounded-full"
                style={{ background: (overdue ? '#E24B4A' : '#BA7517') + '18', color: overdue ? '#E24B4A' : '#BA7517' }}>
                {overdue ? `${Math.abs(c.days)}d overdue` : `in ${c.days}d`}
              </span>
            </Row>
          )
        })}
      </div>
    </div>
  )
}

// One visit, rendered the same way wherever it shows up — the Health tab's history
// and the panel on a card are the same record, and letting them drift apart would
// mean two places to change when the wording changes. `framed` is the difference:
// a standalone card in the list, a divided row inside one.
export function VisitRow({ log: h, animalName, framed = true, onDelete }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {animalName && (
              <p className="text-sm font-semibold" style={{ color: 'var(--c-text)' }}>{animalName}</p>
            )}
            <HealthPill status={h.healthStatus} />
          </div>
          <p className="text-[12px] mt-0.5" style={{ color: 'var(--c-muted)' }}>{h.date}</p>
        </div>
        {onDelete && (
          <button onClick={onDelete} className="p-1 shrink-0" style={{ color: 'var(--c-muted)' }}>
            <Trash2 size={13} />
          </button>
        )}
      </div>

      {h.symptoms  && <p className="text-[13px] mt-2"    style={{ color: 'var(--c-text)'  }}>🩺 {h.symptoms}</p>}
      {h.treatment && <p className="text-[13px] mt-0.5"  style={{ color: 'var(--c-text)'  }}>💊 {h.treatment}</p>}
      {h.notes     && <p className="text-[12px] mt-0.5 italic" style={{ color: 'var(--c-faint)' }}>{h.notes}</p>}

      {(h.vetName || h.nextCheckup) && (
        <div className="mt-2 flex items-center gap-2 flex-wrap text-[12px]" style={{ color: 'var(--c-muted)' }}>
          {h.vetName && (
            <span className="px-1.5 py-0.5 rounded" style={{ background: 'var(--c-ghost)' }}>{h.vetName}</span>
          )}
          {h.nextCheckup && (
            <span className="px-1.5 py-0.5 rounded" style={{ background: 'var(--c-ghost)' }}>
              Next: {h.nextCheckup}
            </span>
          )}
        </div>
      )}
    </>
  )

  return framed
    ? <div className="p-4 rounded-2xl border" style={{ background: 'var(--c-nav)', borderColor: 'var(--c-border)' }}>{body}</div>
    : <div className="px-4 py-3">{body}</div>
}

// ── Add Visit Modal ───────────────────────────────────────────────────────────
// `preselect` is what a card passes: the visit is about the animal you tapped, so
// the picker opens on it. The picker itself stays, because the wrong card is an
// easy tap and correcting it should not mean closing the modal.
function AddHealthModal({ animals, preselect, onClose, onConfirm, saving }) {
  const [f, setF] = useState({
    livestockId: preselect || '', date: TODAY, healthStatus: 'healthy',
    symptoms: '', treatment: '', vetName: '', nextCheckup: '', notes: '',
  })
  const u = (k, v) => setF(p => ({ ...p, [k]: v }))

  return (
    <Modal title="Log a vet visit" onClose={onClose}>
      <FRow label="Animal *">
        <SelectField className={inp} value={f.livestockId} onChange={e => u('livestockId', e.target.value)}
          style={{ background: 'var(--c-ghost)' }}>
          <option value="">— Select animal —</option>
          {animals.filter(isActive).map(a => (
            <option key={a.id} value={a.id}>{animalLabel(a)} ({a.species})</option>
          ))}
        </SelectField>
      </FRow>

      <FRow label="Date">
        <input type="date" className={inp} value={f.date} onChange={e => u('date', e.target.value)} />
      </FRow>

      <FRow label="Condition after this visit">
        <div className="grid grid-cols-2 gap-2">
          {HEALTH_OPTIONS.map(([v, l]) => (
            <button key={v} onClick={() => u('healthStatus', v)}
              className="py-2 rounded-xl text-xs font-semibold border transition-colors"
              style={{
                background:  f.healthStatus === v ? '#8A9A5B18' : 'var(--c-ghost)',
                borderColor: f.healthStatus === v ? '#8A9A5B'   : 'var(--c-border)',
                color:       f.healthStatus === v ? '#8A9A5B'   : 'var(--c-muted)',
              }}>
              {l}
            </button>
          ))}
        </div>

      </FRow>

      <FRow label="Reason / Symptoms">
        <input className={inp} placeholder="e.g. Annual vaccination, mild fever"
          value={f.symptoms} onChange={e => u('symptoms', e.target.value)} />
      </FRow>

      <FRow label="Treatment given">
        <input className={inp} placeholder="e.g. FMD + HS vaccine"
          value={f.treatment} onChange={e => u('treatment', e.target.value)} />
      </FRow>

      <div className="grid grid-cols-2 gap-3">
        <FRow label="Vet name">
          <input className={inp} placeholder="e.g. Dr. Ramesh"
            value={f.vetName} onChange={e => u('vetName', e.target.value)} />
        </FRow>
        <FRow label="Next checkup">
          <input type="date" className={inp} value={f.nextCheckup}
            onChange={e => u('nextCheckup', e.target.value)} />
        </FRow>
      </div>


      <FRow label="Notes">
        <input className={inp} placeholder="Optional"
          value={f.notes} onChange={e => u('notes', e.target.value)} />
      </FRow>

      <button onClick={() => f.livestockId && onConfirm(f)} disabled={saving || !f.livestockId}
        className="w-full btn-primary">
        {saving ? 'Saving…' : 'Save visit'}
      </button>
    </Modal>
  )
}

// ── Health Tab ────────────────────────────────────────────────────────────────
// The one home for health on every livestock page (7 Dec). Scoped to the group
// on screen — a dog's vaccination record has no business in the buffalo shed's
// history — but one vet trip really does cover the buffalo and the dog, so the
// whole farm is one tap away. `focusId` is the card's Health button: the tab
// opens filtered to that animal.
export default function HealthTab({ animals, allAnimals, face, focusId }) {
  const { livestockHealthLogs, addLivestockHealthLog, deleteLivestockHealthLog } = useAppStore(s => ({
    livestockHealthLogs:     s.livestockHealthLogs,
    addLivestockHealthLog:   s.addLivestockHealthLog,
    deleteLivestockHealthLog: s.deleteLivestockHealthLog,
  }))
  const [showAdd, setShowAdd] = useState(false)
  const [saving,  setSaving]  = useState(false)
  const [filter,  setFilter]  = useState(focusId && animals.some(a => a.id === focusId) ? focusId : 'all')
  const [wide,    setWide]    = useState(false)

  const inScope   = wide ? allAnimals.filter(isActive) : animals
  const scopeIds  = new Set(inScope.map(a => a.id))
  const scopeLogs = livestockHealthLogs
    .filter(h => scopeIds.has(h.livestockId))
    .sort((x, y) => (x.date < y.date ? 1 : -1))

  const checkups = pendingCheckups(inScope, livestockHealthLogs)
  const logs     = filter === 'all' ? scopeLogs : scopeLogs.filter(h => h.livestockId === filter)
  const unwell   = inScope.filter(a => a.healthStatus && a.healthStatus !== 'healthy').length
  const due      = checkups.filter(isDue).length

  // Widening or narrowing invalidates a single-animal filter, so drop it.
  const setScope = v => { setWide(v); setFilter('all') }

  async function confirmAdd(form) {
    setSaving(true)
    try { await addLivestockHealthLog(form); setShowAdd(false) }
    catch (e) { alert('Save failed: ' + e.message) }
    finally { setSaving(false) }
  }

  async function confirmDelete(id) {
    if (!confirm('Delete this visit record?')) return
    try { await deleteLivestockHealthLog(id) } catch (e) { alert(e.message) }
  }

  return (
    <div className="space-y-3 pb-4">
      <StatGrid items={[
        { label: 'Vet visits',   value: scopeLogs.length, color: '#8A9A5B' },
        { label: 'Checkups due', value: due,    color: due    ? '#BA7517' : '#8A9A5B' },
        { label: 'Not healthy',  value: unwell, color: unwell ? '#E24B4A' : '#8A9A5B' },
      ]} />

      <AddButton onClick={() => setShowAdd(true)}>Log a vet visit</AddButton>

      {/* Scope — this page's animals, or every animal on the farm */}
      <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'var(--c-ghost)' }}>
        {[[false, face.title], [true, 'All animals']].map(([v, label]) => (
          <button key={label} onClick={() => setScope(v)}
            className="flex-1 py-1.5 rounded-lg text-[13px] font-semibold transition-all"
            style={wide === v
              ? { background: 'var(--c-nav)', color: 'var(--c-text)', boxShadow: '0 1px 2px rgba(0,0,0,0.12)' }
              : { background: 'transparent', color: 'var(--c-muted)' }}>
            {label}
          </button>
        ))}
      </div>

      <DueList checkups={checkups} onPick={id => setFilter(id)} />

      {inScope.length > 0 && (
        <FilterSelect value={filter} onChange={setFilter} title="Animal"
          options={[['all', wide ? 'All animals' : `All ${face.title.toLowerCase()}`], ...inScope.map(a => [a.id, animalLabel(a)])]} />
      )}

      {logs.length === 0 ? (
        <div className="text-center py-10">
          <Stethoscope size={28} style={{ color: 'var(--c-faint)' }} className="mx-auto mb-2" />
          <p className="text-sm" style={{ color: 'var(--c-muted)' }}>
            {filter === 'all' ? 'No vet visits recorded' : 'No visits for this animal'}
          </p>
        </div>
      ) : (
        logs.map(h => (
          <VisitRow key={h.id} log={h}
            animalName={animalLabel(inScope.find(a => a.id === h.livestockId)) || 'Unknown animal'}
            onDelete={() => confirmDelete(h.id)} />
        ))
      )}

      {showAdd && (
        <AddHealthModal animals={inScope} preselect={filter !== 'all' ? filter : undefined}
          onClose={() => setShowAdd(false)} onConfirm={confirmAdd} saving={saving} />
      )}
    </div>
  )
}
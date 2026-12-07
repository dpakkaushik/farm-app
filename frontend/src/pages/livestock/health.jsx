// Livestock health: the vet-visit record and the checkup it leaves behind.
//
// The rules — who is unwell, whose checkup is overdue or near, in what order —
// live in lib/livestockHealth.js (tested). This file draws them:
//
//   HealthTab        what needs attention first, then everyone's last/next
//                    visit, then the history
//   HealthSummary    one animal's status, last visit, next checkup — the
//                    detail page and the tab's single-animal view share it
//   AddHealthModal   the visit form; the page shell owns the one instance
//
// A flock is one record with one status, so a flock's visit covers the flock —
// the words say "flock", the figures stay per record.
import React, { useState } from 'react'
import { Trash2, Stethoscope, AlertTriangle, CheckCircle2, X } from 'lucide-react'
import FilterSelect from '../../components/FilterSelect'
import AddButton from '../../components/AddButton'
import StatGrid from '../../components/StatGrid'
import { CardThumb, CardChip } from '../../components/RegisterCard'
import { useAppStore } from '../../store'
import SelectField from '../../components/SelectField'
import {
  attentionList, healthSummary, healthCounts, checkupWords, agoWords, DUE_SOON_DAYS,
  dayLabel,
} from '../../lib/livestockHealth'
import {
  Modal, FRow, HealthPill, inp, TODAY, HEALTH_OPTIONS, HEALTH_STYLE,
  animalLabel, daysFromToday, isActive, isPoultry, speciesEmoji,
} from './ui'

// Every active animal's outstanding checkup (the latest visit's), soonest first.
// Kept for the card chips' callers.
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

export { DUE_SOON_DAYS }
export const isDue = c => c.days <= DUE_SOON_DAYS

const RED = '#E24B4A', AMBER = '#BA7517', SAGE = '#8A9A5B'
const checkupColor = s => s.checkup === 'overdue' ? RED : s.checkup === 'due' ? AMBER : 'var(--c-sub)'

/** The chips that say what is wrong — the same on a card, a row and the detail page. */
export function HealthChips({ summary: s, showHealthy = false }) {
  const h = HEALTH_STYLE[s.status] || HEALTH_STYLE.healthy
  return (
    <>
      {(s.unwell || showHealthy) && <CardChip color={h.color}>{h.label}</CardChip>}
      {(s.checkup === 'overdue' || s.checkup === 'due') && (
        <CardChip color={s.checkup === 'overdue' ? RED : AMBER}>
          checkup {checkupWords(s.nextDays)}
        </CardChip>
      )}
    </>
  )
}

// The strip under the page head when anything needs care: the most urgent
// animal by name, and how many more. Opens the Health tab.
export function CheckupBanner({ attention, onOpen }) {
  if (!attention?.length) return null
  const { animal, summary: s } = attention[0]
  const color = s.unwell || s.checkup === 'overdue' ? RED : AMBER
  const what  = s.unwell
    ? (HEALTH_STYLE[s.status]?.label || '').replace(/^\S+\s/, '').toLowerCase()
    : `checkup ${checkupWords(s.nextDays)}`
  return (
    <button onClick={onOpen}
      className="w-full mt-2 flex items-center gap-2 px-3 py-2 rounded-xl text-left"
      style={{ background: color + '14', border: `1px solid ${color}40` }}>
      <AlertTriangle size={14} style={{ color, flexShrink: 0 }} />
      <p className="text-[13px] font-semibold flex-1 truncate" style={{ color }}>
        {animalLabel(animal)} · {what}{attention.length > 1 ? ` · +${attention.length - 1} more` : ''}
      </p>
      <span className="text-[12px] font-bold" style={{ color }}>View</span>
    </button>
  )
}

/** One animal's health at a glance: status, last visit, next checkup, visits. */
export function HealthSummary({ animal, summary: s, onLog }) {
  const last = s.lastVisit
  const cells = [
    { label: 'Last visit', value: last ? agoWords(s.lastDays) : 'None', sub: last ? dayLabel(last.date) : '—' },
    { label: 'Next checkup', value: s.next ? checkupWords(s.nextDays) : 'Not set', sub: s.next ? dayLabel(s.next) : '—', color: checkupColor(s) },
    { label: 'Visits', value: s.visits, sub: last?.vetName || ' ' },
  ]
  const h = HEALTH_STYLE[s.status] || HEALTH_STYLE.healthy
  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: 'var(--c-nav)', borderColor: s.unwell ? `${h.color}55` : 'var(--c-border)' }}>
      <div className="flex items-center gap-2 px-4 pt-3 pb-2">
        <span className="text-[13px] font-bold px-2.5 py-1 rounded-full" style={{ background: h.color + '1F', color: h.color }}>{h.label}</span>
        {animal && isPoultry(animal) && <span className="text-[12px]" style={{ color: 'var(--c-muted)' }}>whole flock</span>}
        {onLog && (
          <button onClick={onLog} className="ml-auto flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border"
            style={{ background: '#8A9A5B18', borderColor: '#8A9A5B40', color: SAGE }}>
            <Stethoscope size={12} />Log visit
          </button>
        )}
      </div>
      <div className="grid grid-cols-3 gap-px mx-4 mb-3 rounded-xl overflow-hidden border"
        style={{ background: 'var(--c-border)', borderColor: 'var(--c-border)' }}>
        {cells.map(c => (
          <div key={c.label} className="px-1.5 py-2 text-center min-w-0" style={{ background: 'var(--c-nav)' }}>
            <p className="text-[10px] font-semibold uppercase tracking-wide truncate" style={{ color: 'var(--c-faint)' }}>{c.label}</p>
            <p className="text-[14px] font-bold truncate" style={{ color: c.color || 'var(--c-text)' }}>{c.value}</p>
            <p className="text-[11px] truncate" style={{ color: 'var(--c-faint)' }}>{c.sub}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

// One visit, rendered the same way wherever it shows up. `framed` is the
// difference: a standalone card in the list, a divided row inside one.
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
          <p className="text-[12px] mt-0.5" style={{ color: 'var(--c-muted)' }}>{dayLabel(h.date)}</p>
        </div>
        {onDelete && (
          <button onClick={onDelete} className="p-1 shrink-0" style={{ color: 'var(--c-muted)' }} aria-label="Delete visit">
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
              Next: {dayLabel(h.nextCheckup)}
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
// `preselect` is the animal the visit was started from. The picker stays, because
// the wrong card is an easy tap and correcting it should not mean closing the form.
export function AddHealthModal({ animals, preselect, onClose, onConfirm, saving }) {
  const [f, setF] = useState({
    livestockId: preselect || '', date: TODAY, healthStatus: 'healthy',
    symptoms: '', treatment: '', vetName: '', nextCheckup: '', notes: '',
  })
  const u = (k, v) => setF(p => ({ ...p, [k]: v }))
  const picked = animals.find(a => a.id === f.livestockId)
  const flock  = picked ? isPoultry(picked) : animals.length > 0 && animals.every(isPoultry)

  return (
    <Modal title="Log a vet visit" subtitle={picked ? animalLabel(picked) : undefined} onClose={onClose}>
      <FRow label={flock ? 'Flock *' : 'Animal *'}>
        <SelectField className={inp} value={f.livestockId} onChange={e => u('livestockId', e.target.value)}>
          <option value="">— Select —</option>
          {animals.filter(isActive).map(a => (
            <option key={a.id} value={a.id}>{animalLabel(a)} ({a.species})</option>
          ))}
        </SelectField>
      </FRow>

      <FRow label="Date">
        <input type="date" className={inp} value={f.date} onChange={e => u('date', e.target.value)} />
      </FRow>

      <FRow label={flock ? 'Flock after this visit' : 'Condition after this visit'}>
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
        <input className={inp} placeholder={flock ? 'e.g. 4 birds off feed, vaccination' : 'e.g. Annual vaccination, mild fever'}
          value={f.symptoms} onChange={e => u('symptoms', e.target.value)} />
      </FRow>

      <FRow label="Treatment given">
        <input className={inp} placeholder={flock ? 'e.g. Ranikhet vaccine in water' : 'e.g. FMD + HS vaccine'}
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

function SectionHead({ children, right }) {
  return (
    <div className="flex items-center justify-between pt-1">
      <p className="text-[12px] font-bold uppercase tracking-wide" style={{ color: 'var(--c-muted)' }}>{children}</p>
      {right}
    </div>
  )
}

// One animal in the Health tab's lists: photo, name, what is wrong, when it
// was last seen. Tap opens its detail page; the button logs a visit for it.
function HealthRow({ animal, summary: s, onOpen, onLog }) {
  const last = s.lastVisit
  const sub = [
    last ? `Seen ${agoWords(s.lastDays)}` : 'No visit on record',
    s.next && s.checkup === 'later' ? `next ${s.next}` : null,
    isPoultry(animal) ? `${animal.currentCount ?? 0} birds` : null,
  ].filter(Boolean).join(' · ')
  return (
    <div onClick={() => onOpen(animal)} role="button"
      className="flex items-center gap-3 px-3 py-2.5 cursor-pointer active:bg-[var(--c-ghost)]">
      <CardThumb photoUrl={animal.photoUrl} emoji={speciesEmoji(animal)} alt={animal.name} size={44} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold truncate" style={{ color: 'var(--c-text)' }}>{animalLabel(animal)}</p>
        <p className="text-[12px] truncate" style={{ color: 'var(--c-muted)' }}>{sub}</p>
        {s.attention && <div className="flex items-center gap-1 flex-wrap mt-1"><HealthChips summary={s} /></div>}
      </div>
      {onLog && (
        <button onClick={e => { e.stopPropagation(); onLog(animal) }} aria-label={`Log visit for ${animalLabel(animal)}`}
          className="shrink-0 w-9 h-9 flex items-center justify-center rounded-xl border"
          style={{ background: '#8A9A5B18', borderColor: '#8A9A5B40', color: SAGE }}>
          <Stethoscope size={15} />
        </button>
      )}
    </div>
  )
}

function ListCard({ children, tint }) {
  return (
    <div className="rounded-2xl border overflow-hidden divide-y divide-[var(--c-border)]"
      style={{ background: 'var(--c-nav)', borderColor: tint ? `${tint}40` : 'var(--c-border)' }}>
      {children}
    </div>
  )
}

// ── Health Tab ────────────────────────────────────────────────────────────────
// Scoped to the group on screen, with the whole farm one tap away (one vet trip
// covers the buffalo and the dog). `focusId` is ?animal=: the tab opens on that
// animal — its summary, then its visits.
export default function HealthTab({ animals, allAnimals, face, focusId, onLogVisit, onOpen }) {
  const { livestockHealthLogs, deleteLivestockHealthLog } = useAppStore(s => ({
    livestockHealthLogs:      s.livestockHealthLogs,
    deleteLivestockHealthLog: s.deleteLivestockHealthLog,
  }))
  const [filter, setFilter] = useState(focusId && animals.some(a => a.id === focusId) ? focusId : 'all')
  const [wide,   setWide]   = useState(false)

  const inScope   = wide ? allAnimals.filter(isActive) : animals
  const scopeIds  = new Set(inScope.map(a => a.id))
  const scopeLogs = livestockHealthLogs
    .filter(h => scopeIds.has(h.livestockId))
    .sort((x, y) => (x.date < y.date ? 1 : -1))

  const counts    = healthCounts(inScope, livestockHealthLogs)
  const attention = attentionList(inScope, livestockHealthLogs)
  const flagged   = new Set(attention.map(e => e.animal.id))
  const others    = inScope.filter(a => !flagged.has(a.id))
    .map(animal => ({ animal, summary: healthSummary(animal, livestockHealthLogs) }))
  const focused   = filter !== 'all' ? inScope.find(a => a.id === filter) : null
  const logs      = filter === 'all' ? scopeLogs : scopeLogs.filter(h => h.livestockId === filter)

  // Widening or narrowing invalidates a single-animal filter, so drop it.
  const setScope = v => { setWide(v); setFilter('all') }
  const logFor   = a => onLogVisit?.(a?.id, inScope)

  async function confirmDelete(id) {
    if (!confirm('Delete this visit record?')) return
    try { await deleteLivestockHealthLog(id) } catch (e) { alert(e.message) }
  }

  const due = counts.overdue + counts.dueSoon

  return (
    <div className="space-y-3 pb-4">
      <StatGrid items={[
        { label: 'Unwell',       value: counts.unwell,  color: counts.unwell  ? RED   : SAGE },
        { label: 'Overdue',      value: counts.overdue, color: counts.overdue ? RED   : SAGE },
        { label: 'Due in 14d',   value: counts.dueSoon, color: counts.dueSoon ? AMBER : SAGE },
      ]} />

      <AddButton onClick={() => logFor(focused)}>Log a vet visit</AddButton>

      {/* Scope — this group, or every animal on the farm */}
      <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'var(--c-ghost)' }}>
        {[[false, face.title], [true, 'All livestock']].map(([v, label]) => (
          <button key={label} onClick={() => setScope(v)}
            className="flex-1 py-1.5 rounded-lg text-[13px] font-semibold transition-all"
            style={wide === v
              ? { background: 'var(--c-nav)', color: 'var(--c-text)', boxShadow: '0 1px 2px rgba(0,0,0,0.12)' }
              : { background: 'transparent', color: 'var(--c-muted)' }}>
            {label}
          </button>
        ))}
      </div>

      {focused ? (
        <>
          <SectionHead right={
            <button onClick={() => setFilter('all')} className="flex items-center gap-1 text-[12px] font-semibold" style={{ color: 'var(--c-muted)' }}>
              <X size={12} />Everyone
            </button>
          }>{animalLabel(focused)}</SectionHead>
          <HealthSummary animal={focused} summary={healthSummary(focused, livestockHealthLogs)} onLog={() => logFor(focused)} />
        </>
      ) : inScope.length > 0 && (
        <>
          {attention.length > 0 ? (
            <>
              <SectionHead>Needs attention · {attention.length}</SectionHead>
              <ListCard tint={due || counts.unwell ? AMBER : undefined}>
                {attention.map(e => (
                  <HealthRow key={e.animal.id} {...e} onOpen={onOpen} onLog={logFor} />
                ))}
              </ListCard>
            </>
          ) : (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl"
              style={{ background: '#8A9A5B14', border: '1px solid #8A9A5B33' }}>
              <CheckCircle2 size={15} style={{ color: SAGE }} />
              <p className="text-[13px] font-semibold" style={{ color: SAGE }}>All well · no checkup due</p>
            </div>
          )}

          {others.length > 0 && (
            <>
              <SectionHead>{attention.length ? 'Everyone else' : (wide ? 'All livestock' : face.title)} · {others.length}</SectionHead>
              <ListCard>
                {others.map(e => (
                  <HealthRow key={e.animal.id} {...e} onOpen={onOpen} onLog={logFor} />
                ))}
              </ListCard>
            </>
          )}
        </>
      )}

      <SectionHead>Visit history · {logs.length}</SectionHead>
      {inScope.length > 0 && !focused && scopeLogs.length > 0 && (
        <FilterSelect value={filter} onChange={setFilter} title="Animal"
          options={[['all', wide ? 'All livestock' : `All ${face.title.toLowerCase()}`], ...inScope.map(a => [a.id, animalLabel(a)])]} />
      )}

      {logs.length === 0 ? (
        <div className="text-center py-8">
          <Stethoscope size={26} style={{ color: 'var(--c-faint)' }} className="mx-auto mb-2" />
          <p className="text-sm" style={{ color: 'var(--c-muted)' }}>No vet visits recorded</p>
        </div>
      ) : (
        logs.map(h => (
          <VisitRow key={h.id} log={h}
            animalName={focused ? null : (animalLabel(inScope.find(a => a.id === h.livestockId)) || 'Unknown animal')}
            onDelete={() => confirmDelete(h.id)} />
        ))
      )}
    </div>
  )
}

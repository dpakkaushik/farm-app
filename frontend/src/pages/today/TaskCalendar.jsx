import React, { useState, useMemo } from 'react'
import { ChevronLeft, ChevronRight, ChevronDown, AlertTriangle, ClipboardList } from 'lucide-react'
import { ScheduledCard, BundleSections } from './DayCard'
import {
  buildMonthGrid, monthOf, monthLabel, prevMonth, nextMonth,
  cropColorMap, groupTasksByDate, dateDots, filterByCrop,
  overdueTasks, tasksOn, taskStatus, cropChips, dayHeading, OVERDUE_RED,
} from '../../lib/taskCalendar'

const RECORD_BLUE = '#4169E1'
const SAGE = '#8A9A5B'

// The Farm Calendar (owner, 7 Dec: "calender to complicated … fix options and
// details fix look and make it better"). The four tabs, the dropdown filter and
// the legend row are gone. What is left:
//
//   a red Overdue strip — only when something was missed; opens to Mark Done rows
//   crop chips          — only when more than one crop has tasks
//   one month grid      — a dot per crop's task (red if missed), blue if recorded
//   the tapped day      — its tasks (Mark Done on today's) and what was recorded,
//                         with Open In Feed for the full day
//
//   historyDates: Set of 'YYYY-MM-DD' that have records
//   bundleFor:    (dateStr) => day bundle from the live store slices
//   onOpenDay:    (dateStr) => void — the feed filtered to that one day
export default function TaskCalendar({ tasks, todayStr, onMarkDone, historyDates, bundleFor, onOpenDay }) {
  const [ym, setYm]             = useState(monthOf(todayStr))
  const [selected, setSelected] = useState(todayStr)
  const [crop, setCrop]         = useState('all')
  const [showLate, setShowLate] = useState(false)

  const colorMap = useMemo(() => cropColorMap(tasks.map(t => t.cropName)), [tasks])
  const chips    = useMemo(() => cropChips(tasks), [tasks])
  const shown    = useMemo(() => filterByCrop(tasks, crop), [tasks, crop])
  const byDate   = useMemo(() => groupTasksByDate(shown), [shown])
  const grid     = useMemo(() => buildMonthGrid(ym), [ym])
  const late     = useMemo(() => overdueTasks(shown, todayStr), [shown, todayStr])
  const dayTasks = useMemo(() => tasksOn(shown, selected), [shown, selected])
  const bundle   = useMemo(() => (bundleFor ? bundleFor(selected) : null), [bundleFor, selected])
  const recorded = !!bundle && !bundle.isEmpty

  const goToday = () => { setYm(monthOf(todayStr)); setSelected(todayStr) }
  const awayFromToday = ym !== monthOf(todayStr) || selected !== todayStr

  return (
    <div className="space-y-3">

      {/* Missed tasks — a strip, not a tab */}
      {late.length > 0 && (
        <div className="rounded-2xl border overflow-hidden" style={{ background: OVERDUE_RED + '12', borderColor: OVERDUE_RED + '40' }}>
          <button onClick={() => setShowLate(o => !o)} className="w-full flex items-center gap-2 px-3 h-11 text-left">
            <AlertTriangle size={16} style={{ color: OVERDUE_RED }} />
            <span className="flex-1 text-[14px] font-bold" style={{ color: OVERDUE_RED }}>
              {late.length} Overdue {late.length === 1 ? 'Task' : 'Tasks'}
            </span>
            <ChevronDown size={16} style={{ color: OVERDUE_RED, transform: showLate ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }} />
          </button>
          {showLate && (
            <div className="px-3 pb-1 divide-y" style={{ borderTop: `1px solid ${OVERDUE_RED}30` }}>
              {late.map(t => (
                <div key={t.id} style={{ borderColor: 'var(--c-border)' }}>
                  <ScheduledCard task={t} status="overdue" onDone={onMarkDone ? () => onMarkDone(t) : undefined} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Crop chips */}
      {chips.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4" data-no-ptr>
          {[{ name: 'all', label: 'All Crops', color: SAGE }, ...chips.map(c => ({ ...c, label: c.name }))].map(c => {
            const on = crop === c.name
            return (
              <button key={c.name} onClick={() => setCrop(c.name)}
                className="shrink-0 flex items-center gap-1.5 h-8 px-3 rounded-full border text-[12.5px] font-semibold"
                style={on
                  ? { background: c.color + '24', borderColor: c.color, color: 'var(--c-text)' }
                  : { background: 'transparent', borderColor: 'var(--c-border-md)', color: 'var(--c-muted)' }}>
                {c.name !== 'all' && <span className="w-2 h-2 rounded-full" style={{ background: c.color }} />}
                {c.label}
              </button>
            )
          })}
        </div>
      )}

      {/* Month */}
      <div className="rounded-2xl border p-3" style={{ background: 'var(--c-card)', borderColor: 'var(--c-border)' }}>
        <div className="flex items-center gap-1 mb-2">
          <p className="flex-1 text-[15px] font-bold pl-1" style={{ color: 'var(--c-text)' }}>{monthLabel(ym)}</p>
          {awayFromToday && (
            <button onClick={goToday} className="h-8 px-3 rounded-full text-[12px] font-semibold mr-1"
              style={{ background: SAGE + '1F', color: SAGE }}>Today</button>
          )}
          <button onClick={() => setYm(prevMonth(ym))} aria-label="Previous month"
            className="w-8 h-8 flex items-center justify-center rounded-full" style={{ background: 'var(--c-ghost)', color: 'var(--c-sub)' }}>
            <ChevronLeft size={16} />
          </button>
          <button onClick={() => setYm(nextMonth(ym))} aria-label="Next month"
            className="w-8 h-8 flex items-center justify-center rounded-full" style={{ background: 'var(--c-ghost)', color: 'var(--c-sub)' }}>
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="grid grid-cols-7">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
            <p key={i} className="text-center text-[11px] font-bold py-1" style={{ color: 'var(--c-faint)' }}>{d}</p>
          ))}
          {grid.flat().map(cell => {
            const dots       = dateDots(byDate[cell.dateStr], cell.dateStr, todayStr, colorMap).slice(0, 2)
            const isToday    = cell.dateStr === todayStr
            const isSelected = cell.dateStr === selected
            const hasRecord  = !!historyDates?.has(cell.dateStr)
            return (
              <button key={cell.dateStr} onClick={() => setSelected(cell.dateStr)}
                className="h-11 flex flex-col items-center justify-center gap-[3px]"
                style={{ opacity: cell.inMonth ? 1 : 0.3 }}>
                <span className="w-8 h-8 rounded-full flex items-center justify-center text-[13.5px] font-semibold tabular-nums"
                  style={isToday
                    ? { background: SAGE, color: '#fff', fontWeight: 700 }
                    : isSelected
                      ? { boxShadow: `inset 0 0 0 2px ${SAGE}`, color: 'var(--c-text)', fontWeight: 700 }
                      : { color: 'var(--c-sub)' }}>
                  {Number(cell.dateStr.slice(8))}
                </span>
                <span className="flex gap-[3px] h-[5px]">
                  {dots.map((c, i) => <span key={i} className="w-[5px] h-[5px] rounded-full" style={{ background: c }} />)}
                  {hasRecord && <span className="w-[5px] h-[5px] rounded-full" style={{ background: RECORD_BLUE }} />}
                </span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center justify-center gap-4 pt-2 mt-1 border-t text-[11px] font-semibold"
          style={{ borderColor: 'var(--c-border)', color: 'var(--c-faint)' }}>
          <span className="flex items-center gap-1.5"><span className="w-[6px] h-[6px] rounded-full" style={{ background: SAGE }} />Task</span>
          <span className="flex items-center gap-1.5"><span className="w-[6px] h-[6px] rounded-full" style={{ background: OVERDUE_RED }} />Missed</span>
          <span className="flex items-center gap-1.5"><span className="w-[6px] h-[6px] rounded-full" style={{ background: RECORD_BLUE }} />Recorded</span>
        </div>
      </div>

      {/* The tapped day */}
      <div className="rounded-2xl border px-3.5 pt-3 pb-2 space-y-2" style={{ background: 'var(--c-card)', borderColor: 'var(--c-border)' }}>
        <p className="text-[15px] font-bold" style={{ color: 'var(--c-text)' }}>{dayHeading(selected, todayStr)}</p>

        {dayTasks.length > 0 && (
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--c-faint)' }}>
              Tasks · {dayTasks.length}
            </p>
            <div className="divide-y">
              {dayTasks.map(t => (
                <div key={t.id} style={{ borderColor: 'var(--c-border)' }}>
                  <ScheduledCard task={t} status={taskStatus(t.dateStr, todayStr)}
                    onDone={onMarkDone ? () => onMarkDone(t) : undefined} />
                </div>
              ))}
            </div>
          </div>
        )}

        {recorded && <BundleSections bundle={bundle} />}

        {dayTasks.length === 0 && !recorded && (
          <p className="text-[13px] py-3 text-center" style={{ color: 'var(--c-faint)' }}>Nothing on this day</p>
        )}

        {recorded && onOpenDay && (
          <button onClick={() => onOpenDay(selected)} className="row-btn w-full mb-1.5"
            style={{ background: RECORD_BLUE + '14', color: RECORD_BLUE }}>
            <ClipboardList size={14} /> Open In Feed
          </button>
        )}
      </div>
    </div>
  )
}

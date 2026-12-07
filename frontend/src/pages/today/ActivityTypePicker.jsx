import React from 'react'
import ActivityIcon from '../../components/ActivityIcon'

// The Log Activity type choice as a grid of icon tiles — one tap, no dropdown
// sheet to open first. Each tile wears the same icon the Activity master and
// the day cards show (lib/activityIcons), a custom type's own emoji included.
//
//   <ActivityTypePicker types={activityTypes} value={actType} onChange={changeActType} />
//
// `value` is the type's `name` (the code activity_logs stores), as before.
export default function ActivityTypePicker({ types = [], value, onChange }) {
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {types.map(t => {
        const on = t.name === value
        return (
          <button key={t.name} type="button" onClick={() => onChange(t.name)} aria-pressed={on}
            className="flex flex-col items-center gap-1 px-1 pt-2 pb-1.5 rounded-xl border min-w-0 transition-colors"
            style={on
              ? { background: '#8A9A5B1A', borderColor: '#8A9A5B' }
              : { background: 'var(--c-card)', borderColor: 'var(--c-border)' }}>
            <ActivityIcon type={t} size={34} />
            <span className="text-[11px] font-semibold leading-tight text-center w-full line-clamp-2"
              style={{ color: on ? 'var(--c-text)' : 'var(--c-muted)' }}>{t.label}</span>
          </button>
        )
      })}
    </div>
  )
}

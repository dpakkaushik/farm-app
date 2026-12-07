import { AlertTriangle, CalendarClock, CloudRain, HeartPulse, PackageX, Wallet, ChevronRight } from 'lucide-react'

// Today's few lines of what needs you (lib/morningBrief.js decides which).
// Each line is a door: tap it and you land where the job is done.
const ICONS = { overdue: AlertTriangle, today: CalendarClock, rain: CloudRain, unwell: HeartPulse, checkup: HeartPulse, stock: PackageX, dues: Wallet }
const TONE  = { danger: '#E24B4A', warn: '#BA7517', info: '#4169E1', ok: '#8A9A5B' }

export default function MorningBrief({ lines, onOpen }) {
  if (!lines?.length) return null
  return (
    <div className="mx-4 mb-3 rounded-2xl border overflow-hidden" style={{ background: 'var(--c-card)', borderColor: 'var(--c-border)' }}>
      {lines.map((l, i) => {
        const Icon = ICONS[l.key] || AlertTriangle
        const c = TONE[l.tone] || TONE.ok
        return (
          <button key={l.key} onClick={() => onOpen(l.to)}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-left ${i ? 'border-t' : ''}`}
            style={{ borderColor: 'var(--c-border)' }}>
            <span className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${c}1F`, color: c }}>
              <Icon size={16} strokeWidth={2.2} />
            </span>
            <span className="flex-1 min-w-0 text-[14px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>{l.text}</span>
            <ChevronRight size={16} style={{ color: 'var(--c-faint)' }} />
          </button>
        )
      })}
    </div>
  )
}

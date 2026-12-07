import { useState } from 'react'
import {
  Mail, Bug, Lightbulb, ChevronDown, LandPlot, Wheat, HardHat, Scale, Tractor, Smartphone,
  RefreshCw, Info, Sprout, Truck,
} from 'lucide-react'

// Help & Support — the profile drawer's panel (12th round: "better reimagined
// about and help and should be renamed as Help & Support"):
//
//   hero      — the app, its version
//   contact   — three doors, each a pre-addressed email: help, a problem, an idea
//   how do I  — one line per common task, tap to open
//   about     — version and where the data lives
//
// The email opens the phone's own mail app; nothing is sent from here.
const SUPPORT_EMAIL = 'deepakkaushik@pallitrans.com'
const APP_VERSION   = '0.1.0'

const mail = (subject, body = '') =>
  `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ''}`

const deviceNote = () =>
  `\n\n—\nApp ${APP_VERSION} · ${typeof window !== 'undefined' ? window.location.pathname : ''} · ${typeof navigator !== 'undefined' ? navigator.userAgent : ''}`

const HOW_TO = [
  { Icon: LandPlot, q: 'Add a plot',            a: 'Menu → Masters → Plots → Add plot, then tap its four corners on the map.' },
  { Icon: Sprout,   q: 'Start a crop',          a: 'Harvest → New cycle. Pick the plot, crop and sowing date.' },
  { Icon: Wheat,    q: 'Record a harvest',      a: 'Harvest → the crop\'s card → Record harvest.' },
  { Icon: HardHat,  q: 'Pay a worker',          a: 'People → Salary → the worker\'s card → Pay.' },
  { Icon: Scale,    q: 'Enter opening balances',a: 'Menu → Masters → Opening balances.' },
  { Icon: Truck,    q: 'Add or edit a vendor',  a: 'Menu → Masters → Vendors. Pay them in Ledger → Money Out → Vendor Khata.' },
  { Icon: Tractor,  q: 'Switch or add a farm',  a: 'Menu → tap the farm under your name.' },
  { Icon: RefreshCw,q: 'See the latest figures',a: 'Pull down at the top of any page.' },
  { Icon: Smartphone, q: 'Back swipe or vibration not working', a: 'Install the newest app build; these need it.' },
]

function Door({ href, Icon, color, title }) {
  return (
    <a href={href} className="flex flex-col items-center gap-1.5 rounded-2xl border px-2 pt-3 pb-2.5 active:scale-95 transition-transform"
      style={{ background: 'var(--c-card)', borderColor: 'var(--c-border)', textDecoration: 'none' }}>
      <span className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${color}22`, color }}>
        <Icon size={19} />
      </span>
      <span className="text-[12px] font-semibold text-center leading-tight" style={{ color: 'var(--c-text)' }}>{title}</span>
    </a>
  )
}

export function AboutContent() {
  const [open, setOpen] = useState(null)
  return (
    <div className="space-y-5 pb-2">
      {/* Hero */}
      <div className="rounded-3xl p-5 flex items-center gap-4"
        style={{ background: 'linear-gradient(135deg, #8A9A5B 0%, #6f7d45 100%)' }}>
        <span className="w-14 h-14 rounded-2xl flex items-center justify-center text-[30px] shrink-0"
          style={{ background: 'rgba(255,255,255,0.18)' }}>🌾</span>
        <div className="min-w-0">
          <p className="font-display text-[20px] font-extrabold text-white leading-tight">Farm Manager</p>
          <p className="text-[12px] text-white/80">Version {APP_VERSION}</p>
        </div>
      </div>

      {/* Contact */}
      <div>
        <p className="form-label">Contact us</p>
        <div className="grid grid-cols-3 gap-2">
          <Door href={mail('Farm Manager — help', deviceNote())}      Icon={Mail}      color="#8A9A5B" title="Get help" />
          <Door href={mail('Farm Manager — a problem', deviceNote())} Icon={Bug}       color="#E24B4A" title="Report a problem" />
          <Door href={mail('Farm Manager — an idea')}                 Icon={Lightbulb} color="#BA7517" title="Suggest an idea" />
        </div>
        <p className="text-[12px] text-center mt-2" style={{ color: 'var(--c-faint)' }}>{SUPPORT_EMAIL}</p>
      </div>

      {/* How do I */}
      <div>
        <p className="form-label">How do I…</p>
        <div className="rounded-2xl border overflow-hidden" style={{ borderColor: 'var(--c-border)', background: 'var(--c-card)' }}>
          {HOW_TO.map((h, i) => {
            const on = open === i
            return (
              <div key={h.q} className={i ? 'border-t' : ''} style={{ borderColor: 'var(--c-border)' }}>
                <button onClick={() => setOpen(on ? null : i)} className="w-full flex items-center gap-3 px-3 h-12 text-left">
                  <h.Icon size={16} className="shrink-0" style={{ color: '#8A9A5B' }} />
                  <span className="flex-1 min-w-0 truncate text-[13px] font-semibold" style={{ color: 'var(--c-text)' }}>{h.q}</span>
                  <ChevronDown size={15} className="shrink-0 transition-transform" style={{ color: 'var(--c-faint)', transform: on ? 'rotate(180deg)' : 'none' }} />
                </button>
                {on && <p className="px-3 pb-3 pl-10 text-[13px] leading-snug" style={{ color: 'var(--c-muted)' }}>{h.a}</p>}
              </div>
            )
          })}
        </div>
      </div>

      {/* About */}
      <div className="rounded-2xl border px-3 py-3 flex items-center gap-3" style={{ borderColor: 'var(--c-border)', background: 'var(--c-card)' }}>
        <Info size={16} className="shrink-0" style={{ color: 'var(--c-faint)' }} />
        <p className="text-[12px] leading-snug" style={{ color: 'var(--c-muted)' }}>
          Your farm's records are kept online, so every phone signed in to this farm sees the same figures.
        </p>
      </div>
    </div>
  )
}

export default AboutContent

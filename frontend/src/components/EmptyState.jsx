// What a list shows when it has nothing in it (owner, 7 Dec, 17th round —
// suggestion 3: "a small drawing in the logo's style and one button, like Add
// your first plot"). A soft sage disc with an icon or emoji, one short line,
// and at most one action. Keep `text` to a few words — the button says the rest.
//
//   <EmptyState icon={LandPlot} title="No plots yet" action={{ label: 'Add Plot', onClick }} />
export default function EmptyState({ icon: Icon, emoji, title, text, action, compact = false, color = '#8A9A5B' }) {
  return (
    <div className={`flex flex-col items-center text-center ${compact ? 'py-6' : 'py-10'} px-6`}>
      <div className="relative mb-3">
        {/* the logo's language: a sun dot over a tinted disc */}
        <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full" style={{ background: '#F2C14E' }} />
        <div className={`${compact ? 'w-14 h-14' : 'w-[72px] h-[72px]'} rounded-full flex items-center justify-center`}
          style={{ background: `radial-gradient(circle at 50% 35%, ${color}33, ${color}12)`, color }}>
          {Icon ? <Icon size={compact ? 24 : 30} strokeWidth={1.9} /> : <span className={compact ? 'text-2xl' : 'text-3xl'}>{emoji || '🌱'}</span>}
        </div>
      </div>
      {title && <p className="font-display text-[15px] font-bold" style={{ color: 'var(--c-text)' }}>{title}</p>}
      {text && <p className="text-[13px] mt-1 max-w-[240px]" style={{ color: 'var(--c-muted)' }}>{text}</p>}
      {action && (
        <button onClick={action.onClick} className="btn-primary mt-4" style={{ minHeight: 44, padding: '0 22px' }}>
          {action.label}
        </button>
      )}
    </div>
  )
}

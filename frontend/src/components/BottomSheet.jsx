import { X } from 'lucide-react'
import useBackClose from '../hooks/useBackClose'
import SheetIcon from './SheetIcon'

// The one bottom-sheet shell: dim backdrop, handle, a clean header (title, an
// optional subtitle, a round ✕), a scrolling body and an optional pinned footer.
// z-50 so it covers the floating nav; anything that must open ABOVE a sheet
// (photo viewer, cropper) goes higher. Padded past the phone's gesture bar.
//
// 7 Dec refresh (owner: "forms come from below … clean heading … same design
// language"): the title moved from a small centred caption to a left-aligned
// heading with an optional subtitle, the ✕ sits in a soft circle, the backdrop
// fades rather than snapping. Same props as before, plus `subtitle` — every
// caller keeps working unchanged.
//
// `height` fixes the sheet (the filter sheet wants a stable frame while its
// option list changes); leave it out and the sheet takes the height of what is
// inside it, up to maxHeight.
// `dismissOnBackdrop={false}` keeps a stray tap outside from closing it — most
// FORMS want that, so a half-filled entry cannot be lost by a mis-tap.
// `icon` (17th round): a lucide component or node for the heading tile; leave
// it out and lib/sheetIcons picks one from the title; `false` for none.
export default function BottomSheet({ title, subtitle, icon, iconColor, onClose, children, footer, height, maxHeight = '90vh', z = 50, dismissOnBackdrop = true }) {
  useBackClose(onClose)   // the phone's back gesture dismisses the sheet, not the screen

  return (
    <div className="fixed inset-0 flex items-end justify-center animate-fade-in"
      style={{ background: 'rgba(0,0,0,0.55)', zIndex: z }}
      onClick={dismissOnBackdrop ? onClose : undefined}>
      <div onClick={e => e.stopPropagation()}
        className="w-full max-w-lg rounded-t-[28px] flex flex-col animate-slide-up overflow-hidden"
        style={{ background: 'var(--c-nav)', height: height && `calc(${height} / var(--zoom, 1))`, maxHeight: `calc(${maxHeight} / var(--zoom, 1))`,
                 boxShadow: '0 -12px 40px rgba(0,0,0,0.35)',
                 paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 12px)' }}>

        <div className="shrink-0 pt-2.5">
          <div className="mx-auto w-10 h-1 rounded-full" style={{ background: 'var(--c-border-md)' }} />
          <div className="flex items-center gap-3 px-5 pt-3 pb-3">
            {title && <SheetIcon title={typeof title === 'string' ? title : ''} icon={icon} color={iconColor} />}
            <div className="flex-1 min-w-0">
              {title && <h3 className="font-display text-[18px] font-extrabold leading-snug tracking-tight" style={{ color: 'var(--c-text)' }}>{title}</h3>}
              {subtitle && <p className="text-[13px] mt-0.5 leading-snug" style={{ color: 'var(--c-muted)' }}>{subtitle}</p>}
            </div>
            <button onClick={onClose} aria-label="Close"
              className="shrink-0 w-8 h-8 -mr-1 flex items-center justify-center rounded-full"
              style={{ color: 'var(--c-sub)', background: 'var(--c-ghost)' }}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col border-t" style={{ borderColor: 'var(--c-border)' }}>
          {children}
        </div>

        {footer && (
          <div className="shrink-0 flex gap-2 px-4 pt-3 border-t" style={{ borderColor: 'var(--c-border)' }}>
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { X, ChevronLeft, ChevronRight, Share2, Download, Info } from 'lucide-react'
import useBackClose from '../hooks/useBackClose'
import {
  clampScale, distance, pinchScale, toggleZoom, isDoubleTap, clampPan, swipeIntent, stepIndex,
} from '../lib/viewerGestures'

// The app's one full-screen photo & video viewer (12th round: "better photo
// viewer for app with proper options placed properly … better photo and video
// viewer"). Black in both themes, so everything drawn on it is fixed white.
//
//   ┌ ✕   Title                      3 / 12  ⓘ ┐   top bar
//   │            photo / video / custom          │   pinch · double-tap · drag · swipe
//   │  info (chips, caption — the caller's)      │
//   │  ▢▢▣▢▢  filmstrip (when several)           │
//   └ Share   Save   [caller's actions…]        ┘   bottom bar, labelled buttons
//
// items: [{ url, type: 'photo'|'video'|'custom', title, sub, thumb, info, render }]
// actions: [{ label, Icon, onClick, tone: 'danger'|undefined, disabled }]
// It owns its back-gesture trap — callers must not add another beside it.
export default function MediaViewer({ items = [], index = 0, onIndex, onClose, actions = [], canShare = true, canSave = true }) {
  const [i, setI]         = useState(index)
  const [scale, setScale] = useState(1)
  const [pan, setPan]     = useState({ x: 0, y: 0 })
  const [showInfo, setShowInfo] = useState(true)
  const frame = useRef(null)
  const g     = useRef({})      // live gesture state, no re-render per finger move
  const strip = useRef(null)

  useBackClose(onClose)

  useEffect(() => { setI(index) }, [index])
  const n    = items.length
  const item = items[Math.min(i, n - 1)]
  const go   = dir => {
    const next = stepIndex(i, dir, n)
    if (next === i) return
    setI(next); onIndex?.(next); setScale(1); setPan({ x: 0, y: 0 })
  }

  useEffect(() => {
    const key = e => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') go('next')
      if (e.key === 'ArrowLeft')  go('prev')
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  useEffect(() => {
    strip.current?.querySelector(`[data-i="${i}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [i])

  if (!item) return null
  const zoomable = item.type === 'photo'
  const size = () => {
    const r = frame.current?.getBoundingClientRect()
    return r ? [r.width, r.height] : [360, 640]
  }

  // ── Touch: pinch with two fingers; with one, pan when zoomed, else swipe ──
  const pts = e => [...e.touches].map(t => ({ x: t.clientX, y: t.clientY }))
  const onTouchStart = e => {
    const p = pts(e)
    if (p.length === 2 && zoomable) g.current = { mode: 'pinch', d: distance(p[0], p[1]), s: scale }
    else if (p.length === 1) g.current = { mode: 'one', x0: p[0].x, y0: p[0].y, px: pan.x, py: pan.y, moved: false }
  }
  const onTouchMove = e => {
    const p = pts(e), st = g.current
    if (st.mode === 'pinch' && p.length === 2) {
      const s = pinchScale(st.s, st.d, distance(p[0], p[1]))
      setScale(s)
      if (s <= 1.01) setPan({ x: 0, y: 0 })
    } else if (st.mode === 'one' && p.length === 1) {
      const dx = p[0].x - st.x0, dy = p[0].y - st.y0
      if (Math.abs(dx) + Math.abs(dy) > 6) st.moved = true
      if (scale > 1.01) { const [w, h] = size(); setPan(clampPan({ x: st.px + dx, y: st.py + dy }, scale, w, h)) }
      else st.dx = dx, st.dy = dy
    }
  }
  const onTouchEnd = () => {
    const st = g.current
    if (st.mode === 'one') {
      if (!st.moved && zoomable) {
        const now = Date.now()
        if (isDoubleTap(g.last || 0, now)) { const s = toggleZoom(scale); setScale(s); if (s === 1) setPan({ x: 0, y: 0 }); g.last = 0 }
        else g.last = now
      } else {
        const dir = swipeIntent(st.dx || 0, st.dy || 0, scale)
        if (dir) go(dir)
      }
    }
    g.current = {}
  }
  const onWheel = e => {
    if (!zoomable) return
    const s = clampScale(scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15))
    setScale(s); if (s === 1) setPan({ x: 0, y: 0 })
  }

  const share = async () => {
    try { await navigator.share({ title: item.title || 'Photo', url: item.url }) } catch { /* cancelled */ }
  }
  const shareable = canShare && item.url && typeof navigator !== 'undefined' && !!navigator.share
  const bar = [
    shareable && { label: 'Share', Icon: Share2, onClick: share },
    canSave && item.url && { label: 'Save', Icon: Download, href: item.url },
    ...actions,
  ].filter(Boolean)

  return (
    <div className="fixed inset-0 z-[80] bg-black flex flex-col select-none" data-no-ptr>
      {/* Top bar */}
      <div className="absolute top-0 left-0 right-0 z-10 flex items-center gap-2 px-3 pb-6 bg-gradient-to-b from-black/85 to-transparent"
        style={{ paddingTop: 'calc(0.6rem + env(safe-area-inset-top, 0px))' }}>
        <button onClick={onClose} aria-label="Close"
          className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center text-white shrink-0">
          <X size={19} />
        </button>
        <div className="flex-1 min-w-0 px-1">
          {item.title && <p className="text-[15px] font-semibold text-white truncate">{item.title}</p>}
          {item.sub && <p className="text-[12px] text-white/65 truncate">{item.sub}</p>}
        </div>
        {n > 1 && (
          <span className="h-7 px-2.5 rounded-full bg-white/15 text-white text-[12px] font-semibold tabular-nums flex items-center shrink-0">
            {i + 1} / {n}
          </span>
        )}
        {item.info && (
          <button onClick={() => setShowInfo(v => !v)} aria-label="Details"
            className={`w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0 ${showInfo ? 'bg-white/30' : 'bg-white/15'}`}>
            <Info size={18} />
          </button>
        )}
      </div>

      {/* Stage */}
      <div ref={frame} className="flex-1 min-h-0 relative overflow-hidden flex items-center justify-center"
        onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}
        onWheel={onWheel}
        onDoubleClick={() => { if (zoomable) { const s = toggleZoom(scale); setScale(s); if (s === 1) setPan({ x: 0, y: 0 }) } }}>
        {item.type === 'video' ? (
          <video key={item.url} src={item.url} controls playsInline preload="metadata"
            className="max-w-full max-h-full" />
        ) : item.type === 'custom' ? (
          item.render?.()
        ) : (
          <img key={item.url} src={item.url} alt={item.title || ''} draggable={false} decoding="async"
            className="max-w-full max-h-full object-contain"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
              transition: g.current.mode ? 'none' : 'transform 0.18s ease-out',
              cursor: scale > 1 ? 'grab' : 'zoom-in',
            }} />
        )}

        {n > 1 && i > 0 && (
          <button onClick={() => go('prev')} aria-label="Previous"
            className="absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/45 flex items-center justify-center text-white">
            <ChevronLeft size={20} />
          </button>
        )}
        {n > 1 && i < n - 1 && (
          <button onClick={() => go('next')} aria-label="Next"
            className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/45 flex items-center justify-center text-white">
            <ChevronRight size={20} />
          </button>
        )}
        {scale > 1.01 && (
          <span className="absolute top-20 left-1/2 -translate-x-1/2 h-6 px-2.5 rounded-full bg-black/55 text-white text-[11px] font-semibold flex items-center tabular-nums">
            {scale.toFixed(1)}×
          </span>
        )}
      </div>

      {/* Bottom: info, filmstrip, actions */}
      <div className="shrink-0 bg-gradient-to-t from-black via-black/95 to-black/70"
        style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom, 0px))' }}>
        {showInfo && item.info && <div className="px-4 pt-3">{item.info}</div>}

        {n > 1 && items.some(x => x.thumb || x.url) && (
          <div ref={strip} className="flex gap-1.5 overflow-x-auto no-scrollbar px-4 pt-3">
            {items.map((x, k) => (
              <button key={k} data-i={k} onClick={() => { setI(k); onIndex?.(k); setScale(1); setPan({ x: 0, y: 0 }) }}
                className="relative shrink-0 w-12 h-12 rounded-lg overflow-hidden"
                style={{ outline: k === i ? '2px solid #fff' : 'none', opacity: k === i ? 1 : 0.55 }}>
                {x.type === 'video' && !x.thumb
                  ? <span className="w-full h-full bg-white/10 flex items-center justify-center text-white text-[10px]">▶</span>
                  : <img src={x.thumb || x.url} alt="" className="w-full h-full object-cover" />}
                {x.type === 'video' && <span className="absolute bottom-0.5 right-0.5 text-[9px] text-white bg-black/60 rounded px-1">▶</span>}
              </button>
            ))}
          </div>
        )}

        {bar.length > 0 && (
          <div className="flex items-stretch justify-around gap-1 px-2 pt-3">
            {bar.map(a => {
              const tint = a.tone === 'danger' ? '#FF8A87' : '#fff'
              const body = (<>
                <span className="w-11 h-11 rounded-full flex items-center justify-center"
                  style={{ background: a.tone === 'danger' ? 'rgba(226,75,74,0.22)' : 'rgba(255,255,255,0.13)' }}>
                  <a.Icon size={19} style={{ color: tint }} />
                </span>
                <span className="text-[11px] font-semibold" style={{ color: tint }}>{a.label}</span>
              </>)
              const cls = 'flex-1 max-w-[84px] flex flex-col items-center gap-1 py-1 disabled:opacity-40'
              return a.href
                ? <a key={a.label} href={a.href} target="_blank" rel="noreferrer" download className={cls} style={{ textDecoration: 'none' }}>{body}</a>
                : <button key={a.label} onClick={a.onClick} disabled={a.disabled} className={cls}>{body}</button>
            })}
          </div>
        )}
      </div>
    </div>
  )
}

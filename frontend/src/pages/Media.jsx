import React, { useState, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Camera, Video, X, Play, ImageOff, Trash2, Images, ImagePlus } from 'lucide-react'
import MediaViewer from '../components/MediaViewer'
import FilterSheet, { AppliedChips } from '../components/FilterSheet'
import PageHeader from '../components/PageHeader'
import AddButton from '../components/AddButton'
import BottomSheet from '../components/BottomSheet'
import EmptyState from '../components/EmptyState'
import MediaFilters from '../components/MediaFilters'
import {
  MEDIA_ACTIVITIES, filterMedia, mediaYears, mediaMonths, checkMediaFile, stripActive,
} from '../lib/mediaFilters'
import { localIsoDate } from '../lib/harvestWindow'
import imageCompression from 'browser-image-compression'
import { useAppStore } from '../store'
import { supabase } from '../lib/supabase'
import { useAuthStore, isAdmin } from '../store/auth'
import useBackClose from '../hooks/useBackClose'
import SelectField from '../components/SelectField'

// ── Compression profiles ────────────────────────────────────────────────────
const FULL_OPTIONS = {
  maxSizeMB: 0.8, maxWidthOrHeight: 1920,
  useWebWorker: true, fileType: 'image/jpeg', initialQuality: 0.82,
}
const THUMB_OPTIONS = {
  maxSizeMB: 0.05, maxWidthOrHeight: 480,
  useWebWorker: true, fileType: 'image/jpeg', initialQuality: 0.70,
}

const MAX_VIDEO_SECS  = 90   // size cap lives in lib/mediaFilters (checkMediaFile)

// ── Activity color map ──────────────────────────────────────────────────────
const ACT_COLOR = {
  irrigation: { bg:'#1e3a5f', text:'#60a5fa', dot:'#3b82f6' },
  weeding:    { bg:'#3d1f0a', text:'#fb923c', dot:'#f97316' },
  fertilizer: { bg:'#2d1b5e', text:'#a78bfa', dot:'#8b5cf6' },
  // Fixed hex, not a theme var: every one of these sits on a dark photo
  // gradient in BOTH themes, so a token that flips with the theme turns
  // unreadable (this one did — light mode gave red-on-pink).
  pesticide:  { bg:'#3b1113', text:'#f87171', dot:'#ef4444' },
  harvesting: { bg:'#0f2e1e', text:'#34d399', dot:'#10b981' },
  ploughing:  { bg:'#2e2000', text:'#fbbf24', dot:'#f59e0b' },
  sowing:     { bg:'#0f2820', text:'#6ee7b7', dot:'#34d399' },
  events:     { bg:'#3b0f2e', text:'#f472b6', dot:'#ec4899' },
  other:      { bg:'#1f2937', text:'#9ca3af', dot:'#6b7280' },
}
const actColor = (a) => ACT_COLOR[a] || ACT_COLOR.other
const ACTIVITIES = MEDIA_ACTIVITIES
const MONTH_LABEL = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)

// ── The filter set ──────────────────────────────────────────────────────────
// Search, type (All · Photos · Videos) and activity are one-tap chips on the
// page (owner, 7 Dec: "better quick filters for media"); plot, year, month and
// sort stay behind the funnel (owner, 26 Aug). All of the matching and counting
// is pure, in lib/mediaFilters.
const FUNNEL_DEFAULT = { plot: 'all', year: 'all', month: 'all', sort: 'newest' }
const STRIP_DEFAULT  = { query: '', type: 'all', activity: 'all' }

// ── Capture a thumbnail frame from a video file using the Canvas API ────────
// No library needed — this is built into every browser.
const captureVideoThumbnail = (file) =>
  new Promise((resolve, reject) => {
    const video  = document.createElement('video')
    const blobUrl = URL.createObjectURL(file)
    video.preload   = 'metadata'
    video.muted     = true
    video.playsInline = true

    video.onloadedmetadata = () => {
      if (video.duration > MAX_VIDEO_SECS) {
        URL.revokeObjectURL(blobUrl)
        return reject(new Error(`Video too long. Max ${MAX_VIDEO_SECS} seconds.`))
      }
      // Seek to 10% in (or 1s if video is very short) for a representative frame
      video.currentTime = Math.min(1, video.duration * 0.1)
    }

    video.onseeked = () => {
      const W = 480
      const H = Math.round(W * (video.videoHeight / video.videoWidth)) || 270
      const canvas = document.createElement('canvas')
      canvas.width = W; canvas.height = H
      canvas.getContext('2d').drawImage(video, 0, 0, W, H)
      canvas.toBlob((blob) => {
        URL.revokeObjectURL(blobUrl)
        resolve({ thumbnailBlob: blob, duration: Math.round(video.duration) })
      }, 'image/jpeg', 0.75)
    }

    video.onerror = () => {
      URL.revokeObjectURL(blobUrl)
      reject(new Error('Could not read video file'))
    }

    video.src = blobUrl
  })

// ── Helpers ─────────────────────────────────────────────────────────────────
// "2026-08-26" on a photo tells the owner nothing he can read at a glance.
// This year's photos drop the year — most of them are this year's.
const fmtDate = (iso) => {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  const thisYear = String(new Date().getFullYear())
  return `${Number(d)} ${MONTH_LABEL[Number(m) - 1] || ''}${y === thisYear ? '' : ` ${y.slice(2)}`}`
}

const fmtDuration = (secs) => {
  const m = Math.floor(secs / 60)
  const s = secs % 60
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}

// ── Component ────────────────────────────────────────────────────────────────
export default function Media() {
  const { mediaItems, addMediaItem, plots } = useAppStore()
  const { farms, activeFarmId } = useAuthStore()
  // Compute role directly — Zustand getters don't survive set() shallow-merge
  const activeFarmRole = farms.find(f => f.farm_id === activeFarmId)?.role || null
  const adminUser = isAdmin(activeFarmRole)

  const [deleting, setDeleting] = useState(false)

  const deleteMedia = async (item) => {
    const bucket = item.type === 'video' ? 'farm-videos' : 'farm-photos'
    setDeleting(true)
    try {
      if (item.storagePath)   await supabase.storage.from(bucket).remove([item.storagePath])
      if (item.thumbnailPath) await supabase.storage.from(bucket).remove([item.thumbnailPath])
      const { error } = await supabase.from('media_files').delete().eq('id', item.id)
      if (error) throw error
    } catch (err) {
      window.alert(`Could not delete this ${item.type === 'video' ? 'video' : 'photo'}: ${err.message || 'please try again'}`)
      return false
    } finally {
      setDeleting(false)
    }
    useAppStore.setState(s => ({ mediaItems: s.mediaItems.filter(m => m.id !== item.id) }))
    return true
  }
  const [searchParams] = useSearchParams()

  const [filters,   setFilters]   = useState({ ...FUNNEL_DEFAULT, plot: searchParams.get('plot') || 'all' })
  const [strip,     setStrip]     = useState(STRIP_DEFAULT)
  const [viewerIdx, setViewerIdx] = useState(null)
  const [addOpen,   setAddOpen]   = useState(false)

  // Capture state
  const [capturing,      setCapturing]      = useState(false)
  const [captureType,    setCaptureType]    = useState('photo')
  const [preview,        setPreview]        = useState(null)   // blob URL — display only
  const [capturedFile,   setCapturedFile]   = useState(null)   // real File object
  const [uploadPhase,    setUploadPhase]    = useState('idle') // 'idle'|'compressing'|'uploading'
  const [uploadProgress, setUploadProgress] = useState(0)     // 0–100
  const [form, setForm] = useState({ plotId:'', plotLabel:'', activity:'irrigation', caption:'' })

  // Three doors, one per kind of pick: a camera shot, a recording, or a file
  // already on the phone (photo OR video). All three land in handleFileSelect.
  const photoInputRef   = useRef(null)
  const videoInputRef   = useRef(null)
  const galleryInputRef = useRef(null)

  const allPlots = plots.map(p => ({ id: p.id, label: p.name }))

  // The sub-filters behind the funnel. Years and months are derived from the
  // media that exists, so an empty option never appears — and months are the
  // months INSIDE the chosen year, which is why this is a function of the
  // working draft rather than a fixed list.
  const filterGroups = (f) => {
    const years  = mediaYears(mediaItems)
    const months = mediaMonths(mediaItems, f.year)

    return [
      { key: 'plot', label: 'Plot',
        options: [['all', 'All plots'], ...allPlots.map(p => [p.id, p.label])] },
      ...(years.length ? [{ key: 'year', label: 'Year',
        options: [['all', 'All years'], ...years.map(y => [y, y])] }] : []),
      ...(months.length ? [{ key: 'month', label: 'Month',
        options: [['all', 'All months'], ...months.map(mm => [mm, MONTH_LABEL[parseInt(mm, 10) - 1]])] }] : []),
      { key: 'sort', label: 'Sort', allValue: 'newest',
        options: [['newest', 'Newest first'], ['oldest', 'Oldest first']] },
    ]
  }

  // What Apply will do, said before it is pressed.
  const applyLabel = (draft) => {
    const n = filterMedia(mediaItems, { ...strip, ...draft }).length
    return n === 0 ? 'No media matches' : `Show ${n} ${n === 1 ? 'item' : 'items'}`
  }

  const allFilters = { ...strip, ...filters }
  const filtered   = filterMedia(mediaItems, allFilters)
  const clearAll   = () => { setStrip(STRIP_DEFAULT); setFilters(FUNNEL_DEFAULT) }
  const narrowed   = stripActive(strip) ||
    Object.keys(FUNNEL_DEFAULT).some(k => k !== 'sort' && filters[k] !== FUNNEL_DEFAULT[k])

  // ── Capture handlers ──────────────────────────────────────────────────────

  const resetCapture = () => {
    if (preview) URL.revokeObjectURL(preview)  // free blob URL memory
    setCapturing(false); setPreview(null); setCapturedFile(null)
    setUploadPhase('idle'); setUploadProgress(0)
  }

  // Open the phone's camera / recorder / gallery. The click is made inside the
  // tap itself (not on a timer) so the browser still counts it as the user's
  // gesture. The tag screen only opens once a file actually comes back — a
  // cancelled picker leaves nothing behind (it used to leave a back-trap
  // parked with no screen to close).
  const pickFile = (kind) => {
    const ref = kind === 'photo' ? photoInputRef : kind === 'video' ? videoInputRef : galleryInputRef
    ref.current?.click()
    setAddOpen(false)
  }

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    const { kind, error } = checkMediaFile(file)
    if (error || !kind) { alert(error || 'Unsupported file type'); return }

    if (preview) URL.revokeObjectURL(preview)
    setCaptureType(kind)   // the FILE decides, so a gallery pick of a video saves as a video
    setForm({ plotId:'', plotLabel:'', activity:'irrigation', caption:'' })
    setCapturedFile(file)
    setPreview(URL.createObjectURL(file))
    setCapturing(true)
  }

  const submitMedia = async () => {
    const isEvent   = form.activity === 'events'
    if (!preview || (!isEvent && !form.plotId) || !form.activity || !capturedFile) return
    const today     = localIsoDate()
    const ts        = Date.now()
    const plotId    = isEvent ? null    : form.plotId
    const plotLabel = isEvent ? 'Event' : (form.plotLabel || form.plotId)
    const folder    = isEvent ? 'events' : form.plotId

    try {
      if (capturedFile.type.startsWith('image/')) {
        setUploadPhase('compressing'); setUploadProgress(5)

        const full = await imageCompression(capturedFile, {
          ...FULL_OPTIONS,
          onProgress: (p) => setUploadProgress(5 + Math.round(p * 0.35)),
        })
        const thumb = await imageCompression(full, {
          ...THUMB_OPTIONS,
          onProgress: (p) => setUploadProgress(40 + Math.round(p * 0.15)),
        })

        setUploadPhase('uploading'); setUploadProgress(60)

        const fullPath  = `farm_photo/${folder}/${ts}.jpg`
        const thumbPath = `farm_photo/${folder}/${ts}_thumb.jpg`

        const [{ error: e1 }, { error: e2 }] = await Promise.all([
          supabase.storage.from('farm-photos').upload(fullPath,  full,  { contentType: 'image/jpeg' }),
          supabase.storage.from('farm-photos').upload(thumbPath, thumb, { contentType: 'image/jpeg' }),
        ])
        if (e1) throw e1
        if (e2) throw e2
        setUploadProgress(88)

        const { data: { publicUrl } }               = supabase.storage.from('farm-photos').getPublicUrl(fullPath)
        const { data: { publicUrl: thumbUrl } }     = supabase.storage.from('farm-photos').getPublicUrl(thumbPath)

        await addMediaItem({
          type: 'photo', plotId, plotLabel, activity: form.activity,
          date: today, caption: form.caption, url: publicUrl, thumbnailUrl: thumbUrl,
          storagePath: fullPath, thumbnailPath: thumbPath, uploadedBy: 'Manager',
        })

      } else {
        setUploadPhase('compressing'); setUploadProgress(5)

        const { thumbnailBlob, duration } = await captureVideoThumbnail(capturedFile)
        setUploadProgress(30)

        setUploadPhase('uploading'); setUploadProgress(40)

        const ext       = capturedFile.name.split('.').pop() || 'mp4'
        const vidPath   = `farm_video/${folder}/${ts}.${ext}`
        const thumbPath = `farm_video/${folder}/${ts}_thumb.jpg`

        const [{ error: e1 }, { error: e2 }] = await Promise.all([
          supabase.storage.from('farm-videos').upload(vidPath,   capturedFile,  { contentType: capturedFile.type }),
          supabase.storage.from('farm-videos').upload(thumbPath, thumbnailBlob, { contentType: 'image/jpeg' }),
        ])
        if (e1) throw e1
        if (e2) throw e2
        setUploadProgress(90)

        const { data: { publicUrl: videoUrl } } = supabase.storage.from('farm-videos').getPublicUrl(vidPath)
        const { data: { publicUrl: thumbUrl } } = supabase.storage.from('farm-videos').getPublicUrl(thumbPath)

        await addMediaItem({
          type: 'video', plotId, plotLabel, activity: form.activity,
          date: today, caption: form.caption, url: videoUrl, thumbnailUrl: thumbUrl,
          duration: fmtDuration(duration), storagePath: vidPath, thumbnailPath: thumbPath,
          uploadedBy: 'Manager',
        })
      }

      setUploadProgress(100)
      URL.revokeObjectURL(preview)
      resetCapture()

    } catch (err) {
      alert(err.message || 'Upload failed')
      setUploadPhase('idle'); setUploadProgress(0)
    }
  }

  // ── Viewer nav ────────────────────────────────────────────────────────────
  const prevItem = () => setViewerIdx(i => (i - 1 + filtered.length) % filtered.length)
  const nextItem = () => setViewerIdx(i => (i + 1) % filtered.length)

  // Deleting lives in the viewer, not on the grid tile: a tile bin can only show
  // itself on hover, and a phone never hovers.
  const deleteCurrent = async () => {
    const item = filtered[viewerIdx]
    if (!item || deleting) return
    if (!window.confirm(`Delete this ${item.type === 'video' ? 'video' : 'photo'} permanently?`)) return
    if (!await deleteMedia(item)) return
    // One fewer to look at: close on the last one, else step back off the end.
    if (filtered.length <= 1)                setViewerIdx(null)
    else if (viewerIdx >= filtered.length - 1) setViewerIdx(filtered.length - 2)
  }

  const photoCount = mediaItems.filter(m => m.type === 'photo').length
  const videoCount = mediaItems.filter(m => m.type === 'video').length
  const isBusy     = uploadPhase !== 'idle'

  // Back gesture: out of the viewer, or out of the capture screen (never mid-upload)
  // (the viewer — MediaViewer — owns its own back trap)
  useBackClose(() => { if (!isBusy) resetCapture() }, capturing)

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="h-full flex flex-col bg-[var(--c-bg)]">

      {/* ── Header ── */}
      <PageHeader border={false} title="Media" />

      {/* The page's act, first under the head (one door — the old Photo + Video
          FABs are gone); then search + type/activity chips, the funnel beside
          the search for plot · year · month · sort. */}
      <div className="shrink-0 px-4 pb-3 space-y-3">
        <AddButton icon={ImagePlus} onClick={() => setAddOpen(true)}>Add Media</AddButton>
        {mediaItems.length > 0 && (
          <MediaFilters items={mediaItems} value={allFilters}
            onChange={v => setStrip({ query: v.query, type: v.type, activity: v.activity })}
            colorOf={a => actColor(a).dot}
            funnel={<FilterSheet value={filters} onChange={setFilters}
              groups={filterGroups} applyLabel={applyLabel} />} />
        )}
        {/* Only drawn while the funnel narrows something */}
        <AppliedChips value={filters} groups={filterGroups} onChange={setFilters} />
      </div>

      {/* ── Media grid ── */}
      <div className="flex-1 overflow-y-auto px-3 pb-28">
        {mediaItems.length === 0 ? (
          <EmptyState icon={Images} title="No Media Yet" text="Photos and videos of the farm."
            action={{ label: 'Add Media', onClick: () => setAddOpen(true) }} />
        ) : filtered.length === 0 ? (
          <EmptyState compact icon={ImageOff} title="Nothing Matches"
            action={narrowed ? { label: 'Clear Filters', onClick: clearAll } : undefined} />
        ) : (
          <div style={{ columns: '2', columnGap: '8px' }}>
            {filtered.map((item, idx) => (
              <div key={item.id}
                className="mb-2 break-inside-avoid cursor-pointer rounded-2xl overflow-hidden bg-[var(--c-nav)]"
                style={{ breakInside: 'avoid' }}
                onClick={() => setViewerIdx(idx)}>

                <div className="relative">
                  {/* Thumbnail — small file, fast grid loading */}
                  <img
                    src={item.thumbnailUrl || item.url}
                    alt={item.caption || ''}
                    className="w-full object-cover"
                    style={{ aspectRatio: '4/3', opacity: 0, transition: 'opacity 0.25s ease' }}
                    loading="lazy"
                    decoding="async"
                    onLoad={e  => { e.currentTarget.style.opacity = '1' }}
                    onError={e => { e.currentTarget.style.display  = 'none' }}
                  />

                  {/* Video play badge */}
                  {item.type === 'video' && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-10 h-10 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center border border-white/20">
                        <Play size={16} fill="white" className="text-white ml-0.5"/>
                      </div>
                      {item.duration && (
                        <span className="absolute top-2 right-2 text-[12px] bg-black/70 text-white px-1.5 py-0.5 rounded-md font-mono">
                          {item.duration}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Gradient + tags */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none"/>
                  <div className="absolute bottom-0 left-0 right-0 p-2 space-y-1 pointer-events-none">
                    {/* White, not a theme token: this sits on a dark gradient
                        in both themes. */}
                    <div className="flex flex-wrap gap-1">
                      <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md text-white bg-white/20 backdrop-blur-sm">
                        {item.plotLabel}
                      </span>
                      <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md backdrop-blur-sm"
                        style={{ background: actColor(item.activity).bg + 'cc', color: actColor(item.activity).text }}>
                        {cap(item.activity || '')}
                      </span>
                    </div>
                    <p className="text-[11px] text-white/70">{fmtDate(item.date)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Add Media: three doors in one sheet ── */}
      {addOpen && (
        <BottomSheet title="Add Media" icon={ImagePlus} onClose={() => setAddOpen(false)}>
          <div className="grid grid-cols-3 gap-2.5 px-4 pt-4 pb-3">
            {[
              { kind: 'photo',   label: 'Take Photo',   Icon: Camera, color: '#8A9A5B' },
              { kind: 'video',   label: 'Record Video', Icon: Video,  color: '#E24B4A' },
              { kind: 'gallery', label: 'From Gallery', Icon: Images, color: '#4169E1' },
            ].map(({ kind, label, Icon, color }) => (
              <button key={kind} type="button" onClick={() => pickFile(kind)}
                className="flex flex-col items-center justify-center gap-2 py-4 rounded-2xl border"
                style={{ background: 'var(--c-card)', borderColor: 'var(--c-border)' }}>
                <span className="w-12 h-12 rounded-2xl flex items-center justify-center"
                  style={{ background: `${color}1f`, color }}>
                  <Icon size={24} strokeWidth={2} />
                </span>
                <span className="text-[13px] font-bold" style={{ color: 'var(--c-text)' }}>{label}</span>
              </button>
            ))}
          </div>
          <p className="px-5 pb-2 text-[12px] text-center" style={{ color: 'var(--c-muted)' }}>
            Videos up to {MAX_VIDEO_SECS}s · 100 MB
          </p>
        </BottomSheet>
      )}

      {/* ── Hidden file inputs ── */}
      <input ref={photoInputRef} type="file" accept="image/*" capture="environment"
        className="hidden" onChange={handleFileSelect}/>
      <input ref={videoInputRef} type="file" accept="video/*" capture="environment"
        className="hidden" onChange={handleFileSelect}/>
      <input ref={galleryInputRef} type="file" accept="image/*,video/*"
        className="hidden" onChange={handleFileSelect}/>

      {/* ── Capture / Tag form ── */}
      {capturing && preview && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[var(--c-bg)]">

          {/* Preview */}
          <div className="flex-1 relative min-h-0 bg-black">
            {capturedFile?.type.startsWith('video/') ? (
              <video src={preview} className="w-full h-full object-contain" controls playsInline muted/>
            ) : (
              <img src={preview} alt="capture" className="w-full h-full object-contain"/>
            )}
            <button onClick={resetCapture} disabled={isBusy}
              className="absolute right-4 w-9 h-9 rounded-full bg-black/60 flex items-center justify-center disabled:opacity-40"
              style={{ top: 'calc(1rem + var(--sat))' }}>
              <X size={18} className="text-white"/>
            </button>
          </div>

          {/* Tag form — bottom padding clears the phone's gesture bar */}
          <div className="shrink-0 bg-[var(--c-nav)] rounded-t-3xl p-5 space-y-4 border-t border-[var(--c-border-md)]"
            style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}>
            <p className="text-sm font-bold text-[var(--c-text)]">
              Tag this {captureType === 'video' ? 'video' : 'photo'}
            </p>

            <div>
              <label className="text-xs text-[var(--c-sub)] block mb-1.5">Activity</label>
              <div className="flex flex-wrap gap-2">
                {ACTIVITIES.map(a => {
                  const c = actColor(a)
                  const active = form.activity === a
                  return (
                    <button key={a}
                      onClick={() => setForm(p => ({ ...p, activity: a, plotId: a === 'events' ? '' : p.plotId }))}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all"
                      style={active
                        ? { background: c.bg, color: c.text, borderColor: c.dot + '80' }
                        : { background: 'transparent', color: 'var(--c-muted)', borderColor: 'var(--c-border-md)' }}>
                      {a.charAt(0).toUpperCase() + a.slice(1)}
                    </button>
                  )
                })}
              </div>
            </div>

            {form.activity !== 'events' && (
              <div>
                <label className="text-xs text-[var(--c-sub)] block mb-1.5">Plot / Field</label>
                <SelectField value={form.plotId}
                  onChange={e => {
                    const opt = e.target.options[e.target.selectedIndex]
                    setForm(p => ({ ...p, plotId: e.target.value, plotLabel: opt.text }))
                  }}
                  className="w-full border border-[var(--c-border-md)] rounded-xl px-3 py-2.5 text-sm text-[var(--c-text)] focus:outline-none focus:border-[#8A9A5B]"
                  style={{ background: 'var(--c-surface)' }}>
                  <option value="" style={{ background: 'var(--c-surface)' }}>Select plot…</option>
                  {allPlots.map(p => <option key={p.id} value={p.id} style={{ background: 'var(--c-surface)' }}>{p.label}</option>)}
                </SelectField>
              </div>
            )}

            <div>
              <label className="text-xs text-[var(--c-sub)] block mb-1.5">Caption (optional)</label>
              <input placeholder="What's happening here…" value={form.caption}
                onChange={e => setForm(p => ({ ...p, caption: e.target.value }))}
                className="w-full border border-[var(--c-border-md)] rounded-xl px-3 py-2.5 text-sm text-[var(--c-text)] focus:outline-none focus:border-[#8A9A5B]"
                style={{ background: 'var(--c-surface)' }}/>
            </div>

            {isBusy && (
              <div className="w-full h-1.5 bg-[var(--c-ghost)] rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%`, background: '#8A9A5B' }}/>
              </div>
            )}

            <button onClick={submitMedia} disabled={(form.activity !== 'events' && !form.plotId) || isBusy}
              className="w-full py-3 rounded-xl text-sm font-bold text-white disabled:opacity-50 transition-opacity"
              style={{ background: '#8A9A5B' }}>
              {uploadPhase === 'compressing'
                ? (captureType === 'video' ? 'Generating thumbnail…' : `Compressing… ${uploadProgress}%`)
                : uploadPhase === 'uploading' ? 'Uploading…'
                : `Save ${captureType === 'video' ? 'Video' : 'Photo'}`}
            </button>
          </div>
        </div>
      )}

      {/* ── Full-screen viewer — the app's one MediaViewer (12th round) ── */}
      {viewerIdx !== null && filtered[viewerIdx] && (
        <MediaViewer
          index={viewerIdx} onIndex={setViewerIdx} onClose={() => setViewerIdx(null)}
          items={filtered.map(m => ({
            url: m.url, type: m.type === 'video' ? 'video' : 'photo', thumb: m.thumbnailUrl,
            title: m.plotLabel || 'Farm',
            sub: [fmtDate(m.date), m.uploadedBy && `by ${m.uploadedBy}`].filter(Boolean).join(' · '),
            // The viewer is black in both themes — white text, fixed.
            info: (
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {m.activity && (
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-lg"
                      style={{ background: actColor(m.activity).bg, color: actColor(m.activity).text }}>{cap(m.activity)}</span>
                  )}
                  {m.duration && <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-white/15 text-white/85">{m.duration}</span>}
                </div>
                {m.caption && <p className="text-sm text-white/85 leading-relaxed mt-2">{m.caption}</p>}
              </div>
            ),
          }))}
          actions={adminUser ? [{ label: 'Delete', Icon: Trash2, onClick: deleteCurrent, disabled: deleting, tone: 'danger' }] : []}
        />
      )}
      <style>{`.no-scrollbar::-webkit-scrollbar{display:none}.no-scrollbar{-ms-overflow-style:none;scrollbar-width:none}`}</style>
    </div>
  )
}

// (the chip-strip filter helper that lived here became components/FilterSelect,
//  and on this page one step further — components/FilterSheet)

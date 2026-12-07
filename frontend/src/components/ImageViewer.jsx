import { useRef, useState } from 'react'
import { ExternalLink, Pencil, Trash2, FileText } from 'lucide-react'
import ImageCropper from './ImageCropper'
import MediaViewer from './MediaViewer'
import { resolveUrl, isPdf, BUCKETS } from '../lib/attachments'

/**
 * One attachment, full screen — a single-item MediaViewer (12th round: one
 * viewer for the whole app). Cropping happens on the way *in* (onReplace
 * re-enters the crop flow), never on the image already on screen — expanding a
 * saved bill must never risk editing it.
 *   onReplace(file) — optional; adds Change
 *   onRemove()      — optional; adds Remove
 */
export default function ImageViewer({
  value, bucket = BUCKETS.photos, name, sub, onClose, onReplace, onRemove,
}) {
  const url = resolveUrl(value, bucket)
  const [cropping, setCropping] = useState(null)
  const [busy, setBusy] = useState(false)
  const inputRef = useRef()

  if (!url) return null
  const pdf = isPdf(value) || isPdf(url)

  const pick = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (f.type.startsWith('image/')) setCropping(f)
    else commit(f)
  }
  const commit = async (f) => {
    setBusy(true)
    try { await onReplace(f); setCropping(null); onClose() }
    catch { setBusy(false) }
  }
  const remove = async () => {
    setBusy(true)
    try { await onRemove(); onClose() }
    catch { setBusy(false) }
  }

  const item = pdf
    ? { type: 'custom', url, title: name || 'Document', render: () => (
        <div className="text-center px-6">
          <FileText size={52} className="mx-auto mb-3 text-white/70" />
          <a href={url} target="_blank" rel="noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#8A9A5B] text-white text-sm font-bold">
            <ExternalLink size={16} /> Open document
          </a>
        </div>
      ) }
    : { type: 'photo', url, title: name, sub }

  return (
    <>
      <MediaViewer items={[item]} onClose={onClose} canSave={!pdf}
        actions={[
          onReplace && { label: 'Change', Icon: Pencil, onClick: () => inputRef.current?.click(), disabled: busy },
          onRemove  && { label: 'Remove', Icon: Trash2, onClick: remove, disabled: busy, tone: 'danger' },
        ].filter(Boolean)} />
      <input ref={inputRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={pick} />
      {cropping && (
        <div className="fixed inset-0 z-[90]">
          <ImageCropper file={cropping} onDone={commit} onCancel={() => setCropping(null)} />
        </div>
      )}
    </>
  )
}

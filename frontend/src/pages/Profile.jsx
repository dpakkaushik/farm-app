import { useState, useRef } from 'react'
import { Camera, Check, Mail, Tractor, Type } from 'lucide-react'
import { useThemeStore, TEXT_SIZES } from '../store/theme'
import { useAuthStore } from '../store/auth'
import ImageCropper from '../components/ImageCropper'
import ImageViewer from '../components/ImageViewer'
import { uploadAttachment, deleteAttachment, resolveUrl } from '../lib/attachments'
import { ROLE_META } from '../lib/teamRoster'

// Serves two roles:
//   <Profile mustComplete />  → the gate. Invited users arrive with only an
//                               email; they cannot enter the app until they've
//                               given a name and mobile. No skip.
//   <Profile embedded />      → the profile drawer's "Your profile" panel.
//
// Reimagined 7 Dec (owner: "fix view profile page … reimagine it … following
// the theme"): a hero card (photo, name, email, the role you hold here), the two
// editable fields in a card of their own with Save lit only when something
// changed, then the farms you belong to and your role on each.
export default function Profile({ mustComplete = false, embedded = false }) {
  const { user, profile, farms, activeFarmId, updateMyProfile } = useAuthStore()
  const { textSize, setTextSize } = useThemeStore()

  const [fullName, setFullName] = useState(profile?.full_name || '')
  const [phone,    setPhone]    = useState(profile?.phone     || '')
  const [avatar,   setAvatar]   = useState(profile?.avatar_url || null)
  const [saving,   setSaving]   = useState(false)
  const [uploading, setUploading] = useState(false)
  const [cropFile, setCropFile] = useState(null)
  const [viewing,  setViewing]  = useState(false)
  const [error,    setError]    = useState('')
  const [saved,    setSaved]    = useState(false)
  const fileRef = useRef(null)

  const nameOk  = fullName.trim().length >= 2
  const phoneOk = /^[0-9]{10}$/.test(phone.replace(/\D/g, ''))
  const dirty   = fullName.trim() !== (profile?.full_name || '').trim()
               || phone.replace(/\D/g, '') !== (profile?.phone || '').replace(/\D/g, '')
  const canSave = nameOk && phoneOk && !saving && !uploading && (dirty || mustComplete)

  // The URL is written to the profile IMMEDIATELY on upload, not on Save: a
  // picked photo that waited for Save looked saved, was never persisted, and
  // vanished on the next reload (21 Aug).
  const pickPhoto = async (file) => {
    if (!file) return
    setUploading(true); setError('')
    try {
      const oldUrl = profile?.avatar_url || null
      const path   = await uploadAttachment(file, { folder: 'avatars', entityId: user.id })
      const url    = resolveUrl(path)
      await updateMyProfile({ avatar_url: url })
      setAvatar(url)
      if (oldUrl) await deleteAttachment(oldUrl).catch(() => {})
    } catch (e) {
      setError('Photo upload failed: ' + e.message)
    }
    setUploading(false)
  }

  const removePhoto = async () => {
    const oldUrl = avatar
    await updateMyProfile({ avatar_url: null })
    setAvatar(null)
    if (oldUrl) await deleteAttachment(oldUrl).catch(() => {})
  }

  const save = async () => {
    if (!canSave) return
    setSaving(true); setError('')
    try {
      await updateMyProfile({ full_name: fullName.trim(), phone: phone.replace(/\D/g, ''), avatar_url: avatar })
      setSaved(true)
      if (!mustComplete) setTimeout(() => setSaved(false), 2000)
    } catch (e) {
      setError(e.message || 'Could not save your profile')
    }
    setSaving(false)
  }

  const initial  = (fullName || profile?.email || '?')[0].toUpperCase()
  const hereRole = farms?.find(f => f.farm_id === activeFarmId)?.role
  const roleMeta = ROLE_META[hereRole]

  const body = (
    <div className="space-y-3">
      {mustComplete && (
        <div className="pb-1">
          <h1 className="text-xl font-extrabold" style={{ color: 'var(--c-text)' }}>Welcome — one quick step</h1>
          <p className="text-[13px] mt-1" style={{ color: 'var(--c-muted)' }}>Your name shows on what you log.</p>
        </div>
      )}

      {/* Hero */}
      <div className="rounded-2xl border p-5 flex flex-col items-center text-center"
        style={{ borderColor: '#8A9A5B33', background: 'linear-gradient(180deg, #8A9A5B26 0%, #8A9A5B08 100%)' }}>
        {/* Tap the photo to SEE it, full screen with Change / Remove (owner, 7
            Dec: "view profile pic should display properly on clicking"); the
            camera badge is the quick door to a new one. No photo → tap picks. */}
        <div className="relative w-24 h-24">
          <button type="button" onClick={() => avatar ? setViewing(true) : fileRef.current?.click()} disabled={uploading}
            aria-label={avatar ? 'View photo' : 'Add photo'}
            className="w-24 h-24 rounded-full overflow-hidden flex items-center justify-center font-extrabold text-3xl"
            style={{ background: '#8A9A5B', color: '#fff', boxShadow: '0 0 0 4px var(--c-nav)' }}>
            {avatar ? <img src={avatar} alt="" className="w-full h-full object-cover" /> : initial}
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} aria-label="Change photo"
            className="absolute -bottom-0.5 -right-0.5 w-8 h-8 rounded-full flex items-center justify-center"
            style={{ background: '#8A9A5B', color: '#fff', boxShadow: '0 0 0 3px var(--c-nav)' }}>
            {uploading ? <span className="w-3 h-3 rounded-full border-2 border-white border-t-transparent animate-spin" /> : <Camera size={14} />}
          </button>
        </div>
        {viewing && avatar && (
          <ImageViewer value={avatar} name={fullName.trim() || 'Your photo'} sub={profile?.email}
            onClose={() => setViewing(false)}
            onReplace={f => pickPhoto(f)}
            onRemove={removePhoto} />
        )}
        <input ref={fileRef} type="file" accept="image/*" className="hidden"
          onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setCropFile(f) }} />
        {cropFile && (
          <ImageCropper file={cropFile}
            onDone={f => { setCropFile(null); pickPhoto(f) }}
            onCancel={() => setCropFile(null)} />
        )}

        <p className="mt-3 text-[18px] font-bold leading-tight" style={{ color: 'var(--c-text)' }}>
          {fullName.trim() || 'Your name'}
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-[13px] max-w-full" style={{ color: 'var(--c-muted)' }}>
          <Mail size={13} className="shrink-0" /><span className="truncate">{profile?.email}</span>
        </p>
        {roleMeta && (
          <span className="mt-2.5 text-[12px] font-semibold px-2.5 py-1 rounded-full"
            style={{ background: `${roleMeta.color}22`, color: roleMeta.color }}>
            {roleMeta.label}
          </span>
        )}
      </div>

      {/* Details */}
      <div className="rounded-2xl border p-4 space-y-3" style={{ background: 'var(--c-card)', borderColor: 'var(--c-border)' }}>
        <div>
          <label className="form-label">Full name</label>
          <input className="finput" placeholder="e.g. Ramesh Kumar" value={fullName} onChange={e => setFullName(e.target.value)} />
        </div>
        <div>
          <label className="form-label">Mobile</label>
          <input className="finput" type="tel" inputMode="numeric" placeholder="10-digit number"
            value={phone} onChange={e => setPhone(e.target.value)} />
          {phone && !phoneOk && <p className="text-[12px] mt-1" style={{ color: '#BA7517' }}>10 digits</p>}
        </div>
        {error && (
          <div className="px-3 py-2 rounded-xl text-[13px]"
            style={{ background: 'rgba(226,75,74,0.1)', border: '1px solid rgba(226,75,74,0.35)', color: '#E24B4A' }}>{error}</div>
        )}
        <button onClick={save} disabled={!canSave && !saved}
          className="w-full btn-primary flex items-center justify-center gap-2 disabled:opacity-40">
          {saved ? <><Check size={15} /> Saved</>
           : saving ? 'Saving…'
           : mustComplete ? 'Continue' : 'Save'}
        </button>
      </div>

      {/* Text size — this phone only (17th round) */}
      {!mustComplete && (
        <div className="rounded-2xl border p-4" style={{ background: 'var(--c-card)', borderColor: 'var(--c-border)' }}>
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider mb-2.5" style={{ color: 'var(--c-faint)' }}>
            <Type size={13} /> Text size
          </p>
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl" style={{ background: 'var(--c-ghost)' }}>
            {TEXT_SIZES.map((s, i) => {
              const on = textSize === s.key
              return (
                <button key={s.key} onClick={() => setTextSize(s.key)} aria-pressed={on}
                  className="rounded-xl py-2 flex flex-col items-center"
                  style={on ? { background: '#8A9A5B', color: '#fff' } : { color: 'var(--c-sub)' }}>
                  <span className="font-display font-extrabold leading-none" style={{ fontSize: 15 + i * 4 }}>A</span>
                  <span className="text-[11px] font-semibold mt-1">{s.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Your farms */}
      {!mustComplete && farms?.length > 0 && (
        <div className="rounded-2xl border overflow-hidden" style={{ background: 'var(--c-card)', borderColor: 'var(--c-border)' }}>
          <p className="px-4 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--c-faint)' }}>
            Your farms
          </p>
          {farms.map(f => {
            const m = ROLE_META[f.role] || ROLE_META.view_only
            const here = f.farm_id === activeFarmId
            return (
              <div key={f.farm_id} className="flex items-center gap-3 px-4 py-2.5">
                <Tractor size={15} className="shrink-0" style={{ color: here ? '#8A9A5B' : 'var(--c-faint)' }} />
                <span className={`flex-1 min-w-0 truncate text-[14px] ${here ? 'font-semibold' : ''}`} style={{ color: 'var(--c-text)' }}>
                  {f.farm_name}
                  {f.total_acres ? <span className="text-[12px] font-normal" style={{ color: 'var(--c-faint)' }}> · {f.total_acres} ac</span> : null}
                </span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                  style={{ background: `${m.color}1F`, color: m.color }}>{m.label}</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )

  if (embedded) return <div className="pt-1 pb-4">{body}</div>
  return (
    <div className="h-full overflow-y-auto" style={{ background: 'var(--c-bg)' }}>
      <div className="mx-auto px-5 pt-8 pb-10" style={{ maxWidth: '440px' }}>{body}</div>
    </div>
  )
}

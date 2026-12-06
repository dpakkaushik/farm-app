// Three pages, one component.
//
// /livestock/pets, /livestock/birds and /livestock/animals are separate pages —
// each opens with its own title, icon, header counts, tab names and money
// treatment. A herd is names that earn, a flock is a number, a pet only ever
// costs, and the owner wanted three doors rather than one door with a switch
// inside it.
//
// They still share this component and the tables underneath, which is what keeps
// the split from costing anything: every page's Health tab has an "All animals"
// toggle, so the single vet trip that sees the buffalo and the dog is one entry;
// and the farm-wide livestock total stays answerable on Ledger → P&L rather than
// needing all three pages added up.
//
// Since 7 Dec all three pages carry the same tabs in the same order — list,
// Health, Revenue, Expenses (Pets have no Revenue) — and health lives only on
// its tab; a card's Health button opens it filtered (?tab=health&animal=id).
// See the note on GROUPS in ./livestock/ui.
//
// This file is the shell: URL state, photo plumbing, toast, header, tabs. The
// tabs themselves live in ./livestock/*.
import React, { useState, useRef } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useAppStore } from '../store'
import ImageViewer from '../components/ImageViewer'
import ImageCropper from '../components/ImageCropper'
import PageHeader from '../components/PageHeader'
import { uploadAttachment, deleteAttachment, resolveUrl } from '../lib/attachments'
import HealthTab, { CheckupBanner, pendingCheckups } from './livestock/health'
import AnimalsTab from './livestock/animals'
import FinanceTab from './livestock/finance'
import { AddLivestockModal, EditLivestockModal, CountModal, CloseModal } from './livestock/modals'
import {
  GROUP_KEYS, groupOf, faceOf, isActive, animalLabel,
} from './livestock/ui'

// Which tabs a page has is a property of the face, declared on GROUPS — the faces
// genuinely diverge, and a pet has no revenue side to show. The URL key is stable
// across faces though ('animals' is the list tab whatever it is called on screen),
// so a bookmark keeps working.
//
// 'finance' is no longer a tab. It was the one that held Revenue and Expenses
// behind a toggle inside itself, and any link made before the split still says it,
// so it resolves to whichever half the face leads with.
const resolveTab = (face, want) => {
  const keys = face.tabs.map(t => t.key)
  if (keys.includes(want)) return want
  if (want === 'finance')  return keys.includes('revenue') ? 'revenue' : 'expenses'
  return 'animals'
}

export default function Livestock() {
  const {
    livestockMaster, livestockCountLogs, livestockHealthLogs, farmExpenses,
    addLivestock, updateLivestock, addLivestockCountLog, addLivestockRevenue,
    closeLivestock, updateAssetPhoto,
  } = useAppStore()

  // The species is the path — it is which page you are on. The tab within the
  // page stays a query param, and switching it replaces rather than pushes: Back
  // should leave the page, not walk its tabs.
  //
  // ?group= is still honoured as a fallback so links made before the split, when
  // all three shared one route, still land on the right page.
  const { group: routeGroup } = useParams()
  const [params, setParams]   = useSearchParams()
  const group = GROUP_KEYS.includes(routeGroup)          ? routeGroup
              : GROUP_KEYS.includes(params.get('group')) ? params.get('group')
              : 'animals'
  const face  = faceOf(group)
  const tab   = resolveTab(face, params.get('tab'))

  // Setting the tab rewrites the whole query string, so a legacy link that carries
  // the group there has to have it written back — otherwise the first tab tap drops
  // ?group=birds and quietly moves you to the herd.
  const keepGroup = routeGroup ? {} : GROUP_KEYS.includes(params.get('group')) ? { group } : {}
  const setTab = (t, extra = {}) => setParams({ ...keepGroup, ...(t === 'animals' ? {} : { tab: t }), ...extra }, { replace: true })
  // The card's Health button: the Health tab, filtered to that animal.
  const focusId  = params.get('animal')
  const openHealth = l => setTab('health', { animal: l.id })

  const [editModal,  setEditModal]  = useState(null)
  const [countModal, setCountModal] = useState(null)
  const [closeModal, setCloseModal] = useState(null)
  const [addModal,   setAddModal]   = useState(false)
  const [saving,     setSaving]     = useState(false)
  const [toast,      setToast]      = useState(null)
  const photoInputRef  = useRef()
  const [pendingPhoto, setPendingPhoto] = useState(null)
  const [cropFile,     setCropFile]     = useState(null)
  const [photoView,    setPhotoView]    = useState(null)

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 3000) }

  // A photo that exists opens in the viewer (which carries Change and Remove).
  // Only an empty slot jumps straight to the picker.
  const handlePhotoClick = (table, item) => {
    if (item.photoUrl) return setPhotoView({ table, item })
    setPendingPhoto({ table, id: item.id })
    photoInputRef.current?.click()
  }

  // Picked from an empty slot → crop before it ever reaches Storage.
  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file && pendingPhoto) setCropFile(file)
  }

  const savePhoto = async (table, id, file, oldUrl) => {
    setSaving(true)
    try {
      const path = await uploadAttachment(file, { folder: `asset_photos/${table}`, entityId: id })
      await updateAssetPhoto(table, id, resolveUrl(path))
      if (oldUrl) await deleteAttachment(oldUrl)   // don't orphan the file we just replaced
      showToast('Photo updated')
    } catch (err) { showToast('Upload failed: ' + err.message, 'error'); throw err }
    finally { setSaving(false); setPendingPhoto(null); setCropFile(null) }
  }

  const removePhoto = async (table, id, oldUrl) => {
    setSaving(true)
    try {
      await updateAssetPhoto(table, id, null)
      if (oldUrl) await deleteAttachment(oldUrl)
      showToast('Photo removed')
    } catch (err) { showToast('Failed: ' + err.message, 'error'); throw err }
    finally { setSaving(false) }
  }

  const confirmEdit = async (data) => {
    if (!editModal) return
    setSaving(true)
    try {
      await updateLivestock(editModal.id, data)
      showToast('Saved'); setEditModal(null)
    } catch (e) { showToast('Failed: ' + e.message, 'error') }
    setSaving(false)
  }

  const confirmCount = async (form) => {
    if (!countModal || !form.quantity || Number(form.quantity) <= 0) return showToast('Enter valid quantity', 'warn')
    setSaving(true)
    try {
      await addLivestockCountLog({ livestockId: countModal.animal.id, date: form.date, changeType: countModal.changeType, reason: form.reason, quantity: parseInt(form.quantity), notes: form.notes })
      showToast('Count updated'); setCountModal(null)
    } catch (e) { showToast('Failed: ' + e.message, 'error') }
    setSaving(false)
  }

  const confirmAdd = async (form) => {
    setSaving(true)
    try {
      await addLivestock(form)
      showToast(`${form.name} added`); setAddModal(false)
    } catch (e) { showToast('Failed: ' + e.message, 'error') }
    setSaving(false)
  }

  // A sale with money in it goes down the revenue path, which already closes the
  // account and puts the amount in the ledger and the cash book. Everything else
  // — died, rehomed, given away, or a sale with no figure — is a status change
  // and nothing more, because livestock_master has no column to hold an amount.
  const confirmClose = async ({ status, word, date, amount, notes }) => {
    if (!closeModal) return
    const amt = parseFloat(amount) || 0
    setSaving(true)
    try {
      if (status === 'sold' && amt > 0) {
        await addLivestockRevenue({
          livestockId: closeModal.id, revenueDate: date, revenueType: 'sale',
          amount: amt, paymentMode: 'cash', isSale: true,
          notes: notes || `Sold — ${animalLabel(closeModal)}`,
        })
      } else {
        await closeLivestock(closeModal.id, { status, date, reason: word, notes })
      }
      showToast(`${animalLabel(closeModal)} marked off farm`)
      setCloseModal(null)
    } catch (e) { showToast('Failed: ' + e.message, 'error') }
    setSaving(false)
  }

  const groupAll    = livestockMaster.filter(l => groupOf(l) === group)
  const groupActive = groupAll.filter(isActive)
  const groupClosed = groupAll.filter(l => !isActive(l))
  const checkups    = pendingCheckups(groupActive, livestockHealthLogs)

  return (
    <div className="flex flex-col h-full overflow-hidden" style={{ background: 'var(--c-bg)' }}>
      <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />

      {/* Crop on the way in, for a photo picked into an empty slot */}
      {cropFile && pendingPhoto && (
        <ImageCropper file={cropFile}
          onDone={f => savePhoto(pendingPhoto.table, pendingPhoto.id, f, null)}
          onCancel={() => { setCropFile(null); setPendingPhoto(null) }} />
      )}

      {/* Tapping an existing photo expands it; Change and Remove live in the viewer */}
      {photoView && (
        <ImageViewer
          value={photoView.item.photoUrl}
          name={photoView.item.name}
          onClose={() => setPhotoView(null)}
          onReplace={f => savePhoto(photoView.table, photoView.item.id, f, photoView.item.photoUrl)}
          onRemove={() => removePhoto(photoView.table, photoView.item.id, photoView.item.photoUrl)} />
      )}

      {/* The shared page head — its counts moved into the list tab's total box
          (owner, 7 Dec: no subheadings). */}
      <PageHeader eyebrow="Livestock" title={face.title}>

        {/* No group switcher here by design. Pets, Birds and Herd are three
            pages reached from the profile menu; listing all three names on each
            of them is what made them read as one shared screen. */}

        <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'var(--c-ghost)' }}>
          {face.tabs.map(({ key, label }) => (
            <button key={key} onClick={() => setTab(key)}
              className="flex-1 py-1.5 rounded-lg text-[13px] font-semibold whitespace-nowrap transition-all"
              style={tab === key
                ? { background: '#8A9A5B', color: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,0.12)' }
                : { background: 'transparent', color: 'var(--c-muted)' }}>
              {label}
            </button>
          ))}
        </div>

        {/* A checkup that has fallen due is the one thing on this screen worth
            interrupting for, so it sits above the tabs' content wherever you are.
            It goes to the Health tab where there is one, and otherwise to the list,
            which is where the Checkups due block lives on those faces. */}
        {tab !== 'health' && (
          <CheckupBanner checkups={checkups}
            onOpen={() => setTab('health')} />
        )}
      </PageHeader>

      <div className="flex-1 overflow-y-auto px-4 pt-4">
        {tab === 'animals' && (
          <AnimalsTab
            animals={groupActive}
            closed={groupClosed}
            countLogs={livestockCountLogs}
            face={face}
            onEdit={setEditModal}
            onCount={(animal, changeType) => setCountModal({ animal, changeType })}
            onPhoto={handlePhotoClick}
            onAdd={() => setAddModal(true)}
            onClose={setCloseModal}
            onHealth={openHealth} />
        )}
        {tab === 'health' && <HealthTab key={focusId || 'all'} animals={groupActive} allAnimals={livestockMaster} face={face} focusId={focusId} />}
        {(tab === 'revenue' || tab === 'expenses') && (
          <FinanceTab animals={groupAll} face={face} mode={tab} />
        )}
      </div>

      {editModal  && <EditLivestockModal item={editModal} onClose={() => setEditModal(null)} onSave={confirmEdit} saving={saving} />}
      {countModal && <CountModal animal={countModal.animal} changeType={countModal.changeType} onClose={() => setCountModal(null)} onConfirm={confirmCount} saving={saving} />}
      {closeModal && <CloseModal animal={closeModal} onClose={() => setCloseModal(null)} onConfirm={confirmClose} saving={saving} />}
      {addModal   && <AddLivestockModal group={group} onClose={() => setAddModal(false)} onConfirm={confirmAdd} saving={saving} />}

      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl text-xs font-semibold shadow-lg text-white"
          style={{ background: toast.type === 'error' ? '#E24B4A' : toast.type === 'warn' ? '#BA7517' : '#8A9A5B' }}>
          {toast.msg}
        </div>
      )}
    </div>
  )
}

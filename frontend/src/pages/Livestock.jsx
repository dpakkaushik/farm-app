// ONE Livestock page, laid out like Resources (owner, 7 Dec: "pets birds and
// animals combined into one page and retaining their functionality imagine like
// resources"). Under the head: the group switch — Animals · Birds · Pets, each
// with what is on the farm under its name — then that group's own tabs, list ·
// Health · Revenue · Expenses (Pets: no Revenue), exactly as the three separate
// pages had them. A herd is names that earn, a flock is a number, a pet only
// costs; the group decides the cards, the forms and the money treatment.
//
// URL state: ?group=animals|birds|pets (default animals) · ?tab= · ?animal= (a
// card's Health button opens ?tab=health&animal=<id>). /livestock/:group, the
// path form from when the groups were separate pages, still lands on its group;
// switching from there moves to the query form. Every switch REPLACES — Back
// leaves the page rather than walking its tabs.
//
// This file is the shell: URL state, photo plumbing, toast, header, switches.
// The tabs themselves live in ./livestock/*.
import React, { useState, useRef } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { useAppStore } from '../store'
import ImageViewer from '../components/ImageViewer'
import ImageCropper from '../components/ImageCropper'
import PageHeader from '../components/PageHeader'
import { uploadAttachment, deleteAttachment, resolveUrl } from '../lib/attachments'
import HealthTab, { CheckupBanner, AddHealthModal } from './livestock/health'
import AnimalsTab from './livestock/animals'
import FinanceTab from './livestock/finance'
import AnimalDetail from './livestock/detail'
import { AddExpenseModal } from './Expenses'
import { AddLivestockModal, EditLivestockModal, CountModal, CloseModal, RevenueModal } from './livestock/modals'
import {
  GROUPS, GROUP_KEYS, groupOf, faceOf, isActive, animalLabel,
} from './livestock/ui'
import { groupHeadlines, resolveTab } from '../lib/livestockGroups'
import { attentionList } from '../lib/livestockHealth'

export default function Livestock() {
  const {
    livestockMaster, livestockHealthLogs,
    addLivestock, updateLivestock, addLivestockCountLog, addLivestockRevenue,
    addLivestockHealthLog, closeLivestock, updateAssetPhoto,
  } = useAppStore()

  const { group: routeGroup } = useParams()
  const [params, setParams]   = useSearchParams()
  const navigate = useNavigate()
  const group = GROUP_KEYS.includes(routeGroup)          ? routeGroup
              : GROUP_KEYS.includes(params.get('group')) ? params.get('group')
              : 'animals'
  const face  = faceOf(group)
  const tab   = resolveTab(face.tabs.map(t => t.key), params.get('tab'))

  // Both switches edit a COPY of the query, so anything else on it survives;
  // the group is always written back, so a tab tap never drops ?group=birds.
  const go = (nextGroup, nextTab, animal) => {
    const q = new URLSearchParams(params)
    q.set('group', nextGroup)
    if (nextTab === 'animals') q.delete('tab'); else q.set('tab', nextTab)
    if (animal) q.set('animal', animal); else q.delete('animal')
    if (routeGroup) navigate(`/livestock?${q}`, { replace: true })
    else setParams(q, { replace: true })
  }
  const setTab   = (t, animal) => go(group, t, animal)
  // A new group keeps the tab you were on where it has one (Pets: no Revenue).
  const setGroup = g => go(g, resolveTab(faceOf(g).tabs.map(t => t.key), tab))
  // The card's Health button: the Health tab, filtered to that animal.
  const focusId    = params.get('animal')
  const openHealth = l => setTab('health', l.id)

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
  // The detail page (an id, so it reads the live record after every edit), and
  // the forms any surface can start for one animal — one instance each, here.
  const [detailId,   setDetailId]   = useState(null)
  const [visit,      setVisit]      = useState(null)   // { preselect, animals }
  const [expenseFor, setExpenseFor] = useState(null)
  const [revenueFor, setRevenueFor] = useState(null)
  const openDetail = l => setDetailId(l.id)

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
      // Its page would go on showing a working animal's acts and health — the
      // record is closed, so the page closes with it.
      if (detailId === closeModal.id) setDetailId(null)
    } catch (e) { showToast('Failed: ' + e.message, 'error') }
    setSaving(false)
  }

  const confirmVisit = async (form) => {
    setSaving(true)
    try {
      await addLivestockHealthLog(form)
      showToast('Visit saved'); setVisit(null)
    } catch (e) { showToast('Failed: ' + e.message, 'error') }
    setSaving(false)
  }

  const groupAll    = livestockMaster.filter(l => groupOf(l) === group)
  const groupActive = groupAll.filter(isActive)
  const groupClosed = groupAll.filter(l => !isActive(l))
  const attention   = attentionList(groupActive, livestockHealthLogs)
  const headlines   = groupHeadlines(livestockMaster.filter(isActive), groupOf)
  const logVisit    = (animalOrId, scope) => setVisit({
    preselect: typeof animalOrId === 'string' ? animalOrId : animalOrId?.id,
    animals:   scope || groupActive,
  })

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

      <PageHeader title="Livestock">

        {/* The group switch — Resources' tab strip: icon + name, what is on the
            farm beneath. */}
        <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'var(--c-ghost)' }}>
          {GROUPS.map(({ key, label, Icon }) => {
            const on = group === key
            const h  = headlines[key]
            return (
              <button key={key} onClick={() => setGroup(key)} data-livestock-group={key}
                className="flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 rounded-lg transition-all"
                style={on
                  ? { background: '#8A9A5B', color: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,0.12)' }
                  : { background: 'transparent', color: 'var(--c-muted)' }}>
                <span className="flex items-center gap-1 text-[12px] font-semibold whitespace-nowrap">
                  <Icon size={13} className="shrink-0" />{label}
                </span>
                <span className="text-[11px] font-bold tabular-nums" style={{ opacity: on ? 0.95 : 0.8 }}>
                  {h.value.toLocaleString('en-IN')} {h.unit}
                </span>
              </button>
            )
          })}
        </div>

        {/* The group's own tabs — quieter than the switch above, so the two
            levels never read as one strip. */}
        <div className="flex mt-2 border-b" style={{ borderColor: 'var(--c-border)' }}>
          {face.tabs.map(({ key, label, Icon }) => {
            const on = tab === key
            return (
              <button key={key} onClick={() => setTab(key)} data-livestock-tab={key}
                className="flex-1 min-w-0 flex items-center justify-center gap-1 py-2 -mb-px text-[13px] font-semibold whitespace-nowrap border-b-2 transition-colors"
                style={{ borderColor: on ? '#8A9A5B' : 'transparent', color: on ? '#8A9A5B' : 'var(--c-muted)' }}>
                <Icon size={14} className="shrink-0" />{label}
              </button>
            )
          })}
        </div>

        {/* A checkup that has fallen due interrupts wherever you are; it opens
            the Health tab. */}
        {tab !== 'health' && (
          <CheckupBanner attention={attention}
            onOpen={() => setTab('health')} />
        )}
      </PageHeader>

      <div className="flex-1 overflow-y-auto px-4 pt-4">
        {tab === 'animals' && (
          <AnimalsTab key={group}
            animals={groupActive}
            closed={groupClosed}
            face={face}
            onCount={(animal, changeType) => setCountModal({ animal, changeType })}
            onPhoto={handlePhotoClick}
            onAdd={() => setAddModal(true)}
            onOpen={openDetail}
            onLogVisit={a => logVisit(a)} />
        )}
        {tab === 'health' && (
          <HealthTab key={`${group}-${focusId || 'all'}`} animals={groupActive} allAnimals={livestockMaster}
            face={face} focusId={focusId} onLogVisit={logVisit} onOpen={openDetail} />
        )}
        {(tab === 'revenue' || tab === 'expenses') && (
          <FinanceTab key={`${group}-${tab}`} animals={groupAll} face={face} mode={tab} />
        )}
      </div>

      {detailId && (
        <AnimalDetail animalId={detailId}
          onClose={() => setDetailId(null)}
          onPhoto={a => handlePhotoClick('livestock_master', a)}
          onEdit={setEditModal}
          onCount={(animal, changeType) => setCountModal({ animal, changeType })}
          onOffFarm={setCloseModal}
          onLogVisit={a => logVisit(a)}
          onAddExpense={setExpenseFor}
          onAddRevenue={setRevenueFor}
          onAllVisits={a => { setDetailId(null); openHealth(a) }} />
      )}

      {visit && (
        <AddHealthModal animals={visit.animals} preselect={visit.preselect}
          onClose={() => setVisit(null)} onConfirm={confirmVisit} saving={saving} />
      )}
      {expenseFor && (
        <AddExpenseModal animals={livestockMaster} presetType="livestock"
          presetLivestockId={expenseFor.id} onClose={() => setExpenseFor(null)} />
      )}
      {revenueFor && (
        <RevenueModal animals={groupActive} group={group} presetLivestockId={revenueFor.id}
          onClose={() => setRevenueFor(null)} />
      )}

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

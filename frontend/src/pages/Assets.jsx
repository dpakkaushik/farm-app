import React, { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import FilterSelect from '../components/FilterSelect'
import QuickFilters from '../components/QuickFilters'
import { ASSET_QUICK, applyQuick, matchesQuery } from '../lib/quickFilters'
import AddButton from '../components/AddButton'
import { useAppStore } from '../store'
import { supabase } from '../lib/supabase'
import ImageViewer from '../components/ImageViewer'
import ImageCropper from '../components/ImageCropper'
import FilePicker from '../components/FilePicker'
import { uploadAttachment, deleteAttachment, resolveUrl } from '../lib/attachments'
import { CAT_EMOJI } from './assets/vocab'
import { fmtINR as fmt, humanise } from './assets/assetFacts'
import StatGrid from '../components/StatGrid'
import { registerFacts, fuelRows, machineUsage } from '../lib/resourceLogs'
import { localIsoDate } from '../lib/harvestWindow'
import AssetCard  from './assets/AssetCard'
import AssetSheet from './assets/AssetSheet'
import useBackClose from '../hooks/useBackClose'
import SelectField from '../components/SelectField'
import FormSheet from '../components/FormSheet'
import { Tractor, Package } from 'lucide-react'
import EmptyState from '../components/EmptyState'

// LOCAL date parts — toISOString() is yesterday on an Indian evening.
const TODAY = localIsoDate()
// Exported: the purchase-bill screen offers the same vocabularies when a bill
// line turns out to be a machine or an asset rather than stock.
export const MACHINE_TYPES = ['tractor','implement','generator','engine','sprayer','water_motor','trailer','grass_cutter','wood_cutter','vehicle','other']
export const ASSET_CATS    = ['equipment','appliance','furniture','other']
const money = n => fmt(Math.round(Number(n) || 0)) || '₹0'
const STATUSES_M    = ['in_use','spare','under_repair','disposed','sold']
const STATUSES_A    = ['in_use','spare','under_repair','disposed','sold']
// Status colours, category emoji and the fact wording live in ./assets/ — shared
// with the register card and the detail sheet.

// ── Shared UI ─────────────────────────────────────────────────────────────────
const inp ="w-full px-3 py-2.5 rounded-xl text-sm border outline-none bg-[var(--c-ghost)] border-[var(--c-border)] text-[var(--c-text)]"

// Who it was bought from, and the paper that proves it.
//
// A tractor has nothing to do with the fertiliser shed, so it is bought here
// rather than through the Inventory bill screen. Naming a vendor is what turns
// a register entry into money owed: the purchase gets its own bill, the party
// ledger shows it, and paying that party settles it. Leave it blank for
// something already owned, or bought with cash nobody is tracking.
function PurchaseSource({ f, u, vendors, billFile, setBillFile }) {
  return (
    <div className="rounded-xl p-3 space-y-3" style={{ background: 'var(--c-ghost)' }}>
      <FRow label="Bought from">
        <SelectField className={inp} value={f.vendorId || ''}
          onChange={e => {
            const v = vendors.find(x => x.id === e.target.value)
            u('vendorId', e.target.value); u('vendorName', v?.name || '')
          }}
          style={{ background: 'var(--c-ghost)' }}>
          <option value="">Nobody (owned / cash)</option>
          {(vendors || []).filter(v => v.is_active).map(v => (
            <option key={v.id} value={v.id}>{v.name}</option>
          ))}
        </SelectField>
      </FRow>
      {f.vendorId && (
        <>
          <FRow label="Invoice No.">
            <input className={inp} placeholder="e.g. 4237" value={f.invoiceNo || ''}
              onChange={e => u('invoiceNo', e.target.value)} />
          </FRow>
          <FRow label="Bill Photo">
            <FilePicker accept="image/*,application/pdf" file={billFile} onFile={setBillFile} />
          </FRow>
          <p className="text-[12px] leading-relaxed" style={{ color: 'var(--c-muted)' }}>
            Adds the full amount to their Vendor Khata.
          </p>
        </>
      )}
    </div>
  )
}

function Modal({ title, subtitle, icon, iconColor, onClose, children }) {
  // The shared form sheet (7 Dec) — rises from below with one clean heading.
  // It brings its own back-gesture trap, so no useBackClose here.
  return (
    <FormSheet title={title} subtitle={subtitle} icon={icon} iconColor={iconColor} onClose={onClose}>
      {children}
    </FormSheet>
  )
}
function FRow({ label, children }) {
  return (
    <div className="space-y-1">
      <p className="form-label" style={{ marginBottom: 0 }}>{label}</p>
      {children}
    </div>
  )
}
function SegPicker({ value, options, onChange, danger }) {
  return (
    <div className="flex rounded-xl overflow-hidden border border-[var(--c-border)]">
      {options.map(([v, l]) => (
        <button key={v} onClick={() => onChange(v)}
          className="flex-1 py-2 text-xs font-semibold transition-colors"
          style={{ background: value === v ? (danger ? '#E24B4A' : '#8A9A5B') : 'var(--c-ghost)', color: value === v ? '#fff' : 'var(--c-muted)' }}>
          {l}
        </button>
      ))}
    </div>
  )
}
// ── Edit Machinery Modal ──────────────────────────────────────────────────────
function EditMachineryModal({ item, onClose, onSave, saving }) {
  const [f, setF] = useState({
    // model rides along: updateMachinery writes it, so a form without it
    // blanked a machine's model on every save.
    name: item.name || '', type: item.type || 'tractor', make: item.make || '', model: item.model || '',
    quantity: item.quantity || 1, requiresDiesel: item.requiresDiesel || false,
    status: item.status || 'in_use', purchaseDate: item.purchaseDate || '',
    purchasePrice: item.purchasePrice || '', notes: item.notes || '',
  })
  const u = (k, v) => setF(p => ({ ...p, [k]: v }))
  return (
    <Modal title="Edit Machine" subtitle={item.name} icon={Tractor} iconColor="#4169E1" onClose={onClose}>
      <FRow label="Name"><input className={inp} value={f.name} onChange={e => u('name', e.target.value)} /></FRow>
      <div className="grid grid-cols-2 gap-3">
        <FRow label="Type">
          <SelectField className={inp} value={f.type} onChange={e => u('type', e.target.value)} style={{ background: 'var(--c-ghost)' }}>
            {MACHINE_TYPES.map(t => <option key={t} value={t}>{CAT_EMOJI[t]||'🔧'} {t.replace(/_/g,' ')}</option>)}
          </SelectField>
        </FRow>
        <FRow label="Status">
          <SelectField className={inp} value={f.status} onChange={e => u('status', e.target.value)} style={{ background: 'var(--c-ghost)' }}>
            {STATUSES_M.map(s => <option key={s} value={s}>{s.replace(/_/g,' ')}</option>)}
          </SelectField>
        </FRow>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FRow label="Make"><input className={inp} placeholder="e.g. John Deere" value={f.make} onChange={e => u('make', e.target.value)} /></FRow>
        <FRow label="Model"><input className={inp} placeholder="e.g. 575 DI" value={f.model} onChange={e => u('model', e.target.value)} /></FRow>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FRow label="Quantity"><input type="number" className={inp} min="1" value={f.quantity} onChange={e => u('quantity', e.target.value)} /></FRow>
        <FRow label="Bought On"><input type="date" className={inp} value={f.purchaseDate} onChange={e => u('purchaseDate', e.target.value)} /></FRow>
      </div>
      <FRow label="Price (₹)"><input type="number" className={inp} placeholder="0" value={f.purchasePrice} onChange={e => u('purchasePrice', e.target.value)} /></FRow>
      <label className="flex items-center gap-2 cursor-pointer py-1">
        <input type="checkbox" checked={f.requiresDiesel} onChange={e => u('requiresDiesel', e.target.checked)} className="w-4 h-4 accent-[#8A9A5B]" />
        <span className="text-sm" style={{ color: 'var(--c-text)' }}>⛽ Requires diesel</span>
      </label>
      <FRow label="Notes"><input className={inp} placeholder="Optional" value={f.notes} onChange={e => u('notes', e.target.value)} /></FRow>
      <button onClick={() => onSave(f)} disabled={saving || !f.name} className="w-full btn-primary">
        {saving ? 'Saving…' : 'Save'}
      </button>
    </Modal>
  )
}

// ── Edit Farm Asset Modal ─────────────────────────────────────────────────────
function EditFarmAssetModal({ item, onClose, onSave, saving }) {
  const [f, setF] = useState({
    name: item.name || '', category: item.category || 'equipment',
    quantity: item.quantity || 1, status: item.status || 'in_use',
    purchaseDate: item.purchaseDate || '', purchasePrice: item.purchasePrice || '', notes: item.notes || '',
  })
  const u = (k, v) => setF(p => ({ ...p, [k]: v }))
  return (
    <Modal title="Edit Asset" subtitle={item.name} icon={Package} iconColor="#BA7517" onClose={onClose}>
      <FRow label="Name"><input className={inp} value={f.name} onChange={e => u('name', e.target.value)} /></FRow>
      <div className="grid grid-cols-2 gap-3">
        <FRow label="Category">
          <SelectField className={inp} value={f.category} onChange={e => u('category', e.target.value)} style={{ background: 'var(--c-ghost)' }}>
            {ASSET_CATS.map(c => <option key={c} value={c}>{CAT_EMOJI[c]||'📦'} {c.charAt(0).toUpperCase()+c.slice(1)}</option>)}
          </SelectField>
        </FRow>
        <FRow label="Status">
          <SelectField className={inp} value={f.status} onChange={e => u('status', e.target.value)} style={{ background: 'var(--c-ghost)' }}>
            {STATUSES_A.map(s => <option key={s} value={s}>{s.replace(/_/g,' ')}</option>)}
          </SelectField>
        </FRow>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FRow label="Quantity"><input type="number" className={inp} min="1" value={f.quantity} onChange={e => u('quantity', e.target.value)} /></FRow>
        <FRow label="Price (₹)"><input type="number" className={inp} placeholder="0" value={f.purchasePrice} onChange={e => u('purchasePrice', e.target.value)} /></FRow>
      </div>
      <FRow label="Bought On"><input type="date" className={inp} value={f.purchaseDate} onChange={e => u('purchaseDate', e.target.value)} /></FRow>
      <FRow label="Notes"><input className={inp} placeholder="Optional" value={f.notes} onChange={e => u('notes', e.target.value)} /></FRow>
      <button onClick={() => onSave(f)} disabled={saving || !f.name} className="w-full btn-primary">
        {saving ? 'Saving…' : 'Save'}
      </button>
    </Modal>
  )
}

// ── Dispose Modal ─────────────────────────────────────────────────────────────
function DisposeModal({ item, onClose, onConfirm, saving }) {
  const [form, setForm] = useState({ type: 'scrapped', date: TODAY, amount: '', buyer: '', notes: '' })
  const f = (k, v) => setForm(p => ({ ...p, [k]: v }))
  return (
    <Modal title="Sell or Scrap" subtitle={item.name} onClose={onClose}>
      <FRow label="Type">
        <SegPicker value={form.type} options={[['scrapped','🗑 Scrapped'],['sold','💰 Sold']]} onChange={v => f('type', v)} danger />
      </FRow>
      <FRow label="Date"><input type="date" className={inp} value={form.date} onChange={e => f('date', e.target.value)} /></FRow>
      <FRow label={form.type === 'sold' ? 'Sale Amount (₹)' : 'Scrap Value (₹)'}>
        <input type="number" className={inp} placeholder="0" value={form.amount} onChange={e => f('amount', e.target.value)} />
      </FRow>
      {form.type === 'sold' && (
        <FRow label="Buyer"><input type="text" className={inp} placeholder="Buyer name" value={form.buyer} onChange={e => f('buyer', e.target.value)} /></FRow>
      )}
      <FRow label="Notes"><input type="text" className={inp} placeholder="Remarks" value={form.notes} onChange={e => f('notes', e.target.value)} /></FRow>
      <button onClick={() => onConfirm(form)} disabled={saving}
        className="w-full py-3 rounded-xl text-sm font-semibold text-white disabled:opacity-50" style={{ background: '#E24B4A' }}>
        {saving ? 'Saving…' : 'Confirm Disposal'}
      </button>
    </Modal>
  )
}

// ── Add Machinery Modal ───────────────────────────────────────────────────────
function AddMachineryModal({ onClose, onConfirm, saving, vendors, moneyFields }) {
  const [f, setF] = useState({ name:'', type:'tractor', make:'', quantity:'1', requiresDiesel:false, purchaseDate:TODAY, purchasePrice:'', notes:'' })
  const [billFile, setBillFile] = useState(null)
  const u = (k, v) => setF(p => ({ ...p, [k]: v }))
  return (
    <Modal title="Add Machinery" onClose={onClose}>
      <FRow label="Name *"><input className={inp} placeholder="e.g. New Tractor" value={f.name} onChange={e => u('name', e.target.value)} /></FRow>
      <div className="grid grid-cols-2 gap-3">
        <FRow label="Type">
          <SelectField className={inp} value={f.type} onChange={e => u('type', e.target.value)} style={{ background: 'var(--c-ghost)' }}>
            {MACHINE_TYPES.map(t => <option key={t} value={t}>{CAT_EMOJI[t]||'🔧'} {t.replace(/_/g,' ')}</option>)}
          </SelectField>
        </FRow>
        <FRow label="Quantity"><input type="number" className={inp} min="1" value={f.quantity} onChange={e => u('quantity', e.target.value)} /></FRow>
      </div>
      <FRow label="Make"><input className={inp} placeholder="e.g. John Deere" value={f.make} onChange={e => u('make', e.target.value)} /></FRow>
      <div className="grid grid-cols-2 gap-3">
        <FRow label="Bought On"><input type="date" className={inp} value={f.purchaseDate} onChange={e => u('purchaseDate', e.target.value)} /></FRow>
        <FRow label="Price (₹)"><input type="number" className={inp} placeholder="0" value={f.purchasePrice} onChange={e => u('purchasePrice', e.target.value)} /></FRow>
      </div>
      <label className="flex items-center gap-2 cursor-pointer py-1">
        <input type="checkbox" checked={f.requiresDiesel} onChange={e => u('requiresDiesel', e.target.checked)} className="w-4 h-4 accent-[#8A9A5B]" />
        <span className="text-sm" style={{ color: 'var(--c-text)' }}>⛽ Requires diesel</span>
      </label>
      {moneyFields && <PurchaseSource f={f} u={u} vendors={vendors} billFile={billFile} setBillFile={setBillFile} />}
      <FRow label="Notes"><input className={inp} placeholder="Optional" value={f.notes} onChange={e => u('notes', e.target.value)} /></FRow>
      <button onClick={() => f.name && onConfirm({ ...f, billFile })} disabled={saving || !f.name}
        className="w-full py-3 rounded-xl text-sm font-semibold text-white disabled:opacity-50" style={{ background: '#8A9A5B' }}>
        {saving ? 'Saving…' : 'Add Machinery'}
      </button>
    </Modal>
  )
}

// ── Add Farm Asset Modal ──────────────────────────────────────────────────────
function AddFarmAssetModal({ onClose, onConfirm, saving, vendors, moneyFields }) {
  const [f, setF] = useState({ name:'', category:'equipment', quantity:'1', purchaseDate:TODAY, purchasePrice:'', notes:'' })
  const [billFile, setBillFile] = useState(null)
  const u = (k, v) => setF(p => ({ ...p, [k]: v }))
  return (
    <Modal title="Add Asset" icon={Package} iconColor="#BA7517" onClose={onClose}>
      <FRow label="Name *"><input className={inp} placeholder="e.g. Water Tank 500L" value={f.name} onChange={e => u('name', e.target.value)} /></FRow>
      <div className="grid grid-cols-2 gap-3">
        <FRow label="Category">
          <SelectField className={inp} value={f.category} onChange={e => u('category', e.target.value)} style={{ background: 'var(--c-ghost)' }}>
            {ASSET_CATS.map(c => <option key={c} value={c}>{CAT_EMOJI[c]||'📦'} {c.charAt(0).toUpperCase()+c.slice(1)}</option>)}
          </SelectField>
        </FRow>
        <FRow label="Quantity"><input type="number" className={inp} min="1" value={f.quantity} onChange={e => u('quantity', e.target.value)} /></FRow>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FRow label="Bought On"><input type="date" className={inp} value={f.purchaseDate} onChange={e => u('purchaseDate', e.target.value)} /></FRow>
        <FRow label="Price (₹)"><input type="number" className={inp} placeholder="0" value={f.purchasePrice} onChange={e => u('purchasePrice', e.target.value)} /></FRow>
      </div>
      {moneyFields && <PurchaseSource f={f} u={u} vendors={vendors} billFile={billFile} setBillFile={setBillFile} />}
      <FRow label="Notes"><input className={inp} placeholder="Optional" value={f.notes} onChange={e => u('notes', e.target.value)} /></FRow>
      <button onClick={() => f.name && onConfirm({ ...f, billFile })} disabled={saving || !f.name}
        className="w-full py-3 rounded-xl text-sm font-semibold text-white disabled:opacity-50" style={{ background: '#8A9A5B' }}>
        {saving ? 'Saving…' : 'Add Asset'}
      </button>
    </Modal>
  )
}

// ── Register list (both tabs) ─────────────────────────────────────────────────
// One component for machinery and farm assets: filter chips by kind, Add, and a
// column of glance-cards. Everything else about an item lives in the sheet the
// card opens — the register is for finding a thing, not reading its file.
function RegisterTab({ items, kind, stats, onOpen, onPhoto, onAdd, onIssueDiesel }) {
  const [filter, setFilter] = useState('all')
  const [quick,  setQuick]  = useState('all')
  const [query,  setQuery]  = useState('')
  const field = kind === 'machinery' ? 'type' : 'category'
  const kinds = [...new Set(items.map(i => i[field]))].filter(Boolean).sort()
  const searched = (filter === 'all' ? items : items.filter(i => i[field] === filter))
    .filter(i => matchesQuery(i, query, ['name', 'make', 'model']))
  const list  = applyQuick(searched, ASSET_QUICK, quick)
  const label = k => (CAT_EMOJI[k] || (kind === 'machinery' ? '🔧' : '📦')) + ' ' + humanise(k)
  const noun  = kind === 'machinery' ? 'machinery' : 'assets'
  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        <AddButton onClick={onAdd}>{kind === 'machinery' ? 'Add Machinery' : 'Add Farm Asset'}</AddButton>
        {stats}
        <div className="pt-1" />
        <QuickFilters items={searched} defs={ASSET_QUICK} value={quick} onChange={setQuick}
          query={query} onQuery={setQuery} placeholder={`Search ${noun}`}>
          <FilterSelect value={filter} onChange={setFilter} title="Type" className="w-full"
            options={[['all', 'All types'], ...kinds.map(k => [k, label(k)])]} />
        </QuickFilters>
        {list.map(item => (
          <AssetCard key={item.id} item={item} kind={kind} onOpen={onOpen} onPhoto={onPhoto} onIssueDiesel={onIssueDiesel} />
        ))}
        {list.length === 0 && (
          <EmptyState icon={kind === 'machinery' ? Tractor : Package} title={kind === 'machinery' ? 'No machinery' : 'No assets'} />
        )}
      </div>
    </div>
  )
}

// A machine's raw fuel rows, read when its page opens: inventory_issues tagged
// with the machine (diesel issued from the fuel shelf) and diesel_logs. An
// object rather than a bare function only so the dev /uikit harness can swap
// `load` for fixture rows — there is no session there, so the real query
// returns nothing and the Fuel & work list could never be looked at.
// A query that errors contributes no rows rather than failing the page.
export const machineFuelSource = {
  load: async (machineId) => {
    const [iss, dsl] = await Promise.all([
      supabase.from('inventory_issues')
        .select('id, issue_date, quantity, total_cost, unit_cost_at_issue, cost_per_unit, purpose, plots(name), inventory_items(name, unit)')
        .eq('machinery_id', machineId).order('issue_date', { ascending: false }).limit(200),
      supabase.from('diesel_logs')
        .select('id, fill_date, quantity_litres, cost_per_litre, total_cost, purpose, plots(name)')
        .eq('machinery_id', machineId).order('fill_date', { ascending: false }).limit(200),
    ])
    return { issues: iss.error ? [] : iss.data, diesel: dsl.error ? [] : dsl.data }
  },
}

// ── Main Page ─────────────────────────────────────────────────────────────────
// One register at a time, chosen by the PAGE head, not by a second tab bar of its
// own: Resources shows Inventory · Machinery · Assets across the top and hands
// this component the `kind` (owner, 26 Aug — "resources can be page head with
// inventory, assets and machinery on one page"). Everything below the head — the
// value line, the add row, the filter, the cards, the sheet, the add/edit modals
// — is shared by both kinds and always was.
export default function Assets({ kind = 'machinery' }) {
  const isMachinery = kind === 'machinery'
  const {
    machineryMaster, farmAssets,
    disposeMachinery, disposeFarmAsset,
    addMachinery, addFarmAsset,
    updateMachinery, updateFarmAsset,
    updateAssetPhoto, activities,
  } = useAppStore()

  const navigate = useNavigate()
  // The open detail sheet, by reference not by copy: it re-reads the live row
  // from the store, so an Edit or a photo change shows the moment it saves, and
  // a Dispose (which drops the row from the list) closes it.
  const [selected,     setSelected]     = useState(null)   // { kind, id }
  const [editModal,    setEditModal]    = useState(null)
  const [dispose,      setDispose]      = useState(null)
  const [addModal,     setAddModal]     = useState(null)
  const [saving,       setSaving]       = useState(false)
  const [toast,        setToast]        = useState(null)
  const photoInputRef  = useRef()
  const [pendingPhoto, setPendingPhoto] = useState(null)
  const [cropFile,     setCropFile]     = useState(null)
  const [photoView,    setPhotoView]    = useState(null)
  // Migration 0023 adds vendor_id/bill_id to these tables. Until it is applied
  // the money fields are hidden rather than offered and then failing on save —
  // an asset can still be registered, it just cannot owe anybody yet.
  const [moneyFields,  setMoneyFields]  = useState(false)
  const [vendors,      setVendors]      = useState([])

  useEffect(() => {
    let alive = true
    ;(async () => {
      const { error } = await supabase.from('machinery_master').select('vendor_id').limit(1)
      if (!alive || error) return
      setMoneyFields(true)
      const { data } = await supabase.from('vendors').select('id, name, is_active').order('name')
      if (alive) setVendors(data || [])
    })()
    return () => { alive = false }
  }, [])

  // A machine's fuel, fetched when its page opens: the store's issues do not
  // carry the machine, and diesel_logs is not loaded at all. Jobs come from the
  // store's activities (ploughing records its tractor). lib/resourceLogs.
  const [fuel, setFuel] = useState(null)   // null while loading
  const openMachineId = selected?.kind === 'machinery' ? selected.id : null
  useEffect(() => {
    if (!openMachineId) return
    let alive = true
    setFuel(null)
    machineFuelSource.load(openMachineId)
      .then(({ issues, diesel }) => { if (alive) setFuel(fuelRows(issues, diesel)) })
      .catch(() => { if (alive) setFuel([]) })
    return () => { alive = false }
  }, [openMachineId])
  const usage = openMachineId && fuel
    ? machineUsage({ fuel, activities, machineId: openMachineId })
    : null

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 3000) }

  // One tap on the detail page's status switch. The whole record goes back, as
  // Edit sends it, so nothing else on the row changes.
  const changeStatus = async (item, status) => {
    try {
      if (selected?.kind === 'machinery') await updateMachinery(item.id, { ...item, status })
      else                                await updateFarmAsset(item.id, { ...item, status })
      showToast(`${item.name} · ${humanise(status)}`)
    } catch (e) { showToast('Failed: ' + e.message, 'error') }
  }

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
      if (editModal.kind === 'machinery') await updateMachinery(editModal.item.id, data)
      else                                await updateFarmAsset(editModal.item.id, data)
      showToast('Saved'); setEditModal(null)
    } catch (e) { showToast('Failed: ' + e.message, 'error') }
    setSaving(false)
  }

  const confirmDispose = async (form) => {
    if (!dispose) return
    setSaving(true)
    try {
      if (dispose.kind === 'machinery') await disposeMachinery(dispose.item.id, form)
      else await disposeFarmAsset(dispose.item.id, form)
      showToast(`${dispose.item.name} disposed`); setDispose(null); setSelected(null)
    } catch (e) { showToast('Failed: ' + e.message, 'error') }
    setSaving(false)
  }

  const confirmAdd = async (kind, form) => {
    setSaving(true)
    try {
      // The bill goes up before the row is written, so the row can point at it.
      let billFileUrl = null
      if (form.vendorId && form.billFile) {
        const ext  = form.billFile.name.split('.').pop()
        const path = `inventory-docs/bills/${Date.now()}.${ext}`
        const { error } = await supabase.storage.from('farm-photos').upload(path, form.billFile)
        if (!error) billFileUrl = supabase.storage.from('farm-photos').getPublicUrl(path).data.publicUrl
      }
      const payload = { ...form, billFileUrl }
      if (kind === 'machinery') await addMachinery(payload)
      else                      await addFarmAsset(payload)
      showToast(form.vendorId
        ? `${form.name} added — ₹${Number((parseFloat(form.purchasePrice) || 0) * (parseInt(form.quantity) || 1)).toLocaleString('en-IN')} added to ${form.vendorName || 'the vendor'}'s ledger`
        : `${form.name} added`)
      setAddModal(null)
    } catch (e) { showToast('Failed: ' + e.message, 'error') }
    setSaving(false)
  }

  // Book value of what is still on the farm — lib/resourceLogs over
  // lib/resourceValue (tested): price × quantity, sold and scrapped items left
  // out, worn straight-line over the useful life where one is set. "Bought for"
  // is the same items at cost; "worn" is the difference.
  const reg = registerFacts(isMachinery ? machineryMaster : farmAssets, localIsoDate())

  const selectedTable = selected?.kind === 'machinery' ? 'machinery_master' : 'farm_assets'
  const selectedItem  = selected
    ? (selected.kind === 'machinery' ? machineryMaster : farmAssets).find(i => i.id === selected.id)
    : null
  // Diesel is fuel stock: the register hands over to Inventory's fuel shelf,
  // where each item's "→ Issue to Plot" lives. There is no diesel UI elsewhere.
  const issueDiesel = () => navigate('/resources?tab=inventory&cat=fuel')
  // From the detail page the hop REPLACES the history entry the page parked for
  // the back gesture. Pushed, that entry stayed behind the fuel shelf with the
  // same URL as the register under it, so one back press later did nothing.
  const issueDieselFromPage = () => navigate('/resources?tab=inventory&cat=fuel', { replace: true })

  return (
    <div className="h-full flex flex-col" style={{ background: 'var(--c-bg)' }}>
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

      {/* key on the kind: the tab keeps its own category filter, and a machinery
          type would filter every farm asset away if it survived the switch.
          The figures sit under the Add button as separate tinted cards (owner,
          7 Dec: "details below … book value placed properly"); a card still
          leads with quantity, his 25-Aug call. */}
      <RegisterTab key={kind} items={isMachinery ? machineryMaster : farmAssets} kind={isMachinery ? 'machinery' : 'asset'}
        stats={
          <StatGrid items={[
            { label: 'Book value', value: money(reg.book), color: '#8A9A5B',
              sub: `${reg.inService} in service` },
            { label: 'Bought for', value: money(reg.cost), color: '#4169E1',
              sub: reg.unpriced ? `${reg.unpriced} unpriced` : 'at cost' },
            { label: 'Worn so far', value: money(reg.worn), color: '#BA7517',
              sub: `${reg.wornPct}% of cost` },
          ]} />
        }
        onOpen={item => setSelected({ kind: isMachinery ? 'machinery' : 'asset', id: item.id })}
        onPhoto={item => handlePhotoClick(isMachinery ? 'machinery_master' : 'farm_assets', item)}
        onAdd={() => setAddModal(isMachinery ? 'machinery' : 'asset')}
        onIssueDiesel={issueDiesel} />

      {selectedItem && (
        <AssetSheet item={selectedItem} kind={selected.kind}
          vendorName={vendors.find(v => v.id === selectedItem.vendorId)?.name}
          usage={usage}
          onClose={() => setSelected(null)}
          onEdit={item => setEditModal({ kind: selected.kind, item })}
          onPhoto={item => handlePhotoClick(selectedTable, item)}
          onStatus={changeStatus}
          onDispose={item => setDispose({ item, kind: selected.kind })}
          onIssueDiesel={issueDieselFromPage} />
      )}
      {editModal?.kind === 'machinery' && <EditMachineryModal item={editModal.item} onClose={() => setEditModal(null)} onSave={confirmEdit} saving={saving} />}
      {editModal?.kind === 'asset'     && <EditFarmAssetModal item={editModal.item} onClose={() => setEditModal(null)} onSave={confirmEdit} saving={saving} />}

      {dispose && <DisposeModal item={dispose.item} onClose={() => setDispose(null)} onConfirm={confirmDispose} saving={saving} />}
      {addModal === 'machinery' && <AddMachineryModal onClose={() => setAddModal(null)} onConfirm={f => confirmAdd('machinery', f)} saving={saving} vendors={vendors} moneyFields={moneyFields} />}
      {addModal === 'asset'     && <AddFarmAssetModal onClose={() => setAddModal(null)} onConfirm={f => confirmAdd('asset', f)}     saving={saving} vendors={vendors} moneyFields={moneyFields} />}

      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl text-xs font-semibold shadow-lg text-white"
          style={{ background: toast.type === 'error' ? '#E24B4A' : toast.type === 'warn' ? '#BA7517' : '#8A9A5B' }}>
          {toast.msg}
        </div>
      )}
    </div>
  )
}

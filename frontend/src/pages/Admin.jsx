import React, { useState, useEffect } from 'react'
import { useParams, useLocation, useNavigate } from 'react-router-dom'
import {
  Plus, Trash2, AlertTriangle, CheckCircle2, X, UserPlus, Pencil, Wallet,
  Sprout, FlaskConical, SprayCan, Fuel, Package, Factory, Store, Building2, Milk,
  Warehouse, User, Handshake, Phone, Landmark, Lock, Layers, Droplets, Map as MapIcon, Flag, History,
  Briefcase, HardHat, Tags, CalendarCheck, CalendarDays, ScrollText, Pause, Play, Truck, ClipboardList,
} from 'lucide-react'
import RegisterCard, { CardThumb, CardChip } from '../components/RegisterCard'
import StatGrid from '../components/StatGrid'
import QuickFilters from '../components/QuickFilters'
import PlotThumb from '../components/PlotThumb'
import MediaViewer from '../components/MediaViewer'
import ImageViewer from '../components/ImageViewer'
import { applyQuick, matchesQuery } from '../lib/quickFilters'
import { plotLayout } from '../lib/plotThumb'
import { cycleClock, localIsoDate } from '../lib/harvestWindow'
import AddButton from '../components/AddButton'
import ActivityIcon from '../components/ActivityIcon'
import EmptyState from '../components/EmptyState'
import FilePicker from '../components/FilePicker'
import OpeningCostBreakup from '../components/OpeningCostBreakup'
import { supabase } from '../lib/supabase'
import { useAppStore } from '../store'
import { useAuthStore } from '../store/auth'
import { canHideWorker, owedToFarm, owedToWorker, splitAdvances } from '../lib/workerRecovery'
import useBackClose from '../hooks/useBackClose'
import SelectField from '../components/SelectField'
import { polygonAcres } from '../components/MapPicker'
import PlotDrawScreen from '../components/PlotDrawScreen'
import FormSheet from '../components/FormSheet'
import PageHeader from '../components/PageHeader'
import { cornersFromPlot } from '../lib/plotCorners'
import { detailsError, resolveAreaAcres, saveBlock } from '../lib/plotDraft'

import { adminTabFor } from '../lib/adminSections'

const PALETTE_COLORS = [
  '#DCBC28','#8A9A5B','#BA7517','#4169E1','#C23B22',
  '#7B2D8B','#2AB5B5','#86B335','#E8742A','#E84393',
  '#8B4513','#1A3A5C','#FF6B6B','#5F8A5E','#8B2252',
]

const FARM_EMOJIS = [
  '🌾','🌽','🍃','🌱','🌻','🍀','🌲','🌳','🪴',
  '🍅','🥦','🥕','🧅','🧄','🫘','🥜','🌿','🌵',
  '🪵','🌰','🫛','🍂','☘️','🍁','🌴','🍋','🍇',
  '🍓','🫐','🍑','🍎','🍒','🌊','🪨','🧺','🪺',
]

const CROP_NAME_LIST = [
  'Wheat', 'Paddy', 'Chaini Paddy', 'Sugarcane', 'Sugarcane Ratoon',
  'Mustard', 'Maize', 'Cotton', 'Soybean', 'Potato', 'Onion', 'Tomato',
  'Garlic', 'Chilli', 'Sunflower', 'Groundnut', 'Gram (Chickpea)',
  'Lentil (Masoor)', 'Green Gram (Moong)', 'Black Gram (Urad)',
  'Pigeon Pea (Arhar)', 'Pearl Millet (Bajra)', 'Sorghum (Jowar)',
  'Barley', 'Banana', 'Mango', 'Guava', 'Turmeric', 'Ginger',
  'Cauliflower', 'Cabbage', 'Brinjal', 'Bitter Gourd', 'Bottle Gourd',
]

// ── Shared bits for the master cards (7 Dec, 11th round: "better cards … in line
// with the theme and details properly placed"). Every master now draws its rows
// with RegisterCard — the register card the rest of the app uses — and deleting
// moved off the card into the foot of its edit sheet, where it is a deliberate act.
const sign = v => (v < 0 ? '−' : '')
const inr  = n => { const v = Number(n) || 0; return `${sign(v)}₹${Math.round(Math.abs(v)).toLocaleString('en-IN')}` }
const inrK = n => {
  const v = Number(n) || 0, a = Math.abs(v), trim = s => s.replace(/\.0$/, '')
  if (a >= 100000) return `${sign(v)}₹${trim((a / 100000).toFixed(a >= 1000000 ? 0 : 1))}L`
  if (a >= 1000)   return `${sign(v)}₹${trim((a / 1000).toFixed(a < 10000 ? 1 : 0))}k`
  return `${sign(v)}₹${Math.round(a)}`
}
const shortDate = iso => {
  if (!iso) return '—'
  const d = new Date(iso + 'T00:00:00')
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' })
}
const titleCase = s => String(s || '').trim().replace(/\s+/g, ' ')
  .replace(/(^|[\s(])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
const SEASON_LABEL = { rabi: 'Rabi · winter', kharif: 'Kharif · monsoon', zaid: 'Zaid · summer' }

const INV_CATS = ['seed', 'fertilizer', 'chemical', 'fuel', 'other']
const INV_META = {
  seed:       { label: 'Seed',       Icon: Sprout,       color: '#8A9A5B' },
  fertilizer: { label: 'Fertilizer', Icon: FlaskConical, color: '#4169E1' },
  chemical:   { label: 'Chemical',   Icon: SprayCan,     color: '#BA7517' },
  fuel:       { label: 'Fuel',       Icon: Fuel,         color: '#E8742A' },
  other:      { label: 'Other',      Icon: Package,      color: '#888888' },
}

function DeleteRow({ label, onClick }) {
  return (
    <button type="button" onClick={onClick}
      className="w-full flex items-center justify-center gap-1.5 h-10 rounded-xl text-[13px] font-semibold"
      style={{ color: '#E24B4A', background: '#E24B4A10' }}>
      <Trash2 size={14} /> {label}
    </button>
  )
}

function GroupHead({ children, count }) {
  return (
    <p className="text-[12px] font-bold uppercase tracking-wide px-1 pt-1" style={{ color: 'var(--c-muted)' }}>
      {children}{count != null && <span style={{ color: 'var(--c-faint)' }}> · {count}</span>}
    </p>
  )
}

// Each master is its own page now — /admin/crops, /admin/plots … — reached from
// the profile drawer's Masters dropdown, exactly as Livestock's Pets/Birds/
// Animals are (owner, 7 Dec: "masters … should become a dropdown list menu like
// livestock dividing section into pages"). The tab strip is gone.
// The old ?tab=Plots form still resolves (lib/adminSections.js, tested), so every
// deep link made before the split keeps working.
export default function Admin() {
  const { section } = useParams()
  const location = useLocation()
  const tab = adminTabFor(section, location.search)
  return (
    <div className="h-full flex flex-col bg-[var(--c-bg)]">
      <PageHeader eyebrow="Masters" title={tab} />
      <div className="flex-1 overflow-y-auto">
        {tab === 'Crops'     && <CropsMaster />}
        {tab === 'Cycles'    && <CyclesMaster />}
        {tab === 'Inventory' && <InventoryMaster />}
        {tab === 'Manpower'  && <LabourMaster />}
        {tab === 'Activity'  && <ActivityTypesMaster />}
        {tab === 'Plots'     && <PlotsMaster />}
        {tab === 'Users'     && <UsersMaster />}
        {tab === 'Buyers'    && <BuyersMaster />}
        {tab === 'Vendors'   && <VendorsMaster />}
        {tab === 'Partners'  && <PartnersMaster />}
      </div>
    </div>
  )
}

// One master's body, without a page around it — the profile drawer renders these
// inside its Masters panel (owner, 7 Dec, 12th round: "master open inside the
// left panel only not a separate page"). /admin/<slug> still renders the page.
export function MasterBody({ tab }) {
  return (
    <>
      {tab === 'Crops'     && <CropsMaster />}
      {tab === 'Cycles'    && <CyclesMaster />}
      {tab === 'Inventory' && <InventoryMaster />}
      {tab === 'Manpower'  && <LabourMaster />}
      {tab === 'Activity'  && <ActivityTypesMaster />}
      {tab === 'Plots'     && <PlotsMaster />}
      {tab === 'Buyers'    && <BuyersMaster />}
      {tab === 'Vendors'   && <VendorsMaster />}
      {tab === 'Partners'  && <PartnersMaster />}
    </>
  )
}

// ── Crops ─────────────────────────────────────────────────────────────────────
function CropsMaster() {
  const { cropMaster, cropCycles, addCrop, updateCrop, deleteCrop } = useAppStore()
  const [form, setForm]     = useState(null)
  const [enterCustom, setEnterCustom] = useState(false)
  const [saving, setSaving] = useState(false)
  const [toast, setToast]   = useState(null)
  const [toastType, setToastType] = useState('success')
  const [confirm, setConfirm] = useState(null)

  const showToast = (m, type = 'success') => {
    setToast(m); setToastType(type)
    setTimeout(() => setToast(null), 3000)
  }

  const save = async () => {
    if (!form.name || !form.duration_days) return
    setSaving(true)
    // A crop's name is matched exactly across the app, so a typed name is put in
    // Title Case here rather than asking the owner to remember to.
    const row = enterCustom ? { ...form, name: titleCase(form.name) } : form
    try {
      if (form.id) {
        await updateCrop(form.id, row)
        showToast('Crop updated ✓')
      } else {
        await addCrop(row)
        showToast('Crop saved ✓')
      }
      setForm(null)
    } catch (e) {
      showToast('Save failed: ' + e.message, 'warn')
    }
    setSaving(false)
  }

  const handleDelete = (id, name) => {
    setConfirm({
      title: `Delete "${name}"?`,
      message: 'This crop will be permanently removed from the master list. Active cycles using this crop will be unaffected.',
      confirmLabel: 'Delete',
      onConfirm: async () => {
        setConfirm(null)
        try {
          const result = await deleteCrop(id)
          if (result?.blocked) {
            showToast(`Cannot delete — ${result.count} active cycle${result.count > 1 ? 's' : ''} use this crop`, 'warn')
          } else {
            showToast('Crop removed')
          }
        } catch (e) {
          showToast('Delete failed: ' + e.message, 'warn')
        }
      },
    })
  }

  // Exclude current editing item so it can keep its own emoji/color
  const usedEmojis = new Set(cropMaster.filter(c => c.id !== form?.id).map(c => c.emoji).filter(Boolean))
  const usedColors = new Set(cropMaster.filter(c => c.id !== form?.id).map(c => c.color).filter(Boolean))
  const SEASONS = [
    { value: 'rabi',   label: 'Rabi (Winter)' },
    { value: 'kharif', label: 'Kharif (Monsoon)' },
    { value: 'zaid',   label: 'Zaid (Summer)' },
  ]

  return (
    <div className="p-4 space-y-3 pb-6">
      <AddButton onClick={() => { setEnterCustom(false); setForm({}) }}>Add Crop</AddButton>

      {form !== null && (
        <FormSheet title={form.id ? 'Edit Crop' : 'New Crop'} onClose={() => { if (!saving) setForm(null) }}>
          <FRow label="Crop">
            <SelectField
              className="finput"
              style={{ background: 'var(--c-surface)' }}
              value={enterCustom ? '__custom__' : (form.name || '')}
              onChange={e => {
                if (e.target.value === '__custom__') {
                  setEnterCustom(true)
                  setForm(p => ({ ...p, name: '' }))
                } else {
                  setEnterCustom(false)
                  setForm(p => ({ ...p, name: e.target.value }))
                }
              }}>
              <option value="">Select crop…</option>
              {CROP_NAME_LIST.map(n => <option key={n} value={n} style={{ background: 'var(--c-surface)' }}>{n}</option>)}
              <option value="__custom__" style={{ background: 'var(--c-surface)' }}>＋ Another crop</option>
            </SelectField>
            {enterCustom && (
              <input
                className="finput mt-1.5"
                placeholder="Crop name"
                value={form.name || ''}
                onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
              />
            )}
          </FRow>
          <FRow label="Icon">
            <div className="flex flex-wrap gap-1.5 mt-0.5">
              {FARM_EMOJIS.map(emoji => {
                const isUsed = usedEmojis.has(emoji)
                const isSel  = form.emoji === emoji
                return (
                  <button key={emoji} type="button"
                    onClick={() => !isUsed && setForm(p => ({ ...p, emoji }))}
                    className={`text-lg p-1 rounded-lg border transition-all ${isSel ? 'bg-[#8A9A5B]/30 border-[#8A9A5B] scale-110' : isUsed ? 'opacity-25 cursor-not-allowed border-transparent' : 'border-[var(--c-border-md)] hover:border-white/30'}`}
                    title={isUsed ? 'Already used by another crop' : emoji}>
                    {emoji}
                  </button>
                )
              })}
            </div>

          </FRow>
          <FRow label="Season">
            <SelectField className="finput" value={form.season_type || ''} onChange={e => setForm(p => ({ ...p, season_type: e.target.value }))} style={{ background: 'var(--c-surface)' }}>
              <option value="" style={{ background: 'var(--c-surface)' }}>Select…</option>
              {SEASONS.map(s => <option key={s.value} value={s.value} style={{ background: 'var(--c-surface)' }}>{s.label}</option>)}
            </SelectField>
          </FRow>
          <div className="grid grid-cols-2 gap-2">
            <FRow label="Growing days">
              <input type="number" className="finput" placeholder="120"
                value={form.duration_days || ''} onChange={e => setForm(p => ({ ...p, duration_days: e.target.value }))} />
            </FRow>
            <FRow label="Harvest window">
              <input type="number" className="finput" placeholder="14"
                value={form.harvest_window_days || ''} onChange={e => setForm(p => ({ ...p, harvest_window_days: e.target.value }))} />
            </FRow>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <FRow label="Yield/acre (qtl)">
              <input type="number" className="finput"
                value={form.yieldPerAcre || ''} onChange={e => setForm(p => ({ ...p, yieldPerAcre: e.target.value }))} />
            </FRow>
            <FRow label="Price/qtl (₹)">
              <input type="number" className="finput"
                value={form.pricePerQtl || ''} onChange={e => setForm(p => ({ ...p, pricePerQtl: e.target.value }))} />
            </FRow>
          </div>
          {(form.name || '').toLowerCase().includes('sugarcane') && (
            <FRow label="Sugarcane variety">
              <SelectField className="finput" style={{ background: 'var(--c-surface)' }}
                value={form.varietyCategory || ''} onChange={e => setForm(p => ({ ...p, varietyCategory: e.target.value || null }))}>
                <option value="" style={{ background: 'var(--c-surface)' }}>Select variety…</option>
                <option value="early"  style={{ background: 'var(--c-surface)' }}>Early Maturing (SAP ₹400/qtl)</option>
                <option value="common" style={{ background: 'var(--c-surface)' }}>Common Variety (SAP ₹390/qtl)</option>
                <option value="late"   style={{ background: 'var(--c-surface)' }}>Late Maturing (SAP ₹390/qtl)</option>
              </SelectField>
            </FRow>
          )}
          <FRow label="Map colour">
            <div className="flex flex-wrap gap-2 mt-0.5">
              {PALETTE_COLORS.map(color => {
                const isUsed = usedColors.has(color)
                const isSel  = form.color === color
                return (
                  <button key={color} type="button"
                    onClick={() => !isUsed && setForm(p => ({ ...p, color }))}
                    className={`w-8 h-8 rounded-lg border-2 relative transition-all ${isSel ? 'border-white scale-110' : isUsed ? 'opacity-30 cursor-not-allowed border-transparent' : 'border-transparent hover:border-[var(--c-border)]0'}`}
                    style={{ background: color }} title={isUsed ? 'Used by another crop' : color}>
                    {isUsed && <span className="absolute inset-0 flex items-center justify-center text-[var(--c-text)] text-xs font-bold">✕</span>}
                  </button>
                )
              })}
            </div>

          </FRow>
          {/* Residuals section */}
          <div className="border-t border-[var(--c-border)] pt-3 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-semibold text-[var(--c-text)]">By-products</p>
              <button type="button"
                onClick={() => setForm(p => ({ ...p, residuals: [...(p.residuals || []), { name: '', unit: 'quintal', qty_per_acre: '', expected_rate: '' }] }))}
                className="text-[12px] text-[#8A9A5B] border border-[#8A9A5B]/40 px-2 py-0.5 rounded-lg hover:bg-[#8A9A5B]/10">
                + Add
              </button>
            </div>
            {(form.residuals || []).map((r, i) => (
              <div key={i} className="bg-[var(--c-surface)] rounded-xl border border-[var(--c-border)] p-2.5 space-y-1.5">
                <div className="flex gap-1.5 items-center">
                  <input className="finput flex-1" placeholder="Bhoosa, husk…"
                    value={r.name} onChange={e => setForm(p => ({ ...p, residuals: p.residuals.map((x, j) => j === i ? { ...x, name: e.target.value } : x) }))} />
                  <button type="button" onClick={() => setForm(p => ({ ...p, residuals: p.residuals.filter((_, j) => j !== i) }))}
                    className="text-[var(--c-faint)] hover:text-[#E24B4A] shrink-0">✕</button>
                </div>
                <div className="flex gap-1.5 items-center">
                  <SelectField className="finput flex-1" style={{ background: 'var(--c-surface)' }}
                    value={r.unit} onChange={e => setForm(p => ({ ...p, residuals: p.residuals.map((x, j) => j === i ? { ...x, unit: e.target.value } : x) }))}>
                    {['quintal','kg','bag','trolley','litre','bundle'].map(u => <option key={u} value={u} style={{ background: 'var(--c-surface)' }}>{u}</option>)}
                  </SelectField>
                  <input type="number" className="finput w-20" placeholder="Qty/ac"
                    value={r.qty_per_acre} onChange={e => setForm(p => ({ ...p, residuals: p.residuals.map((x, j) => j === i ? { ...x, qty_per_acre: e.target.value } : x) }))} />
                  <input type="number" className="finput w-20" placeholder="₹/unit"
                    value={r.expected_rate} onChange={e => setForm(p => ({ ...p, residuals: p.residuals.map((x, j) => j === i ? { ...x, expected_rate: e.target.value } : x) }))} />
                </div>
              </div>
            ))}

          </div>

          <div className="flex gap-2">
            <button onClick={save} disabled={saving}
              className="flex-1 btn-primary">
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button onClick={() => setForm(null)} className="btn-secondary">Cancel</button>
          </div>
          {form.id && <DeleteRow label="Delete this crop" onClick={() => { const f = form; setForm(null); handleDelete(f.id, f.name) }} />}
        </FormSheet>
      )}

      {cropMaster.map(c => {
        const standing = cropCycles.filter(cc => cc.cropId === c.id && cc.status === 'active')
        const acres    = standing.reduce((s, cc) => s + (cc.acres || 0), 0)
        const perAcre  = (Number(c.yieldPerAcre) || 0) * (Number(c.pricePerQtl) || 0)
        const tint     = c.color || '#8A9A5B'
        return (
          <RegisterCard key={c.id}
            thumb={<CardThumb emoji={c.emoji || '🌱'} tint={tint} />}
            title={c.name}
            onEdit={() => {
              setEnterCustom(!CROP_NAME_LIST.includes(c.name))
              setForm({ id: c.id, name: c.name, emoji: c.emoji, color: c.color, duration_days: c.duration_days, harvest_window_days: c.harvest_window_days, season_type: c.season_type, yieldPerAcre: c.yieldPerAcre, pricePerQtl: c.pricePerQtl, varietyCategory: c.varietyCategory || null, residuals: c.residuals || [] })
            }}
            subline={SEASON_LABEL[c.season_type] || 'Any season'}
            chips={<>
              {standing.length > 0 && <CardChip color="#8A9A5B">{standing.length} growing · {Math.round(acres * 10) / 10} ac</CardChip>}
              {(c.residuals || []).filter(r => r.name).map(r => <CardChip key={r.name} color="#BA7517">+ {r.name}</CardChip>)}
            </>}
            figure={perAcre ? inrK(perAcre) : '—'} figureColor={perAcre ? tint : 'var(--c-faint)'} figureLabel="per acre"
            borderColor={standing.length ? `${tint}55` : undefined}
            stats={[
              { label: 'Grows',  value: c.duration_days ? `${c.duration_days}d` : '—' },
              { label: 'Window', value: c.harvest_window_days ? `${c.harvest_window_days}d` : '—' },
              { label: 'Yield',  value: c.yieldPerAcre ? `${c.yieldPerAcre} q/ac` : '—' },
              { label: 'Rate',   value: c.pricePerQtl ? `${inr(c.pricePerQtl)}/q` : '—' },
            ]}
          />
        )
      })}

      {confirm && <ConfirmDialog {...confirm} onCancel={() => setConfirm(null)} />}
      {toast && <Toast msg={toast} type={toastType} />}
      <Style />
    </div>
  )
}

// ── Inventory ─────────────────────────────────────────────────────────────────
function InventoryMaster() {
  const { inventoryMaster, addInventoryItem, updateInventoryItem, deleteInventoryItem } = useAppStore()
  const [form, setForm]     = useState(null)
  const [saving, setSaving] = useState(false)
  const [toast, setToast]   = useState(null)
  const [toastType, setToastType] = useState('success')
  const [confirm, setConfirm] = useState(null)
  const [quick, setQuick]   = useState('all')
  const [query, setQuery]   = useState('')

  const showToast = (m, type = 'success') => {
    setToast(m); setToastType(type)
    setTimeout(() => setToast(null), 3000)
  }

  const CATS = INV_CATS
  const CAT_LABEL = Object.fromEntries(INV_CATS.map(c => [c, INV_META[c].label]))
  const catDefs = INV_CATS.map(c => ({ key: c, label: INV_META[c].label, color: INV_META[c].color, Icon: INV_META[c].Icon, test: i => (i.category || 'other') === c }))
  const shown = applyQuick(inventoryMaster, catDefs, quick).filter(i => matchesQuery(i, query, ['name']))
  const num = v => Number(v) || 0
  const low = inventoryMaster.filter(i => num(i.currentStock) > 0 && num(i.minThreshold) > 0 && num(i.currentStock) < num(i.minThreshold)).length
  const out = inventoryMaster.filter(i => num(i.currentStock) <= 0).length
  const worth = inventoryMaster.reduce((s, i) => s + Math.max(0, num(i.currentStock)) * num(i.costPerUnit), 0)

  const save = async () => {
    if (!form.name || !form.category || !form.unit) return
    setSaving(true)
    try {
      if (form.id) {
        await updateInventoryItem(form.id, form)
        showToast('Item updated ✓')
      } else {
        await addInventoryItem(form)
        showToast('Item saved ✓')
      }
      setForm(null)
    } catch (e) {
      showToast('Save failed: ' + e.message, 'warn')
    }
    setSaving(false)
  }

  const handleDelete = (id, name) => {
    setConfirm({
      title: `Delete "${name}"?`,
      message: 'This inventory item will be removed from the master list. Items with purchase or issue records cannot be deleted.',
      confirmLabel: 'Delete',
      onConfirm: async () => {
        setConfirm(null)
        try {
          const result = await deleteInventoryItem(id)
          if (result?.blocked) {
            showToast('Cannot delete — item has purchase or issue records', 'warn')
          } else {
            showToast('Item removed')
          }
        } catch (e) {
          showToast('Delete failed: ' + e.message, 'warn')
        }
      },
    })
  }

  return (
    <div className="p-4 space-y-3 pb-6">
      <AddButton onClick={() => setForm({ category: 'fertilizer' })}>Add Item</AddButton>

      {inventoryMaster.length > 0 && (
        <StatGrid items={[
          { label: 'Items', value: inventoryMaster.length },
          { label: 'Low', value: low, color: '#BA7517' },
          { label: 'Out', value: out, color: '#E24B4A' },
          { label: 'On shelf', value: inrK(worth), color: '#4169E1' },
        ]} />
      )}

      <QuickFilters items={inventoryMaster} defs={catDefs} value={quick} onChange={setQuick}
        query={query} onQuery={setQuery} placeholder="Search items" />

      {form !== null && (
        <FormSheet title={form.id ? 'Edit Item' : 'New Item'} onClose={() => { if (!saving) setForm(null) }}>
          <FRow label="Name">
            <input className="finput" placeholder="e.g. DAP"
              value={form.name || ''} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
          </FRow>
          <FRow label="Category">
            <div className="grid grid-cols-5 gap-1.5">
              {CATS.map(c => {
                const { Icon, color, label } = INV_META[c]
                const on = form.category === c
                return (
                  <button key={c} type="button" onClick={() => setForm(p => ({ ...p, category: c }))}
                    className="flex flex-col items-center gap-1 py-2 rounded-xl border text-[11px] font-semibold"
                    style={on ? { background: `${color}22`, borderColor: color, color }
                              : { background: 'var(--c-card)', borderColor: 'var(--c-border)', color: 'var(--c-muted)' }}>
                    <Icon size={18} />{label}
                  </button>
                )
              })}
            </div>
          </FRow>
          <div className="grid grid-cols-2 gap-2">
            <FRow label="Unit">
              <input className="finput" placeholder="kg / litre / bag"
                value={form.unit || ''} onChange={e => setForm(p => ({ ...p, unit: e.target.value }))} />
            </FRow>
            <FRow label="₹ per unit">
              <input type="number" className="finput"
                value={form.costPerUnit || ''} onChange={e => setForm(p => ({ ...p, costPerUnit: e.target.value }))} />
            </FRow>
          </div>
          <FRow label="Warn below">
            <input type="number" className="finput" placeholder="0"
              value={form.minThreshold || ''} onChange={e => setForm(p => ({ ...p, minThreshold: e.target.value }))} />
          </FRow>
          <div className="flex gap-2">
            <button onClick={save} disabled={saving}
              className="flex-1 btn-primary">
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button onClick={() => setForm(null)} className="btn-secondary">Cancel</button>
          </div>
          {form.id && <DeleteRow label="Delete this item" onClick={() => { const f = form; setForm(null); handleDelete(f.id, f.name) }} />}
        </FormSheet>
      )}

      {shown.map(i => {
        const meta  = INV_META[i.category] || INV_META.other
        const stock = num(i.currentStock)
        const state = stock <= 0 ? { text: 'Out', color: '#E24B4A' }
          : num(i.minThreshold) > 0 && stock < num(i.minThreshold) ? { text: 'Low', color: '#BA7517' } : null
        return (
          <RegisterCard key={i.id}
            thumb={<CardThumb icon={<meta.Icon size={20} />} tint={meta.color} />}
            title={i.name}
            onEdit={() => setForm({ id: i.id, name: i.name, category: i.category, unit: i.unit, costPerUnit: i.costPerUnit, minThreshold: i.minThreshold })}
            subline={meta.label}
            figure={stock.toLocaleString('en-IN')} figureLabel={i.unit}
            figureColor={state?.color}
            status={state}
            borderColor={state ? `${state.color}55` : undefined}
            stats={[
              { label: 'Rate',  value: num(i.costPerUnit) ? `${inr(i.costPerUnit)}/${i.unit || 'unit'}` : '—' },
              { label: 'Warn below', value: num(i.minThreshold) ? `${i.minThreshold} ${i.unit || ''}` : '—' },
              { label: 'Worth', value: inrK(Math.max(0, stock) * num(i.costPerUnit)) },
            ]}
          />
        )
      })}
      {shown.length === 0 && inventoryMaster.length > 0 && (
        <p className="text-xs text-[var(--c-faint)] text-center py-6">Nothing matches.</p>
      )}

      {confirm && <ConfirmDialog {...confirm} onCancel={() => setConfirm(null)} />}
      {toast && <Toast msg={toast} type={toastType} />}
      <Style />
    </div>
  )
}

// ── Activity Types ────────────────────────────────────────────────────────────
const ACT_EMOJIS = ['💧','🌿','🧪','🧴','🚜','🌱','🌾','🔧','🌻','📅','📋','✂️','🌊','🪣','⚗️','🧹','🌡️','🐛','🔥','💊']

function ActivityTypesMaster() {
  const { activityTypes, addActivityType, deleteActivityType } = useAppStore()
  const [form,    setForm]    = useState(null)
  const [saving,  setSaving]  = useState(false)
  const [confirm, setConfirm] = useState(null)
  const [toast,   setToast]   = useState(null)

  const showToast = (m, type = 'success') => { setToast({ m, type }); setTimeout(() => setToast(null), 3000) }

  const save = async () => {
    if (!form?.label?.trim()) return
    setSaving(true)
    try { await addActivityType({ label: form.label, emoji: form.emoji || '📋' }); setForm(null); showToast('Activity type added ✓') }
    catch (e) { showToast(e.message, 'warn') }
    setSaving(false)
  }

  const del = (id, label) => setConfirm({
    title: `Remove "${label}"?`, message: 'Past logs keep this name.',
    onConfirm: async () => { setConfirm(null); try { await deleteActivityType(id); showToast('Removed') } catch (e) { showToast(e.message, 'warn') } },
  })

  const systemTypes = activityTypes.filter(a => a.isSystem)
  const customTypes = activityTypes.filter(a => !a.isSystem)

  return (
    <div className="p-4 space-y-3 pb-6">
      {confirm && <ConfirmDialog {...confirm} onCancel={() => setConfirm(null)} />}
      {toast && <Toast msg={toast.m} type={toast.type} />}

      <AddButton onClick={() => setForm({ label: '', emoji: '📋' })}>Add Activity</AddButton>

      {/* Yours first — they are the ones you can change. A tile with a lock is
          built in; the lock says "cannot be removed" without a sentence. */}
      <GroupHead count={customTypes.length}>Yours</GroupHead>
      {customTypes.length > 0 ? (
        <div className="grid grid-cols-3 gap-2">
          {customTypes.map(a => <ActivityTile key={a.id} a={a} onDelete={() => del(a.id, a.label)} />)}
        </div>
      ) : !form && (
        <EmptyState compact icon={ClipboardList} title="None of your own yet" />
      )}

      <GroupHead count={systemTypes.length}>Built in</GroupHead>
      <div className="grid grid-cols-3 gap-2">
        {systemTypes.map(a => <ActivityTile key={a.id} a={a} />)}
      </div>

      {form !== null && (
        <FormSheet title="New Activity" icon={ClipboardList} onClose={() => { if (!saving) setForm(null) }}>
          <FRow label="Name">
            <input className="finput" placeholder="e.g. Land Levelling"
              value={form.label} onChange={e => setForm(p => ({ ...p, label: e.target.value }))}
              onKeyDown={e => e.key === 'Enter' && save()} />
          </FRow>
          {/* The first choice is the icon the name reads as ('📋' = not chosen —
              lib/activityIcons.chosenEmoji); an emoji after it overrides that. */}
          <FRow label="Icon">
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => setForm(p => ({ ...p, emoji: '📋' }))} aria-label="Icon from name"
                className={`p-0.5 rounded-xl border transition-all ${form.emoji === '📋' ? 'border-[#8A9A5B] scale-110' : 'border-[var(--c-border-md)]'}`}>
                <ActivityIcon name={form.label} size={30} />
              </button>
              {ACT_EMOJIS.filter(e => e !== '📋').map(e => (
                <button key={e} onClick={() => setForm(p => ({ ...p, emoji: e }))}
                  className={`text-lg p-1 rounded-lg border transition-all ${form.emoji === e ? 'bg-[#8A9A5B]/30 border-[#8A9A5B] scale-110' : 'border-[var(--c-border-md)]'}`}>
                  {e}
                </button>
              ))}
            </div>
          </FRow>
          <div className="flex gap-2">
            <button onClick={save} disabled={saving || !form.label.trim()}
              className="flex-1 btn-primary">
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button onClick={() => setForm(null)} className="btn-secondary">Cancel</button>
          </div>
        </FormSheet>
      )}

    </div>
  )
}

function ActivityTile({ a, onDelete }) {
  return (
    <div className="relative rounded-2xl border px-2 pt-3 pb-2.5 flex flex-col items-center gap-1 min-w-0"
      style={{ background: 'var(--c-nav)', borderColor: onDelete ? '#8A9A5B40' : 'var(--c-border)' }}>
      <ActivityIcon type={a} size={40} />
      <span className="text-[12px] font-semibold text-center leading-tight w-full line-clamp-2" style={{ color: 'var(--c-text)' }}>{a.label}</span>
      {onDelete ? (
        <button onClick={onDelete} aria-label={`Remove ${a.label}`}
          className="absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center"
          style={{ background: '#E24B4A14', color: '#E24B4A' }}>
          <X size={12} />
        </button>
      ) : (
        <Lock size={11} className="absolute top-2 right-2" style={{ color: 'var(--c-faint)' }} />
      )}
    </div>
  )
}

// ── Work Types ────────────────────────────────────────────────────────────────
function WorkTypesSection({ showToast }) {
  const { workTypes, addWorkType, deleteWorkType } = useAppStore()
  const [newName, setNewName] = useState('')
  const [saving, setSaving]   = useState(false)
  const [confirm, setConfirm] = useState(null)

  const save = async () => {
    const name = newName.trim()
    if (!name) return
    setSaving(true)
    try { await addWorkType(name); setNewName(''); showToast('Work type added ✓') }
    catch (e) { showToast(e.message, 'warn') }
    setSaving(false)
  }

  const del = (id, name) => setConfirm({
    title: `Remove "${name}"?`, message: 'Any existing logs referencing this type will be unlinked.',
    onConfirm: async () => {
      setConfirm(null)
      try { await deleteWorkType(id); showToast('Removed') }
      catch (e) { showToast(e.message, 'warn') }
    },
  })

  return (
    <>
      {confirm && <ConfirmDialog {...confirm} onCancel={() => setConfirm(null)} />}
      <div className="bg-[var(--c-nav)] rounded-2xl border border-[var(--c-border)] p-3 flex gap-2">
        <input
          className="finput flex-1"
          placeholder="New work type"
          value={newName}
          onChange={e => setNewName(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && save()}
        />
        <button onClick={save} disabled={saving || !newName.trim()}
          className="px-4 py-2 bg-[#8A9A5B] text-white text-xs font-bold rounded-xl disabled:opacity-40">
          {saving ? '…' : 'Add'}
        </button>
      </div>
      {workTypes.length === 0 && (
        <EmptyState compact icon={Tags} title="No work types yet" />
      )}
      {workTypes.length > 0 && <GroupHead count={workTypes.length}>Work types</GroupHead>}
      <div className="flex flex-wrap gap-2">
        {workTypes.map(w => (
          <span key={w.id} className="inline-flex items-center gap-2 h-10 pl-3 pr-1.5 rounded-xl border"
            style={{ background: 'var(--c-nav)', borderColor: 'var(--c-border)' }}>
            <Tags size={14} style={{ color: '#8A9A5B' }} />
            <span className="text-[13px] font-semibold" style={{ color: 'var(--c-text)' }}>{w.name}</span>
            <button onClick={() => del(w.id, w.name)} aria-label={`Remove ${w.name}`}
              className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ color: '#E24B4A', background: '#E24B4A10' }}>
              <X size={13} />
            </button>
          </span>
        ))}
      </div>
    </>
  )
}

// ── Labour ────────────────────────────────────────────────────────────────────
const WORK_TYPES = ['Farm Worker', 'Driver', 'Cook', 'Cleaning', 'Watchman', 'Gardener', 'Mechanic', 'Other']
const LABOUR_TABS = [
  ['staff',       'Staff',      Briefcase],
  ['regular',     'Labour',     HardHat],
  ['contractual', 'Work',       Tags],
  ['advances',    'Advances',   Wallet],
  ['regularize',  'Attendance', CalendarCheck],
]

function LabourMaster() {
  const {
    permanentStaff, regularLabourers, contractualLabour, advances,
    addPermanentStaff, updatePermanentStaff, deletePermanentStaff,
    addRegularLabourer, updateRegularLabourer, deleteRegularLabourer,
    addContractualLabour, updateContractualLabour, deleteContractualLabour,
    addAdvance, deactivateLabourer, reactivateLabourer, workerBalance,
    manpowerSettings, setManpowerSettings,
  } = useAppStore()
  const [tab, setTab]             = useState('staff')
  const [form, setForm]           = useState(null)
  const [photoFile, setPhotoFile] = useState(null)
  const [openLog, setOpenLog]     = useState(null)
  const [advForm, setAdvForm]     = useState(null)
  const [saving, setSaving]       = useState(false)
  const [toast, setToast]         = useState(null)
  const [confirm, setConfirm]     = useState(null)
  const [holidayEdit, setHolidayEdit] = useState(null)   // null | string value being edited

  const showToast = (m) => { setToast(m); setTimeout(() => setToast(null), 2500) }
  const today = localIsoDate()

  const uploadPhoto = async (file, folder) => {
    const ext  = (file.name && file.name.includes('.')) ? file.name.split('.').pop() : 'jpg'
    const path = `${folder}/${Date.now()}.${ext}`
    const { error } = await supabase.storage.from('farm-photos').upload(path, file)
    if (error) throw new Error('Upload failed: ' + error.message)
    return supabase.storage.from('farm-photos').getPublicUrl(path).data.publicUrl
  }

  // ── Permanent Staff ─────────────────────────────────────────────────────────
  const saveStaff = async () => {
    if (!form.name) return
    setSaving(true)
    try {
      let photoUrl = form.photoUrl   // keep existing if no new file chosen
      if (photoFile) {
        try {
          photoUrl = await uploadPhoto(photoFile, 'staff-photos')
        } catch (upErr) {
          showToast(upErr.message, 'warn')
          setSaving(false)
          return   // don't save with a broken/null photo URL
        }
      }
      const payload = { ...form, photoUrl }
      if (form.id) { await updatePermanentStaff(form.id, payload); showToast('Staff updated ✓') }
      else         { await addPermanentStaff(payload);              showToast('Staff saved ✓') }
      setForm(null); setPhotoFile(null)
    } catch (e) { showToast('Save failed: ' + e.message) }
    setSaving(false)
  }

  // Removing hides a worker from every screen, but v_salary_dues has no status
  // filter — his balance would keep counting in the Ledger with no name attached
  // to it. The store refuses outright; this asks the question BEFORE the confirm
  // so the answer is never a toast the owner can miss.
  const rupee = (n) => '₹' + Math.round(n).toLocaleString('en-IN')
  const blockedRemoval = async (id, name) => {
    const balance = await workerBalance(id)
    if (canHideWorker(balance)) return null
    return {
      title: `${name} cannot be removed yet`,
      message: owedToFarm(balance) > 0
        ? `He still owes the farm ${rupee(owedToFarm(balance))}. Recover it under Manpower → Salary → Recover, and he can be removed once the khata is square. If you are writing the money off, clear his opening balance here first.`
        : `The farm still owes him ${rupee(owedToWorker(balance))}. Pay it first — removing him now would hide the wages while the Ledger keeps counting them.`,
      confirmLabel: 'Got it',
      onConfirm: () => setConfirm(null),
    }
  }

  const handleDeleteStaff = async (id, name) => {
    const blocked = await blockedRemoval(id, name)
    setConfirm(blocked || {
      title: `Remove "${name}"?`, message: 'Staff member will be marked inactive.',
      confirmLabel: 'Remove',
      onConfirm: async () => { setConfirm(null); try { await deletePermanentStaff(id); showToast('Removed') } catch (e) { showToast(e.message) } },
    })
  }

  // ── Regular Labour ──────────────────────────────────────────────────────────
  const saveRegular = async () => {
    if (!form.name) return
    setSaving(true)
    try {
      let photoUrl = form.photoUrl
      if (photoFile) {
        try {
          photoUrl = await uploadPhoto(photoFile, 'labour-photos')
        } catch (upErr) {
          showToast(upErr.message, 'warn')
          setSaving(false)
          return
        }
      }
      const payload = { ...form, photoUrl }
      if (form.id) { await updateRegularLabourer(form.id, payload); showToast('Labourer updated ✓') }
      else         { await addRegularLabourer(payload);              showToast('Labourer saved ✓') }
      setForm(null); setPhotoFile(null)
    } catch (e) { showToast('Save failed: ' + e.message) }
    setSaving(false)
  }

  const handleDeleteRegular = async (id, name) => {
    const blocked = await blockedRemoval(id, name)
    setConfirm(blocked || {
      title: `Remove "${name}"?`, message: 'Labourer will be marked inactive.',
      confirmLabel: 'Remove',
      onConfirm: async () => { setConfirm(null); try { await deleteRegularLabourer(id); showToast('Removed') } catch (e) { showToast(e.message) } },
    })
  }

  // ── Contractual ─────────────────────────────────────────────────────────────
  const saveContractual = async () => {
    if (!form.name || !form.defaultRate) return
    setSaving(true)
    try {
      if (form.id) { await updateContractualLabour(form.id, form); showToast('Category updated ✓') }
      else         { await addContractualLabour(form);              showToast('Category saved ✓') }
      setForm(null)
    } catch (e) { showToast('Save failed: ' + e.message) }
    setSaving(false)
  }

  const handleDeleteContractual = (id, name) => setConfirm({
    title: `Remove "${name}"?`, message: 'Category will be marked inactive.',
    confirmLabel: 'Remove',
    onConfirm: async () => { setConfirm(null); try { await deleteContractualLabour(id); showToast('Removed') } catch (e) { showToast(e.message) } },
  })

  // ── Advances ────────────────────────────────────────────────────────────────
  const allTracked = [...permanentStaff, ...regularLabourers]
  const saveAdvance = async () => {
    if (!advForm.labourerId || !advForm.amount) return
    setSaving(true)
    try {
      await addAdvance({ ...advForm, date: advForm.date || today })
      showToast('Advance recorded ✓')
      setAdvForm(null)
    } catch (e) { showToast('Failed: ' + e.message) }
    setSaving(false)
  }

  const saveHoliday = () => {
    const n = parseInt(holidayEdit)
    if (isNaN(n) || n < 0) { showToast('Enter a valid number'); return }
    setManpowerSettings({ ...manpowerSettings, staffMonthlyHolidays: n })
    setHolidayEdit(null)
    showToast('Holidays updated ✓')
  }
  return (
    <div className="p-4 space-y-3 pb-6">

      {/* Tab strip */}
      {/* The app's segmented control (7 Dec) — the emoji labels ran off a 360px
          screen and "Regularize" was never visible without a sideways scroll. */}
      <div data-labour-tabs className="grid grid-cols-5 gap-0.5 p-1 rounded-2xl" style={{ background: 'var(--c-ghost)' }}>
        {LABOUR_TABS.map(([k, lbl, Icon]) => (
          <button key={k} onClick={() => { setTab(k); setForm(null) }}
            className={`flex flex-col items-center gap-0.5 py-1.5 text-[11px] font-semibold rounded-xl transition-all whitespace-nowrap ${tab === k ? 'bg-[#8A9A5B] text-white' : 'text-[var(--c-muted)]'}`}>
            <Icon size={16} strokeWidth={2.1} />{lbl}
          </button>
        ))}
      </div>

      {(permanentStaff.length + regularLabourers.length) > 0 && (() => {
        const all    = [...permanentStaff, ...regularLabourers]
        const paused = all.filter(x => x.isActive === false).length
        const owed   = (advances || []).reduce((s, a) => s + Math.max(0, Number(a.amount) || 0), 0)
        return (
          <StatGrid items={[
            { label: 'Staff',  value: permanentStaff.length, color: '#4169E1' },
            { label: 'Labour', value: regularLabourers.length },
            { label: 'Paused', value: paused, color: '#888888' },
            { label: 'Advances', value: inrK(owed), color: '#BA7517' },
          ]} />
        )
      })()}

      {/* ── Permanent Staff ── */}
      {tab === 'staff' && (<>
        <AddButton onClick={() => setForm({ monthlySalary: '', dailyRate: '', openingBalance: '0' })}>Add Staff</AddButton>
        <div className="flex items-center gap-3 bg-[var(--c-nav)] border border-[var(--c-border)] rounded-2xl px-4 py-2.5">
          <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: '#7B2D8B22', color: '#7B2D8B' }}>
            <CalendarDays size={18} />
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-[12px] text-[var(--c-faint)]">Holidays · all staff</p>
            {holidayEdit !== null
              ? <div className="flex items-center gap-2 mt-1">
                  <input type="number" min="0" max="31" autoFocus className="finput w-20 text-sm py-1"
                    value={holidayEdit} onChange={e => setHolidayEdit(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') saveHoliday(); if (e.key === 'Escape') setHolidayEdit(null) }} />
                  <button onClick={saveHoliday} className="px-3 py-1 bg-[#8A9A5B] text-white text-xs font-bold rounded-lg">Save</button>
                  <button onClick={() => setHolidayEdit(null)} className="px-2 py-1 bg-[var(--c-ghost)] text-[var(--c-sub)] text-xs rounded-lg">✕</button>
                </div>
              : <p className="text-sm font-bold text-[var(--c-text)] mt-0.5">{manpowerSettings.staffMonthlyHolidays} days / month</p>
            }
          </div>
          {holidayEdit === null && (
            <button onClick={() => setHolidayEdit(String(manpowerSettings.staffMonthlyHolidays))}
              className="row-btn">Edit</button>
          )}
        </div>
        {form !== null && (
          <FormSheet title={form.id ? 'Edit Staff' : 'New Staff'} icon={Briefcase} iconColor="#4169E1"
            onClose={() => { if (!saving) { setForm(null); setPhotoFile(null) } }}>
            <div className="grid grid-cols-2 gap-2">
              <FRow label="Full name">
                <input className="finput" placeholder="e.g. Suresh Sharma"
                  value={form.name || ''} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
              </FRow>
              <FRow label="Designation">
                <input className="finput" placeholder="e.g. Farm Manager"
                  value={form.designation || ''} onChange={e => setForm(p => ({ ...p, designation: e.target.value }))} />
              </FRow>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <FRow label="Monthly salary (₹)">
                <input type="number" className="finput" placeholder="15000"
                  value={form.monthlySalary || ''} onChange={e => setForm(p => ({ ...p, monthlySalary: e.target.value }))} />
              </FRow>
              <FRow label="Phone">
                <input type="tel" className="finput" placeholder="optional"
                  value={form.phone || ''} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} />
              </FRow>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <FRow label="Opening balance (₹)">
                <input type="number" className="finput" placeholder="0"
                  value={form.openingBalance || ''} onChange={e => setForm(p => ({ ...p, openingBalance: e.target.value }))} />
              </FRow>
              <FRow label="Joined">
                <input type="date" className="finput" value={form.joinDate || ''} onChange={e => setForm(p => ({ ...p, joinDate: e.target.value }))} style={{ colorScheme: 'dark' }} />
              </FRow>
            </div>
            <p className="text-[12px] text-[var(--c-faint)] px-0.5">Opening: + farm owes them · − they owe the farm</p>
            <FRow label="Photo">
              <FilePicker accept="image/*" file={photoFile} preview={form.photoUrl}
                onFile={f => { setPhotoFile(f); if (!f) setForm(p => ({ ...p, photoUrl: null })) }} />
            </FRow>
            <div className="flex gap-2">
              <button onClick={saveStaff} disabled={saving}
                className="flex-1 btn-primary">
                {saving ? 'Saving…' : 'Save'}
              </button>
              <button onClick={() => { setForm(null); setPhotoFile(null) }} className="btn-secondary">Cancel</button>
            </div>
          </FormSheet>
        )}
        {permanentStaff.map(s => (
          <PersonCard key={s.id}
            person={s} accentColor="#4169E1"
            isLogOpen={openLog === s.id}
            onToggleLog={() => setOpenLog(openLog === s.id ? null : s.id)}
            onEdit={() => { setPhotoFile(null); setOpenLog(null); setForm({ id: s.id, name: s.name, designation: s.designation, monthlySalary: s.monthlySalary, dailyRate: s.dailyRate, monthlyHoliday: s.monthlyHoliday ?? 2, phone: s.phone, openingBalance: s.openingBalance, joinDate: s.joinDate || '', photoUrl: s.photoUrl }) }}
            onDelete={() => handleDeleteStaff(s.id, s.name)}
            onDeactivate={() => { setConfirm({ title: `Deactivate "${s.name}"?`, message: 'They will be hidden from attendance lists until reactivated. All history is preserved.', confirmLabel: 'Deactivate', onConfirm: async () => { setConfirm(null); try { await deactivateLabourer(s.id); showToast('Deactivated') } catch (e) { showToast(e.message) } } }) }}
            onReactivate={async () => { try { await reactivateLabourer(s.id); showToast('Reactivated ✓') } catch (e) { showToast(e.message) } }}
            subLabel={[s.designation || 'Staff', s.phone].filter(Boolean).join(' · ')}
            ratePerDay={null} monthlySalary={s.monthlySalary}
          />
        ))}
        {permanentStaff.length === 0 && !form && <EmptyState compact icon={Briefcase} title="No staff yet" />}
      </>)}

      {/* ── Regular Labour ── */}
      {tab === 'regular' && (<>
        <AddButton onClick={() => setForm({ workType: 'Farm Worker', openingBalance: '0' })}>Add Labourer</AddButton>
        {form !== null && (
          <FormSheet title={form.id ? 'Edit Labourer' : 'New Labourer'} icon={HardHat} iconColor="#BA7517"
            onClose={() => { if (!saving) { setForm(null); setPhotoFile(null) } }}>
            <FRow label="Full name">
              <input className="finput" placeholder="e.g. Ramesh Kumar"
                value={form.name || ''} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
            </FRow>
            <FRow label="Work">
              <SelectField className="finput" value={form.workType || ''} onChange={e => setForm(p => ({ ...p, workType: e.target.value }))} style={{ background: 'var(--c-surface)' }}>
                {WORK_TYPES.map(w => <option key={w} value={w} style={{ background: 'var(--c-surface)' }}>{w}</option>)}
              </SelectField>
            </FRow>
            <div className="grid grid-cols-2 gap-2">
              <FRow label="Rate/day (₹)">
                <input type="number" className="finput" placeholder="400"
                  value={form.ratePerDay || ''} onChange={e => setForm(p => ({ ...p, ratePerDay: e.target.value }))} />
              </FRow>
              <FRow label="Phone">
                <input type="tel" className="finput" placeholder="optional"
                  value={form.phone || ''} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} />
              </FRow>
            </div>
            <FRow label="Opening balance (₹)">
              <input type="number" className="finput" placeholder="0"
                value={form.openingBalance || ''} onChange={e => setForm(p => ({ ...p, openingBalance: e.target.value }))} />
            </FRow>
            <p className="text-[12px] text-[var(--c-faint)] px-0.5">Opening: + farm owes them · − they owe the farm</p>
            <FRow label="Photo">
              <FilePicker accept="image/*" file={photoFile} preview={form.photoUrl}
                onFile={f => { setPhotoFile(f); if (!f) setForm(p => ({ ...p, photoUrl: null })) }} />
            </FRow>
            <div className="flex gap-2">
              <button onClick={saveRegular} disabled={saving}
                className="flex-1 btn-primary">
                {saving ? 'Saving…' : 'Save'}
              </button>
              <button onClick={() => { setForm(null); setPhotoFile(null) }} className="btn-secondary">Cancel</button>
            </div>
          </FormSheet>
        )}
        {regularLabourers.map(l => (
          <PersonCard key={l.id}
            person={l} accentColor="#8A9A5B"
            isLogOpen={openLog === l.id}
            onToggleLog={() => setOpenLog(openLog === l.id ? null : l.id)}
            onEdit={() => { setPhotoFile(null); setOpenLog(null); setForm({ id: l.id, name: l.name, workType: l.workType, ratePerDay: l.ratePerDay, phone: l.phone || '', openingBalance: l.openingBalance, photoUrl: l.photoUrl }) }}
            onDelete={() => handleDeleteRegular(l.id, l.name)}
            onDeactivate={() => { setConfirm({ title: `Deactivate "${l.name}"?`, message: 'They will be hidden from attendance lists until reactivated. All history is preserved.', confirmLabel: 'Deactivate', onConfirm: async () => { setConfirm(null); try { await deactivateLabourer(l.id); showToast('Deactivated') } catch (e) { showToast(e.message) } } }) }}
            onReactivate={async () => { try { await reactivateLabourer(l.id); showToast('Reactivated ✓') } catch (e) { showToast(e.message) } }}
            subLabel={[l.workType, l.phone].filter(Boolean).join(' · ')}
            ratePerDay={l.ratePerDay} monthlySalary={null}
          />
        ))}
        {regularLabourers.length === 0 && !form && <EmptyState compact icon={HardHat} title="No labourers yet" />}
      </>)}

      {/* ── Work Types ── */}
      {tab === 'contractual' && <WorkTypesSection showToast={showToast} />}

      {/* ── Advances ── */}
      {tab === 'advances' && (<>
        {allTracked.length === 0 ? (
          <EmptyState compact icon={Wallet} title="Add staff or labour first" />
        ) : (<>
          <AddButton onClick={() => setAdvForm({ labourerId: '', amount: '', date: today, reason: '' })} icon={Wallet}>Record Advance</AddButton>


          {advForm !== null && (
            <FormSheet title="New Advance" onClose={() => { if (!saving) setAdvForm(null) }}>
              <FRow label="Person">
                <SelectField className="finput" value={advForm.labourerId} onChange={e => setAdvForm(p => ({ ...p, labourerId: e.target.value }))} style={{ background: 'var(--c-surface)' }}>
                  <option value="" style={{ background: 'var(--c-surface)' }}>Select…</option>
                  {permanentStaff.length > 0 && (
                    <optgroup label="Permanent Staff" style={{ background: 'var(--c-surface)' }}>
                      {permanentStaff.map(s => <option key={s.id} value={s.id} style={{ background: 'var(--c-surface)' }}>{s.name}</option>)}
                    </optgroup>
                  )}
                  {regularLabourers.length > 0 && (
                    <optgroup label="Regular Labour" style={{ background: 'var(--c-surface)' }}>
                      {regularLabourers.map(l => <option key={l.id} value={l.id} style={{ background: 'var(--c-surface)' }}>{l.name}</option>)}
                    </optgroup>
                  )}
                </SelectField>
              </FRow>
              <div className="grid grid-cols-2 gap-2">
                <FRow label="Amount (₹)">
                  <input type="number" className="finput" placeholder="0"
                    value={advForm.amount} onChange={e => setAdvForm(p => ({ ...p, amount: e.target.value }))} />
                </FRow>
                <FRow label="Date">
                  <input type="date" className="finput" value={advForm.date} onChange={e => setAdvForm(p => ({ ...p, date: e.target.value }))} style={{ colorScheme: 'dark' }} />
                </FRow>
              </div>
              <FRow label="Reason">
                <input className="finput" placeholder="e.g. Medical emergency"
                  value={advForm.reason} onChange={e => setAdvForm(p => ({ ...p, reason: e.target.value }))} />
              </FRow>
              <div className="flex gap-2">
                <button onClick={saveAdvance} disabled={saving || !advForm.labourerId || !advForm.amount}
                  className="flex-1 btn-primary">
                  {saving ? 'Saving…' : 'Record Advance'}
                </button>
                <button onClick={() => setAdvForm(null)} className="btn-secondary">Cancel</button>
              </div>
            </FormSheet>
          )}

          {advances.length === 0 ? (
            <EmptyState compact icon={Wallet} title="No pending advances" />
          ) : (
            <div className="space-y-2">
              <GroupHead count={advances.length}>To recover</GroupHead>
              {advances.map(adv => {
                const person = allTracked.find(p => p.id === adv.labourerId)
                return (
                  <RegisterCard key={adv.id}
                    thumb={person?.photoUrl ? <CardThumb photoUrl={person.photoUrl} /> : <CardThumb icon={<Wallet size={19} />} tint="#BA7517" />}
                    title={person?.name || '—'}
                    subline={[shortDate(adv.date), adv.reason].filter(Boolean).join(' · ')}
                    figure={inr(adv.amount)} figureColor="#BA7517" figureLabel="advance" />
                )
              })}
            </div>
          )}
        </>)}
      </>)}

      {/* ── Regularize ── */}
      {tab === 'regularize' && <AttendanceRegularize />}

      {confirm && <ConfirmDialog {...confirm} onCancel={() => setConfirm(null)} />}
      {toast && <Toast msg={toast} />}
      <Style />
    </div>
  )
}

// ── Attendance Regularization Calendar ────────────────────────────────────────
const DAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

const ATT_STYLES = {
  present:    { bg: '#8A9A5B', label: 'P' },
  half_day:   { bg: '#BA7517', label: 'H' },
  leave:      { bg: '#4169E1', label: 'L' },
  holiday:    { bg: '#7B2D8B', label: 'PH' },
  absent:     { bg: '#E24B4A', label: 'A' },
  weekly_off: { bg: '#2a2a2a', label: '' },
}
// Cycle for normal days: null→P→H→L→A→null
const NORMAL_CYCLE  = [null, 'present', 'half_day', 'leave', 'absent']
// Cycle for public holiday days: null(shows PH)→present→absent→null
const HOLIDAY_CYCLE = [null, 'present', 'absent']

// Sunday tap cycle: null(weekly_off) → present → null
const SUN_CYCLE = [null, 'present']

function AttendanceRegularize() {
  const {
    permanentStaff, regularLabourers, staffMonthAttendance, publicHolidays,
    loadMonthAttendance, markAttendanceOnDate,
    loadPublicHolidays, addPublicHoliday, deletePublicHoliday,
    manpowerSettings,
  } = useAppStore()

  const now  = new Date()
  const [year,     setYear]     = React.useState(now.getFullYear())
  const [month,    setMonth]    = React.useState(now.getMonth() + 1)
  const [personId, setPersonId] = React.useState(null)
  const [saving,   setSaving]   = React.useState(null)
  const [hForm,    setHForm]    = React.useState(null)
  const [hSaving,  setHSaving]  = React.useState(false)
  const [toast,    setToast]    = React.useState(null)

  const showToast = (m) => { setToast(m); setTimeout(() => setToast(null), 2500) }

  const allPeople = [...permanentStaff, ...regularLabourers]

  React.useEffect(() => { loadPublicHolidays() }, [])

  React.useEffect(() => {
    if (allPeople.length && !personId) setPersonId(allPeople[0].id)
  }, [permanentStaff.length, regularLabourers.length])

React.useEffect(() => { loadMonthAttendance(year, month) }, [year, month])

  const mm         = String(month).padStart(2, '0')
  const monthKey   = `${year}-${mm}`
  const personAtt  = staffMonthAttendance[monthKey]?.[personId] || {}

  const isStaffPerson = !!permanentStaff.find(s => s.id === personId)
  const person        = allPeople.find(p => p.id === personId)

  // Public holidays this month
  const phMap = React.useMemo(() =>
    publicHolidays.filter(h => h.date.startsWith(monthKey))
      .reduce((acc, h) => { acc[h.date] = h; return acc }, {}),
    [publicHolidays, monthKey]
  )

  // Build calendar cells
  const todayStr    = now.toISOString().slice(0, 10)
  const firstDow    = new Date(year, month - 1, 1).getDay()
  const daysInMonth = new Date(year, month, 0).getDate()
  const cells = []
  for (let i = 0; i < firstDow; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) {
    const ds        = `${year}-${mm}-${String(d).padStart(2, '0')}`
    const dow       = new Date(year, month - 1, d).getDay()
    const isSun     = dow === 0
    const isPH      = !!phMap[ds]
    const isFuture  = ds > todayStr
    const recStatus = personAtt[ds]?.status
    const dispStatus = recStatus || (isSun ? 'weekly_off' : isPH ? 'holiday' : null)
    cells.push({ ds, d, isSun, isPH, isFuture, recStatus, dispStatus })
  }

  // Stats — count Sundays separately (they can be marked present now)
  const stats = { present: 0, half_day: 0, leave: 0, holiday: 0, absent: 0 }
  cells.filter(Boolean).forEach(c => {
    if (!c.isFuture && c.dispStatus && stats[c.dispStatus] !== undefined)
      stats[c.dispStatus]++
  })
  const sundayPresent  = cells.filter(Boolean).filter(c => c.isSun && !c.isFuture && c.recStatus === 'present').length
  const workingDays    = cells.filter(Boolean).filter(c => !c.isSun && !c.isFuture).length
  const phCount        = cells.filter(Boolean).filter(c => c.isPH && !c.isFuture && (!c.recStatus || c.recStatus === 'holiday')).length

  // Salary estimate differs by person type
  let estSalary = null
  let salaryNote = ''
  if (isStaffPerson && person?.monthlySalary && workingDays > 0) {
    const freeHolidays    = manpowerSettings.staffMonthlyHolidays
    const regularPaid     = stats.present - sundayPresent + stats.half_day * 0.5 + stats.leave + phCount
    const coveredAbsences = Math.min(stats.absent, freeHolidays)
    const effectivePaid   = Math.min(regularPaid + coveredAbsences, workingDays) + sundayPresent
    estSalary  = Math.round(person.monthlySalary * effectivePaid / workingDays)
    salaryNote = `₹${person.monthlySalary} × ${effectivePaid.toFixed(1)}/${workingDays} days · ${freeHolidays} free holidays/mo`
  } else if (!isStaffPerson) {
    const rate     = person?.ratePerDay || 0
    const paidDays = stats.present + stats.half_day * 0.5
    estSalary  = Math.round(paidDays * rate)
    salaryNote = rate ? `${paidDays.toFixed(1)} days × ₹${rate}/day` : 'Set rate/day on worker profile'
  }

  const handleDayTap = async (cell) => {
    if (cell.isFuture || !personId) return
    let cycle
    if (cell.isSun)  cycle = SUN_CYCLE
    else if (cell.isPH) cycle = HOLIDAY_CYCLE
    else             cycle = NORMAL_CYCLE
    const idx  = cycle.indexOf(cell.recStatus ?? null)
    const next = cycle[(idx + 1) % cycle.length]
    setSaving(cell.ds)
    try { await markAttendanceOnDate(personId, cell.ds, next) }
    catch (e) { showToast('Failed: ' + e.message) }
    finally { setSaving(null) }
  }

  const handleAddHoliday = async () => {
    if (!hForm?.date || !hForm?.name) return
    setHSaving(true)
    try { await addPublicHoliday(hForm.date, hForm.name); showToast('Holiday added ✓'); setHForm(null) }
    catch (e) { showToast(e.message) }
    setHSaving(false)
  }

  const prevMonth = () => { if (month === 1) { setYear(y => y - 1); setMonth(12) } else setMonth(m => m - 1) }
  const nextMonth = () => { if (month === 12) { setYear(y => y + 1); setMonth(1) } else setMonth(m => m + 1) }

  if (allPeople.length === 0) return (
    <div className="p-4 pt-0">
      <EmptyState icon={CalendarDays} title="No staff or workers yet" text="Add them under Staff or Regular" />
      <Style />
    </div>
  )

  return (
    <div className="p-4 pt-0 space-y-3 pb-6">
      <div className="bg-[var(--c-nav)] rounded-2xl p-2.5 text-[12px] text-[var(--c-muted)] leading-relaxed">
        Staff: <span className="text-[var(--c-sub)]">monthly salary · free holidays + leaves + PH paid · Sunday can be marked present</span>
        &nbsp;·&nbsp;Regular: <span className="text-[var(--c-sub)]">days present × daily rate</span>
      </div>

      {/* Person selector */}
      {allPeople.length > 1 ? (
        <SelectField className="finput" value={personId || ''} onChange={e => setPersonId(e.target.value)} style={{ background: 'var(--c-surface)' }}>
          {permanentStaff.length > 0 && (
            <optgroup label="Permanent Staff" style={{ background: 'var(--c-surface)' }}>
              {permanentStaff.map(s => <option key={s.id} value={s.id} style={{ background: 'var(--c-surface)' }}>{s.name} — {s.designation || 'Staff'}</option>)}
            </optgroup>
          )}
          {regularLabourers.length > 0 && (
            <optgroup label="Regular Workers" style={{ background: 'var(--c-surface)' }}>
              {regularLabourers.map(l => <option key={l.id} value={l.id} style={{ background: 'var(--c-surface)' }}>{l.name} — {l.workType || 'Worker'}</option>)}
            </optgroup>
          )}
        </SelectField>
      ) : (
        <div className="flex items-center gap-2 px-1">
          <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
            style={{ background: isStaffPerson ? '#4169E1' + '20' : '#8A9A5B' + '20', color: isStaffPerson ? '#4169E1' : '#8A9A5B' }}>
            {person?.name?.charAt(0)}
          </div>
          <div>
            <p className="text-sm font-semibold text-[var(--c-text)]">{person?.name}</p>
            <p className="text-[12px] text-[var(--c-muted)]">
              {isStaffPerson ? `${person?.designation} · ₹${person?.monthlySalary}/mo · ${manpowerSettings.staffMonthlyHolidays} holidays/mo` : `${person?.workType} · ₹${person?.ratePerDay || '—'}/day`}
            </p>
          </div>
        </div>
      )}

      {/* Month navigation */}
      <div className="flex items-center justify-between bg-[var(--c-nav)] rounded-2xl px-4 py-3">
        <button onClick={prevMonth} className="text-[var(--c-sub)] hover:text-[var(--c-text)] px-2 py-1 rounded-lg hover:bg-[var(--c-ghost)] text-lg">‹</button>
        <p className="text-sm font-bold text-[var(--c-text)]">{MONTH_NAMES[month - 1]} {year}</p>
        <button onClick={nextMonth} className="text-[var(--c-sub)] hover:text-[var(--c-text)] px-2 py-1 rounded-lg hover:bg-[var(--c-ghost)] text-lg">›</button>
      </div>

      {/* Calendar */}
      <div className="bg-[var(--c-nav)] rounded-2xl overflow-hidden">
        <div className="grid grid-cols-7 border-b border-[var(--c-border)]">
          {DAY_LABELS.map((d, i) => (
            <div key={d} className="text-center py-2 text-[12px] font-bold"
              style={{ color: i === 0 ? '#E24B4A80' : 'var(--c-faint)' }}>{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((cell, i) => {
            if (!cell) return <div key={`e${i}`} className="aspect-square" />
            const style    = cell.dispStatus ? ATT_STYLES[cell.dispStatus] : null
            const isToday  = cell.ds === todayStr
            const isTapping = saving === cell.ds
            return (
              <button key={cell.ds} onClick={() => handleDayTap(cell)}
                disabled={cell.isFuture || isTapping}
                className="aspect-square flex flex-col items-center justify-center gap-0.5 border border-white/[0.04] transition-opacity disabled:cursor-default"
                style={{ background: style ? style.bg + '30' : 'transparent', opacity: cell.isFuture ? 0.35 : 1 }}>
                <span className="text-[12px] font-semibold leading-none"
                  style={{ color: cell.isSun && !cell.recStatus ? '#E24B4A60' : style ? style.bg : 'var(--c-sub)' }}>
                  {cell.d}
                </span>
                {style && style.label && (
                  <span className="text-[10px] font-bold leading-none px-1 py-0.5 rounded"
                    style={{ background: style.bg + '50', color: style.bg }}>
                    {isTapping ? '…' : style.label}
                  </span>
                )}
                {cell.isPH && !cell.recStatus && (
                  <span className="text-[7px] text-[#7B2D8B] leading-none">PH</span>
                )}
                {isToday && !style && (
                  <div className="w-1 h-1 rounded-full bg-[#8A9A5B] mt-0.5" />
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: 'Present',      val: stats.present,  color: '#8A9A5B' },
          { label: 'Half Day',     val: stats.half_day, color: '#BA7517' },
          { label: 'Leave',        val: stats.leave,    color: '#4169E1' },
          { label: 'P. Holiday',   val: phCount,         color: '#7B2D8B' },
          { label: 'Absent',       val: stats.absent,   color: '#E24B4A' },
          { label: 'Working Days', val: workingDays,    color: '#888' },
        ].map(({ label, val, color }) => (
          <div key={label} className="bg-[var(--c-nav)] rounded-xl p-3 text-center border border-[var(--c-border)]">
            <p className="text-lg font-bold" style={{ color }}>{val}</p>
            <p className="text-[12px] text-[var(--c-muted)] mt-0.5">{label}</p>
          </div>
        ))}
      </div>
      {estSalary !== null && (
        <div className="bg-[var(--c-surface)] rounded-2xl p-4 flex items-center justify-between border border-[var(--c-border)]">
          <div>
            <p className="text-xs text-[var(--c-muted)]">Estimated salary</p>
            <p className="text-[12px] text-[var(--c-faint)] mt-0.5">{salaryNote}</p>
          </div>
          <p className="text-xl font-bold text-[#8A9A5B]">₹{estSalary.toLocaleString('en-IN')}</p>
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap gap-2">
        {Object.entries(ATT_STYLES).filter(([k]) => k !== 'weekly_off').map(([s, cfg]) => (
          <div key={s} className="flex items-center gap-1.5">
            <div className="w-4 h-4 rounded text-[10px] font-bold flex items-center justify-center"
              style={{ background: cfg.bg + '30', color: cfg.bg, border: `1px solid ${cfg.bg}60` }}>
              {cfg.label}
            </div>
            <span className="text-[12px] text-[var(--c-faint)] capitalize">{s.replace('_', ' ')}</span>
          </div>
        ))}
      </div>
      <p className="text-[12px] text-[var(--c-faint)] text-center">Tap a day to cycle · Sunday tap marks present (overtime)</p>

      {/* Public Holidays */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-[12px] font-bold text-[var(--c-muted)] uppercase tracking-wide">Public Holidays</p>
          <button onClick={() => setHForm({ date: '', name: '' })}
            className="text-[12px] text-[#7B2D8B] px-2 py-1 border border-[#7B2D8B]/30 rounded-lg hover:bg-[#7B2D8B]/10">
            + Add
          </button>
        </div>
        {hForm && (
          <FormSheet title="New Holiday" icon={CalendarDays} iconColor="#4169E1" onClose={() => { if (!hSaving) setHForm(null) }}>
            <div className="grid grid-cols-2 gap-2">
              <FRow label="Date">
                <input type="date" className="finput" value={hForm.date} onChange={e => setHForm(p => ({ ...p, date: e.target.value }))} style={{ colorScheme: 'dark' }} />
              </FRow>
              <FRow label="Holiday name">
                <input className="finput" placeholder="e.g. Diwali" value={hForm.name} onChange={e => setHForm(p => ({ ...p, name: e.target.value }))} />
              </FRow>
            </div>
            <div className="flex gap-2">
              <button onClick={handleAddHoliday} disabled={hSaving || !hForm.date || !hForm.name}
                className="flex-1 btn-primary">
                {hSaving ? 'Saving…' : 'Add Holiday'}
              </button>
              <button onClick={() => setHForm(null)} className="btn-secondary">Cancel</button>
            </div>
          </FormSheet>
        )}
        {publicHolidays.length === 0
          ? <p className="text-[12px] text-[var(--c-faint)] text-center py-2">No public holidays added</p>
          : publicHolidays.map(h => (
            <div key={h.id} className="flex items-center justify-between py-2 border-b border-[var(--c-border)]">
              <div>
                <p className="text-xs font-semibold text-[var(--c-text)]">{h.name}</p>
                <p className="text-[12px] text-[#7B2D8B]">{h.date}</p>
              </div>
              <button onClick={() => deletePublicHoliday(h.id)} className="row-btn row-btn-danger"><Trash2 size={13} /></button>
            </div>
          ))
        }
      </div>

      {toast && <Toast msg={toast} />}
      <Style />
    </div>
  )
}

// ── Plots — full CRUD with GPS boundary points ────────────────────────────────
const SOIL_TYPES   = ['loamy', 'clay', 'sandy', 'black', 'red', 'silty', 'other']
const WATER_SRCS   = ['borewell', 'canal', 'rain-fed', 'river', 'drip', 'other']
const EMPTY_PLOT   = { name:'', area_acres:'', soil_type:'loamy', water_source:'borewell',
  point_a_lat:'', point_a_lng:'', point_b_lat:'', point_b_lng:'',
  point_c_lat:'', point_c_lng:'', point_d_lat:'', point_d_lng:'' }

// Two steps, the reference app's shape: type the details, then draw the
// boundary on a full-screen map. 'draw' is an overlay, not a route — nothing to
// hand over, and it matches every other overlay in the app.
const STEPS = { DETAILS: 'details', DRAW: 'draw' }

// The edit draft of a saved plot: strings throughout, the way the form holds them.
const plotDraft = plot => ({
  id: plot.id, name: plot.name, area_acres: String(plot.area_acres || ''),
  soil_type: plot.soil_type || 'loamy', water_source: plot.water_source || 'borewell',
  point_a_lat: String(plot.point_a_lat || ''), point_a_lng: String(plot.point_a_lng || ''),
  point_b_lat: String(plot.point_b_lat || ''), point_b_lng: String(plot.point_b_lng || ''),
  point_c_lat: String(plot.point_c_lat || ''), point_c_lng: String(plot.point_c_lng || ''),
  point_d_lat: String(plot.point_d_lat || ''), point_d_lng: String(plot.point_d_lng || ''),
})

function PlotsMaster() {
  const { plots, cropCycles, cropMaster, addPlot, updatePlot, deletePlot } = useAppStore()
  const [viewing, setViewing] = useState(null)   // a plot shown large in the viewer
  const [form,    setForm]    = useState(null)
  const [step,    setStep]    = useState(STEPS.DETAILS)
  const [saving,  setSaving]  = useState(false)
  const [toast,   setToast]   = useState(null)
  const [confirm, setConfirm] = useState(null)

  const showToast = (m, type = 'success') => { setToast({ m, type }); setTimeout(() => setToast(null), 3000) }
  const f = (field, val) => setForm(p => ({ ...p, [field]: val }))
  const patch = (fields) => setForm(p => ({ ...p, ...fields }))

  const openForm = (draft) => { setForm(draft); setStep(STEPS.DETAILS) }
  const closeForm = () => { setForm(null); setStep(STEPS.DETAILS) }

  // ?new=1 — the Field map's Add Plot button lands here with step 1 already
  // open, so its door is one tap and not three. The param is cleared on
  // arrival, the way Today's ?log=expense does it, or a later back or reload
  // would reopen a form the user had closed.
  useEffect(() => {
    const url = new URL(window.location.href)
    if (url.searchParams.get('new') !== '1') return
    url.searchParams.delete('new')
    window.history.replaceState(window.history.state, '', url.pathname + url.search)
    openForm({ ...EMPTY_PLOT })
  }, [])

  // Corners the picker draws, and the plots already on the map so a new one can
  // be placed against its neighbours instead of in empty space.
  const corners    = cornersFromPlot(form || {})
  const drawnAcres = polygonAcres(corners)
  const otherPlots = plots
    .filter(pl => pl.id !== form?.id)
    .map(pl => ({ name: pl.name, points: cornersFromPlot(pl) }))
    .filter(pl => pl.points.length >= 3)
  // Where the picker opens, most specific first: this plot's own corner, then a
  // neighbouring plot, then the farm centre chosen when the farm was created.
  // Without that last one a brand-new farm opens on the whole of India at z3.6,
  // which is the "complicated" the owner meant — you cannot find your field there.
  const farmCentre = useAuthStore(s => s.activeFarm?.map_state?.center)
  // Named in the drawing screen's header. Admin is already scoped to the active
  // farm, so there is no farm picker on the form — a picker only invites saving
  // a plot to the wrong farm.
  const farmName   = useAuthStore(s => s.activeFarm?.name) || ''
  const firstNeighbour = otherPlots[0]?.points[0]
  const mapCentre  = corners[0] ? [corners[0].lng, corners[0].lat]
    : firstNeighbour ? [firstNeighbour.lng, firstNeighbour.lat]
    : (Array.isArray(farmCentre) && farmCentre.length === 2 ? farmCentre : undefined)

  const next = () => {
    const err = detailsError(form || {})
    if (err) return showToast(err, 'warn')
    setStep(STEPS.DRAW)
  }

  const save = async () => {
    // Area blank → the shape fills it. Area typed → it stands, however far the
    // shape sits from it; the drawing screen has already said so out loud.
    const row = { ...form, area_acres: resolveAreaAcres(form.area_acres, drawnAcres, corners.length) }
    const block = saveBlock({ name: row.name, area_acres: row.area_acres, cornerCount: corners.length })
    if (block) return showToast(block, 'warn')
    setSaving(true)
    try {
      if (row.id) {
        await updatePlot(row.id, row)
        showToast('Plot updated ✓')
      } else {
        await addPlot(row)
        showToast('Plot added ✓')
      }
      closeForm()
    } catch (e) { showToast('Save failed: ' + e.message, 'warn') }
    setSaving(false)
  }

  const handleDelete = (id, name) => {
    setConfirm({
      title: `Delete "${name}"?`,
      message: 'This plot will be permanently deleted. Plots with active or past crop cycles cannot be deleted.',
      confirmLabel: 'Delete',
      onConfirm: async () => {
        setConfirm(null)
        try {
          const res = await deletePlot(id)
          if (res?.blocked) showToast('Cannot delete — plot has active crop cycles', 'warn')
          else showToast('Plot removed')
        } catch (e) { showToast('Delete failed: ' + e.message, 'warn') }
      },
    })
  }

  return (
    <div className="p-4 space-y-3 pb-6">
      <AddButton onClick={() => openForm({ ...EMPTY_PLOT })}>Add Plot</AddButton>

      {plots.length > 0 && (() => {
        const total   = plots.reduce((s, pl) => s + (Number(pl.area_acres) || 0), 0)
        const cropped = plots.filter(pl => cropCycles.some(c => c.plotId === pl.id && c.status === 'active'))
          .reduce((s, pl) => s + (Number(pl.area_acres) || 0), 0)
        const r = n => Math.round(n * 10) / 10
        return (
          <StatGrid items={[
            { label: 'Plots',   value: plots.length },
            { label: 'Acres',   value: r(total), color: '#4169E1' },
            { label: 'Cropped', value: r(cropped) },
            { label: 'Fallow',  value: r(total - cropped), color: '#888888' },
          ]} />
        )
      })()}

      {form !== null && step === STEPS.DETAILS && (
        <FormSheet title={form.id ? 'Edit Plot' : 'New Plot'} subtitle="Step 1 of 2 · details"
          onClose={() => { if (!saving) closeForm() }}>

          <div className="grid grid-cols-2 gap-2">
            <FRow label="Plot name">
              <input className="finput" placeholder="e.g. Plot A"
                value={form.name || ''} onChange={e => f('name', e.target.value)} />
            </FRow>
            <FRow label="Area (acres)">
              <input type="number" step="0.5" className="finput" placeholder="from the map"
                value={form.area_acres || ''} onChange={e => f('area_acres', e.target.value)} />
            </FRow>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <FRow label="Soil type">
              <SelectField className="finput" value={form.soil_type || ''} onChange={e => f('soil_type', e.target.value)} style={{ background: 'var(--c-surface)' }}>
                {SOIL_TYPES.map(s => <option key={s} value={s} style={{ background: 'var(--c-surface)' }}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>)}
              </SelectField>
            </FRow>
            <FRow label="Water source">
              <SelectField className="finput" value={form.water_source || ''} onChange={e => f('water_source', e.target.value)} style={{ background: 'var(--c-surface)' }}>
                {WATER_SRCS.map(w => <option key={w} value={w} style={{ background: 'var(--c-surface)' }}>{w.charAt(0).toUpperCase()+w.slice(1)}</option>)}
              </SelectField>
            </FRow>
          </div>

          {/* The boundary is the next step, on a map the size of the screen.
              Area is optional here because the shape can supply it. */}
          <div className="flex gap-2">
            <button onClick={next}
              className="flex-1 btn-primary">
              {corners.length === 4 ? 'Next · boundary →' : 'Next · draw boundary →'}
            </button>
            <button onClick={closeForm} className="btn-secondary">Cancel</button>
          </div>
          {form.id && <DeleteRow label="Delete this plot" onClick={() => { const f = form; closeForm(); handleDelete(f.id, f.name) }} />}
        </FormSheet>
      )}

      {form !== null && step === STEPS.DRAW && (
        <PlotDrawScreen
          draft={form}
          onPatch={patch}
          farmName={farmName}
          existing={otherPlots}
          center={mapCentre}
          editing={!!form.id}
          saving={saving}
          onBack={() => setStep(STEPS.DETAILS)}
          onSave={save}
        />
      )}

      {plots.map(plot => {
        const pts      = cornersFromPlot(plot)
        const layout   = plotLayout(pts)
        const crops    = cropCycles.filter(c => c.plotId === plot.id && c.status === 'active')
          .map(c => cropMaster.find(cr => cr.id === c.cropId)).filter(Boolean)
        const color    = crops[0]?.color || '#8A9A5B'
        const cap      = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : '—'
        const drawn    = pts.length >= 3
        return (
          <RegisterCard key={plot.id}
            thumb={<PlotThumb points={pts} color={color} size={76} emptyLabel="No boundary" onClick={drawn ? () => setViewing(plot) : undefined} />}
            title={plot.name}
            onEdit={() => openForm(plotDraft(plot))}
            subline={layout?.length ? `≈ ${layout.length} × ${layout.width} m` : drawn ? `${pts.length} corners` : 'Not on the map'}
            chips={crops.length
              ? crops.map((cr, i) => <CardChip key={cr.id + i} color={cr.color || '#8A9A5B'}>{cr.emoji} {cr.name}</CardChip>)
              : <CardChip color="#888888">Fallow</CardChip>}
            figure={Number(plot.area_acres) || '—'} figureLabel="acres"
            stats={[
              { label: 'Soil',  value: cap(plot.soil_type) },
              { label: 'Water', value: cap(plot.water_source) },
              { label: 'Edge',  value: layout ? `${layout.perimeter.toLocaleString('en-IN')} m` : '—' },
            ]}
            actions={[{
              label: drawn ? 'Redraw boundary' : 'Draw boundary', icon: <MapIcon size={14} />,
              tone: drawn ? 'neutral' : 'warn',
              onClick: () => { setForm(plotDraft(plot)); setStep(STEPS.DRAW) },
            }]}
          />
        )
      })}
      {viewing && (() => {
        // Every drawn plot, so the viewer swipes between them like an album.
        const drawnPlots = plots.filter(pl => cornersFromPlot(pl).length >= 3)
        const colourOf = pl => cropCycles.filter(c => c.plotId === pl.id && c.status === 'active')
          .map(c => cropMaster.find(cr => cr.id === c.cropId)).find(Boolean)
        const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : null
        return (
          <MediaViewer canShare={false} canSave={false}
            index={Math.max(0, drawnPlots.findIndex(pl => pl.id === viewing.id))}
            onClose={() => setViewing(null)}
            items={drawnPlots.map(pl => {
              const pts = cornersFromPlot(pl), lay = plotLayout(pts), crop = colourOf(pl)
              return {
                type: 'custom', title: pl.name,
                sub: [`${Number(pl.area_acres) || '—'} acres`, lay?.length && `≈ ${lay.length} × ${lay.width} m`].filter(Boolean).join(' · '),
                render: () => <PlotThumb points={pts} color={crop?.color || '#8A9A5B'} large size={Math.min(window.innerWidth - 24, 520)} />,
                info: (
                  <div className="flex flex-wrap gap-1.5">
                    {[crop ? `${crop.emoji || ''} ${crop.name}` : 'Fallow', cap(pl.soil_type), cap(pl.water_source),
                      lay && `${lay.perimeter.toLocaleString('en-IN')} m around`].filter(Boolean).map(x => (
                      <span key={x} className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-white/15 text-white">{x}</span>
                    ))}
                  </div>
                ),
              }
            })}
            actions={[{ label: 'Redraw', Icon: MapIcon, onClick: () => { const pl = viewing; setViewing(null); setForm(plotDraft(pl)); setStep(STEPS.DRAW) } }]}
          />
        )
      })()}

      {confirm && <ConfirmDialog {...confirm} onCancel={() => setConfirm(null)} />}
      {toast && <Toast msg={toast.m} type={toast.type} />}
      <Style />
    </div>
  )
}

// ── Users ─────────────────────────────────────────────────────────────────────
const ROLES = [
  { value: 'admin',     label: 'Admin',     color: '#8A9A5B', desc: 'Full access including masters' },
  { value: 'manager',   label: 'Manager',   color: '#BA7517', desc: 'Log activities, issue inventory' },
  { value: 'view_only', label: 'View Only', color: '#888',    desc: 'View + save media only' },
]

// Exported (7 Dec): the profile drawer's "Team & access" panel renders it under
// the members list — logins and members were two doors to the same people.
// /admin/users still renders it as a page, so nothing that links there breaks.
export function UsersMaster() {
  const { users, loadUsers, createUser, updateUser, deactivateUser, reactivateUser, profile: me } = useAuthStore()
  const [form,    setForm]    = useState(null)
  const [saving,  setSaving]  = useState(false)
  const [toast,   setToast]   = useState(null)
  const [confirm, setConfirm] = useState(null)

  useEffect(() => { loadUsers() }, [])

  const showToast = (m, type = 'success') => { setToast({ m, type }); setTimeout(() => setToast(null), 3000) }

  const save = async () => {
    if (!form.email || !form.password || !form.full_name || !form.role)
      return showToast('All fields are required', 'warn')
    if (form.password.length < 6)
      return showToast('Password must be at least 6 characters', 'warn')
    setSaving(true)
    try {
      await createUser(form)
      showToast('User created ✓')
      setForm(null)
    } catch (e) { showToast(e.message, 'warn') }
    setSaving(false)
  }

  const changeRole = async (id, role) => {
    try {
      await updateUser(id, { role })
      showToast('Role updated ✓')
    } catch (e) { showToast(e.message, 'warn') }
  }

  const handleDeactivate = (user) => {
    setConfirm({
      title: `Deactivate "${user.full_name}"?`,
      message: 'This user will lose access to the app immediately. You can reactivate them at any time.',
      confirmLabel: 'Deactivate',
      onConfirm: async () => {
        setConfirm(null)
        try {
          await deactivateUser(user.id)
          showToast('User deactivated')
        } catch (e) { showToast(e.message, 'warn') }
      },
    })
  }

  const handleReactivate = async (user) => {
    try {
      await reactivateUser(user.id)
      showToast('User reactivated')
    } catch (e) { showToast(e.message, 'warn') }
  }

  const roleStyle = (role) => {
    const r = ROLES.find(x => x.value === role)
    return r ? { color: r.color, background: r.color + '20', border: r.color + '40' } : {}
  }

  return (
    <div className="p-4 space-y-3 pb-6">
      <AddButton onClick={() => setForm({ email:'', password:'', full_name:'', role:'manager', phone:'' })} icon={UserPlus}>Add New User</AddButton>

      {form !== null && (
        <FormSheet title="New User" onClose={() => { if (!saving) setForm(null) }}>
          <div className="grid grid-cols-2 gap-2">
            <FRow label="Full name">
              <input className="finput" placeholder="Ramesh Kumar"
                value={form.full_name} onChange={e => setForm(p => ({ ...p, full_name: e.target.value }))} />
            </FRow>
            <FRow label="Phone (optional)">
              <input className="finput" placeholder="9876543210"
                value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} />
            </FRow>
          </div>
          <FRow label="Email">
            <input type="email" className="finput" placeholder="user@example.com"
              value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
          </FRow>
          <FRow label="Password">
            <input type="password" className="finput" placeholder="Min. 6 characters"
              value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} />
          </FRow>
          <FRow label="Role">
            <div className="space-y-1.5 mt-0.5">
              {ROLES.map(r => (
                <button key={r.value} type="button"
                  onClick={() => setForm(p => ({ ...p, role: r.value }))}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all text-left ${form.role === r.value ? 'border-[#8A9A5B]/60 bg-[#8A9A5B]/10' : 'border-[var(--c-border)] bg-[var(--c-card)]'}`}>
                  <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: r.color }} />
                  <div>
                    <p className="text-xs font-semibold text-[var(--c-text)]">{r.label}</p>
                    <p className="text-[12px] text-[var(--c-muted)]">{r.desc}</p>
                  </div>
                  {form.role === r.value && <span className="ml-auto text-[#8A9A5B] text-xs">✓</span>}
                </button>
              ))}
            </div>
          </FRow>
          <div className="flex gap-2">
            <button onClick={save} disabled={saving}
              className="flex-1 btn-primary">
              {saving ? 'Creating…' : 'Create User'}
            </button>
            <button onClick={() => setForm(null)} className="btn-secondary">Cancel</button>
          </div>
        </FormSheet>
      )}

      {users.map(user => {
        const isSelf = user.id === me?.id
        return (
          <div key={user.id} className={`bg-[var(--c-nav)] rounded-2xl border p-4 ${user.is_active ? 'border-[var(--c-border)]' : 'border-white/4 opacity-50'}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-semibold text-[var(--c-text)]">{user.full_name}</p>
                  <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded border" style={roleStyle(user.role)}>
                    {ROLES.find(r => r.value === user.role)?.label}
                  </span>
                  {!user.is_active && <span className="text-[11px] text-[#E24B4A] bg-[#E24B4A]/10 px-1.5 py-0.5 rounded">Inactive</span>}
                  {isSelf && <span className="text-[11px] text-[var(--c-faint)] bg-[var(--c-card)] px-1.5 py-0.5 rounded">You</span>}
                </div>
                <p className="text-[12px] text-[var(--c-muted)] mt-0.5">{user.email}</p>
                {user.phone && <p className="text-[12px] text-[var(--c-faint)]">{user.phone}</p>}
              </div>
              {!isSelf && (
                <div className="flex items-center gap-2 shrink-0">
                  <SelectField value={user.role}
                    onChange={e => changeRole(user.id, e.target.value)}
                    className="text-[12px] bg-[var(--c-ghost)] border border-[var(--c-border-md)] rounded-lg px-1.5 py-1 text-[var(--c-text)] focus:outline-none"
                    style={{ background: 'var(--c-surface)' }}>
                    {ROLES.map(r => <option key={r.value} value={r.value} style={{ background: 'var(--c-surface)' }}>{r.label}</option>)}
                  </SelectField>
                  {user.is_active ? (
                    <button onClick={() => handleDeactivate(user)}
                      className="text-[12px] px-2 py-1 rounded-lg border border-[#E24B4A]/30 text-[#E24B4A] hover:bg-[#E24B4A]/10 transition-colors">
                      Deactivate
                    </button>
                  ) : (
                    <button onClick={() => handleReactivate(user)}
                      className="text-[12px] px-2 py-1 rounded-lg border border-[#8A9A5B]/30 text-[#8A9A5B] hover:bg-[#8A9A5B]/10 transition-colors">
                      Reactivate
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )
      })}

      {users.length === 0 && <EmptyState compact icon={User} title="No users yet" />}
      {confirm && <ConfirmDialog {...confirm} onCancel={() => setConfirm(null)} />}
      {toast && <Toast msg={toast.m} type={toast.type} />}
      <Style />
    </div>
  )
}

// ── Person Card (Staff + Regular Labour) ─────────────────────────────────────
function PersonCard({ person, accentColor, isLogOpen, onToggleLog, onEdit, onDelete, onDeactivate, onReactivate, subLabel, ratePerDay, monthlySalary }) {
  const isActive = person.isActive !== false
  const ob = Number(person.openingBalance) || 0
  const initials = String(person.name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('')
  const pay = monthlySalary ? { figure: inrK(monthlySalary), label: 'a month' }
    : ratePerDay ? { figure: inr(ratePerDay), label: 'a day' } : { figure: '—', label: 'no rate' }
  const [viewing, setViewing] = useState(false)
  // A photo opens full screen; no photo → the edit form, where one is added.
  return (<>
    <RegisterCard
      thumb={person.photoUrl
        ? <CardThumb photoUrl={person.photoUrl} alt={person.name} size={64} onClick={() => setViewing(true)} />
        : <CardThumb icon={<span className="text-[20px] font-bold">{initials}</span>} tint={accentColor} size={64} onClick={onEdit} />}
      title={person.name}
      onEdit={onEdit}
      subline={subLabel}
      chips={!isActive && <CardChip color="#888888">Paused</CardChip>}
      figure={pay.figure} figureLabel={pay.label}
      figureColor={isActive ? accentColor : 'var(--c-faint)'}
      dimmed={!isActive}
      // Opening sign convention, in the colour rule the Salary tab uses:
      // green = the farm owes them, red = they owe the farm.
      stats={[
        { label: 'Opening', value: ob ? `${ob > 0 ? '+' : '−'}${inr(Math.abs(ob))}` : '₹0', color: ob > 0 ? '#8A9A5B' : ob < 0 ? '#E24B4A' : undefined },
        { label: 'Joined', value: person.joinDate ? shortDate(person.joinDate) : '—' },
      ]}
      actions={[
        { label: 'Log', icon: <ScrollText size={13} />, tone: isLogOpen ? 'warn' : 'neutral', onClick: onToggleLog },
        person.phone && { label: 'Call', icon: <Phone size={13} />, tone: 'neutral', onClick: () => { window.location.href = `tel:${String(person.phone).replace(/[^\d+]/g, '')}` } },
        isActive
          ? { label: 'Pause', icon: <Pause size={13} />, tone: 'neutral', onClick: onDeactivate }
          : { label: 'Activate', icon: <Play size={13} />, tone: 'primary', onClick: onReactivate },
        { key: 'del', label: '', aria: `Remove ${person.name}`, icon: <Trash2 size={14} />, tone: 'danger', grow: false, onClick: onDelete },
      ]}>
      {isLogOpen && <SalaryLog personId={person.id} ratePerDay={ratePerDay} monthlySalary={monthlySalary} />}
    </RegisterCard>
    {viewing && <ImageViewer value={person.photoUrl} name={person.name} sub={subLabel} onClose={() => setViewing(false)} />}
  </>)
}
function BlankFace({ color }) {
  return (
    <div className="w-16 h-16 rounded-xl border border-[var(--c-border-md)] flex items-center justify-center"
      style={{ background: color + '12' }}>
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none"
        stroke={color} strokeWidth="1.2" strokeLinecap="round" opacity="0.4">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
      </svg>
    </div>
  )
}

const MONTH_NAMES_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

function SalaryLog({ personId, ratePerDay, monthlySalary }) {
  const [rows, setRows] = React.useState(null)

  React.useEffect(() => {
    const from = new Date()
    from.setMonth(from.getMonth() - 5)
    from.setDate(1)
    const fromStr = localIsoDate(from)

    Promise.all([
      supabase.from('attendance')
        .select('attendance_date, status')
        .eq('labour_master_id', personId)
        .gte('attendance_date', fromStr),
      supabase.from('salary_advances')
        .select('advance_date, amount')
        .eq('labourer_id', personId)
        .gte('advance_date', fromStr),
    ]).then(([{ data: att }, { data: adv }]) => {
      const months = {}
      ;(att || []).forEach(r => {
        const ym = r.attendance_date.slice(0, 7)
        if (!months[ym]) months[ym] = { present: 0, half: 0, absent: 0 }
        if (r.status === 'present')       months[ym].present++
        else if (r.status === 'half_day') months[ym].half++
        else if (r.status === 'absent')   months[ym].absent++
      })
      // Grouped by month, then split by direction: a negative row is money
      // recovered FROM the worker, and folding it into one total would have hidden
      // it (the row below only renders a positive advance).
      const byMonth = {}
      ;(adv || []).forEach(a => {
        const ym = a.advance_date.slice(0, 7)
        ;(byMonth[ym] = byMonth[ym] || []).push(a)
      })
      const advances = Object.fromEntries(
        Object.entries(byMonth).map(([ym, rows]) => [ym, splitAdvances(rows)])
      )
      setRows({ months, advances })
    })
  }, [personId])

  if (!rows) return <div className="px-4 pb-3 text-[12px] text-[var(--c-faint)]">Loading…</div>

  const monthKeys = Object.keys(rows.months).sort().reverse()

  return (
    <div className="px-4 pb-4 pt-3 space-y-2">
      <p className="text-[12px] font-bold text-[var(--c-faint)] uppercase tracking-wide">Last 6 months</p>
      {monthKeys.length === 0 && (
        <p className="text-[12px] text-[var(--c-faint)] italic">No attendance recorded yet</p>
      )}
      {monthKeys.map(ym => {
        const { present, half, absent } = rows.months[ym]
        const paidDays = present + half * 0.5
        const [y, m]   = ym.split('-')
        const label    = `${MONTH_NAMES_SHORT[Number(m) - 1]} ${y}`
        const earned   = ratePerDay
          ? Math.round(paidDays * ratePerDay)
          : monthlySalary
            ? null   // for staff show days only; prorated needs working-days count
            : null
        const { given: advance, recovered } = rows.advances[ym] || { given: 0, recovered: 0 }
        // Net is this month's wages less this month's advances. Money recovered
        // against an OLD debt is shown beside it, never folded in — it does not
        // change what this month earned.
        const net      = earned !== null ? earned - advance : null

        return (
          <div key={ym} className="rounded-xl px-3 py-2.5" style={{ background: 'var(--c-ghost)' }}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold text-[var(--c-text)]">{label}</p>
                <p className="text-[12px] text-[var(--c-muted)] mt-0.5">
                  {present}P · {half}H · {absent}A · {paidDays} paid days
                </p>
                {advance > 0 && (
                  <p className="text-[12px] text-[#BA7517] mt-0.5">Advance taken: ₹{advance.toLocaleString()}</p>
                )}
                {recovered > 0 && (
                  <p className="text-[12px] text-[#6366f1] mt-0.5">Recovered from him: ₹{recovered.toLocaleString()}</p>
                )}
              </div>
              {earned !== null && (
                <div className="text-right shrink-0 ml-3">
                  <p className="text-sm font-bold text-[#8A9A5B]">₹{earned.toLocaleString()}</p>
                  {advance > 0 && (
                    <p className="text-[12px] text-[var(--c-muted)]">Net ₹{net.toLocaleString()}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ── Shared ────────────────────────────────────────────────────────────────────
const FRow = ({ label, children }) => (
  <div><label className="text-xs font-medium text-[var(--c-sub)] block mb-1.5">{label}</label>{children}</div>
)

function ConfirmDialog({ title, message, confirmLabel = 'Delete', onConfirm, onCancel }) {
  useBackClose(onCancel)   // back gesture = Cancel, never Confirm

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/70 px-4 pb-6 sm:pb-0">
      <div className="bg-[var(--c-nav)] rounded-2xl border border-[var(--c-border-md)] p-5 w-full max-w-sm space-y-4 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="shrink-0 w-10 h-10 rounded-full bg-[#E24B4A]/15 flex items-center justify-center">
            <AlertTriangle size={18} className="text-[#E24B4A]" />
          </div>
          <div className="flex-1 pt-0.5">
            <p className="text-sm font-bold text-[var(--c-text)]">{title}</p>
            <p className="text-xs text-[var(--c-sub)] mt-1 leading-relaxed">{message}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={onCancel}
            className="flex-1 py-3 bg-[var(--c-ghost)] text-[var(--c-sub)] text-xs font-semibold rounded-xl hover:bg-white/12 transition-colors">
            Cancel
          </button>
          <button onClick={onConfirm}
            className="flex-1 py-3 bg-[#E24B4A] text-[var(--c-text)] text-xs font-bold rounded-xl hover:bg-[#cc3938] transition-colors">
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

function Toast({ msg, type = 'success' }) {
  const bg   = type === 'warn' ? '#BA7517' : '#8A9A5B'
  const Icon = type === 'warn' ? AlertTriangle : CheckCircle2
  return (
    <div className="fixed bottom-24 left-4 right-4 px-4 py-3 rounded-2xl text-sm font-medium text-[var(--c-text)] shadow-xl z-[60] flex items-center gap-2"
      style={{ background: bg }}>
      <Icon size={16} /> {msg}
    </div>
  )
}

const Style = () => (
  <style>{`.finput{width:100%;background:var(--c-input);border:1px solid var(--c-border-md);border-radius:12px;padding:10px 14px;color:var(--c-text);font-size:14px;outline:none;}.finput:focus{border-color:#8A9A5B;}.no-scrollbar::-webkit-scrollbar{display:none}.no-scrollbar{-ms-overflow-style:none;scrollbar-width:none}`}</style>
)

// ── Buyers Master ─────────────────────────────────────────────────────────────
const BUYER_CATEGORIES = [
  { key: 'sugarcane',  label: 'Sugarcane',    emoji: '🎋' },
  { key: 'wheat',      label: 'Wheat',         emoji: '🌾' },
  { key: 'paddy',      label: 'Paddy / Rice',  emoji: '🍚' },
  { key: 'maize',      label: 'Maize',         emoji: '🌽' },
  { key: 'bhoosa',     label: 'Bhoosa',        emoji: '🌿' },
  { key: 'dairy',      label: 'Dairy / Milk',  emoji: '🥛' },
  { key: 'mustard',    label: 'Mustard',       emoji: '🌻' },
  { key: 'vegetables', label: 'Vegetables',    emoji: '🥦' },
  { key: 'general',    label: 'General',       emoji: '🏪' },
]

const BUYER_META = {
  mill:        { short: 'Mill',    Icon: Factory,   color: '#BA7517' },
  trader:      { short: 'Trader',  Icon: Store,     color: '#4169E1' },
  cooperative: { short: 'Co-op',   Icon: Building2, color: '#8A9A5B' },
  dairy:       { short: 'Dairy',   Icon: Milk,      color: '#2AB5B5' },
  mandi:       { short: 'Mandi',   Icon: Warehouse, color: '#7B2D8B' },
  direct:      { short: 'Direct',  Icon: User,      color: '#E84393' },
  other:       { short: 'Other',   Icon: Handshake, color: '#888888' },
}

const BUYER_ENTITY_TYPES = [
  { value: 'mill',        label: 'Sugar / Oil Mill' },
  { value: 'trader',      label: 'Trader / Arhatiya' },
  { value: 'cooperative', label: 'Cooperative / Society' },
  { value: 'dairy',       label: 'Dairy / Cooperative' },
  { value: 'mandi',       label: 'Mandi / Market' },
  { value: 'direct',      label: 'Direct / Retailer' },
  { value: 'other',       label: 'Other' },
]

function BuyersMaster() {
  const { buyers, addBuyer, updateBuyer } = useAppStore()
  const [form,      setForm]      = useState(null)
  const [filter,    setFilter]    = useState('all')
  const [query,     setQuery]     = useState('')
  const [saving,    setSaving]    = useState(false)
  const [toast,     setToast]     = useState(null)

  const showToast = (m, type = 'success') => { setToast({ m, type }); setTimeout(() => setToast(null), 3000) }

  const blank = () => ({ name: '', address: '', contact: '', type: 'trader', buys: [] })

  const toggleBuys = key => setForm(p => ({
    ...p,
    buys: p.buys.includes(key) ? p.buys.filter(k => k !== key) : [...p.buys, key]
  }))

  const save = async () => {
    if (!form.name.trim()) return showToast('Buyer name is required', 'warn')
    if (!form.buys.length) return showToast('Select at least one product category', 'warn')
    setSaving(true)
    try {
      if (form.id) {
        await updateBuyer(form.id, form)
        showToast('Buyer updated ✓')
      } else {
        await addBuyer(form)
        showToast('Buyer added ✓')
      }
      setForm(null)
    } catch (e) { showToast(e.message, 'warn') }
    setSaving(false)
  }

  const buyDefs = BUYER_CATEGORIES.map(cat => ({ key: cat.key, label: cat.label, emoji: cat.emoji, test: b => (b.buys || []).includes(cat.key) }))
  const visible = applyQuick(buyers, buyDefs, filter).filter(b => matchesQuery(b, query, ['name', 'address', 'contact']))

  return (
    <div className="p-4 space-y-3 pb-6">
      <AddButton onClick={() => setForm(blank())}>Add Buyer</AddButton>

      <QuickFilters items={buyers} defs={buyDefs} value={filter} onChange={setFilter}
        query={query} onQuery={setQuery} placeholder="Search buyers" />

      {form !== null && (
        <FormSheet title={form.id ? 'Edit Buyer' : 'New Buyer'} onClose={() => { if (!saving) setForm(null) }}>
          <FRow label="Name">
            <input className="finput" placeholder="Buyer / mill name"
              value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
          </FRow>
          <div className="grid grid-cols-2 gap-2">
            <FRow label="Contact">
              <input className="finput" placeholder="Phone"
                value={form.contact} onChange={e => setForm(p => ({ ...p, contact: e.target.value }))} />
            </FRow>
            <FRow label="Type">
              <SelectField className="finput" value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value }))} style={{ background: 'var(--c-surface)' }}>
                {BUYER_ENTITY_TYPES.map(t => <option key={t.value} value={t.value} style={{ background: 'var(--c-surface)' }}>{t.label}</option>)}
              </SelectField>
            </FRow>
          </div>
          <FRow label="Address">
            <input className="finput" placeholder="Village / town"
              value={form.address} onChange={e => setForm(p => ({ ...p, address: e.target.value }))} />
          </FRow>
          <FRow label="Buys">
            <div className="flex flex-wrap gap-1.5 mt-0.5">
              {BUYER_CATEGORIES.map(cat => {
                const sel = form.buys.includes(cat.key)
                return (
                  <button key={cat.key} type="button" onClick={() => toggleBuys(cat.key)}
                    className={`text-[12px] px-2.5 py-1 rounded-full border transition-colors ${sel ? 'bg-[#8A9A5B]/20 border-[#8A9A5B] text-[#8A9A5B]' : 'border-[var(--c-border)] text-[var(--c-muted)] hover:border-[#8A9A5B]/40'}`}>
                    {cat.emoji} {cat.label}
                  </button>
                )
              })}
            </div>

          </FRow>
          <div className="flex gap-2">
            <button onClick={save} disabled={saving}
              className="flex-1 btn-primary">
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button onClick={() => setForm(null)} className="btn-secondary">Cancel</button>
          </div>
        </FormSheet>
      )}

      {visible.map(b => {
        const cats = BUYER_CATEGORIES.filter(c => (b.buys || []).includes(c.key))
        const meta = BUYER_META[b.type] || BUYER_META.other
        return (
          <RegisterCard key={b.id}
            thumb={<CardThumb icon={<meta.Icon size={20} />} tint={meta.color} />}
            title={b.name}
            onEdit={() => setForm({ id: b.id, name: b.name, address: b.address, contact: b.contact, type: b.type, buys: b.buys })}
            subline={[meta.short, b.address].filter(Boolean).join(' · ')}
            chips={cats.map(c => <CardChip key={c.key} color="#8A9A5B">{c.emoji} {c.label}</CardChip>)}
            actions={b.contact ? [{
              label: b.contact, icon: <Phone size={13} />, tone: 'neutral', aria: `Call ${b.name}`,
              onClick: () => { window.location.href = `tel:${String(b.contact).replace(/[^\d+]/g, '')}` },
            }] : undefined}
          />
        )
      })}
      {visible.length === 0 && (
        <p className="text-xs text-[var(--c-faint)] text-center py-6">
          {buyers.length === 0 ? 'No buyers yet.' : 'Nothing matches.'}
        </p>
      )}
      {toast && <Toast msg={toast.m} type={toast.type} />}
      <Style />
    </div>
  )
}

// ── Vendors Master ────────────────────────────────────────────────────────────
// The one place a vendor is added, edited or removed (owner, 7 Dec: "vendor as
// option in master similar to buyers … multiple edit option for the same items
// should only be from one place"). The Ledger's Vendor Khata reads and pays;
// it no longer edits. Opening balance is owner-only by trigger (0026/0028).
const VENDOR_META = {
  seed_fertilizer: { label: 'Seeds / Fertilizer', short: 'Seeds & fert.', Icon: Sprout,  color: '#8A9A5B' },
  fuel:            { label: 'Fuel / Petroleum',   short: 'Fuel',          Icon: Fuel,    color: '#E8742A' },
  local_market:    { label: 'Local Market',       short: 'Local market',  Icon: Store,   color: '#4169E1' },
  other:           { label: 'Other',              short: 'Other',         Icon: Truck,   color: '#888888' },
}

function VendorsMaster() {
  const { vendors, vendorBalances, loadVendors, addVendor, updateVendor, deleteVendor } = useAppStore()
  const [form,    setForm]    = useState(null)
  const [filter,  setFilter]  = useState('all')
  const [query,   setQuery]   = useState('')
  const [saving,  setSaving]  = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)
  const [toast,   setToast]   = useState(null)

  useEffect(() => { loadVendors?.() }, [])

  const showToast = (m, type = 'success') => { setToast({ m, type }); setTimeout(() => setToast(null), 3000) }

  const balanceOf = (v) => {
    const b = (vendorBalances || []).find(x => x.vendor_id === v.id)
    return b ? Number(b.balance_due || 0) : Number(v.opening_balance || 0)
  }

  const blank = () => ({ name: '', category: 'seed_fertilizer', phone: '', address: '', credit_days: '',
                         opening_balance: '', opening_balance_date: '' })
  const openEdit = (v) => {
    setConfirmDel(false)
    setForm({
      id: v.id, name: v.name || '', category: v.category || 'other', phone: v.phone || '',
      address: v.address || '', credit_days: v.credit_days ? String(v.credit_days) : '',
      opening_balance: Number(v.opening_balance || 0) ? String(v.opening_balance) : '',
      opening_balance_date: v.opening_balance_date || '',
      hadOpening: Number(v.opening_balance || 0) !== 0,
    })
  }

  const save = async () => {
    if (!form.name.trim()) return showToast('Vendor name is required', 'warn')
    setSaving(true)
    try {
      const payload = { ...form, name: titleCase(form.name) }
      if (form.id) { await updateVendor(form.id, payload); showToast('Vendor updated ✓') }
      else         { await addVendor(payload);             showToast('Vendor added ✓') }
      await loadVendors?.()
      setForm(null)
    } catch (e) { showToast(e.message, 'warn') }
    setSaving(false)
  }

  const remove = async () => {
    setSaving(true)
    try { await deleteVendor(form.id); showToast('Vendor deleted'); setForm(null) }
    catch (e) { showToast(e.message, 'warn') }
    setSaving(false)
  }

  const catDefs = Object.entries(VENDOR_META).map(([key, m]) => ({ key, label: m.short, test: v => (v.category || 'other') === key }))
  const visible = applyQuick(vendors || [], catDefs, filter)
    .filter(v => matchesQuery(v, query, ['name', 'address', 'phone']))
    .slice().sort((a, b) => balanceOf(b) - balanceOf(a))

  const totalDue = (vendors || []).reduce((s, v) => s + Math.max(0, balanceOf(v)), 0)
  const owing    = (vendors || []).filter(v => balanceOf(v) > 0.5).length

  return (
    <div className="p-4 space-y-3 pb-6">
      <AddButton onClick={() => { setConfirmDel(false); setForm(blank()) }}>Add Vendor</AddButton>

      {(vendors || []).length > 0 && (
        <StatGrid items={[
          { label: 'Vendors', value: vendors.length },
          { label: 'Owed to', value: owing, color: '#BA7517' },
          { label: 'Due',     value: inrK(totalDue), color: totalDue > 0 ? '#E24B4A' : '#8A9A5B' },
        ]} />
      )}

      <QuickFilters items={vendors || []} defs={catDefs} value={filter} onChange={setFilter}
        query={query} onQuery={setQuery} placeholder="Search vendors" />

      {form !== null && (
        <FormSheet title={form.id ? 'Edit Vendor' : 'New Vendor'} onClose={() => { if (!saving) setForm(null) }}>
          <FRow label="Name">
            <input className="finput" placeholder="Shop / supplier name"
              value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
          </FRow>
          <div className="grid grid-cols-2 gap-2">
            <FRow label="Phone">
              <input className="finput" type="tel" placeholder="Phone"
                value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} />
            </FRow>
            <FRow label="Type">
              <SelectField className="finput" value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))}>
                {Object.entries(VENDOR_META).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}
              </SelectField>
            </FRow>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <FRow label="Address">
              <input className="finput" placeholder="Village / town"
                value={form.address} onChange={e => setForm(p => ({ ...p, address: e.target.value }))} />
            </FRow>
            <FRow label="Credit days">
              <input className="finput" type="number" inputMode="numeric" placeholder="0"
                value={form.credit_days} onChange={e => setForm(p => ({ ...p, credit_days: e.target.value }))} />
            </FRow>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <FRow label="Opening owed (₹)">
              <input className="finput" type="number" inputMode="decimal" placeholder="0"
                value={form.opening_balance} onChange={e => setForm(p => ({ ...p, opening_balance: e.target.value }))} />
            </FRow>
            <FRow label="As on">
              <input className="finput" type="date"
                value={form.opening_balance_date} onChange={e => setForm(p => ({ ...p, opening_balance_date: e.target.value }))} />
            </FRow>
          </div>
          {form.hadOpening && (
            <p className="text-[12px] px-1" style={{ color: '#BA7517' }}>
              Change the opening only to correct a mistake — every change is logged.
            </p>
          )}
          <div className="flex gap-2">
            <button onClick={save} disabled={saving} className="flex-1 btn-primary">
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button onClick={() => setForm(null)} className="btn-secondary">Cancel</button>
          </div>
          {form.id && (confirmDel ? (
            <div className="flex gap-2">
              <button onClick={remove} disabled={saving}
                className="flex-1 h-10 rounded-xl text-[13px] font-semibold text-white" style={{ background: '#E24B4A' }}>
                Delete {form.name}
              </button>
              <button onClick={() => setConfirmDel(false)} className="btn-secondary" style={{ minHeight: 40 }}>Keep</button>
            </div>
          ) : (
            <DeleteRow label="Delete Vendor" onClick={() => setConfirmDel(true)} />
          ))}
        </FormSheet>
      )}

      {visible.map(v => {
        const meta = VENDOR_META[v.category] || VENDOR_META.other
        const due  = balanceOf(v)
        return (
          <RegisterCard key={v.id}
            thumb={<CardThumb icon={<meta.Icon size={20} />} tint={meta.color} />}
            title={v.name}
            onEdit={() => openEdit(v)}
            subline={[meta.short, v.address, v.credit_days ? `${v.credit_days} days credit` : null].filter(Boolean).join(' · ')}
            figure={inrK(due)}
            figureColor={due > 0.5 ? '#E24B4A' : '#8A9A5B'}
            figureLabel={due > 0.5 ? 'due' : 'settled'}
            actions={v.phone ? [{
              label: v.phone, icon: <Phone size={13} />, tone: 'neutral', aria: `Call ${v.name}`,
              onClick: () => { window.location.href = `tel:${String(v.phone).replace(/[^\d+]/g, '')}` },
            }] : undefined}
          />
        )
      })}
      {visible.length === 0 && (
        <p className="text-xs text-[var(--c-faint)] text-center py-6">
          {(vendors || []).length === 0 ? 'No vendors yet.' : 'Nothing matches.'}
        </p>
      )}
      {toast && <Toast msg={toast.m} type={toast.type} />}
      <Style />
    </div>
  )
}

// ── Partners Master ────────────────────────────────────────────────────────────
function PartnersMaster() {
  const { partners, updatePartner, accounts, cashBook, loadAccountBalances } = useAppStore()
  // editRow: { id, name } when editing, null otherwise
  const [editRow, setEditRow] = useState(null)
  const [saving,  setSaving]  = useState(false)
  const [toast,   setToast]   = useState(null)

  // Each partner's bank account (accounts.partner_id, 0031) with its live
  // balance — cane payments credit these, so this list is where a partner
  // checks what the mill money did to their account.
  useEffect(() => { loadAccountBalances() }, [])
  const accountsOf = (partnerId) => (accounts || []).filter(a => a.partner_id === partnerId)
  const balanceOf  = (accountId) => {
    for (let i = cashBook.length - 1; i >= 0; i--) {
      if (cashBook[i].account_id === accountId) return Number(cashBook[i].account_running_balance || 0)
    }
    return 0
  }

  const showToast = (m, type = 'success') => { setToast({ m, type }); setTimeout(() => setToast(null), 3000) }

  const save = async () => {
    if (!editRow.name.trim()) return showToast('Name cannot be empty', 'warn')
    setSaving(true)
    try {
      await updatePartner(editRow.id, { name: editRow.name.trim() })
      showToast('Partner updated ✓')
      setEditRow(null)
    } catch (e) { showToast(e.message, 'warn') }
    setSaving(false)
  }

  return (
    <div className="p-4 space-y-3 pb-6">
      {partners.length > 0 && (() => {
        const linked = partners.flatMap(p => accountsOf(p.id))
        const total  = linked.reduce((s, a) => s + balanceOf(a.id), 0)
        return (
          <StatGrid items={[
            { label: 'Partners', value: partners.length },
            { label: 'Accounts', value: linked.length, color: '#4169E1' },
            { label: 'In bank',  value: inrK(total), color: total >= 0 ? '#8A9A5B' : '#E24B4A' },
          ]} />
        )
      })()}

      {partners.map(p => {
        const accts = accountsOf(p.id)
        const total = accts.reduce((s, a) => s + balanceOf(a.id), 0)
        const initials = String(p.name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('')
        return (
          <RegisterCard key={p.id}
            thumb={<CardThumb icon={<span className="text-[15px] font-bold">{initials}</span>} tint="#8A9A5B" />}
            title={p.name}
            onEdit={() => setEditRow({ id: p.id, name: p.name })}
            subline={accts.length ? `${accts.length} bank account${accts.length > 1 ? 's' : ''}` : 'No bank account'}
            figure={accts.length ? inrK(total) : null}
            figureColor={total >= 0 ? '#8A9A5B' : '#E24B4A'}
            figureLabel={accts.length ? 'in bank' : undefined}>
            {accts.length > 0 && (
              <div>
                {accts.map((a, i) => (
                  <div key={a.id} className={`flex items-center gap-2.5 px-4 py-2.5 ${i ? 'border-t' : ''}`} style={{ borderColor: 'var(--c-border)' }}>
                    <Landmark size={14} className="shrink-0" style={{ color: 'var(--c-faint)' }} />
                    <span className="flex-1 min-w-0 truncate text-[13px]" style={{ color: 'var(--c-sub)' }}>{a.name}</span>
                    <span className="text-[13px] font-semibold tabular-nums"
                      style={{ color: balanceOf(a.id) >= 0 ? '#8A9A5B' : '#E24B4A' }}>{inr(balanceOf(a.id))}</span>
                  </div>
                ))}
              </div>
            )}
          </RegisterCard>
        )
      })}

      {editRow && (
        <FormSheet title="Edit Partner" icon={Handshake} onClose={() => { if (!saving) setEditRow(null) }}>
          <FRow label="Name">
            <input className="finput" value={editRow.name}
              onChange={e => setEditRow(r => ({ ...r, name: e.target.value }))}
              autoFocus />
          </FRow>
          <div className="flex gap-2">
            <button onClick={save} disabled={saving}
              className="flex-1 btn-primary">
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button onClick={() => setEditRow(null)}
              className="btn-secondary">Cancel</button>
          </div>
        </FormSheet>
      )}

      {partners.length === 0 && <EmptyState compact icon={Handshake} title="No partners yet" />}
      {toast && <Toast msg={toast.m} type={toast.type} />}
      <Style />
    </div>
  )
}

// ── Cycles Master — start / view crop cycles ───────────────────────────────────
function CyclesMaster() {
  const { cropCycles, cropMaster, updateCropCycle,
          setCycleOpeningCost, loadOpeningCostBreakup, saveOpeningCostBreakup } = useAppStore()
  const navigate = useNavigate()
  // { cycleId, value, lines, itemised } — pre-app spend edit. `lines` is the
  // category breakup; `itemised` is false when migration 0024 has not been
  // applied, in which case the editor falls back to the single number it
  // always was rather than offering a breakup it cannot save.
  const [editCost, setEditCost] = useState(null)
  const [showHistory, setShowHistory] = useState(false)
  const [toast,  setToast]  = useState(null)
  const [toastType, setToastType] = useState('success')
  const [confirm, setConfirm] = useState(null)

  const showToast = (m, type = 'success') => {
    setToast(m); setToastType(type); setTimeout(() => setToast(null), 3000)
  }

  const farmJoined   = useAuthStore(s => s.activeFarm?.farm_created_at)
  const openCostEditor = async (c) => {
    setEditCost({ cycleId: c.id, value: c.openingCost ?? '', lines: [], itemised: false })
    const lines = await loadOpeningCostBreakup(c.id)
    // null means the table is not there yet — keep the single-number editor.
    if (lines === null) return
    setEditCost(ec => ec?.cycleId === c.id ? { ...ec, lines, itemised: true } : ec)
  }

  const saveOpeningCost = async () => {
    try {
      if (editCost.itemised) await saveOpeningCostBreakup(editCost.cycleId, editCost.lines)
      else await setCycleOpeningCost(editCost.cycleId, editCost.value === '' ? null : parseFloat(editCost.value))
      showToast('Pre-App Spend saved ✓')
      setEditCost(null)
    } catch (e) { showToast('Failed: ' + e.message, 'warn') }
  }

  const handleEndCycle = (c) => {
    const crop = cropMaster.find(cr => cr.id === c.cropId)
    setConfirm({
      title: `End Cycle for ${c.plotLabel}?`,
      message: `Marks the ${crop?.name || 'crop'} cycle harvested. This cannot be undone.`,
      confirmLabel: 'End Cycle',
      onConfirm: async () => {
        setConfirm(null)
        try {
          await updateCropCycle(c.id, { status: 'harvested' })
          showToast('Cycle marked as harvested')
        } catch (e) { showToast('Failed: ' + e.message, 'warn') }
      },
    })
  }

  const activeCycles   = cropCycles.filter(c => c.status === 'active')
  const inactiveCycles = cropCycles.filter(c => c.status !== 'active')

  return (
    <div className="p-4 space-y-3 pb-6">
      {/* One form starts a cycle, and it is Harvest's (7 Dec) — this used to be a
          second, slightly different copy. This list keeps End and pre-app spend. */}
      <AddButton onClick={() => navigate('/harvest?new=1')}>New Cycle</AddButton>

      {cropCycles.length > 0 && (
        <StatGrid items={[
          { label: 'Standing', value: activeCycles.length },
          { label: 'Ready',    value: activeCycles.filter(c => cycleClock(c, cropMaster.find(cr => cr.id === c.cropId)).isReady).length, color: '#BA7517' },
          { label: 'Acres',    value: Math.round(activeCycles.reduce((s, c) => s + (c.acres || 0), 0) * 10) / 10, color: '#4169E1' },
          { label: 'Past',     value: inactiveCycles.length, color: '#888888' },
        ]} />
      )}

      {/* Past cycles are a log, not the page: a History button at the right of
          the Standing heading opens them in a sheet (12th round). */}
      <div className="flex items-center justify-between gap-2">
        <GroupHead count={activeCycles.length}>Standing</GroupHead>
        {inactiveCycles.length > 0 && (
          <button onClick={() => setShowHistory(true)}
            className="flex items-center gap-1.5 h-8 px-3 rounded-full border text-[12px] font-semibold"
            style={{ borderColor: 'var(--c-border-md)', background: 'var(--c-card)', color: 'var(--c-sub)' }}>
            <History size={14} /> History
            <span className="min-w-[20px] h-5 px-1.5 rounded-full text-[11px] flex items-center justify-center tabular-nums"
              style={{ background: 'var(--c-ghost)', color: 'var(--c-muted)' }}>{inactiveCycles.length}</span>
          </button>
        )}
      </div>
      {activeCycles.length === 0 && <EmptyState compact icon={Sprout} title="No crop standing" />}
      {activeCycles.map(c => {
        const crop  = cropMaster.find(cr => cr.id === c.cropId)
        // The cycle's OWN expected date, not the crop's current duration — an
        // Admin edit to the crop must not move a standing crop (21 Oct).
        const clock = cycleClock(c, crop)
        const tint  = crop?.color || '#8A9A5B'
        const preApp = farmJoined && c.sowDate < farmJoined.slice(0, 10)
        return (
          <RegisterCard key={c.id}
            thumb={<CardThumb emoji={crop?.emoji || '🌱'} tint={tint} />}
            title={crop?.name || 'Unknown crop'}
            subline={[c.plotLabel, c.acres ? `${c.acres} ac` : null, c.season].filter(Boolean).join(' · ')}
            chips={<>
              <span className="w-20 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--c-ghost)' }}>
                <span className="block h-full rounded-full" style={{ width: `${clock.pct}%`, background: tint }} />
              </span>
              <span className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--c-muted)' }}>{clock.pct}%</span>
            </>}
            figure={clock.isReady ? 'Ready' : `${clock.daysToWindow}d`}
            figureColor={clock.isReady ? '#BA7517' : clock.isNear ? '#BA7517' : 'var(--c-text)'}
            figureLabel={clock.isReady ? 'to harvest' : 'to window'}
            borderColor={clock.isReady ? '#BA751755' : undefined}
            stats={[
              { label: 'Sown',     value: shortDate(c.sowDate) },
              { label: 'Day',      value: `${clock.daysSown} / ${clock.totalDays}` },
              preApp
                ? { label: 'Pre-app', value: c.openingCost != null ? inrK(c.openingCost) : 'Not set', color: c.openingCost != null ? undefined : '#BA7517' }
                : { label: 'Harvest', value: shortDate(c.harvestDate) },
            ]}
            actions={[
              preApp && { label: 'Pre-App Spend', icon: <Wallet size={13} />, tone: 'warn', onClick: () => openCostEditor(c) },
              { label: 'End Cycle', icon: <Flag size={13} />, tone: 'neutral', onClick: () => handleEndCycle(c) },
            ]}
          />
        )
      })}

      {showHistory && (
        <FormSheet title="Cycle History" icon={History} subtitle={`${inactiveCycles.length} past cycle${inactiveCycles.length === 1 ? '' : 's'}`}
          onClose={() => setShowHistory(false)} dismissOnBackdrop>
          <div className="space-y-2">
      {[...inactiveCycles].sort((a, b) => (b.sowDate || '').localeCompare(a.sowDate || '')).map(c => {
        const crop = cropMaster.find(cr => cr.id === c.cropId)
        return (
          <RegisterCard key={c.id}
            thumb={<CardThumb emoji={crop?.emoji || '🌱'} tint={crop?.color || '#888888'} />}
            title={crop?.name || 'Unknown crop'}
            subline={[c.plotLabel, `${shortDate(c.sowDate)} → ${shortDate(c.actualHarvestDate || c.harvestDate)}`].filter(Boolean).join(' · ')}
            chips={<CardChip color={c.status === 'harvested' ? '#8A9A5B' : '#888888'}>{c.status}</CardChip>}
          />
        )
      })}
          </div>
        </FormSheet>
      )}
      {editCost && (() => {
        const ec    = cropCycles.find(c => c.id === editCost.cycleId)
        const eCrop = ec && cropMaster.find(cr => cr.id === ec.cropId)
        return (
          <FormSheet title="Spent before the app" icon={ScrollText} iconColor="#BA7517"
            subtitle={ec ? `${ec.plotLabel} — ${eCrop?.name || 'Unknown'}` : undefined}
            onClose={() => setEditCost(null)}>
            {editCost.itemised ? (
              <div className="rounded-xl p-2.5" style={{ background: 'var(--c-ghost)' }}>
                <OpeningCostBreakup value={editCost.lines}
                  onChange={lines => setEditCost(ec => ({ ...ec, lines }))} />
              </div>
            ) : (
              <FRow label="Amount (₹)">
                <input type="number" min="0" inputMode="decimal" autoFocus
                  className="finput"
                  placeholder="Spent before app ₹"
                  value={editCost.value}
                  onChange={e => setEditCost(ec => ({ ...ec, value: e.target.value }))} />
              </FRow>
            )}
            <div className="flex gap-2">
              <button onClick={saveOpeningCost}
                className="flex-1 btn-primary">Save</button>
              <button onClick={() => setEditCost(null)}
                className="btn-secondary">Cancel</button>
            </div>
          </FormSheet>
        )
      })()}

      {confirm && <ConfirmDialog {...confirm} onCancel={() => setConfirm(null)} />}
      {toast && <Toast msg={toast} type={toastType} />}
      <Style />
    </div>
  )
}

import React, { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  CheckCircle2, AlertTriangle, Pencil, Factory, Scale, Truck, Lock, HandCoins, Receipt,
  Sprout, CircleCheck, Timer, Wheat, Leaf,
} from 'lucide-react'
import { useAppStore } from '../store'
import { supabase } from '../lib/supabase'
import { useAuthStore, isManager, getActiveFarmRole } from '../store/auth'
import FilePicker from '../components/FilePicker'
import Attachment from '../components/Attachment'
import OpeningCostBreakup from '../components/OpeningCostBreakup'
import FilterSheet, { AppliedChips } from '../components/FilterSheet'
import FormSheet from '../components/FormSheet'
import PageHeader from '../components/PageHeader'
import AddButton from '../components/AddButton'
import SelectField from '../components/SelectField'
import StatGrid from '../components/StatGrid'
import QuickFilters from '../components/QuickFilters'
import { CardThumb, CardChip } from '../components/RegisterCard'
import { cycleClock, earlyHarvestNote, localIsoDate } from '../lib/harvestWindow'
import { applyQuick } from '../lib/quickFilters'
import {
  STAGE, HARVEST_QUICK, harvestRows, harvestTotals, estYield, caneTotals,
  supplyStatus, windowOpensOn, shortInr, shortDate,
} from '../lib/harvestCards'

// Chip icons for the stage row — one look per stage, the same colours as STAGE.
const STAGE_ICONS = { ready: Wheat, soon: Timer, growing: Sprout, selling: HandCoins, sold: CircleCheck }
const QUICK_DEFS  = HARVEST_QUICK.map(d => ({ ...d, Icon: STAGE_ICONS[d.key] }))

function computeSeason(sowDateStr) {
  const d     = new Date(sowDateStr)
  const month = d.getMonth() + 1
  const year  = d.getFullYear()
  if (month >= 10) return `rabi_${year}`
  if (month >= 4)  return `kharif_${year}`
  return `rabi_${year - 1}`
}

const uploadFile = async (file, folder, entityId) => {
  const ext  = file.name.split('.').pop().toLowerCase()
  const path = `${folder}/${entityId}/${Date.now()}.${ext}`
  const { error } = await supabase.storage.from('farm-photos').upload(path, file)
  if (error) throw error
  return path
}

const attachmentUrl = (path) =>
  path ? supabase.storage.from('farm-photos').getPublicUrl(path).data.publicUrl : null

// ── Card pieces ────────────────────────────────────────────────────────────────
// Every Harvest card is one shape — RegisterCard's look (thumb · title · subline
// · chips | figure), with a body that changes by stage: a clock for a standing
// crop, parchis for cane at the mill, the sale for a harvested one. Cane and
// non-cane share the clock: "how far along" is about the crop, not the sale.

const HEX6 = /^#[0-9a-f]{6}$/i
const cropTint = (crop) => (HEX6.test(crop?.color || '') ? crop.color : undefined)
const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`

const TONES = {
  primary: { background: '#8A9A5B18', borderColor: '#8A9A5B40', color: '#8A9A5B' },
  solid:   { background: '#8A9A5B',   borderColor: '#8A9A5B',   color: '#ffffff' },
  warn:    { background: '#BA751718', borderColor: '#BA751740', color: '#BA7517' },
  danger:  { background: '#E24B4A12', borderColor: '#E24B4A35', color: '#E24B4A' },
}

function Act({ icon: Icon, label, onClick, tone = 'primary' }) {
  return (
    <button onClick={onClick}
      className="flex-1 h-10 text-xs font-semibold rounded-xl border flex items-center justify-center gap-1.5"
      style={TONES[tone]}>
      {Icon && <Icon size={14} strokeWidth={2.3} />}{label}
    </button>
  )
}

function HarvestCard({ crop, title, onEdit, subline, chips, figure, figureColor, figureLabel, accent, children }) {
  return (
    <div className="rounded-2xl border overflow-hidden"
      style={{ background: 'var(--c-nav)', borderColor: accent ? `${accent}59` : 'var(--c-border)' }}>
      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <CardThumb emoji={crop?.emoji || '🌾'} tint={cropTint(crop)} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <p className="text-sm font-semibold truncate text-[var(--c-text)]">{title}</p>
                {onEdit && (
                  <button onClick={onEdit} aria-label="Mill details" className="p-1 -m-1 shrink-0 text-[var(--c-muted)]">
                    <Pencil size={12} />
                  </button>
                )}
              </div>
              {subline && <p className="text-[12px] mt-0.5 truncate text-[var(--c-muted)]">{subline}</p>}
              {chips && <div className="flex items-center gap-1 flex-wrap mt-1">{chips}</div>}
            </div>
          </div>
          {figure != null && (
            <div className="text-right shrink-0">
              <p className="text-2xl font-bold leading-none tabular-nums" style={{ color: figureColor || 'var(--c-text)' }}>{figure}</p>
              {figureLabel && <p className="text-[11px] mt-1 text-[var(--c-faint)]">{figureLabel}</p>}
            </div>
          )}
        </div>
        {children}
      </div>
    </div>
  )
}

// Sown → harvest window, coloured by stage.
function ClockBar({ cycle, clock, stage }) {
  const color = STAGE[stage].color
  return (
    <div>
      <div className="h-1.5 rounded-full overflow-hidden bg-[var(--c-ghost)]">
        <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(clock.pct, 3)}%`, background: color }} />
      </div>
      <div className="flex justify-between text-[11px] mt-1 text-[var(--c-faint)] tabular-nums">
        <span>Sown {shortDate(cycle.sowDate)}</span>
        <span>Day {clock.daysSown} · {clock.pct}%</span>
      </div>
    </div>
  )
}

// A breakdown INSIDE a card — fused cells, the house style (RegisterCard's stats).
function Strip({ cells }) {
  const list = cells.filter(Boolean)
  if (!list.length) return null
  return (
    <div className="grid gap-px rounded-xl overflow-hidden border"
      style={{ gridTemplateColumns: `repeat(${list.length}, minmax(0, 1fr))`, background: 'var(--c-border)', borderColor: 'var(--c-border)' }}>
      {list.map(s => (
        <div key={s.label} className="px-1.5 py-1.5 text-center min-w-0" style={{ background: 'var(--c-nav)' }}>
          <p className="text-[10px] font-semibold uppercase tracking-wide truncate text-[var(--c-faint)]">{s.label}</p>
          <p className="text-[13px] font-bold tabular-nums truncate" style={{ color: s.color || 'var(--c-text)' }}>{s.value}</p>
        </div>
      ))}
    </div>
  )
}

function SectionHead({ icon: Icon, label, count, color }) {
  return (
    <div className="flex items-center gap-2 pt-2">
      <span className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: `${color}1F`, color }}>
        <Icon size={13} strokeWidth={2.4} />
      </span>
      <p className="text-[12px] font-bold uppercase tracking-wide text-[var(--c-sub)]">{label}</p>
      <span className="text-[11px] font-semibold px-1.5 rounded-full bg-[var(--c-ghost)] text-[var(--c-muted)] tabular-nums">{count}</span>
    </div>
  )
}

export default function Harvest() {
  const {
    cropCycles, cropMaster, plots,
    updateCropCycle, addCropCycle, saveOpeningCostBreakup,
    harvestSessions, sales, buyers, partners,
    addCaneSupply, markCanePayment, updateCaneMillInfo, closeCaneHarvest,
    addHarvestSession, addCropSale, markCropSalePayment,
    cropResiduals, recordResidualSale,
  } = useAppStore()

  const canMarkPayment = isManager(getActiveFarmRole())

  // ── Shared state ─────────────────────────────────────────────────────────────
  const [filters,         setFilters]         = useState({ plot: 'all', crop: 'all' })
  const [quick,           setQuick]           = useState('all')
  const [modal,           setModal]           = useState(null)
  const [selected,        setSelected]        = useState(null)
  const [form,            setForm]            = useState({})
  const [toast,           setToast]           = useState(null)
  const [saving,          setSaving]          = useState(false)
  const [weighingSlip,    setWeighingSlip]    = useState(null)
  const [recordError,     setRecordError]     = useState('')

  // ── Cane-specific modals ──────────────────────────────────────────────────────
  const [supplyModal,  setSupplyModal]  = useState(null)
  const [payModal,     setPayModal]     = useState(null)
  const [millModal,    setMillModal]    = useState(null)
  const [millForm,     setMillForm]     = useState({})
  const [parchiFile,   setParchiFile]   = useState(null)
  const [payFile,      setPayFile]      = useState(null)
  const [closeModal,   setCloseModal]   = useState(null)
  const [closeInput,   setCloseInput]   = useState('')
  const [closeError,   setCloseError]   = useState(null)

  // ── Non-cane open-sale modals ─────────────────────────────────────────────────
  const [saleModal,    setSaleModal]    = useState(null)   // { cycle, session }
  const [cropPayModal, setCropPayModal] = useState(null)   // { cycle, session, sale, date, ded, dedNote }
  const [cropPayFile,  setCropPayFile]  = useState(null)
  const [residualModal,setResidualModal]= useState(null)   // residual object

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }))
  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(null), 3500) }

  // The phone's back gesture: every modal below is a FormSheet, which traps
  // back itself (its onClose carries the same never-while-saving guard as the
  // backdrop). A page-level trap here as well would park a second history
  // entry, and one swipe would then pop only one of the two.

  // ── Derived data ──────────────────────────────────────────────────────────────
  const isCane = (cycle) => {
    const name = (cropMaster.find(c => c.id === cycle.cropId)?.name || '').toLowerCase()
    return name.includes('sugarcane') || name.includes('ganna') || name.includes('cane')
  }

  const getSession     = (cycleId)   => harvestSessions.find(s => s.cycleId === cycleId)
  const getSale        = (sessionId) => sessionId ? sales.find(s => s.sessionId === sessionId) : null
  const getCycleResids = (cycleId)   => cropResiduals.filter(r => r.cropCycleId === cycleId)

  const active          = cropCycles.filter(c => c.status === 'active')
  const harvestedNonCane = cropCycles.filter(c => c.status === 'harvested' && !isCane(c))

  // Open = harvested but crop sale not yet paid
  const openSales = harvestedNonCane.filter(c => {
    const sess = getSession(c.id)
    const sale = getSale(sess?.id)
    return !sale || sale.paymentStatus !== 'paid'
  })

  // Past = crop sale paid
  const pastHarvests = harvestedNonCane.filter(c => {
    const sess = getSession(c.id)
    const sale = getSale(sess?.id)
    return sale?.paymentStatus === 'paid'
  }).slice(0, 20)

  // ── Filters: the funnel narrows by plot · crop; the stage is a chip row ───────
  // Same combined sheet as Media's (components/FilterSheet). The stage used to
  // be a third group in the sheet; it is one tap now (QuickFilters), with counts.
  const filterGroups = () => {
    const cycles   = [...active, ...openSales, ...pastHarvests]
    const plotOpts = [...new Map(cycles.map(c => [c.plotId, c.plotLabel || '—'])).entries()]
      .sort((a, b) => String(a[1]).localeCompare(String(b[1])))
    const cropOpts = [...new Map(cycles.map(c => [c.cropId, cropMaster.find(m => m.id === c.cropId)?.name || 'Crop'])).entries()]
      .sort((a, b) => String(a[1]).localeCompare(String(b[1])))
    return [
      { key: 'plot',   label: 'Plot',   options: [['all', 'All plots'], ...plotOpts] },
      { key: 'crop',   label: 'Crop',   options: [['all', 'All crops'], ...cropOpts] },
    ]
  }

  const matchCycle = (c, f) =>
    (f.plot === 'all' || c.plotId === f.plot) &&
    (f.crop === 'all' || c.cropId === f.crop)

  const cropOf  = (c) => cropMaster.find(m => m.id === c.cropId)
  const rowsFor = (f) => harvestRows({
    active:  active.filter(c => matchCycle(c, f)),
    selling: openSales.filter(c => matchCycle(c, f)),
    sold:    pastHarvests.filter(c => matchCycle(c, f)),
    cropOf,
  })

  const applyLabel  = (draft) => {
    const n = rowsFor(draft).length
    return n === 0 ? 'No cycles match' : `Show ${n} ${n === 1 ? 'cycle' : 'cycles'}`
  }

  // Cane helpers
  const cycleSupplies     = (cycleId)   => [...harvestSessions].filter(s => s.cycleId === cycleId).sort((a, b) => a.date.localeCompare(b.date))
  const sessionSale       = (sessionId) => sales.find(s => s.sessionId === sessionId)
  const partnerName = (id) => partners.find(p => p.id === id)?.name || null
  const buyerName   = (id) => buyers.find(b => b.id === id)?.name   || null

  // ── Non-cane harvest record ───────────────────────────────────────────────────
  const openRecord = (cycle) => {
    setSelected(cycle)
    setForm({ date: localIsoDate(), qtyQtl: '', quality: 'A', storageLocation: 'own_godown', moisturePct: '', notes: '' })
    setWeighingSlip(null)
    setRecordError('')
    setModal('record')
  }

  const confirmRecord = async () => {
    if (!form.qtyQtl || !selected || saving) return
    if (form.date > localIsoDate()) { setRecordError('Harvest date cannot be in the future.'); return }
    if (!weighingSlip)     { setRecordError('Please attach the weighing slip — it is required.'); return }
    setRecordError('')
    setSaving(true)
    try {
      const weighingSlipPath = await uploadFile(weighingSlip, 'weighing', selected.id)
      const crop   = cropMaster.find(c => c.id === selected.cropId)
      const qtyQtl = parseFloat(parseFloat(form.qtyQtl).toFixed(1))

      await addHarvestSession(selected.id, {
        date:            form.date,
        qtyQtl,
        quality:         form.quality,
        notes:           form.notes || null,
        weighingSlipPath,
        storageLocation: form.storageLocation || null,
        moisturePct:     form.moisturePct ? parseFloat(form.moisturePct) : null,
      })

      if (crop?.ratoonCropId) {
        const ratoonCrop = cropMaster.find(c => c.id === crop.ratoonCropId)
        const ratoonDate = new Date(form.date)
        ratoonDate.setDate(ratoonDate.getDate() + (ratoonCrop?.duration_days || 300))
        await addCropCycle({
          plotId: selected.plotId, cropId: crop.ratoonCropId,
          sowDate: form.date, harvestDate: ratoonDate.toISOString().slice(0, 10),
          season: computeSeason(form.date), parentCycleId: selected.id,
        })
      }

      await updateCropCycle(selected.id, { status: 'harvested', actualHarvestDate: form.date })

      const residualCount = (crop?.residuals || []).length
      showToast(`Harvest recorded — ${qtyQtl} qtl${residualCount > 0 ? ` · ${residualCount} residual${residualCount !== 1 ? 's' : ''} created` : ''}${crop?.ratoonCropId ? ' · Ratoon started' : ''}`)
      setModal(null)
    } finally { setSaving(false) }
  }

  // ── New cycle ─────────────────────────────────────────────────────────────────
  // The farm's signup date is the cutoff: sown earlier than that means the crop
  // predates the app, so the form offers "spent before the app ₹" → opening_cost.
  const farmJoined   = useAuthStore(s => s.activeFarm?.farm_created_at)
  const preAppSowing = !!(form?.sowDate && farmJoined && form.sowDate < farmJoined.slice(0, 10))

  const openNewCycle = () => {
    setForm({ plotId: '', cropId: '', sowDate: localIsoDate() })
    setModal('newCycle')
  }

  // ?new=1 opens the form on arrival — the door Masters → Cycles walks through
  // now that this is the only New Cycle form. Cleared at once, so a reload does
  // not reopen a form the user closed (the ?log=expense convention).
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    if (params.get('new') !== '1') return
    openNewCycle()
    const next = new URLSearchParams(params); next.delete('new')
    setParams(next, { replace: true })
  }, [params])
  const confirmNewCycle = async () => {
    if (!form.plotId || !form.cropId || !form.sowDate || saving) return
    const plot = plots.find(p => p.id === form.plotId)
    const crop = cropMaster.find(c => c.id === form.cropId)
    if (!plot || !crop) return
    setSaving(true)
    try {
      const harvestDate = new Date(form.sowDate)
      harvestDate.setDate(harvestDate.getDate() + crop.duration_days)
      const breakup = preAppSowing ? (form.openingBreakup || []) : []
      const openingTotal = breakup.reduce((s, l) => s + (parseFloat(l.amount) || 0), 0)
      // The cycle has to exist before its breakup can point at it, so the total
      // goes on the cycle first and the lines follow. If the lines fail — most
      // likely migration 0024 not applied yet — the total still stands and the
      // crop's margin is right; only the detail is missing.
      const created = await addCropCycle({
        plotId: plot.id, cropId: form.cropId,
        sowDate: form.sowDate, harvestDate: harvestDate.toISOString().slice(0, 10),
        season: computeSeason(form.sowDate),
        openingCost: openingTotal > 0 ? openingTotal : null,
      })
      if (created?.id && breakup.length) {
        try { await saveOpeningCostBreakup(created.id, breakup) }
        catch { showToast('Cycle saved — the cost breakup could not be stored') }
      }
      showToast('Crop cycle started!')
      setModal(null)
    } finally { setSaving(false) }
  }

  // ── Record sale (non-cane) ────────────────────────────────────────────────────
  const openSaleModal = (cycle, session) => {
    setSaleModal({ cycle, session })
    setForm({
      date:             localIsoDate(),
      buyer:            '',
      buyerId:          '',
      localMarketMode:  false,
      rate:             '',
      qtyQtl:           String(session.qtyQtl.toFixed(2)),
      commissionPerQtl: '',
      freightCharges:   '',
    })
  }

  const confirmSale = async () => {
    if (!saleModal || !form.buyer || !form.rate || saving) return
    setSaving(true)
    try {
      await addCropSale(saleModal.session.id, {
        cycleId:          saleModal.cycle.id,
        date:             form.date,
        buyerName:        form.buyer,
        buyerId:          form.buyerId || null,
        qtyQtl:           parseFloat(form.qtyQtl) || saleModal.session.qtyQtl,
        ratePerQtl:       parseFloat(form.rate),
        commissionPerQtl: form.commissionPerQtl ? parseFloat(form.commissionPerQtl) : null,
        freightCharges:   parseFloat(form.freightCharges) || 0,
      })
      showToast('Sale recorded — awaiting payment')
      setSaleModal(null)
    } catch (err) {
      showToast(err.message || 'Failed to record sale')
    } finally { setSaving(false) }
  }

  // ── Mark payment (non-cane) ───────────────────────────────────────────────────
  const openCropPayModal = (cycle, session, sale) => {
    setCropPayFile(null)
    // Local grain deals settle in cash unless said otherwise; the mode decides
    // which account the money lands in.
    setCropPayModal({ cycle, session, sale, date: localIsoDate(), ded: '', dedNote: '', mode: 'cash' })
  }

  const confirmCropPayment = async () => {
    if (!cropPayModal?.sale || !cropPayFile || saving) return
    setSaving(true)
    try {
      const attachmentPath = await uploadFile(cropPayFile, 'payment', cropPayModal.sale.id)
      await markCropSalePayment(cropPayModal.sale.id, {
        paymentDate:           cropPayModal.date,
        deductions:            parseFloat(cropPayModal.ded) || 0,
        deductionsNote:        cropPayModal.dedNote || null,
        paymentAttachmentPath: attachmentPath,
        paymentMode:           cropPayModal.mode || 'cash',
      })
      showToast('Payment confirmed — harvest complete ✓')
      setCropPayModal(null)
    } catch (err) {
      showToast(err.message || 'Failed to confirm payment')
    } finally { setSaving(false) }
  }

  // ── Residual sale ─────────────────────────────────────────────────────────────
  const openResidualModal = (residual) => {
    setResidualModal(residual)
    setForm({
      date:          localIsoDate(),
      buyerName:     '',
      actualRate:    residual.expectedRate ? String(residual.expectedRate) : '',
      paymentStatus: 'pending',
    })
  }

  const confirmResidualSale = async () => {
    if (!residualModal || !form.actualRate || saving) return
    setSaving(true)
    try {
      await recordResidualSale(residualModal.id, {
        actualRate:    parseFloat(form.actualRate),
        buyerName:     form.buyerName || null,
        saleDate:      form.date,
        paymentStatus: form.paymentStatus,
        notes:         null,
      })
      showToast('Residual sale recorded')
      setResidualModal(null)
    } finally { setSaving(false) }
  }

  // ── Cane supply handlers (unchanged) ─────────────────────────────────────────
  const openSupplyModal = (cycle) => {
    const crop = cropMaster.find(c => c.id === cycle.cropId)
    setSupplyModal(cycle)
    setParchiFile(null)
    setForm({ date: localIsoDate(), parchiNumber: '', qtyQtl: '', sap: String(crop?.pricePerQtl || ''), notes: '', partnerId: '', buyerId: '' })
  }

  const confirmAddSupply = async () => {
    if (!form.qtyQtl || !form.partnerId || !form.buyerId || !supplyModal || saving) return
    setSaving(true)
    try {
      let parchiAttachmentPath = null
      if (parchiFile) parchiAttachmentPath = await uploadFile(parchiFile, 'parchi', supplyModal.id)
      await addCaneSupply(supplyModal.id, {
        date: form.date, qtyQtl: parseFloat(form.qtyQtl),
        parchiNumber: form.parchiNumber || null, notes: form.notes || null,
        sap: parseFloat(form.sap) || 0,
        partnerId: form.partnerId, buyerId: form.buyerId, parchiAttachmentPath,
      })
      showToast(`Supply logged — ${form.qtyQtl} qtl`)
      setSupplyModal(null)
    } catch (err) {
      showToast(err.message || 'Failed to log supply')
    } finally { setSaving(false) }
  }

  const openPayModal = (supply, sale) => {
    setPayFile(null)
    // A mill settles a parchi into the bank; cash would be the exception.
    setPayModal({ supply, sale, ded: '', dedNote: '', date: localIsoDate(), mode: 'bank' })
  }

  const confirmPayment = async () => {
    if (!payModal?.sale || saving) return
    setSaving(true)
    try {
      let paymentAttachmentPath = null
      if (payFile) paymentAttachmentPath = await uploadFile(payFile, 'payment', payModal.sale.id)
      await markCanePayment(payModal.sale.id, { paymentDate: payModal.date, deductions: parseFloat(payModal.ded) || 0, deductionsNote: payModal.dedNote || null, paymentAttachmentPath, paymentMode: payModal.mode || 'bank' })
      showToast('Payment recorded')
      setPayModal(null)
    } finally { setSaving(false) }
  }

  const openMillModal    = (cycle) => { setMillModal(cycle); setMillForm({ millName: cycle.millName || '', growerCode: cycle.growerCode || '' }) }
  const confirmMillInfo  = async () => {
    if (!millModal || saving) return
    setSaving(true)
    try { await updateCaneMillInfo(millModal.id, { millName: millForm.millName, growerCode: millForm.growerCode }); showToast('Mill info saved'); setMillModal(null) }
    finally { setSaving(false) }
  }

  const openCloseModal = (cycle) => { setCloseModal(cycle); setCloseInput(''); setCloseError(null) }
  const confirmClose   = async () => {
    if (!closeModal || saving) return
    const nos = closeInput.split(',').map(n => n.trim()).filter(Boolean)
    if (!nos.length) { setCloseError('Enter at least one parchi number'); return }
    setSaving(true); setCloseError(null)
    try {
      const result = await closeCaneHarvest(closeModal.id, nos)
      if (!result.ok) {
        const parts = []
        if (result.missing?.length) parts.push(`Logged but not entered: ${result.missing.join(', ')}`)
        if (result.extra?.length)   parts.push(`Entered but not logged: ${result.extra.join(', ')}`)
        setCloseError(parts.join(' | '))
      } else { showToast('Harvest closed — plot is now empty'); setCloseModal(null) }
    } finally { setSaving(false) }
  }

  const selectedPlotForNew = plots.find(p => p.id === form.plotId)
  const newPlotHasActive   = form.plotId ? cropCycles.some(c => c.plotId === form.plotId && c.status === 'active') : false

  // ── Rows, totals, the shown slice ─────────────────────────────────────────────
  const rows      = rowsFor(filters)
  // A chip whose stage has emptied hides itself — fall back to All, or the
  // page would show nothing with no chip left to tap.
  const quickKey  = QUICK_DEFS.some(d => d.key === quick && rows.some(d.test)) ? quick : 'all'
  const shownRows = applyQuick(rows, QUICK_DEFS, quickKey)
  const totals    = harvestTotals(rows, {
    saleOfCycle:   c => getSale(getSession(c.id)?.id),
    caneArrearsOf: c => (isCane(c) ? caneTotals(cycleSupplies(c.id), sessionSale).arrears : 0),
  })
  const standingRows = shownRows.filter(r => r.clock)
  const sellingRows  = shownRows.filter(r => r.stage === 'selling')
  const soldRows     = shownRows.filter(r => r.stage === 'sold')
  const anyCycles    = active.length + openSales.length + pastHarvests.length > 0

  // ── Render helpers ────────────────────────────────────────────────────────────
  const where      = (c) => `${c.plotLabel || '—'} · ${c.acres} ac`
  const ratoonChip = (c) => (c.parentCycleId ? <CardChip color="#4169E1">Ratoon</CardChip> : null)
  const STORE      = { own_godown: 'Godown', mandi: 'Mandi', buyer_store: 'Buyer' }

  const renderResiduals = (list) => {
    if (!list.length) return null
    const unsold = list.filter(r => r.status === 'open').length
    return (
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--c-faint)]">
          Residuals{unsold > 0 && <span className="text-[#BA7517]"> · {unsold} unsold</span>}
        </p>
        {list.map(r => (
          <div key={r.id} className="flex items-center gap-2.5 py-2 px-3 rounded-xl bg-[var(--c-ghost)]">
            <Leaf size={14} className="shrink-0 text-[#8A9A5B]" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold truncate text-[var(--c-text)]">{r.productName}</p>
              <p className="text-[11px] tabular-nums text-[var(--c-faint)]">
                {r.quantity.toFixed(1)} {r.unit}{r.expectedRate > 0 && ` · est. ₹${r.expectedRate}/${r.unit}`}
              </p>
            </div>
            {r.status === 'open' ? (
              <button onClick={() => openResidualModal(r)}
                className="h-8 px-3 rounded-lg text-[12px] font-semibold border" style={TONES.primary}>Sell</button>
            ) : (
              <div className="text-right">
                <p className="text-[12px] font-bold tabular-nums text-[#8A9A5B]">{inr(r.actualRevenue)}</p>
                <p className="text-[11px]" style={{ color: r.paymentStatus === 'paid' ? '#8A9A5B' : '#BA7517' }}>
                  {r.paymentStatus === 'paid' ? 'Paid' : 'Pending'}
                </p>
              </div>
            )}
          </div>
        ))}
      </div>
    )
  }

  // A standing crop — cane or not, the same head and clock.
  const renderStanding = ({ cycle, crop, clock, stage }) => {
    const est   = estYield(crop, cycle.acres)
    const opens = windowOpensOn(cycle.sowDate, clock)
    const tone  = stage === 'growing' ? undefined : STAGE[stage].color
    const estCells = [
      opens && { label: clock.isReady ? 'Opened' : 'Opens', value: shortDate(opens) },
      est   && { label: 'Est. yield', value: `${est.qtl} qtl` },
      est?.value && { label: 'Est. value', value: shortInr(est.value), color: '#8A9A5B' },
    ]
    const head = {
      crop,
      title:       crop?.name || 'Crop',
      subline:     where(cycle),
      figure:      clock.isReady ? 'Now' : clock.daysToWindow,
      figureColor: tone,
      figureLabel: clock.isReady ? 'harvest' : 'days to go',
      accent:      tone,
    }

    if (isCane(cycle)) {
      const supplies = cycleSupplies(cycle.id)
      const t        = caneTotals(supplies, sessionSale)
      const variety  = { early: 'Early', common: 'Common', late: 'Late' }[crop?.varietyCategory]
      return (
        <HarvestCard key={cycle.id} {...head} onEdit={() => openMillModal(cycle)}
          chips={<>
            {ratoonChip(cycle)}
            {crop?.pricePerQtl > 0 && <CardChip color="#8A9A5B">SAP ₹{crop.pricePerQtl}</CardChip>}
            {variety && <CardChip color="#888888">{variety}</CardChip>}
          </>}>
          <ClockBar cycle={cycle} clock={clock} stage={stage} />
          <button onClick={() => openMillModal(cycle)}
            className="w-full flex items-center gap-2 text-left text-[12px] text-[var(--c-muted)]">
            <Factory size={13} className="shrink-0 text-[var(--c-faint)]" />
            {cycle.millName
              ? <span className="truncate">{cycle.millName}{cycle.growerCode ? ` · ${cycle.growerCode}` : ''}</span>
              : <span className="font-semibold text-[#8A9A5B]">Add mill &amp; grower code</span>}
          </button>
          {supplies.length > 0 ? (
            <>
              <Strip cells={[
                { label: 'Supplied', value: `${t.qtl.toFixed(1)} qtl` },
                { label: 'Gross',    value: shortInr(t.gross) },
                { label: 'Received', value: shortInr(t.received), color: '#8A9A5B' },
                t.arrears > 0 && { label: 'Due', value: shortInr(t.arrears), color: '#E24B4A' },
              ]} />
              <div className="rounded-xl border border-[var(--c-border)] overflow-hidden divide-y divide-[var(--c-border)]">
                {supplies.map(supply => {
                  const sale  = sessionSale(supply.id)
                  const st    = supplyStatus(sale)
                  const pName = partnerName(supply.partnerId)
                  return (
                    <button key={supply.id} onClick={() => openPayModal(supply, sale)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-left active:bg-[var(--c-ghost)]">
                      <Receipt size={14} className="shrink-0 text-[var(--c-faint)]" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold truncate text-[var(--c-text)]">
                          {supply.parchiNumber ? `Parchi ${supply.parchiNumber}` : 'No parchi no.'}
                        </p>
                        <p className="text-[11px] truncate text-[var(--c-faint)]">
                          {shortDate(supply.date)}{pName ? ` · ${pName}` : ''}
                        </p>
                      </div>
                      <p className="text-xs font-semibold tabular-nums text-[var(--c-text)]">{supply.qtyQtl.toFixed(1)} qtl</p>
                      <span className="text-[11px] font-bold py-0.5 rounded-full w-[62px] text-center shrink-0"
                        style={{ background: `${st.color}18`, color: st.color }}>{st.text}</span>
                    </button>
                  )
                })}
              </div>
            </>
          ) : <Strip cells={estCells} />}
          <div className="flex gap-2">
            <Act icon={Truck} label="Log supply" tone="solid" onClick={() => openSupplyModal(cycle)} />
            {supplies.length > 0 && <Act icon={Lock} label="Close harvest" tone="warn" onClick={() => openCloseModal(cycle)} />}
          </div>
        </HarvestCard>
      )
    }

    // Never locked: a crop can ripen before its window. Outlined until the
    // window opens, and the form says how early it is.
    return (
      <HarvestCard key={cycle.id} {...head}
        chips={ratoonChip(cycle)}>
        <ClockBar cycle={cycle} clock={clock} stage={stage} />
        <Strip cells={estCells} />
        <div className="flex gap-2">
          <Act icon={Scale} label="Record harvest" tone={clock.isReady ? 'solid' : 'primary'} onClick={() => openRecord(cycle)} />
        </div>
      </HarvestCard>
    )
  }

  // Harvested, sale not yet paid.
  const renderSelling = ({ cycle, crop }) => {
    const session = getSession(cycle.id)
    const sale    = getSale(session?.id)
    const tone    = sale ? '#E24B4A' : '#BA7517'
    const acres   = Number(cycle.acres) || 0
    return (
      <HarvestCard key={cycle.id} crop={crop} title={crop?.name || 'Crop'} accent={tone}
        subline={`${where(cycle)}${session?.date ? ` · cut ${shortDate(session.date)}` : ''}`}
        chips={<><CardChip color={tone}>{sale ? 'Unpaid' : 'Not sold'}</CardChip>{ratoonChip(cycle)}</>}
        figure={session ? session.qtyQtl.toFixed(1) : null} figureLabel="qtl">
        {session ? (
          <Strip cells={[
            session.quality && { label: 'Grade', value: session.quality },
            acres > 0 && { label: 'Per acre', value: `${(session.qtyQtl / acres).toFixed(1)} q` },
            session.moisturePct != null && { label: 'Moisture', value: `${session.moisturePct}%`, color: session.moisturePct > 14 ? '#BA7517' : undefined },
            session.storageLocation && { label: 'Stored', value: STORE[session.storageLocation] || session.storageLocation },
          ]} />
        ) : <p className="text-xs italic text-[var(--c-faint)]">No harvest record found.</p>}
        {session?.parchiAttachmentPath && (
          <Attachment variant="chip" value={session.parchiAttachmentPath} name="Weighing slip" />
        )}
        {sale && (
          <div className="flex items-center gap-3 rounded-xl px-3 py-2.5 bg-[var(--c-ghost)]">
            <HandCoins size={15} className="shrink-0 text-[var(--c-faint)]" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold truncate text-[var(--c-text)]">{sale.buyerName || 'Buyer'}</p>
              <p className="text-[11px] text-[var(--c-faint)]">₹{sale.ratePerQtl}/qtl · {shortDate(sale.date)}</p>
            </div>
            <p className="text-sm font-bold tabular-nums text-[var(--c-text)]">{inr(sale.grossAmount)}</p>
          </div>
        )}
        {session && (
          <div className="flex gap-2">
            {sale
              ? <Act icon={Receipt} label="Mark paid" tone="solid" onClick={() => openCropPayModal(cycle, session, sale)} />
              : <Act icon={HandCoins} label="Record sale" tone="solid" onClick={() => openSaleModal(cycle, session)} />}
          </div>
        )}
        {renderResiduals(getCycleResids(cycle.id))}
      </HarvestCard>
    )
  }

  // Sale paid — the record, kept short.
  const renderSold = ({ cycle, crop }) => {
    const session = getSession(cycle.id)
    const sale    = getSale(session?.id)
    return (
      <HarvestCard key={cycle.id} crop={crop} title={crop?.name || 'Crop'}
        subline={`${where(cycle)} · ${shortDate(session?.date || cycle.actualHarvestDate)}`}
        chips={<><CardChip color="#8A9A5B">Paid</CardChip>{ratoonChip(cycle)}</>}
        figure={shortInr(sale?.netAmount)} figureColor="#8A9A5B" figureLabel="received">
        <Strip cells={[
          session && { label: 'Qty', value: `${session.qtyQtl.toFixed(1)} qtl` },
          session?.quality && { label: 'Grade', value: session.quality },
          sale?.ratePerQtl && { label: 'Rate', value: `₹${sale.ratePerQtl}` },
          sale?.deductions > 0 && { label: 'Deducted', value: shortInr(sale.deductions), color: '#E24B4A' },
        ]} />
        {(sale?.buyerName || sale?.paymentAttachmentPath) && (
          <div className="flex items-center justify-between gap-2">
            {sale?.buyerName && (
              <p className="text-[12px] truncate text-[var(--c-muted)]">
                {sale.buyerName}{sale.paymentDate ? ` · paid ${shortDate(sale.paymentDate)}` : ''}
              </p>
            )}
            {sale?.paymentAttachmentPath && <Attachment variant="chip" value={sale.paymentAttachmentPath} name="Receipt" />}
          </div>
        )}
        {renderResiduals(getCycleResids(cycle.id))}
      </HarvestCard>
    )
  }

  return (
    <div className="h-full flex flex-col bg-[var(--c-bg)]">

      <PageHeader title="Harvest"
        actions={<FilterSheet value={filters} onChange={setFilters}
          groups={filterGroups} applyLabel={applyLabel} />} />

      <AppliedChips value={filters} groups={filterGroups} onChange={setFilters}
        className="shrink-0 px-4 pt-2" />

      <div className="flex-1 overflow-y-auto px-4 pt-3 pb-6 space-y-3">
        <AddButton onClick={openNewCycle}>New crop cycle</AddButton>

        {anyCycles ? (
          <>
            <StatGrid items={[
              { label: 'Standing', value: totals.standing, sub: `${totals.acres} ac`, color: '#4169E1' },
              { label: 'Ready', value: totals.ready, sub: totals.soon ? `${totals.soon} soon` : undefined, color: '#8A9A5B' },
              { label: 'To collect', value: shortInr(totals.toCollect),
                sub: totals.unpaid ? `${totals.unpaid} unpaid` : undefined,
                color: totals.toCollect > 0 ? '#E24B4A' : '#888888' },
            ]} />
            <QuickFilters items={rows} defs={QUICK_DEFS} value={quickKey} onChange={setQuick} />
          </>
        ) : (
          <div className="flex flex-col items-center text-center py-10 gap-2">
            <span className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: '#8A9A5B1F', color: '#8A9A5B' }}>
              <Sprout size={22} />
            </span>
            <p className="text-sm text-[var(--c-muted)]">No crop cycles yet</p>
          </div>
        )}

        {anyCycles && shownRows.length === 0 && (
          <p className="text-center text-sm py-8 text-[var(--c-faint)]">No cycles match this filter.</p>
        )}

        {standingRows.length > 0 && <SectionHead icon={Sprout} label="Standing" count={standingRows.length} color="#4169E1" />}
        {standingRows.map(renderStanding)}

        {sellingRows.length > 0 && <SectionHead icon={HandCoins} label="To sell & collect" count={sellingRows.length} color="#E24B4A" />}
        {sellingRows.map(renderSelling)}

        {soldRows.length > 0 && <SectionHead icon={CircleCheck} label="Sold" count={soldRows.length} color="#888888" />}
        {soldRows.map(renderSold)}
      </div>

      {/* ════════════ MODALS ════════════ */}

      {/* Record Harvest Modal */}
      {modal === 'record' && selected && (
        <FormSheet title="Record Harvest" subtitle={selected.plotLabel}
          onClose={() => { if (!saving) setModal(null) }} dismissOnBackdrop>
            {(() => {
              // Measured on the harvest date entered, not today: back-dating
              // a harvest can make it early even when today is in the window.
              const crop = cropMaster.find(c => c.id === selected.cropId)
              const note = form.date && earlyHarvestNote(cycleClock(selected, crop, new Date(`${form.date}T00:00`)).daysToWindow)
              return note ? (
                <div className="bg-[#BA7517]/10 border border-[#BA7517]/25 rounded-xl px-3 py-2.5 mb-4 flex items-start gap-2">
                  <AlertTriangle size={14} className="text-[#BA7517] shrink-0 mt-0.5"/>
                  <p className="text-xs text-[#BA7517]">Early harvest · {note}</p>
                </div>
              ) : null
            })()}
            {(() => {
              const crop = cropMaster.find(c => c.id === selected.cropId)
              return crop?.ratoonCropId ? (
                <div className="bg-[#8A9A5B]/10 border border-[#8A9A5B]/20 rounded-xl px-3 py-2.5 mb-4 flex items-start gap-2">
                  <span className="text-sm">🌱</span>
                  <p className="text-xs text-[#8A9A5B] leading-relaxed"><strong>{cropMaster.find(c => c.id === crop.ratoonCropId)?.name}</strong> ratoon starts on this plot.</p>
                </div>
              ) : null
            })()}
            {(() => {
              const crop = cropMaster.find(c => c.id === selected.cropId)
              const residualDefs = crop?.residuals || []
              return residualDefs.length > 0 ? (
                <div className="bg-[var(--c-ghost)] border border-[var(--c-border)] rounded-xl px-3 py-2 mb-4">
                  <p className="text-[12px] text-[var(--c-faint)] font-semibold uppercase tracking-wide mb-1">Auto-creates residuals</p>
                  {residualDefs.map((r, i) => (
                    <p key={i} className="text-xs text-[var(--c-muted)]">· {r.name} — {(parseFloat(r.qty_per_acre) * selected.acres).toFixed(1)} {r.unit || 'qtl'}</p>
                  ))}
                </div>
              ) : null
            })()}
            <div className="space-y-3">

              {/* Harvest date */}
              <div>
                <label className="form-label">Harvest date <span className="text-[#E24B4A]">*</span></label>
                <input type="date" value={form.date}
                  max={localIsoDate()}
                  onChange={e => { f('date', e.target.value); setRecordError('') }}
                  className="finput"/>
              </div>

              {/* Total quantity — read from weighing slip */}
              <div>
                <label className="form-label">Total quantity (qtl) <span className="text-[#E24B4A]">*</span></label>
                <input type="number" step="0.1" placeholder="e.g. 47.5 — as shown on weighing slip"
                  value={form.qtyQtl} onChange={e => f('qtyQtl', e.target.value)} className="finput"/>
              </div>

              {/* Auto-calculated yield per acre */}
              {form.qtyQtl && parseFloat(form.qtyQtl) > 0 && (
                <div className="bg-[#8A9A5B]/10 border border-[#8A9A5B]/20 rounded-xl px-3 py-2.5 flex items-center justify-between">
                  <div>
                    <p className="text-[12px] text-[var(--c-faint)]">Yield per acre</p>
                    <p className="text-xl font-bold text-[#8A9A5B]">
                      {(parseFloat(form.qtyQtl) / selected.acres).toFixed(1)} qtl/acre
                    </p>
                  </div>
                  <p className="text-[12px] text-[var(--c-faint)] text-right">
                    {parseFloat(form.qtyQtl).toFixed(1)} qtl<br/>÷ {selected.acres} acres
                  </p>
                </div>
              )}

              {/* Quality grade */}
              <div>
                <label className="form-label">Quality grade</label>
                <div className="flex gap-2">
                  {['A', 'B', 'C'].map(g => (
                    <button key={g} type="button" onClick={() => f('quality', g)}
                      className={`flex-1 py-2.5 text-sm font-bold rounded-xl border transition-colors ${
                        form.quality === g
                          ? 'bg-[#8A9A5B] text-white border-transparent'
                          : 'bg-transparent text-[var(--c-muted)] border-[var(--c-border)]'
                      }`}>
                      Grade {g}
                    </button>
                  ))}
                </div>
              </div>

              {/* Storage location */}
              <div>
                <label className="form-label">Storage location</label>
                <SelectField value={form.storageLocation} onChange={e => f('storageLocation', e.target.value)}
                  className="finput" style={{ background: 'var(--c-input)' }}>
                  <option value="own_godown">Own Godown</option>
                  <option value="mandi">Mandi</option>
                  <option value="buyer_store">Buyer's Store</option>
                </SelectField>
              </div>

              {/* Moisture % */}
              <div>
                <label className="form-label">Moisture % <span className="text-[var(--c-faint)]">(optional)</span></label>
                <input type="number" step="0.1" min="0" max="30" placeholder="e.g. 12.5"
                  value={form.moisturePct} onChange={e => f('moisturePct', e.target.value)} className="finput"/>
                {form.moisturePct && parseFloat(form.moisturePct) > 14 && (
                  <p className="text-[12px] text-[#BA7517] mt-1">⚠ Above 14% — expect drying deductions at mandi</p>
                )}
              </div>

              {/* Weighing slip */}
              <div>
                <label className="form-label">Weighing slip <span className="text-[#E24B4A]">*</span></label>
                <FilePicker accept="image/*,application/pdf" file={weighingSlip}
                  onFile={f => { setWeighingSlip(f); setRecordError('') }} />
                {!weighingSlip && <p className="text-[12px] text-[#BA7517] mt-1">Photo or PDF</p>}
              </div>

              {/* Notes */}
              <div>
                <label className="form-label">Notes <span className="text-[var(--c-faint)]">(optional)</span></label>
                <input placeholder="Any notes…" value={form.notes} onChange={e => f('notes', e.target.value)} className="finput"/>
              </div>

              {recordError && (
                <div className="bg-[#E24B4A]/10 border border-[#E24B4A]/30 rounded-xl px-3 py-2.5">
                  <p className="text-xs text-[#E24B4A]">{recordError}</p>
                </div>
              )}

              <button onClick={confirmRecord} disabled={saving || !form.qtyQtl || !weighingSlip}
                className="w-full btn-primary">
                {saving ? 'Uploading & saving…' : 'Confirm Harvest'}
              </button>
            </div>
        </FormSheet>
      )}

      {/* New Cycle Modal */}
      {modal === 'newCycle' && (
        <FormSheet title="Start New Crop Cycle"
          onClose={() => { if (!saving) setModal(null) }} dismissOnBackdrop>
            <div className="space-y-3">
              <div><label className="form-label">Plot</label>
                <SelectField value={form.plotId || ''} onChange={e => f('plotId', e.target.value)} className="finput">
                  <option value="">Select plot…</option>
                  {plots.map(p => {
                    const hasActive = cropCycles.some(c => c.plotId === p.id && c.status === 'active')
                    return <option key={p.id} value={p.id}>{p.name} ({Number(p.area_acres).toFixed(1)} ac){hasActive ? ' · +Mixed' : ''}</option>
                  })}
                </SelectField></div>
              {newPlotHasActive && (
                <div className="bg-[#BA7517]/10 border border-[#BA7517]/30 rounded-xl px-3 py-2.5 flex items-start gap-2">
                  <AlertTriangle size={14} className="text-[#BA7517] shrink-0 mt-0.5"/>
                  <p className="text-xs text-[#BA7517] leading-relaxed">{selectedPlotForNew?.name} already has an active crop. Adding another creates a <strong>mixed crop cycle</strong>.</p>
                </div>
              )}
              <div><label className="form-label">Crop</label>
                <SelectField value={form.cropId || ''} onChange={e => f('cropId', e.target.value)} className="finput">
                  <option value="">Select crop…</option>
                  {cropMaster.map(c => (
                    <option key={c.id} value={c.id}>{c.emoji} {c.name} ({c.duration_days}d · window ±{c.harvest_window_days}d)</option>
                  ))}
                </SelectField></div>
              {form.plotId && selectedPlotForNew && (
                <div className="bg-[var(--c-ghost)] rounded-xl px-3 py-2">
                  <p className="text-[12px] text-[var(--c-faint)]">Plot size</p>
                  <p className="text-sm font-semibold text-[var(--c-text)]">{Number(selectedPlotForNew.area_acres).toFixed(1)} acres</p>
                </div>
              )}
              <div><label className="form-label">Sowing date</label>
                <input type="date" value={form.sowDate || ''} onChange={e => f('sowDate', e.target.value)} className="finput"/></div>
              {preAppSowing && (
                <div className="bg-[#BA7517]/8 border border-[#BA7517]/20 rounded-xl px-3 py-2.5">
                  <label className="form-label">
                    Spent before the app (optional)
                  </label>
                  <OpeningCostBreakup
                    value={form.openingBreakup || []}
                    onChange={v => f('openingBreakup', v)} />
                </div>
              )}
              {form.cropId && form.sowDate && (() => {
                const crop = cropMaster.find(c => c.id === form.cropId)
                if (!crop) return null
                const windowOpen = new Date(form.sowDate)
                windowOpen.setDate(windowOpen.getDate() + crop.duration_days - crop.harvest_window_days)
                return (
                  <div className="bg-[#8A9A5B]/8 border border-[#8A9A5B]/15 rounded-xl px-3 py-2">
                    <p className="text-[12px] text-[var(--c-faint)]">Harvest window opens</p>
                    <p className="text-sm font-semibold text-[#8A9A5B]">{windowOpen.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                    <p className="text-[12px] text-[var(--c-faint)]">±{crop.harvest_window_days} days from {crop.duration_days}d growing period</p>
                  </div>
                )
              })()}
              <button onClick={confirmNewCycle} disabled={saving || !form.plotId || !form.cropId || !form.sowDate}
                className="w-full btn-primary">
                {saving ? 'Starting…' : newPlotHasActive ? 'Start Mixed Cycle' : 'Start Cycle'}
              </button>
            </div>
        </FormSheet>
      )}

      {/* Record Sale Modal */}
      {saleModal && (() => {
        const qty   = parseFloat(form.qtyQtl)  || 0
        const rate  = parseFloat(form.rate)     || 0
        const gross = Math.round(qty * rate)
        const commPerQtl = parseFloat(form.commissionPerQtl) || 0
        const commAmt = commPerQtl > 0 ? Math.round(commPerQtl * qty) : 0
        const freight = parseFloat(form.freightCharges) || 0
        const net   = Math.max(0, gross - commAmt - freight)
        const hasBreakdown = gross > 0 && (commAmt > 0 || freight > 0)
        return (
          <FormSheet title="Record Sale" subtitle={saleModal.cycle.plotLabel}
            onClose={() => { if (!saving) setSaleModal(null) }} dismissOnBackdrop>

              {/* Crop info bar */}
              <div className="bg-[var(--c-ghost)] rounded-xl px-3 py-2.5 mb-4 flex items-center justify-between">
                <div>
                  <p className="text-[12px] text-[var(--c-faint)]">Harvest recorded</p>
                  <p className="text-base font-bold text-[var(--c-text)]">{saleModal.session.qtyQtl.toFixed(2)} qtl</p>
                </div>
                {saleModal.session.quality && (
                  <span className="text-xs px-2.5 py-1 rounded-full bg-[#8A9A5B]/15 text-[#8A9A5B] font-semibold">Grade {saleModal.session.quality}</span>
                )}
              </div>

              <div className="space-y-3">
                {/* Sale date */}
                <div><label className="form-label">Sale date</label>
                  <input type="date" value={form.date} onChange={e => f('date', e.target.value)} className="finput"/></div>

                {/* Buyer — pills + Local Market manual entry */}
                <div>
                  <label className="form-label">Buyer <span className="text-[#E24B4A]">*</span></label>
                  <div className="flex flex-wrap gap-2 mb-2">
                    <button type="button"
                      onClick={() => { f('buyer', ''); f('buyerId', ''); f('localMarketMode', true) }}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                        form.localMarketMode
                          ? 'bg-[#BA7517]/20 border-[#BA7517] text-[#BA7517]'
                          : 'bg-[var(--c-ghost)] border-[var(--c-border-md)] text-[var(--c-sub)]'
                      }`}>
                      🏪 Local Market
                    </button>
                    {buyers.filter(b => b.isActive !== false).slice(0, 4).map(b => (
                      <button key={b.id} type="button"
                        onClick={() => { f('buyer', b.name); f('buyerId', b.id); f('localMarketMode', false) }}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                          form.buyerId === b.id
                            ? 'bg-[#8A9A5B]/20 border-[#8A9A5B] text-[#8A9A5B]'
                            : 'bg-[var(--c-ghost)] border-[var(--c-border-md)] text-[var(--c-sub)]'
                        }`}>
                        {b.name}
                      </button>
                    ))}
                  </div>
                  {form.localMarketMode ? (
                    <input autoFocus placeholder="Enter buyer's name…" value={form.buyer}
                      onChange={e => { f('buyer', e.target.value); f('buyerId', '') }} className="finput"/>
                  ) : (
                    <input placeholder="Or type buyer name…" value={form.buyer}
                      onChange={e => { f('buyer', e.target.value); f('buyerId', ''); f('localMarketMode', false) }} className="finput"/>
                  )}
                </div>

                {/* Editable qty */}
                <div><label className="form-label">Qty sold (qtl)</label>
                  <input type="number" step="0.01" value={form.qtyQtl} onChange={e => f('qtyQtl', e.target.value)} className="finput"/></div>

                {/* Rate */}
                <div><label className="form-label">Rate ₹/qtl <span className="text-[#E24B4A]">*</span></label>
                  <input type="number" placeholder="e.g. 2200" value={form.rate} onChange={e => f('rate', e.target.value)} className="finput"/></div>

                {/* Commission + Freight on same row */}
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="form-label">Commission ₹/qtl</label>
                    <input type="number" step="0.1" placeholder="e.g. 20" value={form.commissionPerQtl} onChange={e => f('commissionPerQtl', e.target.value)} className="finput"/></div>
                  <div><label className="form-label">Freight ₹</label>
                    <input type="number" placeholder="0" value={form.freightCharges} onChange={e => f('freightCharges', e.target.value)} className="finput"/></div>
                </div>

                {/* Live breakdown card */}
                {gross > 0 && (
                  <div className={`rounded-xl px-3 py-2.5 border ${hasBreakdown ? 'bg-[var(--c-ghost)] border-[var(--c-border-md)]' : 'bg-[#8A9A5B]/10 border-[#8A9A5B]/20'}`}>
                    {hasBreakdown ? (
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-[var(--c-faint)]">Gross ({qty.toFixed(2)} × ₹{rate})</span>
                          <span className="text-[var(--c-text)] font-medium">₹{gross.toLocaleString('en-IN')}</span>
                        </div>
                        {commAmt > 0 && (
                          <div className="flex justify-between text-xs">
                            <span className="text-[var(--c-faint)]">Commission (₹{commPerQtl}/qtl)</span>
                            <span className="text-[#E24B4A]">− ₹{commAmt.toLocaleString('en-IN')}</span>
                          </div>
                        )}
                        {freight > 0 && (
                          <div className="flex justify-between text-xs">
                            <span className="text-[var(--c-faint)]">Freight</span>
                            <span className="text-[#E24B4A]">− ₹{freight.toLocaleString('en-IN')}</span>
                          </div>
                        )}
                        <div className="border-t border-[var(--c-border-md)] pt-1.5 flex justify-between">
                          <span className="text-xs font-semibold text-[var(--c-text)]">Net receivable</span>
                          <span className="text-base font-bold text-[#8A9A5B]">₹{net.toLocaleString('en-IN')}</span>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="text-xs text-[var(--c-sub)]">Gross amount</p>
                        <p className="text-xl font-bold text-[#8A9A5B]">₹{gross.toLocaleString('en-IN')}</p>
                      </>
                    )}
                  </div>
                )}

                <button onClick={confirmSale} disabled={saving || !form.buyer || !form.rate}
                  className="w-full btn-primary">
                  {saving ? 'Saving…' : 'Record Sale'}
                </button>
              </div>
          </FormSheet>
        )
      })()}

      {/* Mark Payment Modal (crop) */}
      {cropPayModal && (() => {
        const sale       = cropPayModal.sale
        const gross      = sale.grossAmount      || 0
        const commAmt    = sale.commissionAmt    || 0
        const freight    = sale.freightCharges   || 0
        const extraDed   = parseFloat(cropPayModal.ded) || 0
        const net        = Math.max(0, gross - commAmt - freight - extraDed)
        const hasSaleDeds = commAmt > 0 || freight > 0
        return (
          <FormSheet title="Mark Payment" subtitle={cropPayModal.cycle.plotLabel}
            onClose={() => { if (!saving) setCropPayModal(null) }} dismissOnBackdrop>

              {/* Sale summary */}
              <div className="bg-[var(--c-ghost)] rounded-xl px-3 py-2.5 space-y-1.5 mb-4">
                {[
                  ['Buyer',    sale.buyerName || '—'],
                  ['Quantity', `${cropPayModal.session.qtyQtl.toFixed(2)} qtl`],
                  ['Rate',     `₹${sale.ratePerQtl}/qtl`],
                  ['Gross',    `₹${gross.toLocaleString('en-IN')}`],
                ].map(([label, val]) => (
                  <div key={label} className="flex justify-between text-xs">
                    <span className="text-[var(--c-faint)]">{label}</span>
                    <span className="text-[var(--c-text)] font-medium">{val}</span>
                  </div>
                ))}

                {/* Sale-time deductions (read-only) */}
                {hasSaleDeds && (
                  <>
                    <div className="border-t border-[var(--c-border-md)] pt-1.5">
                      <p className="text-[12px] text-[var(--c-faint)] mb-1">Recorded at sale time</p>
                      {commAmt > 0 && (
                        <div className="flex justify-between text-xs">
                          <span className="text-[var(--c-faint)]">Commission (₹{sale.commissionPerQtl}/qtl)</span>
                          <span className="text-[#E24B4A]">− ₹{commAmt.toLocaleString('en-IN')}</span>
                        </div>
                      )}
                      {freight > 0 && (
                        <div className="flex justify-between text-xs">
                          <span className="text-[var(--c-faint)]">Freight</span>
                          <span className="text-[#E24B4A]">− ₹{freight.toLocaleString('en-IN')}</span>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              <div className="space-y-3">
                <div><label className="form-label">Payment date</label>
                  <input type="date" value={cropPayModal.date} onChange={e => setCropPayModal(p => ({ ...p, date: e.target.value }))} className="finput"/></div>

                {/* Decides which account the money lands in: Cash in hand or Bank */}
                <div><label className="form-label">Received as</label>
                  <div className="flex gap-2">
                    {[['cash', '💵 Cash'], ['bank', '🏦 Bank / UPI / Cheque']].map(([m, label]) => (
                      <button key={m} onClick={() => setCropPayModal(p => ({ ...p, mode: m }))}
                        className="flex-1 py-2 rounded-xl text-xs font-semibold"
                        style={{
                          background: cropPayModal.mode === m ? '#8A9A5B' : 'var(--c-ghost)',
                          color:      cropPayModal.mode === m ? '#fff'    : 'var(--c-muted)',
                          border:     `1px solid ${cropPayModal.mode === m ? '#8A9A5B' : 'var(--c-border)'}`,
                        }}>{label}</button>
                    ))}
                  </div></div>

                <div><label className="form-label">Deductions at payment ₹</label>
                  <input type="number" placeholder="0" value={cropPayModal.ded} onChange={e => setCropPayModal(p => ({ ...p, ded: e.target.value }))} className="finput"/></div>

                {parseFloat(cropPayModal.ded) > 0 && (
                  <div><label className="form-label">Deduction note</label>
                    <input placeholder="e.g. Weight shortage" value={cropPayModal.dedNote} onChange={e => setCropPayModal(p => ({ ...p, dedNote: e.target.value }))} className="finput"/></div>
                )}

                {/* Net amount card */}
                <div className="bg-[#8A9A5B]/10 border border-[#8A9A5B]/20 rounded-xl px-3 py-2.5">
                  {(hasSaleDeds || extraDed > 0) ? (
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-[var(--c-faint)]">Gross</span>
                        <span className="text-[var(--c-text)]">₹{gross.toLocaleString('en-IN')}</span>
                      </div>
                      {commAmt > 0 && <div className="flex justify-between text-xs"><span className="text-[var(--c-faint)]">Commission</span><span className="text-[#E24B4A]">− ₹{commAmt.toLocaleString('en-IN')}</span></div>}
                      {freight > 0 && <div className="flex justify-between text-xs"><span className="text-[var(--c-faint)]">Freight</span><span className="text-[#E24B4A]">− ₹{freight.toLocaleString('en-IN')}</span></div>}
                      {extraDed > 0 && <div className="flex justify-between text-xs"><span className="text-[var(--c-faint)]">Extra deductions</span><span className="text-[#E24B4A]">− ₹{extraDed.toLocaleString('en-IN')}</span></div>}
                      <div className="border-t border-[#8A9A5B]/30 pt-1 flex justify-between">
                        <span className="text-xs font-semibold text-[var(--c-text)]">Net receivable</span>
                        <span className="text-base font-bold text-[#8A9A5B]">₹{net.toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-xs text-[var(--c-faint)]">Net receivable</p>
                      <p className="text-lg font-bold text-[#8A9A5B]">₹{net.toLocaleString('en-IN')}</p>
                    </>
                  )}
                </div>

                <div>
                  <label className="form-label">Payment receipt <span className="text-[#E24B4A]">*</span></label>
                  <FilePicker accept="image/*,application/pdf" file={cropPayFile} onFile={setCropPayFile} />
                  {!cropPayFile && <p className="text-[12px] text-[#BA7517] mt-1">Receipt required to confirm payment</p>}
                </div>
                {canMarkPayment ? (
                  <button onClick={confirmCropPayment} disabled={saving || !cropPayFile}
                    className="w-full btn-primary">
                    {saving ? 'Confirming…' : 'Confirm Payment'}
                  </button>
                ) : (
                  <p className="text-[12px] text-[#BA7517] text-center bg-[#BA7517]/10 rounded-xl py-2.5 px-2">
                    Only a manager or accounts admin can confirm payment
                  </p>
                )}
              </div>
          </FormSheet>
        )
      })()}

      {/* Residual Sale Modal */}
      {residualModal && (
        <FormSheet title={`Sell — ${residualModal.productName}`}
          onClose={() => { if (!saving) setResidualModal(null) }} dismissOnBackdrop>
            <div className="bg-[var(--c-ghost)] rounded-xl px-3 py-2 mb-4 flex items-center justify-between">
              <p className="text-sm font-bold text-[var(--c-text)]">{residualModal.quantity.toFixed(1)} {residualModal.unit}</p>
              {residualModal.expectedRate > 0 && <p className="text-[12px] text-[var(--c-faint)]">Est. ₹{residualModal.expectedRate}/{residualModal.unit}</p>}
            </div>
            <div className="space-y-3">
              <div><label className="form-label">Sale date</label>
                <input type="date" value={form.date} onChange={e => f('date', e.target.value)} className="finput"/></div>
              <div><label className="form-label">Buyer name (optional)</label>
                <input placeholder="e.g. Ramesh" value={form.buyerName} onChange={e => f('buyerName', e.target.value)} className="finput"/></div>
              <div><label className="form-label">Rate ₹/{residualModal.unit} <span className="text-[#E24B4A]">*</span></label>
                <input type="number" placeholder={String(residualModal.expectedRate || '')} value={form.actualRate} onChange={e => f('actualRate', e.target.value)} className="finput"/></div>
              {form.actualRate && (
                <div className="bg-[#8A9A5B]/10 border border-[#8A9A5B]/20 rounded-xl px-3 py-2">
                  <p className="text-xs text-[var(--c-sub)]">Total</p>
                  <p className="text-xl font-bold text-[#8A9A5B]">₹{Math.round(residualModal.quantity * parseFloat(form.actualRate)).toLocaleString('en-IN')}</p>
                </div>
              )}
              <div>
                <label className="form-label">Payment status</label>
                <div className="flex gap-2">
                  {['pending', 'paid'].map(s => (
                    <button key={s} onClick={() => f('paymentStatus', s)}
                      className={`flex-1 py-2 text-xs font-semibold rounded-xl border transition-colors ${
                        form.paymentStatus === s
                          ? s === 'paid' ? 'bg-[#8A9A5B] text-white border-transparent' : 'bg-[#BA7517]/20 text-[#BA7517] border-[#BA7517]/40'
                          : 'bg-transparent text-[var(--c-muted)] border-[var(--c-border)]'
                      }`}>
                      {s === 'paid' ? '✓ Received' : 'Pending'}
                    </button>
                  ))}
                </div>
              </div>
              <button onClick={confirmResidualSale} disabled={saving || !form.actualRate}
                className="w-full btn-primary">
                {saving ? 'Saving…' : 'Record Residual Sale'}
              </button>
            </div>
        </FormSheet>
      )}

      {/* Cane: Add Supply Modal */}
      {supplyModal && (
        <FormSheet title="Log Supply" subtitle={supplyModal.plotLabel}
          onClose={() => { if (!saving) setSupplyModal(null) }} dismissOnBackdrop>
            <div className="space-y-3">
              <div><label className="form-label">Supply date</label>
                <input type="date" value={form.date} onChange={e => f('date', e.target.value)} className="finput"/></div>
              <div><label className="form-label">Parchi No.</label>
                <input placeholder="e.g. P-001" value={form.parchiNumber} onChange={e => f('parchiNumber', e.target.value)} className="finput"/></div>
              <div>
                <label className="form-label">Partner <span className="text-[#E24B4A]">*</span></label>
                <SelectField className="finput" value={form.partnerId} onChange={e => f('partnerId', e.target.value)} style={{ background: 'var(--c-surface)' }}>
                  <option value="" style={{ background: 'var(--c-surface)' }}>Select partner…</option>
                  {partners.map(p => <option key={p.id} value={p.id} style={{ background: 'var(--c-surface)' }}>{p.name}</option>)}
                </SelectField>
              </div>
              <div>
                <label className="form-label">Mill / Buyer <span className="text-[#E24B4A]">*</span></label>
                <SelectField className="finput" value={form.buyerId} onChange={e => f('buyerId', e.target.value)} style={{ background: 'var(--c-surface)' }}>
                  <option value="" style={{ background: 'var(--c-surface)' }}>Select mill…</option>
                  {buyers.map(b => <option key={b.id} value={b.id} style={{ background: 'var(--c-surface)' }}>{b.name}</option>)}
                </SelectField>
              </div>
              <div><label className="form-label">Quantity (quintals)</label>
                <input type="number" placeholder="e.g. 120" value={form.qtyQtl} onChange={e => f('qtyQtl', e.target.value)} className="finput"/></div>
              <div><label className="form-label">SAP rate ₹/qtl</label>
                <input type="number" placeholder="e.g. 400" value={form.sap} onChange={e => f('sap', e.target.value)} className="finput"/></div>
              {form.qtyQtl && form.sap && (
                <div className="bg-[#8A9A5B]/10 border border-[#8A9A5B]/20 rounded-xl px-3 py-2">
                  <p className="text-xs text-[var(--c-sub)]">Gross amount at SAP</p>
                  <p className="text-xl font-bold text-[#8A9A5B]">₹{Math.round(parseFloat(form.qtyQtl) * parseFloat(form.sap)).toLocaleString('en-IN')}</p>
                </div>
              )}
              <div>
                <label className="form-label">Parchi attachment (optional)</label>
                <FilePicker accept="image/*,application/pdf" file={parchiFile} onFile={setParchiFile} />
              </div>
              <div><label className="form-label">Notes (optional)</label>
                <input placeholder="Any notes…" value={form.notes} onChange={e => f('notes', e.target.value)} className="finput"/></div>
              <button onClick={confirmAddSupply} disabled={saving || !form.qtyQtl || !form.partnerId || !form.buyerId}
                className="w-full btn-primary">
                {saving ? 'Saving…' : 'Log Supply'}
              </button>
            </div>
        </FormSheet>
      )}

      {/* Cane: Payment Modal */}
      {payModal && (
        <FormSheet title="Supply Payment"
          onClose={() => { if (!saving) setPayModal(null) }} dismissOnBackdrop>
            <div className="space-y-3">
              <div className="bg-[var(--c-ghost)] rounded-xl px-3 py-2.5 space-y-1">
                {[
                  ['Parchi No.', payModal.supply.parchiNumber || '—'],
                  ['Partner', partnerName(payModal.supply.partnerId) || '—'],
                  ['Mill', payModal.sale?.buyerId ? (buyerName(payModal.sale.buyerId) || payModal.sale.buyerName) : (payModal.sale?.buyerName || '—')],
                  ['Supply Date', payModal.supply.date],
                  ['Quantity', `${payModal.supply.qtyQtl.toFixed(1)} qtl`],
                  ['Gross (at SAP)', `₹${payModal.sale?.grossAmount?.toLocaleString('en-IN') || '—'}`],
                ].map(([label, val]) => (
                  <div key={label} className="flex justify-between text-xs">
                    <span className="text-[var(--c-faint)]">{label}</span>
                    <span className="text-[var(--c-text)] font-medium">{val}</span>
                  </div>
                ))}
                {payModal.supply.parchiAttachmentPath && (
                  <Attachment variant="chip" value={payModal.supply.parchiAttachmentPath} name="View Parchi" />
                )}
              </div>
              {payModal.sale?.paymentStatus === 'paid' ? (
                <div className="bg-[#8A9A5B]/10 border border-[#8A9A5B]/20 rounded-xl px-3 py-2.5">
                  <p className="text-sm font-semibold text-[#8A9A5B]">Payment Received</p>
                  <p className="text-xs text-[var(--c-muted)] mt-0.5">Date: {payModal.sale.paymentDate}</p>
                  {payModal.sale.deductions > 0 && <p className="text-xs text-[var(--c-muted)] mt-0.5">Deductions: ₹{payModal.sale.deductions.toLocaleString('en-IN')}{payModal.sale.deductionsNote && ` (${payModal.sale.deductionsNote})`}</p>}
                  <p className="text-sm font-bold text-[#8A9A5B] mt-1">Net: ₹{payModal.sale.netAmount?.toLocaleString('en-IN')}</p>
                  {payModal.sale.paymentAttachmentPath && (
                    <div className="mt-1">
                      <Attachment variant="chip" value={payModal.sale.paymentAttachmentPath} name="View Receipt" />
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div><label className="form-label">Payment date</label>
                    <input type="date" value={payModal.date} onChange={e => setPayModal(p => ({ ...p, date: e.target.value }))} className="finput"/></div>
                  {/* Mills settle into the bank; the toggle exists for the exception. */}
                  <div><label className="form-label">Received as</label>
                    <div className="flex gap-2">
                      {[['bank', '🏦 Bank'], ['cash', '💵 Cash']].map(([m, label]) => (
                        <button key={m} onClick={() => setPayModal(p => ({ ...p, mode: m }))}
                          className="flex-1 py-2 rounded-xl text-xs font-semibold"
                          style={{
                            background: payModal.mode === m ? '#8A9A5B' : 'var(--c-ghost)',
                            color:      payModal.mode === m ? '#fff'    : 'var(--c-muted)',
                            border:     `1px solid ${payModal.mode === m ? '#8A9A5B' : 'var(--c-border)'}`,
                          }}>{label}</button>
                      ))}
                    </div></div>
                  <div><label className="form-label">Deductions ₹</label>
                    <input type="number" placeholder="0" value={payModal.ded} onChange={e => setPayModal(p => ({ ...p, ded: e.target.value }))} className="finput"/></div>
                  <div><label className="form-label">Deduction note (optional)</label>
                    <input placeholder="e.g. Society commission 1%" value={payModal.dedNote} onChange={e => setPayModal(p => ({ ...p, dedNote: e.target.value }))} className="finput"/></div>
                  {payModal.sale && (
                    <div className="bg-[var(--c-ghost)] rounded-xl px-3 py-2">
                      <p className="text-xs text-[var(--c-faint)]">Net amount to receive</p>
                      <p className="text-lg font-bold text-[#8A9A5B]">₹{Math.max(0, (payModal.sale.grossAmount || 0) - (parseFloat(payModal.ded) || 0)).toLocaleString('en-IN')}</p>
                    </div>
                  )}
                  <div>
                    <label className="form-label">Payment receipt (optional)</label>
                    <FilePicker accept="image/*,application/pdf" file={payFile} onFile={setPayFile} />
                  </div>
                  {canMarkPayment ? (
                    <button onClick={confirmPayment} disabled={saving}
                      className="w-full btn-primary">
                      {saving ? 'Saving…' : 'Mark as Paid'}
                    </button>
                  ) : (
                    <p className="text-[12px] text-[#BA7517] text-center bg-[#BA7517]/10 rounded-xl py-2.5 px-2">
                      Only a manager or accounts admin can confirm payment
                    </p>
                  )}
                </>
              )}
            </div>
        </FormSheet>
      )}

      {/* Cane: Mill Info Modal */}
      {millModal && (
        <FormSheet title="Mill Info" subtitle={millModal.plotLabel}
          onClose={() => { if (!saving) setMillModal(null) }} dismissOnBackdrop>
            <div className="space-y-3">
              <div><label className="form-label">Mill name</label>
                <input placeholder="e.g. Kisan Sahkari Chini Mill" value={millForm.millName} onChange={e => setMillForm(p => ({ ...p, millName: e.target.value }))} className="finput"/></div>
              <div><label className="form-label">Grower code</label>
                <input placeholder="e.g. UP-1234" value={millForm.growerCode} onChange={e => setMillForm(p => ({ ...p, growerCode: e.target.value }))} className="finput"/></div>
              <button onClick={confirmMillInfo} disabled={saving}
                className="w-full btn-primary">
                {saving ? 'Saving…' : 'Save Mill Info'}
              </button>
            </div>
        </FormSheet>
      )}

      {/* Cane: Close Harvest Modal */}
      {closeModal && (
        <FormSheet title="Close Harvest" subtitle={closeModal.plotLabel}
          onClose={() => { if (!saving) setCloseModal(null) }} dismissOnBackdrop>
            <div className="space-y-3">
              <div className="bg-[#BA7517]/10 border border-[#BA7517]/30 rounded-xl px-3 py-2.5">
                <p className="text-xs text-[#BA7517] font-semibold mb-1">Parchi numbers logged:</p>
                <p className="text-xs text-[var(--c-text)]">{cycleSupplies(closeModal.id).map(s => s.parchiNumber).filter(Boolean).join(', ') || '(none with parchi numbers)'}</p>
              </div>
              <div>
                <label className="form-label">Enter all parchi numbers (comma separated)</label>
                <textarea className="finput" rows={3} placeholder="P-001, P-002, P-003"
                  value={closeInput} onChange={e => setCloseInput(e.target.value)} style={{ resize: 'vertical' }}/>
              </div>
              {closeError && (
                <div className="bg-[#E24B4A]/10 border border-[#E24B4A]/30 rounded-xl px-3 py-2.5 flex items-start gap-2">
                  <AlertTriangle size={14} className="text-[#E24B4A] shrink-0 mt-0.5"/>
                  <p className="text-xs text-[#E24B4A]">{closeError}</p>
                </div>
              )}
              <button onClick={confirmClose} disabled={saving || !closeInput.trim()}
                className="w-full py-3 bg-[#BA7517] text-white text-sm font-bold rounded-xl disabled:opacity-50">
                {saving ? 'Verifying…' : 'Verify & Close Harvest'}
              </button>
              <p className="text-[12px] text-[var(--c-faint)] text-center">After closing, no more supplies can be logged for this plot.</p>
            </div>
        </FormSheet>
      )}

      {toast && (
        <div className="fixed bottom-24 left-4 right-4 px-4 py-3 rounded-2xl text-sm font-medium text-white shadow-xl z-50 flex items-center gap-2 bg-[#8A9A5B]">
          <CheckCircle2 size={16}/>{toast}
        </div>
      )}
    </div>
  )
}

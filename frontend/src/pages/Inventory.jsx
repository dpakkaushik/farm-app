import React, { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, X, CheckCircle2, AlertTriangle, ChevronLeft, ChevronRight, Download,
         ShoppingCart, ArrowRightLeft, Sprout, Shovel, Warehouse, Wheat, FlaskConical,
         SprayCan, Fuel, Package } from 'lucide-react'
import FilePicker from '../components/FilePicker'
import Attachment from '../components/Attachment'
import RegisterCard, { CardThumb } from '../components/RegisterCard'
import FilterSelect from '../components/FilterSelect'
import QuickFilters from '../components/QuickFilters'
import { INVENTORY_QUICK, applyQuick, matchesQuery } from '../lib/quickFilters'
import {
  inventoryFacts, groupBills, groupByPeriod, logTotals, periodBounds, inBounds,
  LOG_PERIODS, ISSUE_STAGE_QUICK, PURCHASE_CAT_QUICK, monthLabel, monthOf, itemDetail,
} from '../lib/resourceLogs'
import { DetailPage, DetailSection, FigureStrip, Meter } from './assets/AssetSheet'
import { localIsoDate } from '../lib/harvestWindow'
import AddButton from '../components/AddButton'
import StatGrid from '../components/StatGrid'
import { useAppStore } from '../store'
import { supabase } from '../lib/supabase'
import { billRef, entryDiffers, fmtBillDate, localToday } from '../lib/billdates'
import { fmtINR as fmt } from './assets/assetFacts'
import SummaryBox from '../components/SummaryBox'
import { MACHINE_TYPES, ASSET_CATS } from './Assets'
import useBackClose from '../hooks/useBackClose'
import SelectField from '../components/SelectField'
import FormSheet from '../components/FormSheet'

const TODAY_STR = localToday()
// A bill line lands in one of three registers. Stock is consumed; machinery and
// assets are owned, so they leave inventory alone and go to their own master —
// still carrying this bill, so the vendor is owed the whole document.
const LINE_KINDS = {
  stock:     { label: 'Stock',     emoji: '📦' },
  machinery: { label: 'Machinery', emoji: '🔧' },
  asset:     { label: 'Asset',     emoji: '🛠' },
}
const SUB_TYPES = { machinery: MACHINE_TYPES, asset: ASSET_CATS }
const BLANK_LINE = { kind: 'stock', itemId: '', name: '', subType: '', qty: '', unitPrice: '' }
const CATS      = ['seed', 'fertilizer', 'chemical', 'fuel', 'other']
const CAT_LABEL = { seed: 'Seeds', fertilizer: 'Fertilizers', chemical: 'Chemicals', fuel: 'Fuel', other: 'Other' }
const CAT_EMOJI = { seed: '🌾', fertilizer: '🧪', chemical: '🧴', fuel: '⛽', other: '📦' }
// Each category's own hue — the same one its Purchase History chip wears.
const CAT_TINT  = Object.fromEntries(PURCHASE_CAT_QUICK.map(d => [d.key, d.color]))

// Current Stock IS this page now. Purchases and Issues are the two histories
// behind it — reference reading, opened from a tile and closed again, not a tab
// you can get lost in (owner, 26 Aug). On 7 Dec ("placed better … more
// details") each became a tile carrying this month's figure, right under the
// stock figures. Resources' page head carries Inventory · Machinery · Assets.
const LOGS = {
  purchase: { title: 'Purchase History', Icon: ShoppingCart,   label: 'Purchases', tone: '#8A9A5B' },
  issue:    { title: 'Issue History',    Icon: ArrowRightLeft, label: 'Issues',    tone: '#4169E1' },
}
// Icons for the logs' chips (owner, 7 Dec: "better filters with better icons").
const STAGE_ICON = { active: Sprout, preparation: Shovel, farm_wide: Warehouse }
const CAT_ICON   = { seed: Wheat, fertilizer: FlaskConical, chemical: SprayCan, fuel: Fuel, other: Package }
const STAGE_CHIPS = ISSUE_STAGE_QUICK.map(d => ({ ...d, Icon: STAGE_ICON[d.key] }))
const CAT_CHIPS   = PURCHASE_CAT_QUICK.map(d => ({ ...d, Icon: CAT_ICON[d.key] }))

// '₹37,640' — and '₹0', not blank, for a month with nothing in it.
const money = n => fmt(Math.round(Number(n) || 0)) || '₹0'

export default function Inventory() {
  const {
    inventoryMaster, purchases, issues, plots, cropCycles, cropMaster,
    machineryMaster, vendors, recordBillPurchase, issueItem, addVendor, updateInventoryItem,
  } = useAppStore()

  // ?cat=fuel lands on the diesel shelf directly (Assets → "Issue Diesel").
  const [params]                  = useSearchParams()
  const [logView,   setLogView]   = useState(null)   // 'purchase' | 'issue' — the history overlay
  const [quick, setQuick]         = useState('all')
  const [query, setQuery]         = useState('')
  const [catFilter, setCat]       = useState(CATS.includes(params.get('cat')) ? params.get('cat') : 'all')
  const [modal,     setModal]     = useState(null)   // 'bill' | 'issue'
  const [selected,  setSelected]  = useState(null)   // for issue only
  const [form,      setForm]      = useState({})
  const [toast,     setToast]     = useState(null)
  const [toastType, setToastType] = useState('success')
  const [saving,    setSaving]    = useState(false)
  // The item's detail page, by id: it re-reads the live row, so an issue or a
  // purchase made from it shows the moment it saves.
  const [detailId,  setDetailId]  = useState(null)
  const [logQuery,  setLogQuery]  = useState('')     // a history opened from an item starts searched on it
  const [editItem,  setEditItem]  = useState(null)   // the item edit form

  // The history overlay is a drill-down, so the back gesture backs out of it —
  // the page's modals get theirs from the Modal shell below.
  useBackClose(() => setLogView(null), !!logView)
  const openLog = (key, q = '') => { setLogQuery(q); setLogView(key) }

  const saveItem = async () => {
    if (!editItem?.name?.trim() || !editItem.unit?.trim()) return showToast('Name and unit are needed', 'warn')
    setSaving(true)
    try {
      await updateInventoryItem(editItem.id, { ...editItem, name: editItem.name.trim(), unit: editItem.unit.trim() })
      showToast('Item updated'); setEditItem(null)
    } catch (e) { showToast('Save failed: ' + e.message, 'warn') }
    setSaving(false)
  }

  // Bill purchase state. `date` is the bill's own date and starts EMPTY on
  // purpose — see lib/billdates.js for the ₹1.12 lakh of July data that a
  // date picker sitting on today filed into August.
  const [billMeta, setBillMeta] = useState({ date: '', vendorId: '', vendor: '', invoiceNo: '', notes: '' })
  const [billLines, setBillLines] = useState([{ ...BLANK_LINE }])
  const [billFile,  setBillFile]  = useState(null)

  const showToast = (msg, type = 'success') => {
    setToast(msg); setToastType(type); setTimeout(() => setToast(null), 3500)
  }
  const f = (k, v) => setForm(p => ({ ...p, [k]: v }))

  // ── Bill purchase handlers ─────────────────────────────────────────────────
  const bm = (k, v) => setBillMeta(p => ({ ...p, [k]: v }))
  const updateLine  = (i, k, v) => setBillLines(ls => ls.map((l, idx) => idx === i ? { ...l, [k]: v } : l))
  const addLine     = () => setBillLines(ls => [...ls, { ...BLANK_LINE }])
  const removeLine  = (i) => setBillLines(ls => ls.filter((_, idx) => idx !== i))

  // Picking one of the two trailing options in the item dropdown turns that row
  // into a machine or an asset — a name to type instead of stock to choose. No
  // extra column, and nothing changes for the ordinary all-stock bill.
  const setLineKind = (i, kind) => setBillLines(ls => ls.map((l, idx) => idx === i
    ? { ...l, kind, itemId: '', name: '', subType: kind === 'stock' ? '' : SUB_TYPES[kind][0] }
    : l))

  const lineAmount   = (l) => (parseFloat(l.qty) || 0) * (parseFloat(l.unitPrice) || 0)
  const lineFilled   = (l) => (l.kind === 'stock' ? !!l.itemId : !!l.name.trim())
                              && parseFloat(l.qty) > 0 && parseFloat(l.unitPrice) > 0
  const billTotal    = billLines.reduce((s, l) => s + lineAmount(l), 0)
  const capitalTotal = billLines.filter(l => l.kind !== 'stock').reduce((s, l) => s + lineAmount(l), 0)

  // From an item's page the first line arrives already on that item.
  const openBillModal = (item = null) => {
    setBillMeta({ date: '', vendorId: '', vendor: '', invoiceNo: '', notes: '' })
    setBillLines([item
      ? { ...BLANK_LINE, itemId: item.id, unitPrice: item.costPerUnit ? String(item.costPerUnit) : '' }
      : { ...BLANK_LINE }])
    setBillFile(null)
    setModal('bill')
  }

  const confirmBill = async () => {
    // Asked for first because it is the one field the app cannot guess and the
    // one that decides which financial year every line of this bill lands in.
    if (!billMeta.date) return showToast('Pick the bill date — the date printed on the bill', 'warn')
    if (billMeta.date > localToday()) return showToast('A bill cannot be dated in the future', 'warn')
    if (!billMeta.vendor.trim()) return showToast('Enter vendor name', 'warn')
    const valid = billLines.filter(lineFilled)
    if (valid.length === 0) return showToast('Add at least one item with qty and rate', 'warn')
    setSaving(true)
    try {
      let billFileUrl = null
      if (billFile) {
        const ext  = billFile.name.split('.').pop()
        const path = `inventory-docs/bills/${Date.now()}.${ext}`
        const { error: upErr } = await supabase.storage.from('farm-photos').upload(path, billFile)
        if (!upErr) billFileUrl = supabase.storage.from('farm-photos').getPublicUrl(path).data.publicUrl
      }
      // A typed vendor name used to save as text and create no party, so the
      // money owed existed nowhere — that is how ₹1.26 lakh across five shops
      // became invisible, and how bill 4237's ₹5,000 sprayer went unowed. If a
      // shop is named, it is a shop: create it, and let the bill be a real debt.
      // An existing party of the same name is reused rather than duplicated.
      let vendorId = (billMeta.vendorId && billMeta.vendorId !== '__other__')
        ? billMeta.vendorId : null
      const typedName = billMeta.vendor.trim()
      if (!vendorId && typedName) {
        const existing = (vendors || []).find(
          v => v.name.trim().toLowerCase() === typedName.toLowerCase())
        vendorId = existing ? existing.id : (await addVendor({ name: typedName })).id
      }

      await recordBillPurchase({
        billDate: billMeta.date,
        vendorId,
        vendor: typedName,
        invoiceNo: billMeta.invoiceNo.trim(), notes: billMeta.notes.trim(),
        billFileUrl,
        lineItems: valid.map(l => ({
          kind: l.kind, itemId: l.itemId, name: l.name.trim(), subType: l.subType,
          qty: parseFloat(l.qty), unitPrice: parseFloat(l.unitPrice),
        })),
      })
      showToast(`Bill saved — ${valid.length} item${valid.length > 1 ? 's' : ''} purchased`)
      setModal(null)
    } catch (e) { showToast('Save failed: ' + e.message, 'warn') }
    setSaving(false)
  }

  // ── Issue handlers ─────────────────────────────────────────────────────────
  const openIssue = async (item) => {
    setForm({ qty: '', purpose: '', plotIds: [], date: TODAY_STR, machineryId: '' })
    // The row in hand first, so the sheet never opens on the PREVIOUS item while
    // the fresh stock figure is being read.
    setSelected(item)
    setModal('issue')
    const { data } = await supabase.from('inventory_items')
      .select('current_stock, cost_per_unit').eq('id', item.id).single()
    setSelected(data
      ? { ...item, currentStock: Number(data.current_stock), costPerUnit: Number(data.cost_per_unit) }
      : item
    )
  }

  const issueQty         = parseFloat(form.qty) || 0
  const stockAfter       = (selected?.currentStock || 0) - issueQty
  const qtyOverStock     = issueQty > (selected?.currentStock || 0)
  const selectedPlotObjs = plots.filter(p => (form.plotIds || []).includes(p.id))
  const totalArea        = selectedPlotObjs.reduce((s, p) => s + (Number(p.area_acres) || 1), 0)
  const plotSplit        = selectedPlotObjs.map(p => {
    const area     = Number(p.area_acres) || 1
    const splitQty = totalArea > 0 ? Math.round(issueQty * (area / totalArea) * 100) / 100 : issueQty
    const cycle    = cropCycles.find(c => c.plotId === p.id && c.status === 'active')
    return { plot: p, area, splitQty, cycle, stage: cycle ? 'active' : 'preparation' }
  })

  const confirmIssue = async () => {
    if (!issueQty || issueQty <= 0) return showToast('Enter a valid quantity', 'warn')
    if (qtyOverStock) return showToast(`Only ${selected.currentStock} ${selected.unit} in stock`, 'warn')
    setSaving(true)
    try {
      if (selectedPlotObjs.length === 0) {
        await issueItem({ itemId: selected.id, plotId: null, date: form.date, qty: issueQty, purpose: form.purpose || '', machineryId: form.machineryId || null })
      } else {
        for (const { plot, splitQty } of plotSplit) {
          await issueItem({ itemId: selected.id, plotId: plot.id, date: form.date, qty: splitQty, purpose: form.purpose || '', machineryId: form.machineryId || null })
        }
      }
      showToast(`Issued ${issueQty} ${selected.unit} of ${selected.name}`)
      setModal(null)
    } catch (e) { showToast('Save failed: ' + e.message, 'warn') }
    setSaving(false)
  }

  // What is on the shelf comes first; an empty shelf sinks to the bottom
  // (owner, 26 Aug). Twelve of the items read zero after the July cleanup, and
  // alphabetical order scattered them through the list, so the shelf you
  // actually have was buried among things you don't. The sort is STABLE, so
  // within each group the store's own order — alphabetical — is untouched, and
  // it copies first: `inventoryMaster` is store state, never sorted in place.
  const inCat    = catFilter === 'all' ? inventoryMaster : inventoryMaster.filter(i => i.category === catFilter)
  const searched = inCat.filter(i => matchesQuery(i, query, ['name']))
  const items = applyQuick(searched, INVENTORY_QUICK, quick)
    .slice()
    .sort((a, b) => (Number(a.currentStock) > 0 ? 0 : 1) - (Number(b.currentStock) > 0 ? 0 : 1))

  // Every figure under the head — lib/resourceLogs (tested): shelf value at
  // weighted-average cost, low vs out, and this month's purchases and issues.
  const facts = inventoryFacts(inventoryMaster, purchases, issues, localIsoDate())
  const tileFigure = { purchase: facts.bought, issue: facts.issued }
  // "2 bills · Dec" — the figure above is this month's; the tile is too narrow
  // at 360px for "this month" spelled out.
  const mon = monthLabel(monthOf(localIsoDate())).slice(0, 3)
  const tileSub = {
    purchase: `${facts.bills} ${facts.bills === 1 ? 'bill' : 'bills'} · ${mon}`,
    issue:    `${facts.issues} ${facts.issues === 1 ? 'issue' : 'issues'} · ${mon}`,
  }

  return (
    <div className="h-full flex flex-col bg-[var(--c-bg)]">
      {/* One scroll: the act, the figures, the two histories, the filter, the
          shelves. A fixed block above the list ate half a 360px phone. */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2 pb-4">
        {/* Stock only ever arrives on a bill, so "add" here is a purchase. */}
        <AddButton onClick={() => openBillModal()}>New Purchase</AddButton>

        <StatGrid items={[
          { label: 'On the shelf', value: money(facts.value), color: '#8A9A5B',
            sub: `${facts.inStock} of ${facts.items} items` },
          { label: 'Low', value: facts.low, color: '#BA7517', sub: 'under minimum' },
          { label: 'Out', value: facts.out, color: '#E24B4A', sub: 'empty' },
        ]} />

        {/* The two histories: what came in, what went out — each with this
            month's figure, so the tile answers before it is opened. */}
        <div className="grid grid-cols-2 gap-2" data-resource-logs>
          {Object.entries(LOGS).map(([key, { Icon, label, tone }]) => (
            <button key={key} onClick={() => openLog(key)}
              className="flex items-center gap-2 rounded-xl border p-2.5 text-left min-w-0"
              style={{ background: 'var(--c-nav)', borderColor: 'var(--c-border)' }}>
              <span className="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center"
                style={{ background: `${tone}1F`, color: tone }}>
                <Icon size={17} />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-[12px] font-semibold truncate" style={{ color: 'var(--c-sub)' }}>{label}</span>
                <span className="block text-sm font-bold tabular-nums truncate" style={{ color: 'var(--c-text)' }}>
                  {money(tileFigure[key])}
                </span>
                <span className="block text-[11px] truncate" style={{ color: 'var(--c-faint)' }}>{tileSub[key]}</span>
              </span>
              <ChevronRight size={14} className="shrink-0 -ml-1" style={{ color: 'var(--c-faint)' }} />
            </button>
          ))}
        </div>

        <div className="pt-1">
          <QuickFilters items={searched} defs={INVENTORY_QUICK} value={quick} onChange={setQuick}
            query={query} onQuery={setQuery} placeholder="Search items">
            <FilterSelect value={catFilter} onChange={setCat} title="Category" className="w-full"
              options={[['all', 'All types'], ...CATS.map(c => [c, `${CAT_EMOJI[c]} ${CAT_LABEL[c]}`])]} />
          </QuickFilters>
        </div>
          {items.map(item => {
            const isOut = item.currentStock === 0
            const isLow = item.minThreshold > 0 && item.currentStock > 0 && item.currentStock < item.minThreshold
            // Same card as Machinery / Farm Assets — see components/RegisterCard.
            return (
              <RegisterCard key={item.id}
                thumb={<CardThumb emoji={CAT_EMOJI[item.category] || '📦'} tint={CAT_TINT[item.category] || CAT_TINT.other}
                  size={64} onClick={() => setDetailId(item.id)} />}
                title={item.name}
                onClick={() => setDetailId(item.id)}
                subline={`${CAT_LABEL[item.category]} · WAC ₹${item.costPerUnit}/${item.unit}`}
                figure={item.currentStock}
                figureColor={isOut ? '#E24B4A' : isLow ? '#BA7517' : undefined}
                figureLabel={item.unit}
                status={isOut ? { text: '✗ Out of stock', color: '#E24B4A' }
                      : isLow ? { text: `⚠ Low (min ${item.minThreshold})`, color: '#BA7517' }
                      : null}
                borderColor={isOut ? '#E24B4A66' : isLow ? '#BA751759' : undefined}
                action={{ label: '→ Issue to Plot', onClick: () => openIssue(item), disabled: isOut }}
              />
            )
          })}
          {items.length === 0 && (
            <p className="text-center py-12 text-sm" style={{ color: 'var(--c-faint)' }}>Nothing in this category</p>
          )}
      </div>

      {/* ── An item's own page (before the histories, which open over it) ── */}
      {(() => {
        const item = detailId && inventoryMaster.find(i => i.id === detailId)
        return item ? (
          <ItemPage item={item} purchases={purchases} issues={issues} plots={plots}
            onClose={() => setDetailId(null)}
            onIssue={() => openIssue(item)}
            onBuy={() => openBillModal(item)}
            onEdit={() => setEditItem({ id: item.id, name: item.name, category: item.category || 'other', unit: item.unit,
              costPerUnit: item.costPerUnit, minThreshold: item.minThreshold })}
            onAll={key => openLog(key, item.name)} />
        ) : null
      })()}

      {/* ── The histories, over the page ── */}
      {logView && (
        <div className="fixed inset-0 z-50 flex flex-col" style={{ background: 'var(--c-bg)' }}>
          <div className="shrink-0 flex items-center gap-2 px-4 pb-3 border-b"
            style={{ background: 'var(--c-nav)', borderColor: 'var(--c-border)', paddingTop: 'calc(0.75rem + env(safe-area-inset-top, 0px))' }}>
            {/* A back arrow, not a ✕: this is a drill-down into the register,
                not a modal you dismiss. */}
            <button onClick={() => setLogView(null)} aria-label="Back"
              className="w-8 h-8 flex items-center justify-center rounded-full" style={{ color: 'var(--c-muted)' }}>
              <ChevronLeft size={20} />
            </button>
            {(() => {
              const { Icon, tone, title } = LOGS[logView]
              return (
                <>
                  <span className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: `${tone}1F`, color: tone }}>
                    <Icon size={15} />
                  </span>
                  <p className="text-[15px] font-bold" style={{ color: 'var(--c-text)' }}>{title}</p>
                </>
              )
            })()}
          </div>
          {logView === 'purchase'
            ? <PurchaseLogs purchases={purchases} inventoryMaster={inventoryMaster} initialQuery={logQuery} />
            : <IssueLogs issues={issues} inventoryMaster={inventoryMaster} plots={plots} initialQuery={logQuery} />}
        </div>
      )}

      {/* ── BILL PURCHASE MODAL ── */}
      {modal === 'bill' && (
        <Modal title="New Purchase Bill" onClose={() => setModal(null)}>
          <div className="space-y-3">
            {/* Bill header — two dates, and they are not the same thing. The entry
                date is stamped by the database and shown read-only so it is clear
                the app already knows when this was typed; the bill date is the one
                being asked for, and it starts empty so it cannot be left on today
                by accident the way six bills' worth of July purchases were. */}
            <div className="grid grid-cols-2 gap-2">
              <FRow label="Entry Date">
                <input className="finput" value={fmtBillDate(TODAY_STR)} readOnly tabIndex={-1}
                  style={{ opacity: 0.55, cursor: 'default' }} />
                <p className="text-[11px] mt-1 leading-snug" style={{ color: 'var(--c-faint)' }}>
                  Today — recorded for you.
                </p>
              </FRow>
              <FRow label="Bill Date *">
                <input type="date" className="finput" value={billMeta.date} max={TODAY_STR}
                  onChange={e => bm('date', e.target.value)} style={{ colorScheme: 'dark' }} />
                {billMeta.date ? (
                  <p className="text-[11px] mt-1 leading-snug" style={{ color: 'var(--c-faint)' }}>
                    The date printed on the bill.
                  </p>
                ) : (
                  <p className="text-[11px] mt-1 leading-snug" style={{ color: '#BA7517' }}>
                    Read it off the bill.{' '}
                    <button type="button" onClick={() => bm('date', TODAY_STR)}
                      className="underline font-semibold">Bill is from today</button>
                  </p>
                )}
              </FRow>
            </div>
            <div className="grid grid-cols-1 gap-2">
              <FRow label="Vendor *">
                <SelectField className="finput" value={billMeta.vendorId}
                  onChange={e => {
                    const v = vendors.find(x => x.id === e.target.value)
                    setBillMeta(p => ({ ...p, vendorId: e.target.value, vendor: v ? v.name : '' }))
                  }}
                  style={{ background: 'var(--c-surface)' }}>
                  <option value="" style={{ background: 'var(--c-surface)' }}>Select vendor…</option>
                  {(vendors || []).filter(v => v.is_active).map(v => (
                    <option key={v.id} value={v.id} style={{ background: 'var(--c-surface)' }}>{v.name}</option>
                  ))}
                  <option value="__other__" style={{ background: 'var(--c-surface)' }}>Other — new shop…</option>
                </SelectField>
                {billMeta.vendorId === '__other__' && (
                  <>
                    <input className="finput mt-1.5" placeholder="Shop name"
                      value={billMeta.vendor} onChange={e => bm('vendor', e.target.value)} />
                    <p className="text-[11px] mt-1 leading-snug" style={{ color: 'var(--c-faint)' }}>
                      Added to your parties, so this bill shows as money owed to them.
                    </p>
                  </>
                )}
              </FRow>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <FRow label="Invoice No.">
                <input className="finput" placeholder="optional"
                  value={billMeta.invoiceNo} onChange={e => bm('invoiceNo', e.target.value)} />
              </FRow>
              <FRow label="Notes">
                <input className="finput" placeholder="optional"
                  value={billMeta.notes} onChange={e => bm('notes', e.target.value)} />
              </FRow>
            </div>

            {/* Line items */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-[var(--c-sub)]">Items Purchased</p>
                <p className="text-[12px] text-[var(--c-faint)]">{billLines.length} row{billLines.length > 1 ? 's' : ''}</p>
              </div>

              {/* Column headers */}
              <div className="grid grid-cols-[minmax(0,1fr)_52px_68px_48px_22px] gap-1 mb-1.5 px-1">
                <p className="text-[11px] font-semibold text-[var(--c-faint)] uppercase tracking-wide">Item</p>
                <p className="text-[11px] font-semibold text-[var(--c-faint)] uppercase tracking-wide">Qty</p>
                <p className="text-[11px] font-semibold text-[var(--c-faint)] uppercase tracking-wide">Rate</p>
                <p className="text-[11px] font-semibold text-[var(--c-faint)] uppercase tracking-wide">Amt</p>
                <span />
              </div>

              <div className="space-y-1.5">
                {billLines.map((line, i) => {
                  const amt = lineAmount(line)
                  return (
                    <div key={i} className="grid grid-cols-[minmax(0,1fr)_52px_68px_48px_22px] gap-1 items-center">
                      {line.kind === 'stock' ? (
                        <SelectField className="finput text-xs py-2 px-2" value={line.itemId}
                          onChange={e => {
                            const v = e.target.value
                            if (v === '__machinery__' || v === '__asset__') {
                              return setLineKind(i, v === '__machinery__' ? 'machinery' : 'asset')
                            }
                            const item = inventoryMaster.find(x => x.id === v)
                            updateLine(i, 'itemId', v)
                            if (item) updateLine(i, 'unitPrice', String(item.costPerUnit || ''))
                          }}
                          style={{ background: 'var(--c-surface)' }}>
                          <option value="" style={{ background: 'var(--c-surface)' }}>Select…</option>
                          {inventoryMaster.map(it => (
                            <option key={it.id} value={it.id} style={{ background: 'var(--c-surface)' }}>
                              {it.name} ({it.unit})
                            </option>
                          ))}
                          <option value="__machinery__" style={{ background: 'var(--c-surface)' }}>
                            {LINE_KINDS.machinery.emoji} Not stock — machinery…
                          </option>
                          <option value="__asset__" style={{ background: 'var(--c-surface)' }}>
                            {LINE_KINDS.asset.emoji} Not stock — farm asset…
                          </option>
                        </SelectField>
                      ) : (
                        <div className="space-y-1">
                          <input className="finput text-xs py-2 px-2" autoFocus
                            placeholder={line.kind === 'machinery' ? 'Machine name' : 'Asset name'}
                            value={line.name} onChange={e => updateLine(i, 'name', e.target.value)} />
                          <div className="flex items-center gap-1">
                            <SelectField className="finput text-[12px] py-1 px-1.5 flex-1 min-w-0" value={line.subType}
                              onChange={e => updateLine(i, 'subType', e.target.value)}
                              style={{ background: 'var(--c-surface)' }}>
                              {SUB_TYPES[line.kind].map(t => (
                                <option key={t} value={t} style={{ background: 'var(--c-surface)' }}>
                                  {t.replace(/_/g, ' ')}
                                </option>
                              ))}
                            </SelectField>
                            <button onClick={() => setLineKind(i, 'stock')}
                              className="shrink-0 text-[11px] px-1.5 py-1 rounded-md"
                              style={{ background: 'var(--c-ghost)', color: 'var(--c-muted)' }}>
                              ↩ stock
                            </button>
                          </div>
                        </div>
                      )}
                      <input type="number" className="finput text-xs py-2 px-2" placeholder="0"
                        value={line.qty} onChange={e => updateLine(i, 'qty', e.target.value)} />
                      <input type="number" className="finput text-xs py-2 px-2" placeholder="₹"
                        value={line.unitPrice} onChange={e => updateLine(i, 'unitPrice', e.target.value)} />
                      <p className="text-xs font-semibold text-[var(--c-text)] text-right">
                        {amt > 0 ? `₹${amt >= 1000 ? (amt/1000).toFixed(1)+'K' : amt}` : '—'}
                      </p>
                      {billLines.length > 1
                        ? <button onClick={() => removeLine(i)} className="text-[#E24B4A]/70 hover:text-[#E24B4A] flex items-center justify-center">
                            <X size={14} />
                          </button>
                        : <span />
                      }
                    </div>
                  )
                })}
              </div>

              <button onClick={addLine}
                className="mt-2 w-full py-2 border border-dashed border-[#8A9A5B]/30 rounded-xl text-xs text-[#8A9A5B] hover:border-[#8A9A5B]/60 flex items-center justify-center gap-1">
                <Plus size={12} /> Add Item
              </button>
            </div>

            {/* Total — the whole document, whichever register each line lands in.
                The split is spelled out when it is not all stock, so the number
                here can be checked against the bill in hand. */}
            {billTotal > 0 && (
              <div className="bg-[#8A9A5B]/10 border border-[#8A9A5B]/20 rounded-xl px-4 py-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-[var(--c-sub)]">Bill Total ({billLines.filter(lineFilled).length} items)</p>
                  <p className="text-xl font-bold text-[#8A9A5B]">₹{billTotal.toLocaleString()}</p>
                </div>
                {capitalTotal > 0 && (
                  <p className="text-[12px] mt-1" style={{ color: 'var(--c-muted)' }}>
                    Stock ₹{(billTotal - capitalTotal).toLocaleString()} · Machinery &amp; assets ₹{capitalTotal.toLocaleString()}
                    <span className="block">Whole bill is owed to {billMeta.vendor.trim() || 'the vendor'}.</span>
                  </p>
                )}
              </div>
            )}

            {/* Bill attachment */}
            <FRow label="Attach Bill (photo or PDF)">
              <FilePicker accept="image/*,application/pdf" file={billFile} onFile={setBillFile} />
            </FRow>

            <button onClick={confirmBill} disabled={saving}
              className="w-full btn-primary">
              {saving ? 'Saving…' : 'Confirm Purchase Bill'}
            </button>
          </div>
        </Modal>
      )}

      {/* ── ISSUE MODAL ── */}
      {modal === 'issue' && selected && (
        <Modal title={`Issue — ${selected.name}`} onClose={() => setModal(null)}>
          <div className="space-y-3">
            <div className={`rounded-xl px-3 py-2 border text-xs ${
              selected.currentStock === 0 ? 'bg-[#E24B4A]/10 border-[#E24B4A]/30 text-[#E24B4A]'
              : selected.currentStock < (selected.minThreshold || 0) ? 'bg-[#BA7517]/10 border-[#BA7517]/30 text-[#BA7517]'
              : 'bg-[var(--c-card)] border-[var(--c-border-md)] text-[var(--c-sub)]'}`}>
              Stock: <span className="font-bold text-[var(--c-text)]">{selected.currentStock} {selected.unit}</span>
              {' '}· WAC: <span className="font-bold text-[var(--c-text)]">₹{selected.costPerUnit}/{selected.unit}</span>
            </div>

            <FRow label="Issue To (tap to select plots)">
              <div className="flex flex-wrap gap-2">
                {plots.map(p => {
                  const sel = (form.plotIds || []).includes(p.id)
                  return (
                    <button key={p.id} type="button"
                      onClick={() => {
                        const curr = form.plotIds || []
                        f('plotIds', sel ? curr.filter(id => id !== p.id) : [...curr, p.id])
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                        sel ? 'bg-[#8A9A5B]/20 border-[#8A9A5B]/50 text-[#8A9A5B]' : 'border-[var(--c-border-md)] text-[var(--c-muted)]'
                      }`}>
                      {p.name}{p.area_acres ? ` · ${p.area_acres}ac` : ''}
                    </button>
                  )
                })}
              </div>
              {(form.plotIds || []).length === 0 && (
                <p className="text-[12px] text-[var(--c-faint)] mt-1.5">No plots selected — will be recorded as General Use</p>
              )}
            </FRow>

            {selected.category === 'fuel' && (
              <FRow label="Machine (for diesel tracking)">
                <SelectField className="finput" value={form.machineryId || ''} onChange={e => f('machineryId', e.target.value)} style={{ background: 'var(--c-surface)' }}>
                  <option value="" style={{ background: 'var(--c-surface)' }}>No machine / general</option>
                  {(machineryMaster || []).filter(m => m.requiresDiesel).map(m => (
                    <option key={m.id} value={m.id} style={{ background: 'var(--c-surface)' }}>
                      {m.displayId} · {m.name}{m.regNo ? ` (${m.regNo})` : ''}
                    </option>
                  ))}
                </SelectField>
              </FRow>
            )}

            {selectedPlotObjs.length > 0 && (
              <div className="space-y-1.5">
                {plotSplit.map(({ plot, area, cycle, stage }) => (
                  <div key={plot.id} className={`rounded-xl px-3 py-2 text-xs border ${stage === 'active' ? 'bg-[#8A9A5B]/10 border-[#8A9A5B]/30' : 'bg-[#BA7517]/10 border-[#BA7517]/30'}`}>
                    <div className="flex items-center justify-between">
                      <p className="font-semibold" style={{ color: stage === 'active' ? '#8A9A5B' : '#BA7517' }}>
                        {plot.name} · {area}ac
                      </p>
                      <span className="text-[11px] font-bold px-1.5 py-0.5 rounded"
                        style={{ background: (stage === 'active' ? '#8A9A5B' : '#BA7517') + '25', color: stage === 'active' ? '#8A9A5B' : '#BA7517' }}>
                        {stage === 'active' ? 'Active cycle' : 'Preparation'}
                      </span>
                    </div>
                    {cycle && (
                      <p className="text-[var(--c-sub)] mt-0.5 text-[12px]">
                        {cropMaster.find(c => c.id === cycle.cropId)?.name || '—'} · Sown {cycle.sowDate}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <FRow label={`Qty (${selected.unit})`}>
                <input type="number" className={`finput ${qtyOverStock ? 'border-[#E24B4A]' : ''}`}
                  placeholder="0" value={form.qty || ''} onChange={e => f('qty', e.target.value)} />
                {qtyOverStock && <p className="text-xs text-[#E24B4A] mt-1">✗ Max {selected.currentStock} {selected.unit}</p>}
                {!qtyOverStock && issueQty > 0 && <p className="text-xs text-[var(--c-faint)] mt-1">After: {stockAfter} {selected.unit}</p>}
              </FRow>
              <FRow label="Date">
                <input type="date" className="finput" value={form.date || ''} onChange={e => f('date', e.target.value)} style={{ colorScheme: 'dark' }} />
              </FRow>
            </div>

            <FRow label="Purpose">
              <input className="finput" placeholder="e.g. Top dressing, basal dose" value={form.purpose || ''} onChange={e => f('purpose', e.target.value)} />
            </FRow>

            {issueQty > 0 && !qtyOverStock && (
              <div className="bg-[#8A9A5B]/10 border border-[#8A9A5B]/20 rounded-xl px-3 py-2 space-y-1">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-[var(--c-sub)]">Total cost ({issueQty} × ₹{selected.costPerUnit})</p>
                  <p className="text-base font-bold text-[#8A9A5B]">₹{(issueQty * selected.costPerUnit).toLocaleString()}</p>
                </div>
                {selectedPlotObjs.length > 1 && plotSplit.map(({ plot, splitQty }) => (
                  <div key={plot.id} className="flex items-center justify-between">
                    <p className="text-[12px] text-[var(--c-muted)]">{plot.name} ({plot.area_acres}ac)</p>
                    <p className="text-[12px] font-semibold text-[var(--c-text)]">{splitQty} {selected.unit} · ₹{Math.round(splitQty * selected.costPerUnit).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            )}

            <button onClick={confirmIssue}
              disabled={saving || qtyOverStock || !issueQty || selected.currentStock === 0}
              className="w-full btn-primary">
              {saving ? 'Saving…' : 'Confirm Issue'}
            </button>
          </div>
        </Modal>
      )}

      {/* ── EDIT ITEM (from its page) — the same fields as Masters → Inventory ── */}
      {editItem && (
        <FormSheet title="Edit item" subtitle={editItem.name} onClose={() => { if (!saving) setEditItem(null) }}>
          <FRow label="Name">
            <input className="finput" value={editItem.name || ''} onChange={e => setEditItem(p => ({ ...p, name: e.target.value }))} />
          </FRow>
          <div className="grid grid-cols-2 gap-2">
            <FRow label="Category">
              <SelectField className="finput" value={editItem.category} onChange={e => setEditItem(p => ({ ...p, category: e.target.value }))}>
                {CATS.map(c => <option key={c} value={c}>{CAT_EMOJI[c]} {CAT_LABEL[c]}</option>)}
              </SelectField>
            </FRow>
            <FRow label="Unit">
              <input className="finput" placeholder="kg / litre / bag" value={editItem.unit || ''}
                onChange={e => setEditItem(p => ({ ...p, unit: e.target.value }))} />
            </FRow>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <FRow label="₹ per unit">
              <input type="number" className="finput" value={editItem.costPerUnit ?? ''}
                onChange={e => setEditItem(p => ({ ...p, costPerUnit: e.target.value }))} />
            </FRow>
            <FRow label="Warn below">
              <input type="number" className="finput" placeholder="0" value={editItem.minThreshold || ''}
                onChange={e => setEditItem(p => ({ ...p, minThreshold: e.target.value }))} />
            </FRow>
          </div>
          <div className="flex gap-2">
            <button onClick={saveItem} disabled={saving} className="flex-1 btn-primary">{saving ? 'Saving…' : 'Save'}</button>
            <button onClick={() => setEditItem(null)} className="btn-secondary">Cancel</button>
          </div>
        </FormSheet>
      )}

      {toast && (
        <div className={`fixed bottom-24 left-4 right-4 px-4 py-3 rounded-2xl text-sm font-medium text-white shadow-xl z-50 flex items-center gap-2 ${toastType === 'warn' ? 'bg-[#BA7517]' : 'bg-[#8A9A5B]'}`}>
          {toastType === 'warn' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />} {toast}
        </div>
      )}

      <style>{`.finput{width:100%;background:var(--c-input);border:1px solid var(--c-border-md);border-radius:12px;padding:10px 14px;color:var(--c-text);font-size:14px;outline:none;}.finput:focus{border-color:#8A9A5B;}.no-scrollbar::-webkit-scrollbar{display:none;}.no-scrollbar{-ms-overflow-style:none;scrollbar-width:none;}`}</style>
    </div>
  )
}

// ── An item's page ────────────────────────────────────────────────────────────
// Owner, 7 Dec: "better detail page for the cards". The shelf against its
// minimum, what it costs, where it went, who sold it — every figure from
// lib/resourceLogs itemDetail. The shell is the machinery page's.
const LEVEL_TONE = { out: '#E24B4A', low: '#BA7517', ok: '#8A9A5B' }
const LEVEL_TEXT = { out: 'Out of stock', low: 'Low', ok: 'In stock' }
const qtyFmt = n => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })

function ItemPage({ item, purchases, issues, plots, onClose, onIssue, onBuy, onEdit, onAll }) {
  const d    = itemDetail(item, purchases, issues, plots)
  const lv   = d.level
  const tone = LEVEL_TONE[lv.state]
  const unit = item.unit || ''
  const rate = n => n == null ? '—' : `${fmt(n) || '₹0'}/${unit}`
  const seeAll = (key, count) => count > d[key === 'purchase' ? 'purchases' : 'issues'].length && (
    <button onClick={() => onAll(key)} className="text-[12px] font-semibold flex items-center" style={{ color: '#8A9A5B' }}>
      All {count} <ChevronRight size={13} />
    </button>
  )

  return (
    <DetailPage title={item.name} subtitle={`${CAT_LABEL[item.category] || 'Other'} · per ${unit}`} onClose={onClose} onEdit={onEdit}
      footer={
        <div className="flex gap-2">
          <button onClick={onBuy} className="flex-1 btn-secondary"><ShoppingCart size={15} /> Buy</button>
          <button onClick={onIssue} disabled={lv.stock <= 0} className="flex-[1.6] btn-primary"><ArrowRightLeft size={15} /> Issue to plot</button>
        </div>
      }>

      {/* The shelf, large, against its minimum */}
      <div className="rounded-2xl border p-4" style={{ background: 'var(--c-nav)', borderColor: lv.state === 'ok' ? 'var(--c-border)' : `${tone}59` }}>
        <div className="flex items-center gap-4">
          <CardThumb emoji={CAT_EMOJI[item.category] || '📦'} tint={CAT_TINT[item.category] || CAT_TINT.other} size={84} />
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--c-faint)' }}>On the shelf</p>
            <p className="leading-none mt-1 tabular-nums">
              <span className="text-[34px] font-bold" style={{ color: lv.state === 'ok' ? 'var(--c-text)' : tone }}>{qtyFmt(lv.stock)}</span>
              <span className="text-[15px] font-semibold ml-1.5" style={{ color: 'var(--c-muted)' }}>{unit}</span>
            </p>
            <span className="inline-block mt-1.5 text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${tone}1F`, color: tone }}>
              {LEVEL_TEXT[lv.state]}
            </span>
          </div>
        </div>
        <div className="mt-4 space-y-1.5" data-stock-meter>
          <Meter pct={lv.pct} color={tone} tick={lv.minPct} />
          <div className="flex justify-between text-[12px]" style={{ color: 'var(--c-muted)' }}>
            <span>{lv.min > 0 ? `Minimum ${qtyFmt(lv.min)} ${unit}` : 'No minimum set'}</span>
            {lv.min > 0 && lv.stock < lv.min && <span className="font-semibold" style={{ color: tone }}>{qtyFmt(lv.min - Math.max(0, lv.stock))} short</span>}
          </div>
        </div>
      </div>

      <FigureStrip cells={[
        { label: 'Avg cost', value: rate(d.avgCost) },
        { label: 'Stock value', value: money(d.value), color: '#8A9A5B' },
        { label: 'Last paid', value: d.lastPaid === null ? '—' : rate(d.lastPaid) },
      ]} />

      <DetailSection title="In & out">
        <FigureStrip cells={[
          { label: 'Bought', value: `${qtyFmt(d.bought.qty)} ${unit}`, sub: money(d.bought.cost) },
          { label: 'Used', value: `${qtyFmt(d.used.qty)} ${unit}`, sub: money(d.used.cost), color: '#4169E1' },
        ]} />
      </DetailSection>

      {d.byPlot.length > 0 && (
        <DetailSection title="Used most on" Icon={Sprout}>
          <div className="space-y-2.5">
            {d.byPlot.slice(0, 6).map(g => (
              <div key={g.key} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[13px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>{g.name}</p>
                  <p className="text-[12px] tabular-nums shrink-0" style={{ color: 'var(--c-muted)' }}>
                    {qtyFmt(g.qty)} {unit} · {money(g.cost)}
                  </p>
                </div>
                <Meter pct={g.share} color="#4169E1" />
              </div>
            ))}
          </div>
        </DetailSection>
      )}

      <DetailSection title="Recent purchases" Icon={ShoppingCart} pad={false} right={seeAll('purchase', d.bought.count)}>
        {d.purchases.length === 0
          ? <p className="px-4 pb-4 text-[13px]" style={{ color: 'var(--c-faint)' }}>Never bought</p>
          : <div className="divide-y border-t" style={{ borderColor: 'var(--c-border)' }}>
              {d.purchases.map(p => (
                <div key={p.id} className="px-4 py-2.5 flex items-center gap-2.5" style={{ borderColor: 'var(--c-border)' }}>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>{p.vendor || '—'}</p>
                    <p className="text-[12px] truncate" style={{ color: 'var(--c-muted)' }}>
                      {billRef(p.invoiceNo, p.invoiceDate || p.date)} · {qtyFmt(p.qty)} {unit} @ ₹{p.unitPrice}
                    </p>
                  </div>
                  {(p.billFileUrl || p.billImagePath) && (
                    <Attachment variant="chip" value={p.billFileUrl || p.billImagePath} icon="📎" name="Bill" />
                  )}
                  <p className="text-[13px] font-bold tabular-nums shrink-0" style={{ color: 'var(--c-text)' }}>{money(p.totalCost)}</p>
                </div>
              ))}
            </div>}
      </DetailSection>

      <DetailSection title="Recent issues" Icon={ArrowRightLeft} pad={false} right={seeAll('issue', d.used.count)}>
        {d.issues.length === 0
          ? <p className="px-4 pb-4 text-[13px]" style={{ color: 'var(--c-faint)' }}>Never issued</p>
          : <div className="divide-y border-t" style={{ borderColor: 'var(--c-border)' }}>
              {d.issues.map(i => (
                <div key={i.id} className="px-4 py-2.5 flex items-center gap-2.5" style={{ borderColor: 'var(--c-border)' }}>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>{i.plotName}</p>
                    <p className="text-[12px] truncate" style={{ color: 'var(--c-muted)' }}>
                      {[fmtBillDate(i.date), `${qtyFmt(i.qty)} ${unit}`, i.purpose].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <p className="text-[13px] font-bold tabular-nums shrink-0" style={{ color: 'var(--c-text)' }}>{money(i.totalCost)}</p>
                </div>
              ))}
            </div>}
      </DetailSection>

      {d.vendors.length > 1 && (
        <DetailSection title="Bought from">
          <div className="flex flex-wrap gap-1.5">
            {d.vendors.map(v => (
              <span key={v.name} className="text-[12px] font-semibold px-2.5 py-1 rounded-full"
                style={{ background: 'var(--c-ghost)', color: 'var(--c-sub)' }}>
                {v.name} · {money(v.cost)}
              </span>
            ))}
          </div>
        </DetailSection>
      )}
    </DetailPage>
  )
}

// ── The two logs ──────────────────────────────────────────────────────────────
// Same shape for both (owner, 7 Dec: "placed better … more details"): one box
// with the period's total and download, then search · period · chips, then the
// rows grouped under a dated heading carrying that group's total. Grouping,
// periods and totals are lib/resourceLogs (tested).

function downloadCsv(rows, name) {
  const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  a.download = `${name}_${localIsoDate()}.csv`
  a.click()
}

// Search box + period dropdown + chips; "Pick dates" opens a from/to pair.
function LogFilters({ rows, defs, quick, setQuick, query, setQuery, placeholder, period, setPeriod, range, setRange }) {
  return (
    <div className="space-y-2">
      <QuickFilters items={rows} defs={defs} value={quick} onChange={setQuick}
        query={query} onQuery={setQuery} placeholder={placeholder}>
        <FilterSelect value={period} onChange={setPeriod} title="Period" className="w-full" options={LOG_PERIODS} />
      </QuickFilters>
      {period === 'custom' && (
        <div className="grid grid-cols-2 gap-2">
          <FRow label="From"><input type="date" className="finput text-xs" value={range.from} max={range.to || undefined}
            onChange={e => setRange(r => ({ ...r, from: e.target.value }))} style={{ padding: '8px 10px' }} /></FRow>
          <FRow label="To"><input type="date" className="finput text-xs" value={range.to} min={range.from || undefined}
            onChange={e => setRange(r => ({ ...r, to: e.target.value }))} style={{ padding: '8px 10px' }} /></FRow>
        </div>
      )}
    </div>
  )
}

// The box's label names the period its figure covers.
const periodTitle = key => key === 'custom' ? 'Chosen dates'
  : (LOG_PERIODS.find(([k]) => k === key)?.[1] || 'All time')

function GroupHead({ label, total, tone }) {
  return (
    <div className="flex items-center justify-between px-1 pt-2">
      <p className="text-[12px] font-bold uppercase tracking-wide" style={{ color: 'var(--c-muted)' }}>{label}</p>
      <p className="text-[12px] font-bold tabular-nums" style={{ color: tone }}>{money(total)}</p>
    </div>
  )
}

// One state hook for both logs' filters.
function useLogFilters(initialQuery = '') {
  const [quick,  setQuick]  = useState('all')
  const [query,  setQuery]  = useState(initialQuery)
  const [period, setPeriod] = useState('all')
  const [range,  setRange]  = useState({ from: '', to: '' })
  return { quick, setQuick, query, setQuery, period, setPeriod, range, setRange }
}

// ── Purchase Logs ─────────────────────────────────────────────────────────────
function PurchaseLogs({ purchases, inventoryMaster, initialQuery }) {
  const flt = useLogFilters(initialQuery)
  const byId = new Map(inventoryMaster.map(i => [i.id, i]))
  const bounds = periodBounds(flt.period, localIsoDate(), flt.range)
  // Each line carries its item's name and category, so search and the
  // category chips can read them.
  const rows = purchases
    .map(p => {
      const it = byId.get(p.itemId)
      return { ...p, itemName: it?.name || '', unit: it?.unit || '', category: it?.category || 'other' }
    })
    .filter(p => inBounds(p.date, bounds) && matchesQuery(p, flt.query, ['itemName', 'vendor', 'invoiceNo']))
  const shown  = applyQuick(rows, CAT_CHIPS, flt.quick)
  const tot    = logTotals(shown, 'vendor')
  const docs   = groupBills(shown)
  const months = groupByPeriod(docs, 'month')

  const download = () => downloadCsv([
    // Bill Date and Entered are separate columns so the owner can sort on the
    // gap in Excel — that is how the July-filed-as-August batch was found.
    ['Bill Date', 'Entered', 'Item', 'Category', 'Qty', 'Unit', 'Rate', 'Total', 'Vendor', 'Invoice No'],
    ...shown.map(p => [p.date, (p.entryDate || '').slice(0, 10), p.itemName, CAT_LABEL[p.category] || '',
      p.qty, p.unit, p.unitPrice, p.totalCost, p.vendor, p.invoiceNo || '']),
  ], 'purchases')

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-2 pb-6">
      <SummaryBox label={periodTitle(flt.period)}
        value={money(tot.total)}
        side={[
          { label: 'Bills', value: docs.length },
          { label: 'Vendors', value: tot.distinct },
        ]}
        actions={[{ icon: Download, label: 'Download CSV', onClick: download }]} />
      <LogFilters rows={rows} defs={CAT_CHIPS} placeholder="Item, vendor, bill no." {...flt} />

      {months.length === 0 && <p className="text-center text-[var(--c-faint)] text-sm py-8">No purchases</p>}
      {months.map(m => (
        <div key={m.key} className="space-y-2">
          <GroupHead label={m.label} total={m.total} tone="#8A9A5B" />
          {m.rows.map(g => g.type === 'bill'
            ? <BillCard key={g.key} g={g} />
            : <BillCard key={g.key} g={{ ...g, vendor: g.purchase.vendor, invoiceNo: g.purchase.invoiceNo,
                date: g.purchase.invoiceDate || g.purchase.date, entryDate: g.purchase.entryDate,
                billFileUrl: g.purchase.billImagePath, items: [g.purchase] }} />)}
        </div>
      ))}
    </div>
  )
}

// A bill: vendor and total on top, its reference and lines beneath.
function BillCard({ g }) {
  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: 'var(--c-nav)', borderColor: 'var(--c-border)' }}>
      <div className="px-3.5 py-2.5 flex items-start gap-2.5">
        <span className="w-8 h-8 shrink-0 rounded-lg flex items-center justify-center mt-0.5"
          style={{ background: '#8A9A5B1F', color: '#8A9A5B' }}>
          <ShoppingCart size={15} />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold truncate" style={{ color: 'var(--c-text)' }}>{g.vendor || '—'}</p>
          <div className="flex items-center gap-x-2 gap-y-0.5 flex-wrap text-[12px]" style={{ color: 'var(--c-faint)' }}>
            <span>{billRef(g.invoiceNo, g.date)}</span>
            {entryDiffers(g.date, g.entryDate) && (
              <span style={{ color: '#BA7517' }} title="The bill carries a different date from the day it was entered">
                entered {fmtBillDate(g.entryDate)}
              </span>
            )}
            {g.billFileUrl && <Attachment variant="chip" value={g.billFileUrl} icon="📎" name="Bill" />}
          </div>
        </div>
        <p className="text-[15px] font-bold tabular-nums shrink-0" style={{ color: 'var(--c-text)' }}>{money(g.total)}</p>
      </div>
      <div className="border-t divide-y" style={{ borderColor: 'var(--c-border)' }}>
        {g.items.map(p => (
          <div key={p.id} className="px-3.5 py-2 flex items-center gap-2" style={{ borderColor: 'var(--c-border)' }}>
            <span className="text-[13px] leading-none shrink-0">{CAT_EMOJI[p.category] || '📦'}</span>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-medium truncate" style={{ color: 'var(--c-text)' }}>{p.itemName || '—'}</p>
              <p className="text-[12px] tabular-nums" style={{ color: 'var(--c-muted)' }}>{p.qty} {p.unit} @ ₹{p.unitPrice}</p>
            </div>
            <p className="text-[13px] font-semibold tabular-nums shrink-0" style={{ color: 'var(--c-sub)' }}>{money(p.totalCost)}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Issue Logs ────────────────────────────────────────────────────────────────
const STAGE_LABEL = { active: 'Active crop', preparation: 'Preparation', farm_wide: 'Farm-wide' }
const STAGE_COLOR = { active: '#8A9A5B', preparation: '#BA7517', farm_wide: '#4169E1' }

function IssueLogs({ issues, inventoryMaster, plots, initialQuery }) {
  const flt = useLogFilters(initialQuery)
  const byId = new Map(inventoryMaster.map(i => [i.id, i]))
  const bounds = periodBounds(flt.period, localIsoDate(), flt.range)
  const rows = issues
    .map(i => {
      const it = byId.get(i.itemId)
      const plot = plots.find(p => p.id === i.plotId)
      return { ...i, itemName: it?.name || '', unit: it?.unit || '', category: it?.category,
               plotName: plot?.name || i.plotLabel || '' }
    })
    .filter(i => inBounds(i.date, bounds) && matchesQuery(i, flt.query, ['itemName', 'plotName', 'purpose']))
  const shown = applyQuick(rows, STAGE_CHIPS, flt.quick)
  const tot   = logTotals(shown, 'plotName')
  const days  = groupByPeriod(shown, 'day')

  const download = () => downloadCsv([
    ['Date', 'Item', 'Category', 'Qty', 'Unit', 'WAC at Issue', 'Total Cost', 'Plot', 'Stage', 'Purpose'],
    ...shown.map(i => [i.date, i.itemName, CAT_LABEL[i.category] || '', i.qty, i.unit, i.unitCost, i.totalCost,
      i.plotName, STAGE_LABEL[i.stage] || i.stage, i.purpose || '']),
  ], 'issues')

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-2 pb-6">
      <SummaryBox tone="#4169E1" label={periodTitle(flt.period)}
        value={money(tot.total)}
        side={[
          { label: 'Issues', value: tot.count },
          { label: 'Plots', value: tot.distinct },
        ]}
        actions={[{ icon: Download, label: 'Download CSV', onClick: download }]} />
      <LogFilters rows={rows} defs={STAGE_CHIPS} placeholder="Item, plot, purpose" {...flt} />

      {days.length === 0 && <p className="text-center text-[var(--c-faint)] text-sm py-8">No issues</p>}
      {days.map(d => (
        <div key={d.key} className="space-y-1.5">
          <GroupHead label={d.label} total={d.total} tone="#4169E1" />
          <div className="rounded-2xl border divide-y overflow-hidden" style={{ background: 'var(--c-nav)', borderColor: 'var(--c-border)' }}>
            {d.rows.map(i => {
              const color = STAGE_COLOR[i.stage] || '#888888'
              const Icon  = STAGE_ICON[i.stage] || Package
              return (
                <div key={i.id} className="px-3.5 py-2.5 flex items-start gap-2.5" style={{ borderColor: 'var(--c-border)' }}>
                  <span className="w-8 h-8 shrink-0 rounded-lg flex items-center justify-center"
                    style={{ background: `${color}1F`, color }} title={STAGE_LABEL[i.stage] || i.stage}>
                    <Icon size={15} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>{i.itemName || '—'}</p>
                    <p className="text-[12px] truncate" style={{ color: 'var(--c-muted)' }}>
                      {i.plotName || '—'} · {i.qty} {i.unit} @ ₹{i.unitCost}
                    </p>
                    {i.purpose && <p className="text-[12px] italic truncate" style={{ color: 'var(--c-faint)' }}>{i.purpose}</p>}
                  </div>
                  <p className="text-[13px] font-bold tabular-nums shrink-0" style={{ color: 'var(--c-text)' }}>{money(i.totalCost)}</p>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}


// ── Shared ────────────────────────────────────────────────────────────────────
function Modal({ title, subtitle, onClose, children }) {
  // The shared form sheet (7 Dec) — rises from below with one clean heading.
  // It brings its own back-gesture trap, so no useBackClose here.
  return (
    <FormSheet title={title} subtitle={subtitle} onClose={onClose} dismissOnBackdrop>
      {children}
    </FormSheet>
  )
}

function FRow({ label, children }) {
  return <div><label className="text-xs font-medium text-[var(--c-sub)] block mb-1.5">{label}</label>{children}</div>
}

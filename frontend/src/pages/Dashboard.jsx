import React, { useState, useEffect } from 'react'
import { AppLauncher } from '@capacitor/app-launcher'
import { format, differenceInDays } from 'date-fns'
import { useAuthStore } from '../store/auth'
import { useAppStore } from '../store'
import { supabase } from '../lib/supabase'
import { summarizeCropPnl } from '../lib/farmOverview'
import { cropSheet, plotSheet, livestockSheet, labourSheet, stockSheet } from '../lib/overviewSheet'
import { isPet } from './livestock/ui'
import StatGrid from '../components/StatGrid'
import Attachment from '../components/Attachment'
import SetupChecklist from '../components/SetupChecklist'
import PageHeader from '../components/PageHeader'

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmt(n) {
  if (!n) return '₹0'
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)}Cr`
  if (n >= 100000)   return `₹${(n / 100000).toFixed(2)}L`
  if (n >= 1000)     return `₹${(n / 1000).toFixed(1)}k`
  return `₹${Math.round(n)}`
}

function fmtK(n) {
  if (!n) return '₹0'
  if (n >= 100000) return `${(n / 100000).toFixed(1)}L`
  if (n >= 1000)   return `${(n / 1000).toFixed(1)}k`
  return `${Math.round(n)}`
}

function fmtQtl(n) {
  if (!n || n === 0) return '0 qtl'
  return `${n % 1 === 0 ? n : n.toFixed(1)} qtl`
}

function getStorageUrl(path) {
  if (!path) return null
  return supabase.storage.from('farm-photos').getPublicUrl(path).data.publicUrl
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function Card({ title, subtitle, children, noPad }) {
  return (
    <div className="bg-[var(--c-nav)] rounded-card border border-[var(--c-border)] overflow-hidden">
      <div className="flex items-baseline justify-between px-4 pt-4 pb-3 border-b border-[var(--c-border)]">
        <h3 className="text-xs font-bold uppercase tracking-widest text-[var(--c-sub)]">{title}</h3>
        {subtitle && <span className="text-[12px] text-[var(--c-faint)]">{subtitle}</span>}
      </div>
      <div className={noPad ? '' : 'p-4'}>{children}</div>
    </div>
  )
}

function KpiCard({ label, value, sub, color }) {
  return (
    <div className="bg-[var(--c-nav)] rounded-card border border-[var(--c-border)] p-3 flex flex-col gap-0.5">
      <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--c-muted)]">{label}</p>
      <p className="text-[18px] font-black leading-none mt-0.5" style={{ color }}>{value}</p>
      {sub && <p className="text-[11px] text-[var(--c-faint)] leading-tight">{sub}</p>}
    </div>
  )
}

function ProgressBar({ pct, color }) {
  return (
    <div className="h-1.5 rounded-full bg-[var(--c-ghost)] overflow-hidden">
      <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(pct, 100)}%`, background: color }} />
    </div>
  )
}

function StatusBadge({ status }) {
  const map = {
    paid:    { label: 'Paid',    cls: 'bg-[#8A9A5B]/20 text-[#8A9A5B]' },
    pending: { label: 'Pending', cls: 'bg-[#BA7517]/20 text-[#BA7517]' },
    partial: { label: 'Partial', cls: 'bg-[#8A9A5B]/15 text-[#8A9A5B]' },
  }
  const m = map[status] || map.pending
  return <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${m.cls}`}>{m.label}</span>
}

// ── Mill Ledger ────────────────────────────────────────────────────────────────

function CaneMillLedger({ harvestSessions, sales, buyers }) {
  const activeBuyers = buyers.filter(b => sales.some(s => s.buyerId === b.id))
  const [activeTab, setActiveTab] = useState(activeBuyers[0]?.id || null)
  if (!activeBuyers.length) return null

  const currentBuyer = activeBuyers.find(b => b.id === activeTab) || activeBuyers[0]
  const bSales     = sales.filter(s => s.buyerId === currentBuyer.id)
  const sessionIds = new Set(bSales.map(s => s.sessionId))
  const bSessions  = harvestSessions.filter(s => sessionIds.has(s.id))

  const rows = []
  bSessions.forEach(sess => {
    const sale = bSales.find(s => s.sessionId === sess.id)
    rows.push({
      date: sess.date, type: 'supply',
      label: `Parchi ${sess.parchiNumber || '—'}`,
      sub: sale?.buyerName || currentBuyer.name,
      qtl: sess.qtyQtl,
      dr: sale?.grossAmount || 0, cr: 0,
      docPath: sess.parchiAttachmentPath,
    })
    if (sale?.paymentStatus === 'paid' && sale.netAmount > 0) {
      rows.push({
        date: sale.paymentDate || sale.date, type: 'payment',
        label: 'Payment received',
        sub: sale.deductions > 0 ? `Deductions: ₹${Math.round(sale.deductions).toLocaleString('en-IN')}` : 'Full payment',
        qtl: null, dr: 0, cr: sale.netAmount,
        docPath: sale.paymentAttachmentPath,
      })
    }
  })
  rows.sort((a, b) => (a.date || '').localeCompare(b.date || ''))

  let balance = 0
  const ledger = rows.map(r => { balance += r.dr - r.cr; return { ...r, balance } })
  const totalDr  = ledger.filter(r => r.dr > 0).reduce((n, r) => n + r.dr, 0)
  const totalCr  = ledger.filter(r => r.cr > 0).reduce((n, r) => n + r.cr, 0)
  const totalQtl = bSessions.reduce((n, s) => n + (s.qtyQtl || 0), 0)

  return (
    <Card title="Mill Ledger (Cane)" subtitle="Dr / Cr accounting">
      <div className="flex gap-2 mb-4 -mt-1">
        {activeBuyers.map(b => (
          <button key={b.id} onClick={() => setActiveTab(b.id)}
            className={`text-[12px] font-bold px-3 py-1.5 rounded-full border transition-colors ${
              activeTab === b.id
                ? 'bg-[#8A9A5B] border-[#8A9A5B] text-white'
                : 'border-[var(--c-border)] text-[var(--c-muted)] bg-[var(--c-ghost)]'
            }`}>{b.name.split(' ')[0]}</button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="bg-[var(--c-ghost)] rounded-xl p-2.5 text-center border border-[var(--c-border)]">
          <p className="text-[10px] text-[var(--c-muted)] uppercase tracking-wider">Supplied</p>
          <p className="text-sm font-black text-[var(--c-text)] mt-0.5">{fmtQtl(totalQtl)}</p>
        </div>
        <div className="bg-[#E24B4A]/10 rounded-xl p-2.5 text-center border border-[#E24B4A]/20">
          <p className="text-[10px] text-[#E24B4A] uppercase tracking-wider">Total Dr</p>
          <p className="text-sm font-black text-[#E24B4A] mt-0.5">{fmtK(totalDr)}</p>
        </div>
        <div className="bg-[#8A9A5B]/10 rounded-xl p-2.5 text-center border border-[#8A9A5B]/20">
          <p className="text-[10px] text-[#8A9A5B] uppercase tracking-wider">Total Cr</p>
          <p className="text-sm font-black text-[#8A9A5B] mt-0.5">{fmtK(totalCr)}</p>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--c-border)] overflow-hidden">
        <div className="grid bg-[var(--c-ghost)] px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[var(--c-muted)]"
          style={{ gridTemplateColumns: '48px 1fr 48px 48px 54px 18px' }}>
          <span>Date</span><span>Particulars</span>
          <span className="text-right">Dr</span><span className="text-right">Cr</span>
          <span className="text-right">Balance</span><span/>
        </div>

        {ledger.length === 0 && (
          <p className="text-xs text-[var(--c-faint)] px-3 py-4 text-center">No entries</p>
        )}

        {ledger.map((row, i) => {
          const docUrl   = getStorageUrl(row.docPath)
          const isPay    = row.type === 'payment'
          return (
            <div key={i}
              className="grid items-center px-3 py-2.5 border-t border-[var(--c-border)]"
              style={{ gridTemplateColumns: '48px 1fr 48px 48px 54px 18px', background: isPay ? 'rgba(138,154,91,0.04)' : undefined }}>
              <span className="text-[11px] text-[var(--c-faint)]">
                {row.date ? row.date.slice(5).replace('-', '/') : '—'}
              </span>
              <div className="min-w-0">
                <p className={`text-[12px] font-semibold truncate ${isPay ? 'text-[#8A9A5B]' : 'text-[var(--c-text)]'}`}>{row.label}</p>
                <p className="text-[10px] text-[var(--c-faint)] truncate">{row.sub}</p>
              </div>
              <span className="text-[12px] text-right text-[#E24B4A] font-mono">{row.dr > 0 ? fmtK(row.dr) : ''}</span>
              <span className="text-[12px] text-right text-[#8A9A5B] font-mono">{row.cr > 0 ? fmtK(row.cr) : ''}</span>
              <span className={`text-[12px] text-right font-mono font-bold ${row.balance > 0 ? 'text-[#BA7517]' : 'text-[#8A9A5B]'}`}>
                {fmtK(Math.abs(row.balance))}{row.balance > 0 ? ' Dr' : row.balance < 0 ? ' Cr' : ''}
              </span>
              <span className="text-center text-[13px]">
                {docUrl && <Attachment variant="chip" value={docUrl} icon={isPay ? '🧾' : '📄'} name="" />}
              </span>
            </div>
          )
        })}

        {ledger.length > 0 && (
          <div className="grid items-center px-3 py-2.5 border-t-2 border-[var(--c-border)] bg-[var(--c-ghost)]"
            style={{ gridTemplateColumns: '48px 1fr 48px 48px 54px 18px' }}>
            <span/><span className="text-[11px] font-bold text-[var(--c-sub)] uppercase">Totals</span>
            <span className="text-[12px] text-right text-[#E24B4A] font-mono font-bold">{fmtK(totalDr)}</span>
            <span className="text-[12px] text-right text-[#8A9A5B] font-mono font-bold">{fmtK(totalCr)}</span>
            <span className={`text-[12px] text-right font-mono font-black ${balance > 0 ? 'text-[#BA7517]' : 'text-[#8A9A5B]'}`}>
              {fmtK(Math.abs(balance))}{balance > 0 ? ' Dr' : balance < 0 ? ' Cr' : ''}
            </span>
            <span/>
          </div>
        )}
      </div>
    </Card>
  )
}

// ── The overview sheet: one table per kind, real column heads, a totals row ──
// Columns are fixed-width figures beside a name column that truncates, so a
// six-column table still fits a 360px phone (owner, 7 Dec: "better overview
// sheet with proper columns for all kinds of overviews").
//   cols  [{ label, w, align? }]   first column is the name (w ignored → 1fr)
//   rows  [{ key, cells: [node…], sub?, onClick?, expanded? }]
//   total [node…]
function SheetTable({ emoji, color = '#8A9A5B', title, meta, cols, rows, total, empty }) {
  const template = ['minmax(0,1fr)', ...cols.slice(1).map(c => `${c.w}px`)].join(' ')
  const cellCls = (i) => `min-w-0 ${i === 0 ? 'text-left' : 'text-right'} tabular-nums`
  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--c-card)', border: '0.5px solid var(--c-border)' }}>
      <div className="flex items-center gap-2.5 px-3 pt-3 pb-2.5">
        <span className="shrink-0 w-[30px] h-[30px] rounded-xl flex items-center justify-center text-[15px]"
          style={{ background: `${color}1F` }}>{emoji}</span>
        <div className="flex-1 min-w-0">
          <div className="text-[14px] font-bold truncate" style={{ color: 'var(--c-text)' }}>{title}</div>
          {meta && <div className="text-[11px] truncate" style={{ color: 'var(--c-faint)' }}>{meta}</div>}
        </div>
      </div>
      <div className="grid gap-x-1.5 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wide"
        style={{ gridTemplateColumns: template, background: 'var(--c-ghost)', color: 'var(--c-muted)',
                 borderTop: '0.5px solid var(--c-border)', borderBottom: '0.5px solid var(--c-border)' }}>
        {cols.map((c, i) => <span key={c.label} className={`${cellCls(i)} truncate`}>{c.label}</span>)}
      </div>
      {rows.length === 0 && (
        <p className="text-xs text-center py-4" style={{ color: 'var(--c-faint)' }}>{empty || 'Nothing yet'}</p>
      )}
      {rows.map(r => (
        <React.Fragment key={r.key}>
          <div onClick={r.onClick}
            className={`grid gap-x-1.5 items-center px-2.5 py-2 border-b ${r.onClick ? 'cursor-pointer active:opacity-70' : ''}`}
            style={{ gridTemplateColumns: template, borderColor: 'var(--c-border)' }}>
            {r.cells.map((cell, i) => (
              <div key={i} className={cellCls(i)}>
                {i === 0 ? (
                  <>
                    <div className="text-[12px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>{cell}</div>
                    {r.sub && <div className="text-[10px] truncate" style={{ color: 'var(--c-faint)' }}>{r.sub}</div>}
                  </>
                ) : (
                  <span className="text-[11px] font-semibold whitespace-nowrap">{cell}</span>
                )}
              </div>
            ))}
          </div>
          {r.expanded}
        </React.Fragment>
      ))}
      {total && rows.length > 0 && (
        <div className="grid gap-x-1.5 items-center px-2.5 py-2"
          style={{ gridTemplateColumns: template, background: 'var(--c-ghost)' }}>
          {total.map((cell, i) => (
            <div key={i} className={cellCls(i)}>
              <span className={`${i === 0 ? 'text-[11px] uppercase tracking-wide' : 'text-[11px]'} font-bold whitespace-nowrap`}
                style={i === 0 ? { color: 'var(--c-sub)' } : undefined}>{cell}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// A figure in a sheet cell, coloured. `signed` adds + / − for a margin.
const Fig = ({ v, color, signed: sg = false, dashZero = true }) => {
  const n = Number(v || 0)
  if (dashZero && !n) return <span style={{ color: 'var(--c-faint)' }}>—</span>
  const text = sg ? `${n < 0 ? '−' : '+'}${fmt(Math.abs(n))}` : fmt(n)
  return <span style={{ color: color || 'var(--c-text)' }}>{text}</span>
}
const tone = (n) => (n >= 0 ? '#8A9A5B' : '#E24B4A')
const titleWord = (s) => String(s || '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())

// ── Main Dashboard ─────────────────────────────────────────────────────────────

// embedded: the Ledger's Overview tab (7 Dec — Reports and the Ledger were two
// money screens; this is now one tab of the other). The Ledger draws the head
// and owns the scroll, so this renders only its cards.
export default function Dashboard({ embedded = false }) {
  const now = new Date()
  const { profile } = useAuthStore()
  const {
    plots, cropMaster, cropCycles,
    harvestSessions, sales, buyers, partners,
    issues, labourLogs, inventoryMaster,
    livestockMaster, todayAttendance,
    cropPnl, loadCropPnl, livestockPnl = [], salaryDues = [],
  } = useAppStore()

  const [expandedPartnerId, setExpandedPartnerId] = useState(null)
  const [expandedCycleId,   setExpandedCycleId]   = useState(null)

  // The money cards read v_crop_pnl, which the app-wide load does not fetch —
  // only the Ledger did until now.
  useEffect(() => { loadCropPnl() }, [])

  // ── Header meta ──
  const hour      = now.getHours()
  const greeting  = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const firstName = profile?.full_name?.split(' ')[0] || 'Vipul'
  const totalAcres    = plots.reduce((n, p) => n + (Number(p.area_acres) || 0), 0)
  const activeCycles  = cropCycles.filter(c => c.status === 'active')
  const presentToday  = Object.values(todayAttendance).filter(a => a.status === 'present').length

  // ── Farm-wide money picture — whole crop cycles, no financial year ──
  // Spent / billed / expected all come from v_crop_pnl: the same rows the
  // Ledger's crop tables render, so the two screens agree by construction.
  const overview = summarizeCropPnl(cropPnl)

  // Paid vs pending stays on the sales rows — the view's revenue is billed
  // net, and does not know what has actually been received.
  const revPaid    = sales.filter(s => s.paymentStatus === 'paid').reduce((n, s) => n + s.netAmount, 0)
  const revPending = sales.filter(s => s.paymentStatus !== 'paid').reduce((n, s) => n + s.grossAmount, 0)

  // ── The sheets (lib/overviewSheet.js — grouping only, same sources) ──
  const crops     = cropSheet(cropPnl, { sales, harvestSessions })
  const plotRows  = plotSheet(cropPnl, { sales, harvestSessions })
  const stock     = livestockSheet(livestockPnl, isPet, livestockMaster)
  const labour    = labourSheet(salaryDues)
  const inventory = stockSheet(inventoryMaster)
  const cropEmoji = (name) => cropMaster.find(c => c.name === name)?.emoji || '🌱'

  // ── Diesel item IDs (category = 'fuel') ──
  const dieselItemIds = new Set(
    inventoryMaster.filter(i => i.category === 'fuel').map(i => i.id)
  )

  // Per-cycle expense breakdown for an expanded plot row. Diesel/inventory/
  // labour need the raw rows (the view has no fuel split); opening cost comes
  // from the view so an itemised breakup supersedes the crop_cycles lump.
  const cropPnlByCycle = new Map(cropPnl.map(r => [r.cycle_id, r]))
  const getCycleExp = (cycleId) => {
    const ci = issues.filter(i => i.cropCycleId === cycleId
      && i.purpose !== 'stock_correction' && i.purpose !== 'historical_correction')
    const cl = labourLogs.filter(l => l.cropCycleId === cycleId)
    const diesel    = ci.filter(i => dieselItemIds.has(i.itemId)).reduce((n, i) => n + i.totalCost, 0)
    const inventory = ci.filter(i => !dieselItemIds.has(i.itemId)).reduce((n, i) => n + i.totalCost, 0)
    const labour    = cl.reduce((n, l) => n + l.totalCost, 0)
    const opening   = Number(cropPnlByCycle.get(cycleId)?.opening_cost || 0)
    return { diesel, inventory, labour, opening }
  }

  // ── Partners sorted: Vipul first, then alphabetical ──
  const sortedPartners = [...partners].sort((a, b) => {
    if (a.name.toLowerCase().includes('vipul')) return -1
    if (b.name.toLowerCase().includes('vipul')) return 1
    return a.name.localeCompare(b.name)
  })

  // ── Upcoming harvests ──
  const upcoming = activeCycles
    .filter(c => c.harvestDate)
    .map(c => ({ cycle: c, crop: cropMaster.find(cr => cr.id === c.cropId), days: differenceInDays(new Date(c.harvestDate), now) }))
    .filter(({ days }) => days >= -5 && days <= 180)
    .sort((a, b) => a.days - b.days)
    .slice(0, 6)

  // The CCTV app shortcut — in the head on its own page, atop the tab when embedded.
  const liveBtn = (
        <button
          onClick={async () => {
            try { await AppLauncher.openUrl({ url: 'package:com.mm.android.direct.g_CMOB_XU' }) }
            catch { window.open('https://play.google.com/store/apps/details?id=com.mm.android.direct.g_CMOB_XU', '_blank') }
          }}
          className="flex items-center gap-1.5 bg-[#E24B4A]/15 border border-[#E24B4A]/30 rounded-xl px-3 py-2 active:scale-95 transition-transform shrink-0"
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E24B4A] opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#E24B4A]" />
          </span>
          <span className="text-[13px] font-bold text-[#E24B4A] tracking-widest">LIVE</span>
          <span className="text-sm">📹</span>
        </button>
  )

  const CROP_COLS = [
    { label: 'Crop' }, { label: 'Ac', w: 26 }, { label: 'Spent', w: 46 },
    { label: 'Exp.', w: 46 }, { label: 'Recd', w: 40 }, { label: 'Margin', w: 52 },
  ]
  const moneyCells = (r) => [
    (r.acres || 0).toFixed(1),
    <Fig v={r.spent} color="#E24B4A" />,
    <Fig v={r.expected} />,
    <Fig v={r.received} color="#8A9A5B" />,
    <Fig v={r.net} color={tone(r.net)} signed dashZero={false} />,
  ]

  return (
    <div className={embedded ? '' : 'h-full overflow-y-auto pb-10'} style={embedded ? undefined : { background: 'var(--c-bg)' }}>

      {/* The shared page head, held sticky by this wrapper because the whole
          page scrolls (PageHeader itself carries no background). */}
      {!embedded && <div className="sticky top-0 z-10" style={{ background: 'var(--c-bg)' }}>
      <PageHeader
        eyebrow={`${greeting}, ${firstName}`}
        title="Reports"
        subtitle={`${format(now, 'EEE d MMM yyyy')} · ${totalAcres.toFixed(1)} ac · ${activeCycles.length} running${presentToday > 0 ? ` · ${presentToday} present` : ''}`}
        actions={liveBtn} />
      </div>}

      <div className={embedded ? 'space-y-3 pt-3' : 'px-4 pt-4 space-y-3'}>

        {/* Embedded, the drawer's sheet-only checklist serves; the setup card is Field's */}
        {embedded ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider px-1" style={{ color: 'var(--c-faint)' }}>
              Whole Cycles · Sowing To Sale
            </span>
            {liveBtn}
          </div>
        ) : <SetupChecklist />}

        {/* ── Head figures — whole cycles, sowing to sale, no FY ── */}
        <StatGrid items={[
          { label: 'Expected', value: fmt(overview.expected), color: '#4169E1' },
          { label: 'Received', value: fmt(revPaid), color: '#8A9A5B' },
          { label: 'Pending',  value: fmt(revPending), color: revPending > 0 ? '#BA7517' : '#8A9A5B',
            sub: `${sales.filter(s => s.paymentStatus !== 'paid').length} invoices` },
        ]} />
        <StatGrid items={[
          /* Same rupees as the Ledger's crop tables (both read v_crop_pnl). */
          { label: 'Spent On Crops', value: fmt(overview.spent), color: '#E24B4A',
            sub: overview.openingCost > 0 ? `incl. ${fmt(overview.openingCost)} pre-app` : undefined },
          /* Forward-looking on purpose: expected − spent. */
          { label: 'Net If Sold', value: `${overview.net < 0 ? '−' : ''}${fmt(Math.abs(overview.net))}`,
            color: overview.net >= 0 ? '#8A9A5B' : '#E24B4A' },
        ]} />

        {/* ── Crops ── */}
        <SheetTable emoji="🌾" color="#8A9A5B" title="Crops"
          meta={`${crops.rows.length} crops · ${overview.cycles} cycles`}
          cols={CROP_COLS}
          rows={crops.rows.map(r => ({
            key: r.name,
            cells: [r.name, ...moneyCells(r)],
            sub: `${cropEmoji(r.name)} ${r.cycles} ${r.cycles === 1 ? 'plot' : 'plots'}`,
          }))}
          total={['Total', ...moneyCells(crops.total)]}
          empty="No crop cycles yet" />

        {/* ── Plots — tap a row for its cost breakup ── */}
        <SheetTable emoji="📍" color="#BA7517" title="Plots"
          meta="Tap a plot for its cost split"
          cols={[{ label: 'Plot' }, ...CROP_COLS.slice(1)]}
          rows={plotRows.rows.map(r => {
            const open = expandedCycleId === r.cycleId
            const exp  = open ? getCycleExp(r.cycleId) : null
            return {
              key: r.cycleId || `${r.name}-${r.crop}`,
              cells: [r.name, ...moneyCells(r)],
              sub: [r.crop, r.status && r.status !== 'active' ? titleWord(r.status) : null].filter(Boolean).join(' · '),
              onClick: () => setExpandedCycleId(open ? null : r.cycleId),
              expanded: open && (
                <div className="grid gap-px border-b" style={{
                  background: 'var(--c-border)', borderColor: 'var(--c-border)',
                  gridTemplateColumns: `repeat(${exp.opening > 0 ? 4 : 3}, minmax(0,1fr))` }}>
                  {[
                    { label: 'Labour',    value: exp.labour,    color: '#BA7517' },
                    { label: 'Inputs',    value: exp.inventory, color: '#E24B4A' },
                    { label: 'Diesel',    value: exp.diesel,    color: '#6B5B3E' },
                    ...(exp.opening > 0 ? [{ label: 'Pre-App', value: exp.opening, color: '#64748B' }] : []),
                  ].map(({ label, value, color }) => (
                    <div key={label} className="px-2 py-2 text-center" style={{ background: 'var(--c-ghost)' }}>
                      <p className="text-[10px] uppercase tracking-wide" style={{ color: 'var(--c-faint)' }}>{label}</p>
                      <p className="text-[12px] font-bold tabular-nums" style={{ color: value > 0 ? color : 'var(--c-muted)' }}>
                        {fmt(value)}
                      </p>
                    </div>
                  ))}
                </div>
              ),
            }
          })}
          total={['Total', ...moneyCells(plotRows.total)]}
          empty="No crop cycles yet" />

        {/* ── Livestock (pets excluded) ── */}
        <SheetTable emoji="🐄" color="#4169E1" title="Livestock"
          meta="By species · pets excluded"
          cols={[{ label: 'Species' }, { label: 'Head', w: 38 }, { label: 'Cost', w: 52 },
                 { label: 'Revenue', w: 54 }, { label: 'Net', w: 54 }]}
          rows={stock.rows.map(r => ({
            key: r.name,
            cells: [titleWord(r.name), r.head,
              <Fig v={r.cost} color="#E24B4A" />, <Fig v={r.revenue} color="#8A9A5B" />,
              <Fig v={r.net} color={tone(r.net)} signed dashZero={false} />],
          }))}
          total={['Total', stock.total.head,
            <Fig v={stock.total.cost} color="#E24B4A" />, <Fig v={stock.total.revenue} color="#8A9A5B" />,
            <Fig v={stock.total.net} color={tone(stock.total.net)} signed dashZero={false} />]}
          empty="No animals with figures yet" />

        {/* ── Labour khata — two sides, never netted ── */}
        <SheetTable emoji="👷" color="#BA7517" title="Labour"
          meta="Earned to date · balances today"
          cols={[{ label: 'Type' }, { label: 'Count', w: 40 }, { label: 'Earned', w: 52 },
                 { label: 'We Owe', w: 54 }, { label: 'They Owe', w: 60 }]}
          rows={labour.rows.map(r => ({
            key: r.name,
            cells: [r.name, r.workers, <Fig v={r.earned} />,
              <Fig v={r.farmOwes} color="#8A9A5B" />, <Fig v={r.workersOwe} color="#E24B4A" />],
          }))}
          total={['Total', labour.total.workers, <Fig v={labour.total.earned} />,
            <Fig v={labour.total.farmOwes} color="#8A9A5B" />, <Fig v={labour.total.workersOwe} color="#E24B4A" />]}
          empty="No workers on the khata" />

        {/* ── Stock on the shelf ── */}
        <SheetTable emoji="📦" color="#7c3aed" title="Stock"
          meta="Value at average cost"
          cols={[{ label: 'Category' }, { label: 'Items', w: 40 }, { label: 'Low', w: 36 }, { label: 'Value', w: 64 }]}
          rows={inventory.rows.map(r => ({
            key: r.name,
            cells: [titleWord(r.name), r.items,
              r.low > 0 ? <span style={{ color: '#BA7517' }}>{r.low}</span> : <span style={{ color: 'var(--c-faint)' }}>—</span>,
              <Fig v={r.value} />],
          }))}
          total={['Total', inventory.total.items, inventory.total.low, <Fig v={inventory.total.value} />]}
          empty="No inventory items" />

        {/* ── Upcoming Harvests ── */}
        {upcoming.length > 0 && (
          <Card title="Upcoming Harvests" subtitle={`next ${upcoming.length}`}>
            <div className="space-y-0">
              {upcoming.map(({ cycle, crop, days }) => (
                <div key={cycle.id}
                  className="flex items-center justify-between py-2.5 border-b border-[var(--c-border)] last:border-0">
                  <div className="flex items-center gap-2.5">
                    <span className="text-base">{crop?.emoji || '🌱'}</span>
                    <div>
                      <p className="text-xs font-semibold text-[var(--c-text)]">{crop?.name || '?'}</p>
                      <p className="text-[11px] text-[var(--c-faint)]">
                        {cycle.plotLabel}
                        {cycle.harvestDate ? ` · ${cycle.harvestDate.slice(0, 7)}` : ''}
                      </p>
                    </div>
                  </div>
                  <span className={`text-xs font-black px-2.5 py-1 rounded-xl ${
                    days <= 0  ? 'bg-[#8A9A5B]/20 text-[#8A9A5B]' :
                    days <= 30 ? 'bg-[#BA7517]/20 text-[#BA7517]' :
                    'bg-[var(--c-ghost)] text-[var(--c-text)]'
                  }`}>{days <= 0 ? 'Now' : `${days}d`}</span>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* ── Sugarcane — Partner Payment Status ── */}
        <Card title="Sugarcane — Partner Payments"
          subtitle={`${harvestSessions.length} parchis · tap to expand`}
          noPad>
          {/* Column headers */}
          <div className="grid px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[var(--c-muted)] bg-[var(--c-ghost)] border-b border-[var(--c-border)]"
            style={{ gridTemplateColumns: '1fr 58px 58px 58px 18px' }}>
            <span>Partner</span>
            <span className="text-right">Expected</span>
            <span className="text-right text-[#8A9A5B]">Recd</span>
            <span className="text-right text-[#BA7517]">Due</span>
            <span/>
          </div>

          {sortedPartners.length === 0 && (
            <p className="text-xs text-[var(--c-faint)] text-center py-5">No partners configured</p>
          )}

          {sortedPartners.map((partner) => {
            const pSessions = harvestSessions.filter(s => s.partnerId === partner.id)
            const pSales    = pSessions.flatMap(s => sales.filter(sl => sl.sessionId === s.id))
            const expected  = pSales.reduce((n, s) => n + s.grossAmount, 0)
            const received  = pSales.filter(s => s.paymentStatus === 'paid').reduce((n, s) => n + s.netAmount, 0)
            const pending   = pSales.filter(s => s.paymentStatus !== 'paid').reduce((n, s) => n + s.grossAmount, 0)
            const isExpanded = expandedPartnerId === partner.id
            const hasParcels = pSessions.length > 0

            return (
              <React.Fragment key={partner.id}>
                {/* Summary row */}
                <div
                  onClick={() => hasParcels && setExpandedPartnerId(isExpanded ? null : partner.id)}
                  className={`grid items-center px-3 py-2.5 border-b border-[var(--c-border)] ${hasParcels ? 'cursor-pointer active:bg-[var(--c-ghost)]' : ''} ${isExpanded ? 'bg-[var(--c-ghost)]/50' : ''}`}
                  style={{ gridTemplateColumns: '1fr 58px 58px 58px 18px' }}
                >
                  <div>
                    <p className="text-[13px] font-bold text-[var(--c-text)]">{partner.name.split(' ')[0]}</p>
                    <p className="text-[10px] text-[var(--c-faint)]">
                      {pSessions.length > 0 ? `${pSessions.length} parchi` : 'No entries yet'}
                    </p>
                  </div>
                  <span className="text-[13px] text-right font-mono font-semibold text-[var(--c-text)]">
                    {expected > 0 ? fmtK(expected) : '—'}
                  </span>
                  <span className="text-[13px] text-right font-mono font-semibold text-[#8A9A5B]">
                    {received > 0 ? fmtK(received) : '—'}
                  </span>
                  <span className="text-[13px] text-right font-mono font-semibold text-[#BA7517]">
                    {pending > 0 ? fmtK(pending) : '—'}
                  </span>
                  <span className="text-[12px] text-center text-[var(--c-faint)]">
                    {hasParcels ? (isExpanded ? '▲' : '▼') : ''}
                  </span>
                </div>

                {/* Expanded parchi detail */}
                {isExpanded && (
                  <div className="border-b border-[var(--c-border)] bg-[var(--c-ghost)]/40 px-3 pt-1 pb-2">
                    <div className="grid py-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--c-faint)]"
                      style={{ gridTemplateColumns: '40px 1fr 44px 56px 20px' }}>
                      <span>Date</span><span>Parchi / Mill</span>
                      <span className="text-right">Qtl</span><span className="text-right">Amount</span><span/>
                    </div>

                    {pSessions
                      .slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''))
                      .map(sess => {
                        const sale       = sales.find(s => s.sessionId === sess.id)
                        const buyer      = buyers.find(b => b.id === sale?.buyerId)
                        const isPaid     = sale?.paymentStatus === 'paid'
                        const amount     = isPaid ? sale?.netAmount : sale?.grossAmount
                        const parchiUrl  = getStorageUrl(sess.parchiAttachmentPath)
                        const receiptUrl = getStorageUrl(sale?.paymentAttachmentPath)
                        return (
                          <div key={sess.id}
                            className="grid items-center py-2 border-t border-[var(--c-border)]/60"
                            style={{ gridTemplateColumns: '40px 1fr 44px 56px 20px' }}>
                            <span className="text-[11px] text-[var(--c-faint)]">
                              {sess.date ? sess.date.slice(5).replace('-', '/') : '—'}
                            </span>
                            <div className="min-w-0">
                              <p className="text-[12px] font-semibold text-[var(--c-text)] truncate">
                                {sess.parchiNumber || '—'}
                              </p>
                              <p className="text-[10px] text-[var(--c-faint)] truncate">
                                {buyer?.name?.split(' ').slice(0, 3).join(' ') || sale?.buyerName || '—'}
                              </p>
                            </div>
                            <span className="text-[12px] text-right font-mono text-[var(--c-sub)]">
                              {sess.qtyQtl ? sess.qtyQtl.toFixed(1) : '—'}
                            </span>
                            <div className="text-right">
                              <p className={`text-[12px] font-bold font-mono ${isPaid ? 'text-[#8A9A5B]' : 'text-[#BA7517]'}`}>
                                {amount ? fmtK(amount) : '—'}
                              </p>
                              <StatusBadge status={sale?.paymentStatus || 'pending'} />
                            </div>
                            <div className="flex flex-col items-center gap-0.5">
                              {parchiUrl  && <Attachment variant="chip" value={parchiUrl}  icon="📄" name="" />}
                              {receiptUrl && <Attachment variant="chip" value={receiptUrl} icon="🧾" name="" />}
                            </div>
                          </div>
                        )
                      })}
                  </div>
                )}
              </React.Fragment>
            )
          })}

          {/* Totals footer */}
          {sortedPartners.length > 0 && (
            <div className="grid px-3 py-2.5 bg-[var(--c-ghost)] text-[11px] font-bold"
              style={{ gridTemplateColumns: '1fr 58px 58px 58px 18px' }}>
              <span className="text-[var(--c-sub)] uppercase tracking-wider">Total</span>
              <span className="text-right font-mono text-[var(--c-text)]">{fmtK(sales.reduce((n, s) => n + s.grossAmount, 0))}</span>
              <span className="text-right font-mono text-[#8A9A5B]">{fmtK(revPaid)}</span>
              <span className="text-right font-mono text-[#BA7517]">{fmtK(revPending)}</span>
              <span/>
            </div>
          )}
        </Card>

        {/* ── Mill Accounting Ledger ── */}
        <CaneMillLedger harvestSessions={harvestSessions} sales={sales} buyers={buyers} />

      </div>
    </div>
  )
}

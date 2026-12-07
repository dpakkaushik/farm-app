import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Dashboard from './Dashboard'
import { useAppStore } from '../store'
import { useTreeStore } from '../store/trees'
import { isManager, isAdmin, getActiveFarmRole } from '../store/auth'
import { isPet } from './livestock/ui'
import CashFlowTab from './ledger/CashFlowTab'
import { buildCashFlow } from '../lib/cashflow'
import { annotatePockets } from '../lib/cashPockets'
import {
  isMonth, fyLabel, periodRange, inPeriod, fyOptions, fyMonths,
  monthLabel, periodLabel, periodSlug,
} from '../lib/period'
import { summarizeCropPnl } from '../lib/farmOverview'
import { groupLabourRows, shortDate } from '../lib/labourGroups'
import { salaryMonthRows, salaryTotals } from '../lib/salaryLedger'
import {
  openItemsFor, unsettled, settled, vendorBillsFrom, allocationsForVendor,
  planAllocation, settlementNarration, toAllocationRows,
  monthRangeOptions, monthsByYear, inMonthRange, STATUS_LABEL,
} from '../lib/billSettlement'
import { buildVendorWorkbook } from '../lib/vendorWorkbook'
import { pnlPosition, pendingExpected } from '../lib/pnlHeadline'
import { cleanDescription } from '../lib/expenseRows'
import {
  cashBookByMonth, incomeTotals, incomeSections, incomeStatus,
  expenseGroups, expenseTotals, mergeByCrop, cropMargin, cycleMargin, cropTotals,
} from '../lib/ledgerView'
import { localIsoDate } from '../lib/harvestWindow'
import SelectField from '../components/SelectField'
import PageHeader from '../components/PageHeader'
import StatGrid from '../components/StatGrid'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts'
import {
  Plus, Wallet, AlertCircle, ChevronDown, ChevronRight, ChevronLeft, CheckCircle,
  Download, Pencil, ArrowLeftRight, Sprout, MapPin, PawPrint, Landmark, Banknote,
} from 'lucide-react'
import FormSheet from '../components/FormSheet'

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmt = (n) =>
  '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })

const fmtDate = (d) => {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })
}

// Which pocket a settled row was paid from. Anything bank-shaped reads as Bank,
// the same loose match accountFor() routes the money by — badge and behaviour
// cannot then disagree.
const payModeLabel = (mode) => {
  if (!mode) return ''
  return /bank|upi|cheque|online|neft|rtgs|account/.test(String(mode).toLowerCase())
    ? ' · Bank' : ' · Cash'
}

const MonthLabel = (d) => {
  if (!d) return ''
  return new Date(d).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
}

// Period helpers live in lib/period.js. The `fy` value threaded through this
// page is a period string: 'all' (standing crops — whole cycles, no date cut),
// a start year like '2026' (that FY), or 'YYYY-MM' (that month).

const CATEGORY_LABELS = {
  feed:              'Feed & Fodder',
  veterinary:        'Veterinary',
  labour:            'Outside Labour (Daily)',
  salary:            'Staff & Regular Salary',
  inventory_purchase:'Inventory Purchase',
  vendor_purchase:   'Vendor Purchases',
  capital_purchase:  'Small Tools & Equipment',
  small_equipment:   'Small Tools & Equipment',
  farm_expense:      'General Expenses',
  machinery:         'Machinery / Hired Equipment',
  maintenance:       'Maintenance',
  construction:      'Construction',
  fuel:              'Fuel',
  utilities:         'Utilities',
  administrative:    'Administrative',
  other:             'Other',
}

// Seven tabs collapsed to five. Income/Buyer Khata were the same money seen
// two ways (list vs by-party), as were Expenses/Party Ledger — presenting them
// as rival tabs is exactly what made "why is it in expense AND the khata?" a
// question. Each pair is now one tab with a view toggle.
const TABS = [
  // Overview is what the Reports page was (7 Dec): whole crop cycles, sowing to
  // sale, no FY — so the View control below does not apply to it and hides.
  { id: 'overview', label: 'Overview'  },
  { id: 'summary',  label: 'Summary'   },
  { id: 'cashbook', label: 'Cash Book' },
  { id: 'moneyin',  label: 'Money In'  },
  { id: 'moneyout', label: 'Money Out' },
  { id: 'pnl',      label: 'P&L'       },
]

// ── Card wrapper ──────────────────────────────────────────────────────────────
function Card({ children, className = '' }) {
  return (
    <div className={`rounded-2xl ${/\bp-\d/.test(className) ? '' : 'p-4'} ${className}`}
      style={{ background: 'var(--c-card)', border: '0.5px solid var(--c-border)' }}>
      {children}
    </div>
  )
}

// ── Shared pieces of the redesigned tabs (7 Dec) ──────────────────────────────
const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
// '2026-08-08' → '08 Aug' from the string's own parts — no Date, no UTC shift.
const dayMon = (d) => d ? `${String(d).slice(8, 10)} ${MONTH_ABBR[Number(String(d).slice(5, 7)) - 1] || ''}` : '—'

// A tinted square holding an emoji or an icon — the head of every group.
function IconTile({ emoji, Icon, color = '#8A9A5B', size = 34 }) {
  return (
    <span className="shrink-0 flex items-center justify-center rounded-xl"
      style={{ width: size, height: size, background: `${color}1F`, color, fontSize: size * 0.5 }}>
      {Icon ? <Icon size={size * 0.5} /> : emoji}
    </span>
  )
}

// A small rounded status pill.
const PILL_TONE = {
  good: { bg: 'rgba(138,154,91,0.15)', fg: '#8A9A5B' },
  warn: { bg: 'rgba(186,117,23,0.15)', fg: '#BA7517' },
  bad:  { bg: 'rgba(226,75,74,0.12)',  fg: '#E24B4A' },
  mute: { bg: 'var(--c-ghost)',        fg: 'var(--c-muted)' },
}
function Pill({ tone = 'mute', children }) {
  const t = PILL_TONE[tone] || PILL_TONE.mute
  return (
    <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap"
      style={{ background: t.bg, color: t.fg }}>{children}</span>
  )
}

// A section heading above a group of cards: icon, title, a quiet fact, a figure.
function SectionHead({ Icon, emoji, color, title, meta, right }) {
  return (
    <div className="flex items-center gap-2.5 px-3 pt-3 pb-2.5">
      <IconTile Icon={Icon} emoji={emoji} color={color} size={30} />
      <div className="flex-1 min-w-0">
        <div className="text-[14px] font-bold truncate" style={{ color: 'var(--c-text)' }}>{title}</div>
        {meta && <div className="text-[11px] truncate" style={{ color: 'var(--c-faint)' }}>{meta}</div>}
      </div>
      {right && <div className="shrink-0 text-right">{right}</div>}
    </div>
  )
}

// A small caps label over a block of the page ("Today", "FY 2026-27").
const BlockLabel = ({ children }) => (
  <div className="text-[11px] font-bold uppercase tracking-wider px-1 pt-1" style={{ color: 'var(--c-faint)' }}>
    {children}
  </div>
)

// One list row: a name over a quiet line, the amount and its pill on the right.
function ListRow({ title, meta, amount, amountColor = 'var(--c-text)', pill, onClick, lead, children }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <div className="border-b last:border-b-0" style={{ borderColor: 'var(--c-border)' }}>
      <Tag onClick={onClick} className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left"
        style={onClick ? { background: 'none', border: 'none', cursor: 'pointer' } : undefined}>
        {lead}
        <div className="flex-1 min-w-0">
          <div className="text-[13px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>{title}</div>
          {meta && <div className="text-[11px] truncate" style={{ color: 'var(--c-faint)' }}>{meta}</div>}
        </div>
        <div className="shrink-0 text-right flex flex-col items-end gap-1">
          <span className="text-[13px] font-bold tabular-nums" style={{ color: amountColor }}>{amount}</span>
          {pill}
        </div>
      </Tag>
      {children}
    </div>
  )
}

// ── Modal wrapper ─────────────────────────────────────────────────────────────
function Modal({ title, subtitle, onClose, children }) {
  // The shared form sheet (7 Dec) — rises from below with one clean heading.
  // It brings its own back-gesture trap, so no useBackClose here.
  return (
    <FormSheet title={title} subtitle={subtitle} onClose={onClose} dismissOnBackdrop>
      {children}
    </FormSheet>
  )
}

function Field({ label, children }) {
  return (
    <div className="flex flex-col gap-1 mb-3">
      <label className="text-[13px]" style={{ color: 'var(--c-faint)' }}>{label}</label>
      {children}
    </div>
  )
}

const inputCls = 'w-full px-3 py-2 rounded-xl text-sm outline-none'
const inputStyle = { background: 'var(--c-ghost)', color: 'var(--c-text)', border: '0.5px solid var(--c-border)' }

// ── Add Cash Entry Modal ──────────────────────────────────────────────────────
function AddCashModal({ accounts = [], onClose, onSave }) {
  const today = localIsoDate()
  const [form, setForm] = useState({
    entry_date: today, amount: '', direction: 'in',
    entry_type: 'owner_capital', notes: '',
    account_id: accounts.find(a => a.is_default)?.id || accounts[0]?.id || '',
  })
  const [saving, setSaving] = useState(false)

  const save = async () => {
    if (!form.amount || parseFloat(form.amount) <= 0) return
    setSaving(true)
    try { await onSave(form); onClose() } finally { setSaving(false) }
  }

  return (
    <Modal title="Add Cash Entry" onClose={onClose}>
      <Field label="Date">
        <input type="date" className={inputCls} style={inputStyle} value={form.entry_date}
          onChange={e => setForm(f => ({ ...f, entry_date: e.target.value }))} />
      </Field>
      <Field label="Type">
        <SelectField className={inputCls} style={inputStyle} value={form.direction + ':' + form.entry_type}
          onChange={e => {
            const [dir, typ] = e.target.value.split(':')
            setForm(f => ({ ...f, direction: dir, entry_type: typ }))
          }}>
          <option value="in:owner_capital">Owner adds money (Capital Injection)</option>
          <option value="in:revenue_receipt">Revenue received</option>
          <option value="out:owner_drawing">Owner takes money out (Drawing)</option>
          <option value="out:other_payment">Other payment</option>
        </SelectField>
      </Field>
      {accounts.length > 1 && (
        <Field label="Account">
          <SelectField className={inputCls} style={inputStyle} value={form.account_id}
            onChange={e => setForm(f => ({ ...f, account_id: e.target.value }))}>
            {accounts.map(a => (
              <option key={a.id} value={a.id}>{a.type === 'bank' ? '🏦' : '💵'} {a.name}</option>
            ))}
          </SelectField>
        </Field>
      )}
      <Field label="Amount (₹)">
        <input type="number" placeholder="0" className={inputCls} style={inputStyle}
          value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
      </Field>
      <Field label="Notes (optional)">
        <input type="text" placeholder="e.g. Monthly farm funds" className={inputCls} style={inputStyle}
          value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
      </Field>
      <button disabled={saving || !form.amount}
        onClick={save}
        className="w-full py-2.5 rounded-xl text-sm font-semibold text-white mt-1 disabled:opacity-50"
        style={{ background: '#8A9A5B' }}>
        {saving ? 'Saving…' : 'Save Entry'}
      </button>
    </Modal>
  )
}

// ── Move Money — a transfer between the farm's own accounts ──────────────────
//
// Owner tops up the manager (Bank → Cash), or the cash box is banked. The same
// money changing pockets: two linked rows, nets to zero for the farm, never
// income and never expense. This is the entry the app previously could not
// record at all — the only door was owner_capital, which would have overstated
// both the farm's cash and the owner's stake.
function MoveMoneyModal({ accounts, onClose, onSave }) {
  const today = localIsoDate()
  const bank = accounts.find(a => a.type === 'bank')
  const cash = accounts.find(a => a.type === 'cash')
  // The owner's ask (21 Aug): the common transfer source leads the list; the
  // other five partner accounts stay reachable beneath. Same main-account rule
  // as accountFor('bank') and the Summary card — first bank row is the main.
  const rank = (a) => (a.id === bank?.id ? 0 : a.type === 'cash' ? 1 : 2)
  const ordered = [...accounts].sort((x, y) => rank(x) - rank(y))
  const [form, setForm] = useState({
    // The common case on a farm: owner's bank feeds the manager's cash box.
    fromAccountId: bank?.id || accounts[0]?.id || '',
    toAccountId:   cash?.id || accounts[1]?.id || '',
    amount: '', date: today, notes: '',
  })
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  const valid = form.fromAccountId && form.toAccountId
    && form.fromAccountId !== form.toAccountId
    && parseFloat(form.amount) > 0

  const save = async () => {
    if (!valid) return
    setSaving(true); setErr('')
    try { await onSave(form); onClose() }
    catch (e) { setErr(e.message || 'Transfer failed') }
    finally { setSaving(false) }
  }

  const accountLabel = (a) => `${a.type === 'bank' ? '🏦' : '💵'} ${a.name}${a.id === bank?.id ? ' · main' : ''}`

  return (
    <Modal title="Move Money" onClose={onClose}>
      <p className="text-[12px] mb-3 leading-snug" style={{ color: 'var(--c-faint)' }}>
        Between your own accounts — not income, not expense.
      </p>
      <Field label="From">
        <SelectField className={inputCls} style={inputStyle} value={form.fromAccountId}
          onChange={e => setForm(f => ({ ...f, fromAccountId: e.target.value }))}>
          {ordered.map(a => <option key={a.id} value={a.id}>{accountLabel(a)}</option>)}
        </SelectField>
      </Field>
      <Field label="To">
        <SelectField className={inputCls} style={inputStyle} value={form.toAccountId}
          onChange={e => setForm(f => ({ ...f, toAccountId: e.target.value }))}>
          {ordered.map(a => <option key={a.id} value={a.id}>{accountLabel(a)}</option>)}
        </SelectField>
      </Field>
      {form.fromAccountId === form.toAccountId && (
        <p className="text-[12px] mb-2" style={{ color: '#E24B4A' }}>Pick two different accounts.</p>
      )}
      <Field label="Amount (₹)">
        <input type="number" placeholder="0" className={inputCls} style={inputStyle}
          value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
      </Field>
      <Field label="Date">
        <input type="date" className={inputCls} style={inputStyle} value={form.date}
          onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
      </Field>
      <Field label="Notes (optional)">
        <input type="text" placeholder="e.g. Monthly cash for farm expenses" className={inputCls} style={inputStyle}
          value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
      </Field>
      {err && (
        <div className="text-[12px] mb-2 px-2 py-1.5 rounded-lg"
          style={{ background: 'rgba(226,75,74,0.1)', color: '#E24B4A' }}>{err}</div>
      )}
      <button disabled={saving || !valid} onClick={save}
        className="w-full py-2.5 rounded-xl text-sm font-semibold text-white mt-1 disabled:opacity-50"
        style={{ background: '#8A9A5B' }}>
        {saving ? 'Moving…' : 'Move Money'}
      </button>
    </Modal>
  )
}

// ── Pay Vendor Modal ──────────────────────────────────────────────────────────
//
// The owner, 1 Sep 2026: "lets say we settle 50000 and there was one 50000 bill
// and two 20k bills and one 10k bill — how app will know which bill to clear?"
//
// It cannot know, so it stops guessing: the bills are listed, he ticks the ones
// the money is for, and the ticks are stored beside the payment. Ticking nothing
// still works and means exactly what every payment before today meant — money
// off the balance with no bill named.
//
// The amount field is prefilled from the ticks and stays editable, on purpose.
// A short payment fills the oldest bills first and leaves the rest on the last
// one; a long one goes on account. Both are said in words before the money
// moves — the same thing recoveryOutcome does for a part recovery in Labour.
function PayVendorModal({ vendors, selectedVendor, onClose, onSave }) {
  const today = localIsoDate()
  const { bills, purchases, capitalPurchases, vendorAllocations, vendorPayments, inventoryMaster } = useAppStore()
  const [form, setForm] = useState({
    vendor_id: selectedVendor?.vendor_id || vendors[0]?.id || '',
    payment_date: today, amount: '', payment_mode: 'cash', notes: '',
  })
  const [ticked, setTicked] = useState({})   // item key → picked
  const [touchedAmount, setTouchedAmount] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  const vendor = vendors.find(v => v.id === form.vendor_id)
  const vendorName = vendor?.name || ''

  const itemName = (id) => inventoryMaster.find(i => i.id === id)?.name || ''
  const openItems = useMemo(() => {
    if (!vendor) return []
    return unsettled(openItemsFor({
      bills: vendorBillsFrom({ vendorId: vendor.id, bills, purchases, capitalPurchases, itemName }),
      allocations: allocationsForVendor({ vendorId: vendor.id, vendorPayments, allocations: vendorAllocations }),
      opening: Number(vendor.opening_balance || 0),
      openingDate: vendor.opening_balance_date || null,
    }))
    // itemName closes over inventoryMaster, which is in the list — the linter
    // this project does not yet run would want it named, so it is said here.
  }, [vendor, bills, purchases, capitalPurchases, vendorAllocations, vendorPayments, inventoryMaster])

  // Ticks belong to the vendor they were made for. Switching party has to clear
  // them, or a bill of Ankur's would be settled by a payment to Dhaliwal — the
  // database refuses that, but the modal should never offer it.
  const pickVendor = (id) => { setTicked({}); setTouchedAmount(false); setForm(f => ({ ...f, vendor_id: id, amount: '' })) }

  const picked = openItems.filter(i => ticked[i.key])
  const pickedTotal = picked.reduce((s, i) => s + i.outstanding, 0)

  const toggle = (item) => {
    const next = { ...ticked, [item.key]: !ticked[item.key] }
    setTicked(next)
    // The amount follows the ticks until he types his own figure, then it is his.
    if (!touchedAmount) {
      const total = openItems.filter(i => next[i.key]).reduce((s, i) => s + i.outstanding, 0)
      setForm(f => ({ ...f, amount: total > 0 ? String(Math.round(total * 100) / 100) : '' }))
    }
  }

  const plan = planAllocation(picked, form.amount)
  const narration = settlementNarration(plan)

  const save = async () => {
    if (!plan.valid || !form.vendor_id) return
    setSaving(true); setErr('')
    try {
      await onSave({ ...form, vendorName, allocations: toAllocationRows(plan) })
      onClose()
    } catch (e) {
      setErr(e.message || 'Payment failed')
      setSaving(false)
    }
  }

  return (
    <Modal title="Pay Vendor" onClose={onClose}>
      <Field label="Vendor">
        <SelectField className={inputCls} style={inputStyle} value={form.vendor_id}
          onChange={e => pickVendor(e.target.value)}>
          {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
        </SelectField>
      </Field>

      {/* What the money can be put against. Outstanding, not the bill's face
          value — a bill already part-paid must not offer its whole amount. */}
      {openItems.length > 0 && (
        <Field label="What is this payment for?">
          <div className="rounded-xl overflow-hidden" style={{ border: '0.5px solid var(--c-border)' }}>
            {openItems.map((it, i) => (
              <button key={it.key} onClick={() => toggle(it)}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left"
                style={{
                  background: ticked[it.key] ? 'rgba(138,154,91,0.10)' : 'transparent',
                  borderTop: i ? '0.5px solid var(--c-border)' : 'none',
                }}>
                <span className="shrink-0 w-4 h-4 rounded flex items-center justify-center text-[10px] font-bold"
                  style={{
                    background: ticked[it.key] ? '#8A9A5B' : 'transparent',
                    border: `1px solid ${ticked[it.key] ? '#8A9A5B' : 'var(--c-border)'}`,
                    color: '#fff',
                  }}>{ticked[it.key] ? '✓' : ''}</span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[12px] font-medium truncate" style={{ color: 'var(--c-text)' }}>
                    {it.label}
                  </span>
                  <span className="block text-[11px] truncate" style={{ color: 'var(--c-faint)' }}>
                    {[it.date ? fmtDate(it.date) : null,
                      it.particulars || null,
                      it.paid > 0 ? `paid ${fmt(it.paid)} of ${fmt(it.amount)}` : null,
                    ].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className="shrink-0 text-[12px] font-semibold" style={{ color: '#E24B4A' }}>
                  {fmt(it.outstanding)}
                </span>
              </button>
            ))}
          </div>
          {picked.length > 0 && (
            <div className="flex items-center justify-between px-2.5 py-1.5 mt-1 rounded-lg"
              style={{ background: 'var(--c-ghost)' }}>
              <span className="text-[12px]" style={{ color: 'var(--c-muted)' }}>
                {picked.length} selected
              </span>
              <span className="text-[13px] font-bold" style={{ color: 'var(--c-text)' }}>{fmt(pickedTotal)}</span>
            </div>
          )}
        </Field>
      )}

      <Field label="Date">
        <input type="date" className={inputCls} style={inputStyle} value={form.payment_date}
          onChange={e => setForm(f => ({ ...f, payment_date: e.target.value }))} />
      </Field>
      <Field label="Amount (₹)">
        <input type="number" placeholder="0" className={inputCls} style={inputStyle}
          value={form.amount}
          onChange={e => { setTouchedAmount(true); setForm(f => ({ ...f, amount: e.target.value })) }} />
        {narration && (
          <span className="text-[12px] mt-1 block" style={{ color: 'var(--c-muted)' }}>{narration}</span>
        )}
      </Field>
      <Field label="Payment Mode">
        {/* Two pockets, two options — the same toggle the sale forms use.
            UPI and cheque ARE the bank; the value stays 'bank_transfer'
            because vendor_payments' CHECK constraint predates the accounts
            work, and accountFor() routes it to the Bank account either way. */}
        <div className="flex gap-2">
          {[['cash', '💵 Cash'], ['bank_transfer', '🏦 Bank Transfer']].map(([m, label]) => (
            <button key={m} onClick={() => setForm(f => ({ ...f, payment_mode: m }))}
              className="flex-1 py-2 rounded-xl text-xs font-semibold"
              style={{
                background: form.payment_mode === m ? '#8A9A5B' : 'var(--c-ghost)',
                color:      form.payment_mode === m ? '#fff'    : 'var(--c-muted)',
                border:     `1px solid ${form.payment_mode === m ? '#8A9A5B' : 'var(--c-border)'}`,
              }}>{label}</button>
          ))}
        </div>
      </Field>
      <Field label="Notes (optional)">
        <input type="text" className={inputCls} style={inputStyle}
          value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
      </Field>
      {/* The database refuses a breakup that does not add up to the payment.
          That can only happen through a bug, but it must be visible if it does —
          silently swallowing it would leave him thinking the money was paid. */}
      {err && (
        <div className="text-[12px] mb-2 px-2 py-1.5 rounded-lg"
          style={{ background: 'rgba(226,75,74,0.1)', color: '#E24B4A' }}>{err}</div>
      )}
      <button disabled={saving || !plan.valid}
        onClick={save}
        className="w-full py-2.5 rounded-xl text-sm font-semibold text-white mt-1 disabled:opacity-50"
        style={{ background: '#8A9A5B' }}>
        {saving ? 'Saving…' : plan.valid ? `Record Payment ${fmt(plan.amount)}` : 'Record Payment'}
      </button>
    </Modal>
  )
}

// ── Pay an expense row — labour job, or a general expense ────────────────────
//
// This replaces a bare confirm() that announced "in cash today" and booked it as
// cash whatever had actually happened. Six bank accounts went live on 17 Aug, so
// every labour payment since has silently drained the cash box.
//
// Kept deliberately thin, against the owner's standing steer that the app is
// going too accounts-heavy: cash is preselected, the last choice is remembered,
// and Pay is one tap. Choosing bank costs one extra tap and nothing else — the
// money goes to the main account, the same one accountFor('bank') already routes
// every other bank transaction through. Picking among the six lives in Move Money.
const PAY_MODE_KEY = 'farm.lastPayMode'

function PayExpenseModal({ row, bankName, onClose, onPay }) {
  const [mode, setMode]     = useState(() => localStorage.getItem(PAY_MODE_KEY) || 'cash')
  const [saving, setSaving] = useState(false)
  const [err, setErr]       = useState('')

  const pay = async () => {
    setSaving(true); setErr('')
    try {
      localStorage.setItem(PAY_MODE_KEY, mode)
      await onPay(mode)
      onClose()
    } catch (e) {
      setErr(e.message || 'Payment failed')
      setSaving(false)
    }
  }

  const plots = row.items?.map(i => i.plotLabel || 'Farm-wide') || []

  return (
    <Modal title="Record Payment" onClose={onClose}>
      <div className="rounded-xl px-3 py-2.5 mb-3"
        style={{ background: 'var(--c-ghost)', border: '0.5px solid var(--c-border)' }}>
        <div className="text-xs font-medium" style={{ color: 'var(--c-text)' }}>{row.description}</div>
        {/* Labour accrues on the work date and settles today — say both, or the
            cash book's date looks like the date the work happened. */}
        <div className="text-[12px] mt-0.5" style={{ color: 'var(--c-faint)' }}>
          {row.expense_type === 'labour' ? 'Work of' : 'Dated'}{' '}
          {shortDate(row.entry_date) || fmtDate(row.entry_date)} · paying today
        </div>
        {/* Says outright that one payment covers the whole split, which is the
            thing the seven-row cash book failed to say. */}
        {plots.length > 1 && (
          <div className="text-[12px] mt-1" style={{ color: 'var(--c-faint)' }}>
            One payment for {plots.length} plots: {plots.join(', ')}
          </div>
        )}
        <div className="text-lg font-bold mt-1" style={{ color: '#E24B4A' }}>{fmt(row.amount)}</div>
      </div>
      <Field label="Paid from">
        <div className="flex gap-2">
          {[['cash', '💵 Cash'], ['bank', '🏦 Bank']].map(([m, label]) => (
            <button key={m} onClick={() => setMode(m)}
              className="flex-1 py-2 rounded-xl text-xs font-semibold"
              style={{
                background: mode === m ? '#8A9A5B' : 'var(--c-ghost)',
                color:      mode === m ? '#fff'    : 'var(--c-muted)',
                border:     `1px solid ${mode === m ? '#8A9A5B' : 'var(--c-border)'}`,
              }}>{label}</button>
          ))}
        </div>
        {mode === 'bank' && bankName && (
          <span className="text-[12px] mt-1" style={{ color: 'var(--c-faint)' }}>
            Leaves {bankName}
          </span>
        )}
      </Field>
      {err && (
        <div className="text-[12px] mb-2 px-2 py-1.5 rounded-lg"
          style={{ background: 'rgba(226,75,74,0.1)', color: '#E24B4A' }}>{err}</div>
      )}
      <button disabled={saving} onClick={pay}
        className="w-full py-2.5 rounded-xl text-sm font-semibold text-white mt-1 disabled:opacity-50"
        style={{ background: '#8A9A5B' }}>
        {saving ? 'Paying…' : `Pay ${fmt(row.amount)}`}
      </button>
    </Modal>
  )
}

// ── Vendor Modal — add a party, or edit one (incl. its opening balance) ───────
//
// Opening balance is the amount already owed on the day the farm started using
// the app. Ankur's first five bills — ₹67,770 — are on the shop's khata and
// nowhere the app can reach, and re-entering them as purchases would re-add
// stock that was consumed months ago. So the money is carried in as one figure
// and the goods are not. It never touches the P&L: pre-app cost belongs to the
// crop's opening cost, and counting it here too would double the same spend.
function VendorModal({ vendor, onClose, onSave }) {
  const editing = !!vendor
  // Cosmetic only — the real rule is a trigger in 0026, because the anon key
  // ships in this bundle and anyone can call PostgREST directly. This just
  // stops a manager discovering the rule by way of an error message.
  const amAdmin = isAdmin(getActiveFarmRole())
  const [form, setForm] = useState({
    name:        vendor?.name        || '',
    category:    vendor?.category    || 'other',
    phone:       vendor?.phone       || '',
    credit_days: vendor?.credit_days || 0,
    opening_balance:      vendor?.opening_balance ? String(vendor.opening_balance) : '',
    opening_balance_date: vendor?.opening_balance_date || '',
  })
  const [saving, setSaving] = useState(false)
  const [err, setErr]       = useState('')
  const save = async () => {
    if (!form.name.trim()) return
    setSaving(true); setErr('')
    try { await onSave(form); onClose() }
    catch (e) { setErr(e.message || 'Save failed') }
    finally { setSaving(false) }
  }
  return (
    <Modal title={editing ? `Edit ${vendor.name}` : 'Add Vendor'} onClose={onClose}>
      <Field label="Vendor Name">
        <input type="text" placeholder="e.g. SHARMA SEEDS STORE" className={inputCls} style={inputStyle}
          value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
      </Field>
      <Field label="Category">
        <SelectField className={inputCls} style={inputStyle} value={form.category}
          onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
          <option value="seed_fertilizer">Seeds / Fertilizer</option>
          <option value="fuel">Fuel / Petroleum</option>
          <option value="local_market">Local Market</option>
          <option value="other">Other</option>
        </SelectField>
      </Field>
      <Field label="Phone (optional)">
        <input type="tel" className={inputCls} style={inputStyle}
          value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
      </Field>

      <div className="mt-1 mb-2 pt-3" style={{ borderTop: '0.5px solid var(--c-border)' }}>
        <div className="text-[13px] font-semibold mb-0.5" style={{ color: 'var(--c-text)' }}>
          Opening Balance
          {!amAdmin && (
            <span className="ml-1.5 font-normal text-[12px]" style={{ color: '#BA7517' }}>· owner only</span>
          )}
        </div>
        <div className="text-[12px] mb-2" style={{ color: 'var(--c-faint)' }}>
          Owed to this party before the app. Set once.
        </div>
      </div>
      <Field label="Amount owed (₹)">
        <input type="number" inputMode="decimal" placeholder={amAdmin ? 'e.g. 55580' : '—'}
          className={inputCls} style={inputStyle} disabled={!amAdmin}
          value={form.opening_balance}
          onChange={e => setForm(f => ({ ...f, opening_balance: e.target.value }))} />
      </Field>
      <Field label="As on date">
        <input type="date" className={inputCls} style={inputStyle} disabled={!amAdmin}
          value={form.opening_balance_date}
          onChange={e => setForm(f => ({ ...f, opening_balance_date: e.target.value }))} />
      </Field>
      {amAdmin && editing && Number(vendor.opening_balance || 0) !== 0 && (
        <div className="text-[12px] mb-2 px-2 py-1.5 rounded-lg"
          style={{ background: 'rgba(186,117,23,0.1)', color: '#BA7517' }}>
          Change only to correct a mistake — every change is logged against your name.
        </div>
      )}

      {err && (
        <div className="text-[12px] mb-2 px-2 py-1.5 rounded-lg"
          style={{ background: 'rgba(226,75,74,0.1)', color: '#E24B4A' }}>{err}</div>
      )}
      <button disabled={saving || !form.name.trim()} onClick={save}
        className="w-full py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
        style={{ background: '#8A9A5B' }}>
        {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Vendor'}
      </button>
    </Modal>
  )
}

// ── View toggle inside a paired tab — the segmented control ──────────────────
function ViewToggle({ value, onChange, options }) {
  return (
    <div className="flex gap-0.5 p-1 rounded-xl" style={{ background: 'var(--c-ghost)' }}>
      {options.map(([v, label]) => (
        <button key={v} onClick={() => onChange(v)}
          className="flex-1 py-1.5 rounded-lg text-[13px] font-semibold whitespace-nowrap"
          style={value === v
            ? { background: 'var(--c-card)', color: 'var(--c-text)', boxShadow: '0 1px 2px rgba(0,0,0,0.12)' }
            : { background: 'transparent', color: 'var(--c-muted)' }}>
          {label}
        </button>
      ))}
    </div>
  )
}

// ── Tab: Summary ──────────────────────────────────────────────────────────────
// Two blocks, each named by its lens instead of a sentence explaining it:
// "Today" holds the positions (cash, who owes whom), the period's name holds
// the P&L figures. The owner, 7 Dec: "reduce text from summary in ledger".
function SummaryTab({ cashBalance, accountBalances = [], totalIncome, totalVendorDues, totalReceivables,
                      totalExpenses, totalWageDues = 0, totalSalaryDues = 0, capitalSpendFY = 0, openingCost = 0,
                      expectedRevenue = 0, position, periodName = '',
                      onGoSalary, onGoBuyers, onGoVendors, onGoExpenses, monthlySummary }) {
  // The Bank line folds every bank account into one figure (same two-pocket
  // shape as the Cash Book); tapping it opens the per-account breakup — the
  // owner's 21 Aug ask, reversing his earlier no-detail ruling. Keep it.
  const [showBanks, setShowBanks] = useState(false)
  const chartData = monthlySummary.slice(0, 12).reverse().map(m => ({
    month: MonthLabel(m.month),
    In:  Math.round(m.total_income || 0),
    Out: Math.round(m.total_expenses || 0),
  }))
  const cashRows  = accountBalances.filter(a => a.type === 'cash')
  const bankRows  = accountBalances.filter(a => a.type === 'bank')
  const bankTotal = bankRows.reduce((s, a) => s + a.balance, 0)
  const POS_TONE  = { good: '#8A9A5B', bad: '#E24B4A', neutral: '#4169E1' }

  // Who owes whom, today. Colour is direction: sage = money coming to the
  // farm, amber = money the farm has to hand over.
  const dues = [
    { key: 'buyers',  label: 'Buyers Owe You', emoji: '🧾', value: totalReceivables, color: '#8A9A5B', onClick: onGoBuyers },
    { key: 'vendors', label: 'Vendor Dues',    emoji: '🏪', value: totalVendorDues,  color: '#BA7517', onClick: onGoVendors },
    { key: 'salary',  label: 'Salary Dues',    emoji: '👷', value: totalSalaryDues,  color: '#BA7517', onClick: onGoSalary },
    { key: 'wages',   label: 'Unpaid Wages & Expenses', emoji: '🧑‍🌾', value: totalWageDues, color: '#BA7517', onClick: onGoExpenses },
  ]

  return (
    <div className="flex flex-col gap-3 pt-3">
      <BlockLabel>Today</BlockLabel>

      {/* Cash balance — the hero, with its two pockets beneath */}
      <Card className="p-0">
        <div className="flex items-center gap-3 px-4 pt-4 pb-3">
          <IconTile Icon={Wallet} color={cashBalance >= 0 ? '#8A9A5B' : '#E24B4A'} size={40} />
          <div className="min-w-0">
            <div className="text-[12px]" style={{ color: 'var(--c-faint)' }}>Cash Balance</div>
            <div className="text-2xl font-bold tabular-nums leading-tight"
              style={{ color: cashBalance >= 0 ? 'var(--c-text)' : '#E24B4A' }}>
              {fmt(cashBalance)}
            </div>
          </div>
        </div>
        {accountBalances.length > 1 && (
          <div className="grid gap-px" style={{ background: 'var(--c-border)', borderTop: '0.5px solid var(--c-border)',
            gridTemplateColumns: `repeat(${(cashRows.length ? 1 : 0) + (bankRows.length ? 1 : 0)}, minmax(0,1fr))` }}>
            {cashRows.length > 0 && (
              <div className="px-3 py-2.5" style={{ background: 'var(--c-card)' }}>
                <div className="flex items-center gap-1.5 text-[12px]" style={{ color: 'var(--c-faint)' }}>
                  <Banknote size={13} /> Cash In Hand
                </div>
                {cashRows.map(a => (
                  <div key={a.id} className="text-[15px] font-bold tabular-nums"
                    style={{ color: a.balance >= 0 ? 'var(--c-text)' : '#E24B4A' }}>{fmt(a.balance)}</div>
                ))}
              </div>
            )}
            {bankRows.length > 0 && (
              <button onClick={() => setShowBanks(v => !v)} className="px-3 py-2.5 text-left"
                style={{ background: 'var(--c-card)' }}>
                <div className="flex items-center gap-1.5 text-[12px]" style={{ color: 'var(--c-faint)' }}>
                  <Landmark size={13} /> Bank · {bankRows.length}
                  <ChevronDown size={12} style={{ transform: showBanks ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
                </div>
                <div className="text-[15px] font-bold tabular-nums"
                  style={{ color: bankTotal >= 0 ? 'var(--c-text)' : '#E24B4A' }}>{fmt(bankTotal)}</div>
              </button>
            )}
          </div>
        )}
        {showBanks && (
          <div className="px-3 py-2 flex flex-col gap-1.5" style={{ borderTop: '0.5px solid var(--c-border)' }}>
            {bankRows.map(a => (
              <div key={a.id} className="flex justify-between gap-2 text-[12px]">
                <span className="truncate" style={{ color: 'var(--c-muted)' }}>
                  {a.name}
                  {a.isMain && (
                    <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full align-middle"
                      style={{ background: 'rgba(138,154,91,0.15)', color: '#8A9A5B' }}>MAIN</span>
                  )}
                </span>
                <span className="font-semibold tabular-nums shrink-0"
                  style={{ color: a.balance >= 0 ? 'var(--c-text)' : '#E24B4A' }}>{fmt(a.balance)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Dues — one row each, each a door to where it is settled */}
      <Card className="p-0">
        {dues.map(d => (
          <ListRow key={d.key}
            lead={<IconTile emoji={d.emoji} color={d.color} size={30} />}
            title={d.label}
            amount={fmt(d.value)}
            amountColor={d.value > 0 ? d.color : 'var(--c-faint)'}
            onClick={d.onClick} />
        ))}
      </Card>

      <BlockLabel>{periodName}</BlockLabel>

      <StatGrid items={[
        { label: 'Income',   value: fmt(totalIncome),   color: '#8A9A5B' },
        { label: 'Expenses', value: fmt(totalExpenses), color: '#E24B4A',
          sub: openingCost > 0 ? `incl. ${fmt(openingCost)} pre-app` : undefined },
      ]} />
      <StatGrid items={[
        { label: position.label, value: fmt(position.amount), color: POS_TONE[position.tone] },
        { label: 'Expected', value: fmt(expectedRevenue), color: '#4169E1', sub: 'Not in P&L' },
      ]} />
      {capitalSpendFY > 0 && (
        <StatGrid items={[
          { label: 'Capital Purchases', value: fmt(capitalSpendFY), color: '#7c3aed', sub: 'Not in P&L' },
        ]} />
      )}

      {chartData.length > 0 && (
        <Card>
          <div className="text-[13px] font-semibold mb-3" style={{ color: 'var(--c-text)' }}>
            Monthly In vs Out
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={chartData} barSize={12}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--c-border)" />
              <XAxis dataKey="month" tick={{ fontSize: 9, fill: 'var(--c-faint)' }} />
              <YAxis tick={{ fontSize: 9, fill: 'var(--c-faint)' }}
                tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} />
              <Tooltip formatter={v => fmt(v)} contentStyle={{ fontSize: 11, borderRadius: 8 }} />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              <Bar dataKey="In"  fill="#8A9A5B" radius={[3,3,0,0]} />
              <Bar dataKey="Out" fill="#E24B4A" radius={[3,3,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      )}
    </div>
  )
}

// ── Tab: Cash Book ────────────────────────────────────────────────────────────
// Two pockets, the classic cash-book shape the owner asked for: 'cash' is the
// box, 'bank' is all the partner accounts combined (lib/cashPockets.js folds
// them — each row keeps its real account underneath). null = whole farm.
// Opens on cash because day-to-day spending is cash. Rows are grouped by month,
// newest first; each shows its date, what, which account, the signed amount and
// the balance after it.
function CashBookTab({ cashBook, accounts = [], openingBalance = 0, showOpening = false, onAdd, onMove }) {
  const [accountFilter, setAccountFilter] = useState('cash')
  const filtered = accountFilter ? cashBook.filter(r => r.pocket === accountFilter) : cashBook
  const months = cashBookByMonth([...filtered].reverse()) // newest first

  // Each pocket's balance is its last row's pocket_running_balance — all-time,
  // annotated before any period filter. The whole farm's is the last row's
  // running balance (which carries the period's opening).
  const pocketBalanceOf = (pocket) => {
    for (let i = cashBook.length - 1; i >= 0; i--) {
      if (cashBook[i].pocket === pocket) return Number(cashBook[i].pocket_running_balance || 0)
    }
    return 0
  }
  const allBalance = cashBook.length ? Number(cashBook[cashBook.length - 1].running_balance || 0) : openingBalance
  const pockets = [
    { key: null,   label: 'All',  Icon: Wallet,   balance: allBalance },
    { key: 'cash', label: 'Cash', Icon: Banknote, balance: pocketBalanceOf('cash') },
    { key: 'bank', label: 'Bank', Icon: Landmark, balance: pocketBalanceOf('bank') },
  ]

  return (
    <div className="flex flex-col gap-3 pt-3">
      {accounts.length > 1 && (
        <div className="grid grid-cols-3 gap-2">
          {pockets.map(p => {
            const on = accountFilter === p.key
            return (
              <button key={p.label} onClick={() => setAccountFilter(p.key)}
                className="rounded-xl px-2 py-2.5 text-center min-w-0"
                style={{
                  background: on ? 'rgba(138,154,91,0.14)' : 'var(--c-card)',
                  border: `1px solid ${on ? '#8A9A5B' : 'var(--c-border)'}`,
                }}>
                <div className="flex items-center justify-center gap-1 text-[12px] font-semibold"
                  style={{ color: on ? '#8A9A5B' : 'var(--c-muted)' }}>
                  <p.Icon size={13} /> {p.label}
                </div>
                <div className="text-[14px] font-bold tabular-nums truncate mt-0.5"
                  style={{ color: p.balance >= 0 ? 'var(--c-text)' : '#E24B4A' }}>{fmt(p.balance)}</div>
              </button>
            )
          })}
        </div>
      )}

      <div className="grid gap-2" style={{ gridTemplateColumns: accounts.length > 1 ? '1fr 1fr' : '1fr' }}>
        {accounts.length > 1 && (
          <button onClick={onMove} className="btn-secondary" style={{ minHeight: 42 }}>
            <ArrowLeftRight size={15} /> Move Money
          </button>
        )}
        <button onClick={onAdd} className="btn-primary" style={{ minHeight: 42 }}>
          <Plus size={15} /> Add Entry
        </button>
      </div>

      {showOpening && (
        <div className="flex items-center justify-between px-3 py-2 rounded-xl" style={{ background: 'var(--c-ghost)' }}>
          <span className="text-[12px] font-medium" style={{ color: 'var(--c-muted)' }}>Opening Balance</span>
          <span className="text-[13px] font-bold tabular-nums" style={{ color: openingBalance >= 0 ? 'var(--c-text)' : '#E24B4A' }}>{fmt(openingBalance)}</span>
        </div>
      )}

      {months.length === 0 ? (
        <Card>
          <div className="text-center text-xs py-6" style={{ color: 'var(--c-faint)' }}>
            {showOpening ? 'No entries in this period.' : 'No entries yet.'}
          </div>
        </Card>
      ) : months.map(m => (
        <Card key={m.month} className="p-0 overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2"
            style={{ background: 'var(--c-ghost)', borderBottom: '0.5px solid var(--c-border)' }}>
            <span className="text-[12px] font-bold" style={{ color: 'var(--c-text)' }}>{monthLabel(m.month)}</span>
            <span className="text-[12px] font-semibold tabular-nums">
              {m.in > 0 && <span style={{ color: '#8A9A5B' }}>+{fmt(m.in)}</span>}
              {m.out > 0 && <span className="ml-2" style={{ color: '#E24B4A' }}>−{fmt(m.out)}</span>}
            </span>
          </div>
          {m.rows.map((row, i) => {
            const isIn    = Number(row.receipt_amount) > 0
            const amount  = isIn ? row.receipt_amount : row.payment_amount
            // Filtered to one pocket, the balance shown is that pocket's.
            const balance = Number(accountFilter ? row.pocket_running_balance : row.running_balance)
            return (
              <div key={row.id || i} className="flex items-center gap-2.5 px-3 py-2.5 border-b last:border-b-0"
                style={{ borderColor: 'var(--c-border)' }}>
                <div className="shrink-0 w-9 text-center leading-tight">
                  <div className="text-[15px] font-bold" style={{ color: 'var(--c-text)' }}>{String(row.entry_date || '').slice(8, 10)}</div>
                  <div className="text-[10px] uppercase" style={{ color: 'var(--c-faint)' }}>
                    {MONTH_ABBR[Number(String(row.entry_date || '').slice(5, 7)) - 1]}
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-medium line-clamp-2" style={{ color: 'var(--c-text)' }}>{row.particulars}</div>
                  {row.account_name && accounts.length > 1 && (
                    <div className="text-[11px] truncate" style={{ color: 'var(--c-faint)' }}>{row.account_name}</div>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-[13px] font-bold tabular-nums" style={{ color: isIn ? '#8A9A5B' : '#E24B4A' }}>
                    {isIn ? '+' : '−'}{fmt(amount)}
                  </div>
                  <div className="text-[11px] tabular-nums" style={{ color: balance >= 0 ? 'var(--c-faint)' : '#E24B4A' }}>
                    Bal {fmt(balance)}
                  </div>
                </div>
              </div>
            )
          })}
        </Card>
      ))}
    </div>
  )
}

// ── Tab: Money In — sales & income ────────────────────────────────────────────
function IncomeTab({ incomeLedger, cropResiduals = [], onRecordSale }) {
  const [saleForm, setSaleForm] = useState(null) // { id, productName, quantity, unit, expectedRate }
  const [saving, setSaving]     = useState(false)
  const [saleData, setSaleData] = useState({ actualRate: '', buyerName: '', saleDate: localIsoDate(), paymentStatus: 'pending', notes: '' })

  // The sale form is a FormSheet, which brings its own back-gesture trap.

  const totals        = incomeTotals(incomeLedger)
  const sections      = incomeSections(incomeLedger)
  const openResiduals = cropResiduals.filter(r => r.status === 'open')

  const openForm = (r) => {
    setSaleForm(r)
    setSaleData({ actualRate: r.expectedRate || '', buyerName: '', saleDate: localIsoDate(), paymentStatus: 'pending', notes: '' })
  }

  const submitSale = async () => {
    if (!saleData.actualRate || !saleData.saleDate) return
    setSaving(true)
    try {
      await onRecordSale(saleForm.id, saleData)
      setSaleForm(null)
    } finally {
      setSaving(false)
    }
  }

  const statusPill = (row) => {
    const st = incomeStatus(row)
    if (st === 'paid') return <Pill tone="good">Collected</Pill>
    if (st === 'part') return <Pill tone="warn">Part · {fmt(row.amount_received)}</Pill>
    return <Pill tone="warn">Pending</Pill>
  }

  return (
    <div className="flex flex-col gap-3 pt-3">
      <StatGrid items={[
        { label: 'Total',     value: fmt(totals.total),     color: '#8A9A5B' },
        { label: 'Collected', value: fmt(totals.collected), color: '#4169E1' },
        { label: 'Pending',   value: fmt(totals.pending),   color: '#BA7517' },
      ]} />

      {openResiduals.length > 0 && (
        <Card className="p-0">
          <SectionHead Icon={AlertCircle} color="#BA7517" title="Residuals To Sell"
            meta={`${openResiduals.length} open`} />
          <div style={{ borderTop: '0.5px solid var(--c-border)' }}>
            {openResiduals.map(r => (
              <div key={r.id} className="flex items-center gap-2 px-3 py-2.5 border-b last:border-b-0"
                style={{ borderColor: 'var(--c-border)' }}>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>{r.productName}</p>
                  <p className="text-[11px]" style={{ color: 'var(--c-faint)' }}>
                    {r.quantity} {r.unit}
                    {r.expectedRevenue > 0 && ` · Est. ${fmt(r.expectedRevenue)}`}
                  </p>
                </div>
                <button onClick={() => openForm(r)} className="row-btn"
                  style={{ background: '#8A9A5B', color: '#fff' }}>
                  Record Sale
                </button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {saleForm && (
        <FormSheet title="Record Sale" subtitle={saleForm.productName}
          onClose={() => { if (!saving) setSaleForm(null) }}>
            <p className="text-xs" style={{ color: 'var(--c-faint)' }}>
              Qty: {saleForm.quantity} {saleForm.unit}
              {saleForm.expectedRate > 0 && ` · Expected rate: ₹${saleForm.expectedRate}/${saleForm.unit}`}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="form-label">Actual Rate (₹/{saleForm.unit})*</p>
                <input type="number" className="finput w-full" placeholder="e.g. 48"
                  value={saleData.actualRate} onChange={e => setSaleData(p => ({ ...p, actualRate: e.target.value }))} />
              </div>
              <div>
                <p className="form-label">Sale Date*</p>
                <input type="date" className="finput w-full"
                  value={saleData.saleDate} onChange={e => setSaleData(p => ({ ...p, saleDate: e.target.value }))} />
              </div>
            </div>
            {saleData.actualRate > 0 && (
              <p className="text-xs font-bold" style={{ color: '#8A9A5B' }}>
                Total: {fmt(parseFloat(saleData.actualRate) * saleForm.quantity)}
              </p>
            )}
            <div>
              <p className="form-label">Buyer Name</p>
              <input className="finput w-full" placeholder="e.g. Ramu Kaka"
                value={saleData.buyerName} onChange={e => setSaleData(p => ({ ...p, buyerName: e.target.value }))} />
            </div>
            <div>
              <p className="form-label">Payment Status</p>
              <div className="flex gap-2">
                {['pending','received'].map(s => (
                  <button key={s} onClick={() => setSaleData(p => ({ ...p, paymentStatus: s }))}
                    className="flex-1 py-2 rounded-lg text-xs font-medium transition-colors"
                    style={{
                      background: saleData.paymentStatus === s ? '#8A9A5B' : 'var(--c-ghost)',
                      color:      saleData.paymentStatus === s ? '#fff'    : 'var(--c-muted)',
                    }}>
                    {s === 'pending' ? 'Cash Pending' : 'Cash Received'}
                  </button>
                ))}
              </div>
            </div>
            <button onClick={submitSale} disabled={saving || !saleData.actualRate || !saleData.saleDate}
              className="btn-primary w-full">
              {saving ? 'Saving…' : 'Record Sale'}
            </button>
        </FormSheet>
      )}

      {sections.length === 0 ? (
        <Card>
          <div className="text-center text-xs py-6" style={{ color: 'var(--c-faint)' }}>
            No income in this period.
          </div>
        </Card>
      ) : sections.map(sec => (
        <Card key={sec.key} className="p-0 overflow-hidden">
          <SectionHead emoji={sec.emoji} color={sec.color} title={sec.label}
            meta={`${sec.rows.length} ${sec.rows.length === 1 ? 'entry' : 'entries'}`}
            right={<>
              <div className="text-[14px] font-bold tabular-nums" style={{ color: 'var(--c-text)' }}>{fmt(sec.total)}</div>
              <div className="text-[11px] tabular-nums" style={{ color: sec.pending > 0 ? '#BA7517' : '#8A9A5B' }}>
                {sec.pending > 0 ? `${fmt(sec.pending)} pending` : 'All collected'}
              </div>
            </>} />
          <div style={{ borderTop: '0.5px solid var(--c-border)' }}>
            {sec.rows.map((row, i) => (
              <ListRow key={i}
                title={row.description}
                meta={[dayMon(row.entry_date), row.buyer_name].filter(Boolean).join(' · ')}
                amount={fmt(row.amount)}
                pill={statusPill(row)} />
            ))}
          </div>
        </Card>
      ))}
    </div>
  )
}

// ── Purchase bills: one document, one ledger entry ────────────────────────────
// inventory_purchases stores a bill as one row per line item, so a five-item bill
// used to land in the ledger as five separate debits of the same date — nothing an
// owner could tie back to the invoice the vendor actually sent. Line items that
// share a bill collapse into one entry carrying the bill total; the items stay
// readable one tap below it.
//
// Older entries recorded before inventory_bills existed have no bill_id, so they
// fall back to vendor + date + invoice number, which is the same document by any
// practical reading. Rows with neither stay on their own — nothing to combine.
const billKeyOf = (p) => {
  if (p.billId)    return `bill:${p.billId}`
  if (p.invoiceNo) return `inv:${(p.vendor || '').trim().toLowerCase()}:${p.date}:${p.invoiceNo}`
  return null
}

const itemCount = (n) => `${n} item${n > 1 ? 's' : ''}`

// Purchase line items → khata rows, one per bill.
function purchasesAsBillRows(lines, vendorName) {
  const rows = []
  const byBill = new Map()
  for (const p of lines) {
    const key    = billKeyOf(p)
    const amount = Number(p.totalCost || 0)
    if (!key) {
      rows.push({
        key: `p:${p.id}`, date: p.date, type: 'purchase',
        // A capital line bought without a bill can at least name itself;
        // a stock line off a bill has only the vendor to go on.
        particulars: p.capitalKind ? `${p.capitalKind === 'machinery' ? 'Machinery' : 'Asset'} — ${p.name}`
                                   : `Purchase — ${p.vendor || vendorName}`,
        debit: amount, credit: 0, items: [p],
      })
      continue
    }
    let row = byBill.get(key)
    if (!row) {
      row = { key, date: p.date, type: 'purchase', invoiceNo: p.invoiceNo || '',
              particulars: '', debit: 0, credit: 0, items: [] }
      byBill.set(key, row)
      rows.push(row)
    }
    row.items.push(p)
    row.debit += amount
    // A capital line knows its invoice only through the bill, so whichever line
    // opened the row may be the one without it. Take it from any line that has.
    if (!row.invoiceNo && p.invoiceNo) row.invoiceNo = p.invoiceNo
    if (p.date && p.date < row.date) row.date = p.date
  }
  // Written last so the item count is final.
  for (const row of byBill.values()) {
    row.particulars = (row.invoiceNo ? `Bill #${row.invoiceNo}` : 'Purchase Bill')
      + ` — ${itemCount(row.items.length)}`
  }
  return rows
}

// The granular level: what the bill was actually made of.
function BillLines({ items, inventoryMaster }) {
  return (
    <div className="rounded-lg mt-2" style={{ background: 'var(--c-ghost)' }}>
      <div className="px-3 py-1.5">
        {items.map(p => {
          const item = inventoryMaster.find(i => i.id === p.itemId)
          return (
            <div key={p.id} className="flex items-center gap-2 py-0.5">
              <span className="text-[12px] flex-1 min-w-0 truncate" style={{ color: 'var(--c-text)' }}>
                {/* A capital line is not in the item master — it names itself. */}
                {p.capitalKind ? `${p.capitalKind === 'machinery' ? '🔧' : '🛠'} ${p.name}` : (item?.name || 'Item')}
              </span>
              <span className="text-[12px] shrink-0" style={{ color: 'var(--c-faint)' }}>
                {p.qty} {p.capitalKind ? (p.qty > 1 ? 'nos' : 'no') : (item?.unit || '')} × ₹{p.unitPrice}
              </span>
              <span className="text-[12px] font-medium shrink-0 w-20 text-right" style={{ color: 'var(--c-text)' }}>
                {fmt(p.totalCost)}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// The granular level for a labour job: which plot carried which share of it.
// Sibling of BillLines rather than a branch inside it — a bill's line is an item
// at a unit price, a labour line is a plot with a slice of one job's cost.
//
// The quantity is deliberately absent here. `contract_qty` is not split, so every
// row of the ₹6,520 job stores the whole 163 tanks; printed beside a ₹1,157 share
// it reads as a contradiction. It belongs on the grouped line above, and does
// appear there.
function LabourLines({ items }) {
  return (
    <div className="rounded-lg mt-2" style={{ background: 'var(--c-ghost)' }}>
      <div className="px-3 py-1.5">
        {items.map(i => (
          <div key={i.id} className="flex items-center gap-2 py-0.5">
            <span className="text-[12px] flex-1 min-w-0 truncate" style={{ color: 'var(--c-text)' }}>
              {i.plotLabel || 'Farm-wide'}
            </span>
            <span className="text-[12px] font-medium shrink-0 w-20 text-right" style={{ color: 'var(--c-text)' }}>
              {fmt(i.share)}
            </span>
          </div>
        ))}
        <div className="text-[11px] pt-1 mt-0.5" style={{
          color: 'var(--c-faint)', borderTop: '0.5px solid var(--c-border)' }}>
          One job, split across plots. Paid once.
        </div>
      </div>
    </div>
  )
}

// A particulars cell that opens its bill's line items, when it has any.
function Particulars({ row, isOpen, onToggle }) {
  const text = cleanDescription(row.particulars || row.description)
  if (!row.items?.length) return <>{text}</>
  return (
    <button onClick={onToggle} className="flex items-center gap-1 text-left"
      style={{ color: 'inherit', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
      <span>{text}</span>
      <ChevronDown size={11} style={{
        color: 'var(--c-faint)', flexShrink: 0,
        transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s',
      }} />
    </button>
  )
}

// Unpaid / Part-paid / Paid, as a pill. Amber for part — it is the state that
// needs an eye, and neither red nor green says "some of it".
const STATUS_TONE = {
  unpaid: { bg: 'rgba(226,75,74,0.12)',  fg: '#E24B4A' },
  part:   { bg: 'rgba(186,117,23,0.14)', fg: '#BA7517' },
  paid:   { bg: 'rgba(138,154,91,0.14)', fg: '#8A9A5B' },
}

// One end of the History range. The months arrive grouped by year, so a khata
// running for years stays two dropdowns instead of one list of sixty: the
// browser draws each year as a heading of its own.
function MonthSelect({ years, value, onChange, openLabel }) {
  return (
    <SelectField className="text-[12px] px-2 py-1 rounded-lg"
      style={{ background: 'var(--c-ghost)', color: 'var(--c-text)', border: '0.5px solid var(--c-border)' }}
      value={value} onChange={e => onChange(e.target.value)}>
      <option value="">{openLabel}</option>
      {years.map(({ year, months }) => (
        <optgroup key={year} label={year}>
          {months.map(m => <option key={m} value={m}>{MonthLabel(m + '-02')}</option>)}
        </optgroup>
      ))}
    </SelectField>
  )
}

function StatusPill({ status }) {
  const tone = STATUS_TONE[status] || STATUS_TONE.unpaid
  return (
    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap"
      style={{ background: tone.bg, color: tone.fg }}>
      {STATUS_LABEL[status] || status}
    </span>
  )
}

// ── Tab: Party Ledger (Vendor Khatas) ─────────────────────────────────────────
function VendorTab({ vendors, selectedVendor, setSelectedVendor, onPay, onAddVendor, onEditVendor, canPay, fy,
                     totalDue = 0 }) {
  const [activeId, setActiveId] = useState(null) // null = overview list
  const [showHistory, setShowHistory] = useState(false)
  const [histRange, setHistRange] = useState({ from: '', to: '' })  // '' = no bound
  const {
    vendorPayments, vendorAllocations, purchases, inventoryMaster, capitalPurchases, bills,
  } = useAppStore()

  // A bill's machinery and asset lines are debits on the same document as its
  // stock lines — bill #4237 is ₹13,060 to the vendor, not the ₹8,060 that
  // happened to be fertiliser. Shaped like a purchase line so they group into
  // the same bill row and settle under the same payment.
  const capitalAsLines = (v) => capitalPurchases
    .filter(c => c.vendor_id === v.id)
    .map(c => ({
      id:          c.id,
      billId:      c.bill_id,
      invoiceNo:   c.bill_invoice_number || '',
      date:        c.purchase_date,
      vendor:      v.name,
      vendorId:    c.vendor_id,
      qty:         Number(c.quantity || 1),
      unitPrice:   Number(c.unit_price || 0),
      totalCost:   Number(c.amount || 0),
      itemId:      null,
      name:        c.name,
      capitalKind: c.source,
      billFileUrl: c.bill_file_url || null,
    }))

  // camelCase `vendorId`, because that is what mapPurchase produces. It read
  // `p.vendor_id` until 1 Sep 26 — a key the mapper never set — so this filter
  // matched nothing and every vendor's khata showed its opening balance with no
  // bills under it, while Balance Due (computed in the database) stayed correct.
  // Only vendor_id counts. Falling back to a name match gave two different
  // answers to "what do I owe" — this screen counted name matches, while
  // v_vendor_balances counted only real ids — and the comparison was
  // whitespace-sensitive, so one trailing space hid ₹4,140 of bill 3899 and the
  // whole of Dhaliwal's ₹42,306. Now that a party can state an opening balance,
  // a name match would also silently double it.
  const purchasesFor = (v) => [
    ...purchases.filter(p => p.vendorId && p.vendorId === v.id),
    ...capitalAsLines(v),
  ]
  const paymentsFor = (v) => vendorPayments.filter(p => p.vendor_id === v.id)

  // What was owed before the app existed. A debit like any other, but with no
  // document behind it — so it is read off the vendor, not off a purchase.
  // `|| 0` keeps this working against a database where 0025 has not landed.
  const openingOf     = (v) => Number(v?.opening_balance || 0)
  const openingDateOf = (v) => v?.opening_balance_date || null

  // Overview: every vendor, all-time Balance Due (a point-in-time fact) plus
  // Purchased/Paid scoped to the selected financial year (period activity).
  const overview = vendors.map(v => {
    const vPurchases = purchasesFor(v)
    const vPayments  = paymentsFor(v)
    const opening          = openingOf(v)
    const purchasedAllTime = vPurchases.reduce((s, p) => s + Number(p.totalCost || 0), 0)
    const paidAllTime      = vPayments.reduce((s, p) => s + Number(p.amount || 0), 0)
    // Purchased means purchases. The opening balance is a carried-in debt, not
    // activity in any period — it shows on the khata's opening line and in
    // Balance Due, and nowhere else, so both views agree on what it is.
    return {
      vendor: v,
      balanceDue:  opening + purchasedAllTime - paidAllTime,
      purchasedFY: vPurchases.filter(p => inPeriod(p.date, fy)).reduce((s, p) => s + Number(p.totalCost || 0), 0),
      paidFY:      vPayments.filter(p => inPeriod(p.payment_date, fy)).reduce((s, p) => s + Number(p.amount || 0), 0),
    }
  }).sort((a, b) => b.balanceDue - a.balanceDue)

  const activeVendor = vendors.find(v => v.id === activeId)

  const vendorOpening = openingOf(activeVendor)

  const ledgerRowsAll = activeVendor ? [
    ...purchasesAsBillRows(purchasesFor(activeVendor), activeVendor.name),
    ...paymentsFor(activeVendor).map(p => ({
      key: `pay:${p.id}`, date: p.payment_date, type: 'payment',
      particulars: p.notes || (!p.payment_mode || p.payment_mode === 'cash' ? 'Cash Payment' : 'Bank Payment'),
      debit: 0, credit: Number(p.amount || 0),
    })),
  ].sort((a, b) => new Date(a.date) - new Date(b.date)) : []

  // The period cards. Balance Due stays all-time — it is a fact about today,
  // not activity in a window — and it counts every debit, including a purchase
  // entered without a bill, which is why it can exceed the Outstanding list.
  const range = periodRange(fy)
  const ledgerRowsFY = range ? ledgerRowsAll.filter(r => r.date >= range.start && r.date <= range.end) : ledgerRowsAll

  const purchasedFY = ledgerRowsFY.reduce((s, r) => s + r.debit, 0)
  const paidFY      = ledgerRowsFY.reduce((s, r) => s + r.credit, 0)
  const balanceDueAllTime = vendorOpening + ledgerRowsAll.reduce((s, r) => s + r.debit - r.credit, 0)

  // ── The khata, bill by bill ────────────────────────────────────────────────
  //
  // His instruction, 1 Sep 2026: "in khata tab only unpaid will be shown and
  // paid will go in history below the unpaid entries … when click over the
  // history will give monthly range all paid entries in past within range will
  // be shown." So the screen opens on what is still owed, and everything
  // squared away sits behind a month range beneath it.
  //
  // Same rows, same amounts, same rule as the Pay modal — both read
  // openItemsFor, so what he ticks there is exactly what he sees here.
  const itemNameOf = (id) => inventoryMaster.find(i => i.id === id)?.name || ''
  const khataItems = activeVendor ? openItemsFor({
    bills: vendorBillsFrom({
      vendorId: activeVendor.id, bills, purchases, capitalPurchases, itemName: itemNameOf,
    }),
    allocations: allocationsForVendor({
      vendorId: activeVendor.id, vendorPayments, allocations: vendorAllocations,
    }),
    opening:     vendorOpening,
    openingDate: openingDateOf(activeVendor),
  }) : []

  const outstandingItems = unsettled(khataItems)
  const outstandingTotal = outstandingItems.reduce((s, i) => s + i.outstanding, 0)

  // History is both halves of "done": bills that closed, and the money that
  // closed them. Dropping the payments would lose the only record of ₹50,000
  // leaving the farm on a day no single bill was cleared.
  const historyRows = activeVendor ? [
    ...settled(khataItems).map(i => ({
      key: `done:${i.key}`, date: i.date, kind: 'bill',
      particulars: i.label + (i.particulars ? ` — ${i.particulars}` : ''),
      debit: i.amount, credit: 0,
    })),
    ...paymentsFor(activeVendor).map(p => ({
      key: `pay:${p.id}`, date: p.payment_date, kind: 'payment',
      particulars: p.notes || (!p.payment_mode || p.payment_mode === 'cash' ? 'Cash Payment' : 'Bank Payment'),
      debit: 0, credit: Number(p.amount || 0),
    })),
  ].sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))) : []

  // The range offers every month this party's khata touches — bills included,
  // not only what is settled — so a vendor with nothing paid yet still gets a
  // working picker. Grouped by year, because a khata can run for years.
  const historyYears = monthsByYear(monthRangeOptions({
    dates: [...historyRows.map(r => r.date), ...khataItems.map(i => i.date)],
  }))
  const historyInRange = historyRows.filter(r => inMonthRange(r.date, histRange.from, histRange.to))

  // ── The register, downloaded ───────────────────────────────────────────────
  //
  // His ask, holding up the paper: "download excel … it should get a report
  // like this for all vendors" — one line per bill, a total at the foot. So the
  // workbook opens on who is owed what, then gives each party its own sheet.
  //
  // Shaped in lib/vendorWorkbook.js and only rendered here: the one thing that
  // must not be wrong — each sheet's foot agreeing with that party's Balance
  // Due — is a test there, not a hope. Where a sheet cannot tie, it says so in
  // its own margin.
  const workbookVendor = (v) => {
    const rowsAll = [
      ...purchasesAsBillRows(purchasesFor(v), v.name),
      ...paymentsFor(v).map(p => ({ debit: 0, credit: Number(p.amount || 0) })),
    ]
    const allocs = allocationsForVendor({ vendorId: v.id, vendorPayments, allocations: vendorAllocations })
    return {
      name: v.name,
      items: openItemsFor({
        bills: vendorBillsFrom({ vendorId: v.id, bills, purchases, capitalPurchases, itemName: itemNameOf }),
        allocations: allocs,
        opening: openingOf(v),
        openingDate: openingDateOf(v),
      }),
      onAccount:  allocs.filter(a => a.target === 'on_account').reduce((s, a) => s + a.amount, 0),
      purchased:  rowsAll.reduce((s, r) => s + r.debit, 0),
      paid:       rowsAll.reduce((s, r) => s + r.credit, 0),
      balanceDue: openingOf(v) + rowsAll.reduce((s, r) => s + r.debit - r.credit, 0),
    }
  }

  const downloadKhata = async (list, filename) => {
    const XLSX = await import('xlsx')
    const { sheets } = buildVendorWorkbook(list.map(workbookVendor))
    const wb = XLSX.utils.book_new()
    for (const s of sheets) {
      const ws = XLSX.utils.aoa_to_sheet(s.rows)
      if (s.widths) ws['!cols'] = s.widths.map(wch => ({ wch }))
      XLSX.utils.book_append_sheet(wb, ws, s.name)
    }
    XLSX.writeFile(wb, filename)
  }

  const dlSuffix = localIsoDate()

  const header = (
    <div className="flex items-center gap-2">
      <button onClick={onAddVendor} className="btn-primary flex-1" style={{ minHeight: 42 }}>
        <Plus size={15} /> Add Vendor
      </button>
      {vendors.length > 0 && (
        <button title="Download every vendor's khata"
          onClick={() => downloadKhata(vendors, `Vendor-Khatas-${dlSuffix}.xlsx`)}
          className="btn-secondary" style={{ minHeight: 42 }}>
          <Download size={15} /> Excel
        </button>
      )}
    </div>
  )

  // ── Overview: every vendor, row-wise, worst balance first ──────────────────
  if (!activeVendor) {
    return (
      <div className="flex flex-col gap-3 pt-3">
        {header}
        {vendors.length === 0 ? (
          <Card>
            <div className="text-center text-xs py-6" style={{ color: 'var(--c-faint)' }}>
              No vendors yet.
            </div>
          </Card>
        ) : (
          <Card className="p-0 overflow-hidden">
            <SectionHead emoji="🏪" color="#BA7517" title="Vendors"
              meta={`${vendors.length} · bought & paid this period`}
              right={<>
                <div className="text-[14px] font-bold tabular-nums" style={{ color: totalDue > 0 ? '#E24B4A' : '#8A9A5B' }}>{fmt(totalDue)}</div>
                <div className="text-[11px]" style={{ color: 'var(--c-faint)' }}>Due today</div>
              </>} />
            <div style={{ borderTop: '0.5px solid var(--c-border)' }}>
              {overview.map(({ vendor, purchasedFY: pFY, paidFY: yFY, balanceDue }) => (
                <div key={vendor.id} className="flex items-center border-b last:border-b-0" style={{ borderColor: 'var(--c-border)' }}>
                  <div className="flex-1 min-w-0">
                    <ListRow onClick={() => setActiveId(vendor.id)}
                      lead={<IconTile emoji={(vendor.name || '?').trim().charAt(0).toUpperCase()} color="#BA7517" size={30} />}
                      title={vendor.name}
                      meta={[`Bought ${fmt(pFY)}`, `Paid ${fmt(yFY)}`,
                        openingOf(vendor) !== 0 ? `Opening ${fmt(openingOf(vendor))}` : null].filter(Boolean).join(' · ')}
                      amount={fmt(balanceDue)}
                      amountColor={balanceDue > 0 ? '#E24B4A' : '#8A9A5B'} />
                  </div>
                  <button title="Edit party / set opening balance"
                    onClick={() => onEditVendor(vendor)}
                    className="row-btn mr-2" style={{ background: 'transparent', color: 'var(--c-faint)', padding: 0 }}>
                    <Pencil size={14} />
                  </button>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    )
  }

  // ── Detail: one vendor's ledger for the selected period ────────────────────
  return (
    <div className="flex flex-col gap-3 pt-3">
      <div className="flex items-center gap-2">
        <button onClick={() => setActiveId(null)} className="row-btn" style={{ paddingLeft: 6 }}>
          <ChevronLeft size={15} /> All Vendors
        </button>
        <button onClick={() => onEditVendor(activeVendor)} className="row-btn">
          <Pencil size={13} /> {openingOf(activeVendor) !== 0 ? 'Edit' : 'Opening Balance'}
        </button>
        <button title={`Download ${activeVendor.name}'s khata`}
          onClick={() => downloadKhata([activeVendor],
            `Khata-${activeVendor.name.replace(/[^\w]+/g, '-')}-${dlSuffix}.xlsx`)}
          className="row-btn ml-auto">
          <Download size={13} /> Excel
        </button>
      </div>
      <div className="text-[16px] font-bold px-1" style={{ color: 'var(--c-text)' }}>{activeVendor.name}</div>

      <StatGrid items={[
        { label: 'Purchased',   value: fmt(purchasedFY), color: '#4169E1' },
        { label: 'Paid',        value: fmt(paidFY),      color: '#8A9A5B' },
        { label: 'Balance Due', value: fmt(balanceDueAllTime), color: balanceDueAllTime > 0 ? '#E24B4A' : '#8A9A5B' },
      ]} />

      {balanceDueAllTime > 0 && (
        canPay ? (
          <button
            onClick={() => {
              setSelectedVendor({ vendor_id: activeVendor.id, vendor_name: activeVendor.name, balance_due: balanceDueAllTime })
              onPay()
            }}
            className="btn-primary w-full">
            <CheckCircle size={15} /> Record Payment
          </button>
        ) : (
          <p className="text-[12px] text-center py-2.5 rounded-xl" style={{ color: '#BA7517', background: 'rgba(186,117,23,0.1)' }}>
            Only a manager can record payments
          </p>
        )
      )}

      {/* ── Outstanding ───────────────────────────────────────────────────────
          Only what is still owed. A bill leaves this list the moment a payment
          clears it, and turns up under History. The same rows the Pay modal
          ticks — both read openItemsFor, so the two cannot disagree. */}
      {outstandingItems.length > 0 ? (
        <Card className="p-0 overflow-hidden">
          <SectionHead emoji="🧾" color="#E24B4A" title="Outstanding"
            meta={`${outstandingItems.length} ${outstandingItems.length === 1 ? 'bill' : 'bills'}`}
            right={<div className="text-[14px] font-bold tabular-nums" style={{ color: '#E24B4A' }}>{fmt(outstandingTotal)}</div>} />
          <div style={{ borderTop: '0.5px solid var(--c-border)' }}>
            {outstandingItems.map(it => (
              <ListRow key={it.key}
                title={it.label}
                meta={[it.date ? dayMon(it.date) : null, it.particulars || null,
                  it.paid > 0 ? `Paid ${fmt(it.paid)} of ${fmt(it.amount)}` : null].filter(Boolean).join(' · ')}
                amount={fmt(it.outstanding)}
                amountColor="#E24B4A"
                pill={<StatusPill status={it.status} />} />
            ))}
          </div>
        </Card>
      ) : (
        <Card>
          <div className="text-center text-xs py-4" style={{ color: 'var(--c-faint)' }}>
            {khataItems.length ? 'Nothing outstanding.' : 'No bills yet.'}
          </div>
        </Card>
      )}

      {/* Balance Due is computed in the database from every debit, including
          purchases entered without a bill and money paid on account — neither of
          which can appear in a bill-wise list. Where the two differ, say by how
          much rather than let a reader find the gap. */}
      {Math.round(outstandingTotal) !== Math.round(balanceDueAllTime) && (
        <p className="text-[12px] px-3 py-2 rounded-xl"
          style={{ color: 'var(--c-muted)', background: 'var(--c-ghost)' }}>
          {balanceDueAllTime > outstandingTotal
            ? `${fmt(balanceDueAllTime - outstandingTotal)} of the due sits against no bill.`
            : `${fmt(outstandingTotal - balanceDueAllTime)} paid on account, against no bill.`}
        </p>
      )}

      {/* ── History ───────────────────────────────────────────────────────────
          Everything squared away: bills that closed, and the payments that
          closed them. Tucked behind a tap, and narrowed by a month range.
          Drawn even when the count is nil — a party with nothing settled yet
          (Ankur, today) still has to show WHERE its history will appear, or
          the khata reads as if the feature is missing. */}
      <div className="flex flex-col gap-2">
          <button onClick={() => setShowHistory(v => !v)}
            className="flex items-center justify-between px-3 py-2.5 rounded-xl"
            style={{ background: 'var(--c-ghost)', border: '0.5px solid var(--c-border)' }}>
            <span className="text-[13px] font-semibold" style={{ color: 'var(--c-text)' }}>History</span>
            <span className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                style={{
                  background: historyRows.length ? 'rgba(138,154,91,0.14)' : 'var(--c-bg)',
                  color:      historyRows.length ? '#8A9A5B' : 'var(--c-faint)',
                }}>
                {historyRows.length} settled
              </span>
              <ChevronDown size={13} style={{
                color: 'var(--c-faint)',
                transform: showHistory ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s',
              }} />
            </span>
          </button>

          {showHistory && (
            <Card className="overflow-x-auto p-0">
              {/* Always drawn, and always with real months in it — the options
                  come from every date on the khata, not just the settled rows,
                  so a party with nothing paid yet still gets a working range. */}
              <div className="flex items-center gap-2 px-3 py-2 flex-wrap"
                style={{ borderBottom: '0.5px solid var(--c-border)' }}>
                <span className="text-[12px]" style={{ color: 'var(--c-faint)' }}>From</span>
                <MonthSelect years={historyYears} openLabel="Earliest" value={histRange.from}
                  onChange={v => setHistRange(r => ({ ...r, from: v }))} />
                <span className="text-[12px]" style={{ color: 'var(--c-faint)' }}>to</span>
                <MonthSelect years={historyYears} openLabel="Latest" value={histRange.to}
                  onChange={v => setHistRange(r => ({ ...r, to: v }))} />
                {(histRange.from || histRange.to) && (
                  <button onClick={() => setHistRange({ from: '', to: '' })}
                    className="text-[12px] px-2 py-1 rounded-full"
                    style={{ background: 'rgba(138,154,91,0.12)', color: '#8A9A5B' }}>
                    Clear
                  </button>
                )}
              </div>
              {historyInRange.length === 0 ? (
                <div className="text-center text-xs py-4" style={{ color: 'var(--c-faint)' }}>
                  {historyRows.length === 0 ? 'Nothing settled yet.' : 'Nothing settled in these months.'}
                </div>
              ) : (
                <>
                  {historyInRange.map(row => (
                    <ListRow key={row.key}
                      title={row.particulars}
                      meta={`${dayMon(row.date)} · ${row.kind === 'bill' ? 'Bill' : 'Payment'}`}
                      amount={row.debit > 0 ? fmt(row.debit) : `−${fmt(row.credit)}`}
                      amountColor={row.credit > 0 ? '#8A9A5B' : 'var(--c-text)'}
                      pill={row.kind === 'bill' ? <StatusPill status="paid" /> : null} />
                  ))}
                  <div className="flex items-center justify-between px-3 py-2 text-[12px] font-bold"
                    style={{ background: 'var(--c-ghost)' }}>
                    <span style={{ color: 'var(--c-text)' }}>Total</span>
                    <span className="tabular-nums">
                      <span style={{ color: 'var(--c-text)' }}>Bills {fmt(historyInRange.reduce((s, r) => s + r.debit, 0))}</span>
                      <span className="ml-2" style={{ color: '#8A9A5B' }}>Paid {fmt(historyInRange.reduce((s, r) => s + r.credit, 0))}</span>
                    </span>
                  </div>
                </>
              )}
            </Card>
          )}
      </div>
    </div>
  )
}

// ── Tab: Buyer Khata (Sundry Debtors — accounts receivable) ────────────────────
function BuyersTab({ sales, buyers, harvestSessions, cropCycles, cropMaster, treeSales = [], fy,
                     buyerReceipts = [], canRecordReceipt = false, onRecordReceipt, totalDue = 0 }) {
  const navigate = useNavigate()
  const [activeKey, setActiveKey] = useState(null) // null = overview list
  const [receiptFor, setReceiptFor] = useState(null) // buyer group being settled
  const cropSales = sales.filter(s => s.buyerName)

  // How much of a row's money has actually landed. Status alone is not enough:
  // a part-paid deal has real cash against it that a paid/unpaid split loses.
  const receivedOf = (r) =>
    r.paymentStatus === 'paid' ? Number(r.netAmount || 0) : Number(r.amountReceived || 0)

  const sessionById = Object.fromEntries(harvestSessions.map(h => [h.id, h]))
  const cycleById    = Object.fromEntries(cropCycles.map(c => [c.id, c]))
  const cropById     = Object.fromEntries(cropMaster.map(c => [c.id, c]))
  const cropPlotLabel = (sale) => {
    const session = sessionById[sale.sessionId]
    const cycle   = session && cycleById[session.cycleId]
    if (!cycle) return null
    const crop = cropById[cycle.cropId]
    return [cycle.plotLabel, crop?.name].filter(Boolean).join(' — ') || null
  }

  // Every registered buyer appears even with zero sales (mirrors Party
  // Ledger, which lists every vendor regardless of purchase history).
  // Free-text buyers (e.g. "Local Market") only appear once they have a
  // sale, grouped by the typed name since they have no master record.
  // opening = what they already owed at go-live, with no sale behind it. Carried
  // on the group so Balance Due here agrees with Receivables on the Summary.
  const groups = {}
  buyers.filter(b => b.isActive !== false).forEach(b => {
    groups[b.id] = {
      key: b.id, name: b.name, rows: [],
      opening:  Number(b.openingBalance || 0),
      // Cash received against the opening balance — the receivable no sale row
      // can explain and no sale row can settle. Only master buyers can carry
      // one, so name-keyed groups never have receipts.
      receipts: buyerReceipts.filter(e => e.reference_id === b.id),
    }
  })
  // Crop sales and tree deals sit in the same khata: a thekedar who leased the
  // mangoes owes money exactly the way a grain trader does.
  ;[...cropSales, ...treeSales.filter(s => s.buyerName)].forEach(s => {
    const key = s.buyerId || `name:${s.buyerName.trim().toLowerCase()}`
    if (!groups[key]) groups[key] = { key, name: s.buyerName, rows: [] }
    groups[key].rows.push(s)
  })
  const parties = Object.values(groups)

  // Overview: Balance Due is all-time (a point-in-time fact — what they owe
  // right now); Sold/Received are scoped to the selected financial year.
  const receiptsTotal = (p) => (p.receipts || []).reduce((s, e) => s + Number(e.amount || 0), 0)
  const overview = parties.map(p => {
    const soldAllTime     = p.rows.reduce((s, r) => s + Number(r.netAmount || 0), 0)
    const receivedAllTime = p.rows.reduce((s, r) => s + receivedOf(r), 0)
    return {
      party: p,
      balanceDue: Number(p.opening || 0) + soldAllTime - receivedAllTime - receiptsTotal(p),
      soldFY:     p.rows.filter(r => inPeriod(r.date, fy)).reduce((s, r) => s + Number(r.netAmount || 0), 0),
      receivedFY: p.rows.filter(r => inPeriod(r.paymentDate || r.date, fy)).reduce((s, r) => s + receivedOf(r), 0)
                + (p.receipts || []).filter(e => inPeriod(e.entry_date, fy)).reduce((s, e) => s + Number(e.amount || 0), 0),
    }
  }).sort((a, b) => b.balanceDue - a.balanceDue)

  const active = parties.find(p => p.key === activeKey)
  const rowsAll = active ? [...active.rows].sort((a, b) => new Date(b.date) - new Date(a.date)) : []
  const rows    = active ? rowsAll.filter(r => inPeriod(r.date, fy)) : []
  const soldFY      = rows.reduce((s, r) => s + Number(r.netAmount || 0), 0)
  const receivedFY  = rows.filter(r => inPeriod(r.paymentDate || r.date, fy)).reduce((s, r) => s + receivedOf(r), 0)
    + (active?.receipts || []).filter(e => inPeriod(e.entry_date, fy)).reduce((s, e) => s + Number(e.amount || 0), 0)
  const balanceDueAllTime = active
    ? Number(active.opening || 0)
      + rowsAll.reduce((s, r) => s + Number(r.netAmount || 0) - receivedOf(r), 0)
      - receiptsTotal(active)
    : 0

  const header = (
    <button onClick={() => navigate('/admin/buyers')} className="btn-primary w-full" style={{ minHeight: 42 }}>
      <Plus size={15} /> Add Buyer
    </button>
  )

  // ── Overview: every buyer, row-wise, worst balance first ───────────────────
  if (!active) {
    return (
      <div className="flex flex-col gap-3 pt-3">
        {header}
        {parties.length === 0 ? (
          <Card>
            <div className="text-center text-xs py-6" style={{ color: 'var(--c-faint)' }}>
              No buyers yet.
            </div>
          </Card>
        ) : (
          <Card className="p-0 overflow-hidden">
            <SectionHead emoji="🧾" color="#8A9A5B" title="Buyers"
              meta={`${parties.length} · sold & received this period`}
              right={<>
                <div className="text-[14px] font-bold tabular-nums" style={{ color: totalDue > 0 ? '#BA7517' : '#8A9A5B' }}>{fmt(totalDue)}</div>
                <div className="text-[11px]" style={{ color: 'var(--c-faint)' }}>Due today · net</div>
              </>} />
            <div style={{ borderTop: '0.5px solid var(--c-border)' }}>
              {overview.map(({ party, soldFY: sFY, receivedFY: rFY, balanceDue }) => (
                <ListRow key={party.key} onClick={() => setActiveKey(party.key)}
                  lead={<IconTile emoji={(party.name || '?').trim().charAt(0).toUpperCase()} color="#8A9A5B" size={30} />}
                  title={party.name}
                  meta={[`Sold ${fmt(sFY)}`, `Recd ${fmt(rFY)}`,
                    Number(party.opening || 0) !== 0 ? `Opening ${fmt(party.opening)}` : null].filter(Boolean).join(' · ')}
                  amount={fmt(balanceDue)}
                  amountColor={balanceDue > 0 ? '#BA7517' : '#8A9A5B'} />
              ))}
            </div>
          </Card>
        )}
      </div>
    )
  }

  // ── Detail: one buyer's sales for the selected period ──────────────────────
  return (
    <div className="flex flex-col gap-3 pt-3">
      <div className="flex items-center gap-2">
        <button onClick={() => setActiveKey(null)} className="row-btn" style={{ paddingLeft: 6 }}>
          <ChevronLeft size={15} /> All Buyers
        </button>
      </div>
      <div className="text-[16px] font-bold px-1" style={{ color: 'var(--c-text)' }}>{active.name}</div>

      <StatGrid items={[
        { label: 'Sold',        value: fmt(soldFY),     color: '#4169E1' },
        { label: 'Received',    value: fmt(receivedFY), color: '#8A9A5B' },
        { label: 'Balance Due', value: fmt(balanceDueAllTime), color: balanceDueAllTime > 0 ? '#BA7517' : '#8A9A5B' },
      ]} />

      {/* A sale is cleared on the sale itself — so the doors, not a sentence. */}
      {balanceDueAllTime > 0 && (
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => navigate('/harvest')} className="btn-secondary" style={{ minHeight: 42 }}>
            Mark In Harvest
          </button>
          <button onClick={() => navigate('/trees')} className="btn-secondary" style={{ minHeight: 42 }}>
            Mark In Trees
          </button>
        </div>
      )}

      {/* Owed before the app existed — real money the sale rows below cannot
          explain, so it is shown rather than silently folded into Balance Due.
          Its receipts sit right under it: the only way that figure goes down. */}
      {Number(active.opening || 0) !== 0 && (
        <div className="rounded-xl px-3 py-2" style={{ background: 'var(--c-ghost)' }}>
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium" style={{ color: 'var(--c-faint)' }}>
              Opening balance · pre-app
            </span>
            <span className="text-xs font-bold" style={{ color: '#BA7517' }}>{fmt(active.opening)}</span>
          </div>
          {(active.receipts || []).map(e => (
            <div key={e.id} className="flex items-center justify-between mt-1">
              <span className="text-[12px]" style={{ color: 'var(--c-faint)' }}>
                {fmtDate(e.entry_date)} — receipt
              </span>
              <span className="text-[12px] font-semibold" style={{ color: '#8A9A5B' }}>− {fmt(e.amount)}</span>
            </div>
          ))}
          {canRecordReceipt && typeof active.key === 'string' && !active.key.startsWith('name:') && (
            <button onClick={() => setReceiptFor(active)}
              className="mt-1.5 w-full py-1.5 rounded-lg text-[12px] font-semibold"
              style={{ background: 'rgba(138,154,91,0.12)', color: '#8A9A5B' }}>
              + Record Receipt
            </button>
          )}
        </div>
      )}

      {receiptFor && (
        <BuyerReceiptModal
          buyer={receiptFor}
          onClose={() => setReceiptFor(null)}
          onSave={async (payload) => {
            await onRecordReceipt({ buyerId: receiptFor.key, buyerName: receiptFor.name, ...payload })
            setReceiptFor(null)
          }}
        />
      )}

      <Card className="p-0 overflow-hidden">
        <SectionHead emoji="🌾" color="#BA7517" title="Sales"
          meta={`${rows.length} this period · net of commission`} />
        <div style={{ borderTop: '0.5px solid var(--c-border)' }}>
          {rows.length === 0 && (
            <div className="px-3 py-4 text-center text-xs" style={{ color: 'var(--c-faint)' }}>
              No sales in this period.
            </div>
          )}
          {rows.map(r => {
            const paid    = r.paymentStatus === 'paid'
            const partial = !paid && Number(r.amountReceived || 0) > 0
            return (
              <ListRow key={r.id}
                title={r.treeLabel || cropPlotLabel(r) || '—'}
                meta={[dayMon(r.date),
                  r.treeLabel ? null : `${Number(r.qtyQtl || 0).toFixed(2)} qtl @ ₹${r.ratePerQtl}`].filter(Boolean).join(' · ')}
                amount={fmt(r.netAmount)}
                pill={paid ? <Pill tone="good">Received</Pill>
                  : partial ? <Pill tone="warn">Part · {fmt(r.amountReceived)}</Pill>
                  : <Pill tone="warn">Pending</Pill>} />
            )
          })}
        </div>
      </Card>
    </div>
  )
}

// ── Buyer Receipt Modal ───────────────────────────────────────────────────────
// The mirror of Pay Vendor. A sale's money is marked on the sale row; the one
// receivable with no sale row behind it is the carried-in opening balance, and
// this is how it comes down: one cash entry, keyed to the buyer.
function BuyerReceiptModal({ buyer, onClose, onSave }) {
  const [form, setForm] = useState({
    date:   localIsoDate(),
    amount: '',
    mode:   'cash',
    notes:  '',
  })
  const [saving, setSaving] = useState(false)
  const [err, setErr]       = useState('')
  const save = async () => {
    if (!form.amount || saving) return
    setSaving(true); setErr('')
    try { await onSave(form) }
    catch (e) { setErr(e.message || 'Save failed'); setSaving(false) }
  }
  return (
    <Modal title={`Receipt — ${buyer.name}`} onClose={onClose}>
      <p className="text-[12px] mb-2" style={{ color: 'var(--c-faint)' }}>
        Against the opening balance only — a sale is marked paid on the sale.
      </p>
      {err && <p className="text-[12px] mb-2" style={{ color: '#E24B4A' }}>{err}</p>}
      <Field label="Date">
        <input type="date" className={inputCls} style={inputStyle} value={form.date}
          onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
      </Field>
      <Field label="Amount received (₹)">
        <input type="number" inputMode="decimal" placeholder="0" className={inputCls} style={inputStyle}
          value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
      </Field>
      <Field label="Received into">
        <div className="flex gap-2">
          {[['cash', '💵 Cash'], ['bank', '🏦 Bank']].map(([m, label]) => (
            <button key={m} onClick={() => setForm(f => ({ ...f, mode: m }))}
              className="flex-1 py-2 rounded-xl text-xs font-semibold"
              style={{
                background: form.mode === m ? '#8A9A5B' : 'var(--c-ghost)',
                color:      form.mode === m ? '#fff'    : 'var(--c-muted)',
                border:     `1px solid ${form.mode === m ? '#8A9A5B' : 'var(--c-border)'}`,
              }}>{label}</button>
          ))}
        </div>
      </Field>
      <Field label="Notes (optional)">
        <input type="text" className={inputCls} style={inputStyle}
          value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
      </Field>
      <button disabled={saving || !form.amount} onClick={save}
        className="w-full py-2.5 rounded-xl text-sm font-semibold text-white mt-1 disabled:opacity-50"
        style={{ background: '#8A9A5B' }}>
        {saving ? 'Saving…' : 'Record Receipt'}
      </button>
    </Modal>
  )
}

// ── Tab: Expense Accounts ─────────────────────────────────────────────────────
// One rule decides where anything is paid: whoever has a khata is settled in the
// khata (vendors → Party Ledger, staff/regular workers → Labour → Salary); only
// khata-less entries (outside labour, general expenses) are paid on the row here.
//
// That rule used to be written out as a sentence under every group heading, and
// on each vendor row as well. The owner, 3 Sep: "there should be a pay button
// only, it will redirect user to the right place — why so much unnecesay
// explanation?" So the sentences are gone and the rule is expressed as the
// button itself: one door per group, at the foot of the entries it settles.
const GROUP_PAY_DOOR = {
  vendor_purchase: 'Pay In Party Khata',
  salary:          'Pay In Manpower',
}

// One icon per expense group — the tile at the head of its card.
const GROUP_EMOJI = {
  vendor_purchase: '🧾', salary: '👷', labour: '🧑‍🌾', farm_expense: '📋',
  feed: '🌾', veterinary: '🩺', inventory_purchase: '📦', capital_purchase: '🛠',
  small_equipment: '🛠', machinery: '🚜', maintenance: '🔧', construction: '🏗',
  fuel: '⛽', utilities: '💡', administrative: '🗂', other: '•',
}

// v_expense_ledger reports inventory purchases one row per line item — the same
// bill, split. Collapse those back into one entry per bill so the amount shown is
// the bill total, with the line items expandable underneath.
function collapseBills(rows, purchaseById) {
  const out = []
  const byBill = new Map()
  for (const row of rows) {
    const p   = purchaseById[row.id]
    const key = p && billKeyOf(p)
    // No bill to combine with, but if it is a purchase at all its one line is
    // still worth showing — "Purchase from X" alone never said what was bought.
    if (!key) { out.push({ ...row, key: `r:${row.id}`, items: p ? [p] : undefined }); continue }
    let g = byBill.get(key)
    if (!g) {
      g = { ...row, key, amount: 0, items: [], invoiceNo: p.invoiceNo || '' }
      byBill.set(key, g)
      out.push(g)
    }
    g.amount += Number(row.amount || 0)
    g.items.push(p)
  }
  // Bill number and item count are the row's SECOND line, not part of its name.
  // Appended to the description they buried the only word that identifies the
  // entry — the vendor — under a five-line wrap on a phone.
  for (const g of byBill.values()) {
    g.meta = [g.invoiceNo ? `Bill #${g.invoiceNo}` : '', itemCount(g.items.length)]
      .filter(Boolean).join(' · ')
  }
  return out
}

// The salary group's body: one row per month, and ONE door to settlement.
// Not a payable list — there is no Pay button and no per-row status, because
// what changes hands is decided in Manpower → Salary, not asserted here.
function SalaryMonths({ rows, onGoSalary }) {
  return (
    <div style={{ borderTop: '0.5px solid var(--c-border)' }}>
      {rows.map(r => (
        <ListRow key={r.month}
          title={r.label}
          meta={`${r.workers} ${r.workers === 1 ? 'worker' : 'workers'} · Earned ${fmt(r.earned)} · Paid ${fmt(r.paid)}`}
          amount={r.pending > 0 ? fmt(r.pending) : '—'}
          amountColor={r.pending > 0 ? '#BA7517' : 'var(--c-faint)'}
          pill={r.pending > 0 ? <Pill tone="warn">Pending</Pill> : <Pill tone="good">Settled</Pill>} />
      ))}
      <PayDoor label={GROUP_PAY_DOOR.salary} onClick={onGoSalary} />
    </div>
  )
}

// The one door out of a group that is settled somewhere else. It replaced a
// sentence explaining where to go and a repeated per-row link saying the same.
const PayDoor = ({ label, onClick }) => (
  <div className="px-3 py-3" style={{ borderTop: '0.5px solid var(--c-border)' }}>
    <button onClick={onClick} className="btn-primary w-full" style={{ minHeight: 42 }}>
      {label} <ChevronRight size={15} />
    </button>
  </div>
)

// Paid share of a group, as a thin bar under its head.
const PaidBar = ({ paid, total }) => (
  <div className="mx-3 mb-2.5 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--c-ghost)' }}>
    <div className="h-full rounded-full" style={{
      width: `${total > 0 ? Math.min(100, Math.max(0, paid / total * 100)) : 0}%`, background: '#8A9A5B' }} />
  </div>
)

// Exported for the dev-only /uikit harness — pure props, like PnlTab.
export function ExpensesTab({ expenseLedger, vendorPayments = [], salaryRows = [],
                       canPay = false, onPayRow, onGoVendors, onGoSalary,
                       purchases = [], inventoryMaster = [], labourLogs = [],
                       openingCost = 0 }) {
  // Grouping and the paid rules (vendor = cash paid to vendors, clamped;
  // salary = settled per worker-month) live in lib/ledgerView.js.
  const groups = expenseGroups({ expenseLedger, vendorPayments, salaryRows })
  const totals = expenseTotals(groups)

  const [expanded, setExpanded] = useState(null)
  const [openRows, setOpenRows] = useState({})   // bill key → showing line items
  const toggleRow = (key) => setOpenRows(o => ({ ...o, [key]: !o[key] }))
  const purchaseById = useMemo(
    () => Object.fromEntries(purchases.map(p => [p.id, p])), [purchases])
  // Only for the plot names in a job's breakup — the money and the grouping key
  // come from the ledger rows. Already in the store: loadAll fetches every log
  // with its plot on login (App.jsx), so no second query for the same rows.
  const labourById = useMemo(
    () => Object.fromEntries(labourLogs.map(l => [l.id, l])), [labourLogs])

  return (
    <div className="flex flex-col gap-3 pt-3">
      <StatGrid items={[
        { label: 'Total',   value: fmt(totals.total),   color: '#E24B4A' },
        { label: 'Paid',    value: fmt(totals.paid),    color: '#8A9A5B' },
        { label: 'Pending', value: fmt(totals.pending), color: '#BA7517' },
      ]} />

      {/* Deliberately NOT a category card: this money has no "paid" side — it
          was settled before the app existed, which is why the opening cash
          balance is the figure it is. As a group it would invent a payable. */}
      {openingCost > 0 && (
        <Card className="p-0">
          <SectionHead emoji="🕰" color="#64748B" title="Spent Before The App"
            meta="Already settled · not payable"
            right={<div className="text-[14px] font-bold tabular-nums" style={{ color: 'var(--c-text)' }}>{fmt(openingCost)}</div>} />
        </Card>
      )}

      {groups.map(data => {
        const key = data.key
        const isOpen = expanded === key
        // Purchases collapse by bill, labour by job. Two different readings of
        // the same complaint: the ledger reports the parts, the books owe one line.
        const entries = key === 'salary'
          ? salaryRows
          : key === 'labour'
            ? groupLabourRows(data.rows, labourById)
            : collapseBills(data.rows, purchaseById)
        return (
          <Card key={key} className="p-0 overflow-hidden">
            <button className="w-full text-left" onClick={() => setExpanded(isOpen ? null : key)}
              style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
              <SectionHead emoji={GROUP_EMOJI[key] || '•'} color="#E24B4A"
                title={CATEGORY_LABELS[key] || key}
                meta={`${entries.length} ${key === 'salary'
                  ? (entries.length === 1 ? 'month' : 'months')
                  : (entries.length === 1 ? 'entry' : 'entries')}`}
                right={<div className="flex items-center gap-2">
                  <div>
                    <div className="text-[14px] font-bold tabular-nums" style={{ color: 'var(--c-text)' }}>{fmt(data.total)}</div>
                    <div className="text-[11px] tabular-nums" style={{ color: data.pending > 0 ? '#BA7517' : '#8A9A5B' }}>
                      {data.pending > 0 ? `${fmt(data.pending)} pending` : 'All paid'}
                    </div>
                  </div>
                  <ChevronDown size={15} style={{
                    color: 'var(--c-faint)', transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s',
                  }} />
                </div>} />
              <PaidBar paid={data.paid} total={data.total} />
            </button>

            {isOpen && key === 'salary' && (
              <SalaryMonths rows={entries} onGoSalary={onGoSalary} />
            )}

            {/* A list, not a 4-column table: on a 360px phone the table gave the
                description ~90px. The name leads; date, bill and count sit under. */}
            {isOpen && key !== 'salary' && (
              <div style={{ borderTop: '0.5px solid var(--c-border)' }}>
                {entries.slice(0, 20).map((row, i) => {
                  const canExpand = row.items?.length > 0
                  const open = !!openRows[row.key]
                  return (
                    <div key={row.key || i} className="px-3 py-2.5 border-b"
                      style={{ borderColor: 'var(--c-border)' }}>
                      <div className="flex items-start justify-between gap-3">
                        <button type="button" disabled={!canExpand}
                          onClick={() => canExpand && toggleRow(row.key)}
                          className="flex-1 min-w-0 text-left"
                          style={{ background: 'none', border: 'none', padding: 0,
                                   cursor: canExpand ? 'pointer' : 'default' }}>
                          <div className="flex items-center gap-1">
                            <span className="text-[13px] font-semibold truncate"
                              style={{ color: 'var(--c-text)' }}>
                              {cleanDescription(row.particulars || row.description)}
                            </span>
                            {canExpand && (
                              <ChevronDown size={12} className="shrink-0" style={{
                                color: 'var(--c-faint)',
                                transform: open ? 'rotate(180deg)' : 'none',
                                transition: 'transform 0.2s',
                              }} />
                            )}
                          </div>
                          <div className="text-[11px] truncate" style={{ color: 'var(--c-faint)' }}>
                            {[dayMon(row.entry_date), row.meta].filter(Boolean).join(' · ')}
                          </div>
                        </button>

                        <div className="text-right shrink-0 flex flex-col items-end gap-1">
                          <div className="text-[13px] font-bold tabular-nums" style={{ color: 'var(--c-text)' }}>
                            {fmt(row.amount)}
                          </div>
                          {/* Vendor rows carry no per-row link: every one pointed
                              at the same screen, so the group's single Pay door
                              below says it once instead. */}
                          {key === 'vendor_purchase' ? (
                            <Pill tone="warn">Pending</Pill>
                          ) : row.is_paid ? (
                            /* paid_via is read back so a bank payment is not
                               indistinguishable from a cash one. */
                            <Pill tone="good">
                              Paid{row.paid_date ? ` ${dayMon(row.paid_date)}` : ''}{payModeLabel(row.payment_mode)}
                            </Pill>
                          ) : canPay && (row.expense_type === 'labour' || row.expense_type === 'farm_expense') ? (
                            <button onClick={() => onPayRow?.(row)}
                              className="px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap"
                              style={{ background: '#8A9A5B', color: '#fff' }}>
                              Pay {fmt(row.amount)}
                            </button>
                          ) : (
                            <Pill tone="warn">Pending</Pill>
                          )}
                        </div>
                      </div>

                      {open && canExpand && (
                        row.expense_type === 'labour'
                          ? <LabourLines items={row.items} />
                          : <BillLines items={row.items} inventoryMaster={inventoryMaster} />
                      )}
                    </div>
                  )
                })}
                {GROUP_PAY_DOOR[key] && (
                  <PayDoor label={GROUP_PAY_DOOR[key]} onClick={onGoVendors} />
                )}
              </div>
            )}
          </Card>
        )
      })}

      {groups.length === 0 && (
        <Card>
          <div className="text-center text-xs py-6" style={{ color: 'var(--c-faint)' }}>
            No expenses in this period.
          </div>
        </Card>
      )}
    </div>
  )
}

// ── Tab: P&L ──────────────────────────────────────────────────────────────────

function MarginPill({ pct, isActual }) {
  const n = Number(pct || 0)
  return (
    <Pill tone={n >= 0 ? 'good' : 'bad'}>{n}%{isActual ? '' : ' est.'}</Pill>
  )
}

// One line of a report: what it is, how it did, and the figures behind it in a
// fused breakdown grid — the house style for a breakdown INSIDE a card.
function ReportRow({ title, sub, right, cells, lead }) {
  return (
    <div className="px-3 py-3 border-b last:border-b-0" style={{ borderColor: 'var(--c-border)' }}>
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          {lead}
          <div className="min-w-0">
            <div className="text-[13px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>{title}</div>
            {sub && <div className="text-[11px] truncate" style={{ color: 'var(--c-faint)' }}>{sub}</div>}
          </div>
        </div>
        {right}
      </div>
      <BreakdownGrid cells={cells} />
    </div>
  )
}

function BreakdownGrid({ cells }) {
  return (
    <div className="grid gap-px rounded-lg overflow-hidden"
      style={{ background: 'var(--c-border)', gridTemplateColumns: `repeat(${cells.length}, minmax(0,1fr))` }}>
      {cells.map(c => (
        <div key={c.label} className="px-1 py-1.5 text-center min-w-0" style={{ background: 'var(--c-ghost)' }}>
          <div className="text-[10px] leading-tight truncate" style={{ color: 'var(--c-faint)' }}>{c.label}</div>
          <div className="text-[12px] font-bold leading-tight whitespace-nowrap tabular-nums mt-0.5"
            style={{ color: c.tone || 'var(--c-text)' }}>{c.value}</div>
        </div>
      ))}
    </div>
  )
}

const ReportCard = ({ Icon, color, title, note, total, children }) => (
  <Card className="p-0 overflow-hidden">
    <SectionHead Icon={Icon} color={color} title={title} meta={note} />
    <div style={{ borderTop: '0.5px solid var(--c-border)' }}>{children}</div>
    {total && (
      <div className="px-3 py-2.5" style={{ background: 'var(--c-ghost)', borderTop: '0.5px solid var(--c-border)' }}>
        <div className="text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--c-faint)' }}>Total</div>
        <BreakdownGrid cells={total} />
      </div>
    )}
  </Card>
)

const signed = (n) => `${n < 0 ? '−' : '+'}${fmt(Math.abs(n))}`

// Exported for the dev-only /uikit harness — this tab is pure props, so it can
// be drawn there without a session. Keep it that way.
export function PnlTab({ totalIncome, totalExpenses, openingCost = 0, livestockPnl, cropPnl, isMonthView = false }) {
  const cropMerged = mergeByCrop(cropPnl)
  const animalPnl  = livestockPnl.filter(row => !isPet(row))
  // A shortfall is only a LOSS when there is nothing left to sell — see
  // lib/pnlHeadline.js. Standing cane and paddy are money in the ground.
  const expectedAhead = pendingExpected(cropPnl)
  const position = pnlPosition({ income: totalIncome, expenses: totalExpenses, expectedAhead })
  const POS_TONE = { good: '#8A9A5B', bad: '#E24B4A', neutral: '#4169E1' }
  const cropSum  = cropTotals(cropPnl)
  // The total's margin is the crop lines' margins added — each line actual
  // once sold, expected until then — not one rule over the summed columns,
  // which would let a single sold cycle hide every standing crop's forecast.
  const cropNet  = { amount: cropMerged.reduce((s, r) => s + cropMargin(r).amount, 0) }
  const marginTone = (n) => (n >= 0 ? '#8A9A5B' : '#E24B4A')

  const cropCells = (cost, expected, revenue, margin) => [
    { label: 'Cost',     value: fmt(cost),     tone: '#E24B4A' },
    { label: 'Est. Rev', value: fmt(expected) },
    { label: 'Actual',   value: fmt(revenue),  tone: revenue > 0 ? '#8A9A5B' : 'var(--c-faint)' },
    { label: 'Margin',   value: signed(margin), tone: marginTone(margin) },
  ]

  return (
    <div className="flex flex-col gap-3 pt-3">
      {/* Under a month the crop tables are absent on purpose — one line says
          why, or their disappearance reads as data loss. */}
      {isMonthView && (
        <div className="text-[12px] rounded-xl px-3 py-2"
          style={{ color: 'var(--c-faint)', background: 'var(--c-ghost)', border: '0.5px solid var(--c-border)' }}>
          Crop figures show in Standing Crops and FY views.
        </div>
      )}

      {/* The headline: what the gap is CALLED decides the colour, never the sign */}
      <Card className="p-0 overflow-hidden">
        <div className="flex items-center gap-3 px-4 pt-4 pb-3">
          <IconTile emoji={position.key === 'profit' ? '📈' : position.key === 'loss' ? '📉' : '🌱'}
            color={POS_TONE[position.tone]} size={40} />
          <div className="min-w-0">
            <div className="text-[12px]" style={{ color: 'var(--c-faint)' }}>{position.label}</div>
            <div className="text-2xl font-bold tabular-nums leading-tight" style={{ color: POS_TONE[position.tone] }}>
              {fmt(position.amount)}
            </div>
          </div>
        </div>
        <div className="px-3 pb-3">
          <BreakdownGrid cells={[
            { label: 'Spent',  value: fmt(totalExpenses), tone: '#E24B4A' },
            { label: 'Earned', value: fmt(totalIncome),   tone: totalIncome > 0 ? '#8A9A5B' : 'var(--c-faint)' },
            { label: 'To Come', value: fmt(expectedAhead), tone: '#4169E1' },
          ]} />
          {/* Names the reconciliation, or "spent" and the crop cost below it
              read as two rival answers. */}
          {openingCost > 0 && (
            <div className="text-[11px] mt-1.5 px-0.5" style={{ color: 'var(--c-faint)' }}>
              Spent incl. {fmt(openingCost)} pre-app
            </div>
          )}
        </div>
      </Card>

      {/* Crops first, then plots, then livestock — this is a farm app, and the
          crop is the business (owner, 3 Sep). */}
      {cropMerged.length > 0 && (
        <ReportCard Icon={Sprout} color="#8A9A5B" title="Crop P&L"
          note={`${cropMerged.length} ${cropMerged.length === 1 ? 'crop' : 'crops'} · all plots merged`}
          total={cropCells(cropSum.cost, cropSum.expected, cropSum.revenue, cropNet.amount)}>
          {cropMerged.map((row) => {
            const m = cropMargin(row)
            return (
              <ReportRow key={row.crop}
                title={row.crop}
                sub={`${row.cycles} plot${row.cycles !== 1 ? 's' : ''}${row.acres ? ` · ${row.acres} ac` : ''}`}
                right={<MarginPill pct={m.pct} isActual={m.isActual} />}
                cells={cropCells(row.cost, row.expected, row.revenue, m.amount)} />
            )
          })}
        </ReportCard>
      )}

      {cropPnl.length > 0 && (
        <ReportCard Icon={MapPin} color="#BA7517" title="Plot-wise P&L"
          note={`${cropPnl.length} ${cropPnl.length === 1 ? 'cycle' : 'cycles'} · each plot's own`}>
          {cropPnl.map((row, i) => {
            const m = cycleMargin(row)
            return (
              <ReportRow key={i}
                title={row.plot_name}
                sub={[row.crop_name, row.acres ? `${Number(row.acres)} ac` : null, row.season].filter(Boolean).join(' · ')}
                right={<MarginPill pct={m.pct} isActual={m.isActual} />}
                cells={cropCells(Number(row.total_cost || 0), Number(row.expected_revenue || 0),
                  Number(row.revenue || 0), m.amount)} />
            )
          })}
        </ReportCard>
      )}

      {/* Livestock last — pets dropped: a pet has no revenue side, so its row
          could only ever read as a loss the size of its upkeep. Its cost still
          counts in the totals above. */}
      {animalPnl.length > 0 && (
        <ReportCard Icon={PawPrint} color="#4169E1" title="Livestock P&L"
          note={`${animalPnl.length} ${animalPnl.length === 1 ? 'animal' : 'animals'} · pets excluded`}>
          {animalPnl.map((row, i) => {
            const pl = Number(row.profit_loss)
            return (
              <ReportRow key={i}
                title={row.animal_name || '—'}
                sub={row.species}
                cells={[
                  { label: 'Cost',    value: fmt(row.total_cost),    tone: '#E24B4A' },
                  { label: 'Revenue', value: fmt(row.total_revenue), tone: Number(row.total_revenue) > 0 ? '#8A9A5B' : 'var(--c-faint)' },
                  { label: pl >= 0 ? 'Profit' : 'Loss', value: fmt(Math.abs(pl)), tone: pl >= 0 ? '#8A9A5B' : '#E24B4A' },
                ]} />
            )
          })}
        </ReportCard>
      )}

      {animalPnl.length === 0 && cropPnl.length === 0 && (
        <Card>
          <div className="text-center text-xs py-4" style={{ color: 'var(--c-faint)' }}>
            No crop or livestock figures for this period.
          </div>
        </Card>
      )}
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function LedgerPage() {
  const {
    vendors, vendorBalances, vendorPayments, cashBook, sales, buyers,
    harvestSessions, cropCycles, cropMaster, purchases, inventoryMaster,
    incomeLedger, expenseLedger, monthlySummary: monthlySummaryAll, livestockPnl, cropPnl,
    cropResiduals, recordResidualSale,
    loadLedgerData, addOwnerCashEntry, addVendorPayment, addVendor, updateVendor,
    markLabourGroupPaid, addExpensePayment, salaryDues, salaryPayments, salaryAccrual,
    advances, labourLogs,
    accounts, recordTransfer, capitalPurchases,
    ownerCashEntries, addBuyerReceipt,
  } = useAppStore()

  const canManage = isManager(getActiveFarmRole())
  const navigate  = useNavigate()

  // Tree deals are receivables like any crop sale, but they live in the lazy
  // tree store — pulled in here so the khata and Receivables see them.
  const { revenue: treeRevenue, species: treeSpecies, plantings: treePlantings,
          load: loadTrees } = useTreeStore()

  // ?tab=overview is where /reports lands; any other known tab id works too.
  const [params] = useSearchParams()
  const [tab, setTab] = useState(() => TABS.some(x => x.id === params.get('tab')) ? params.get('tab') : 'summary')
  // Which face of the paired tabs is showing: the flow (sales/expenses) or the
  // parties behind it (buyer khata / party khata).
  const [cashBookView, setCashBookView] = useState('entries')
  const [moneyInView,  setMoneyInView]  = useState('sales')
  const [moneyOutView, setMoneyOutView] = useState('expenses')
  // The period lens: two dropdowns, coarse then fine. The first holds
  // Standing Crops (whole cycles, no date cut — the DEFAULT, and the same
  // lens as the Dashboard, because a crop sown last October cannot be read
  // through a financial year) with the FY years beneath it. The second digs
  // into the chosen FY month by month; it empties when the year changes and
  // sits disabled under Standing Crops, where "which month?" has no answer.
  const [yearSel,  setYearSel]  = useState('all')  // 'all' | FY start year 'YYYY'
  const [monthSel, setMonthSel] = useState('')     // '' (whole year) | 'YYYY-MM'
  // `fy` keeps its name — it threads through every tab as the period value:
  // 'all' | 'YYYY' | 'YYYY-MM' (see lib/period.js). A chosen month wins.
  const fy = monthSel || yearSel
  const [loading, setLoading] = useState(true)
  const [selectedVendor, setSelectedVendor] = useState(null)
  const [showAddCash, setShowAddCash] = useState(false)
  const [showMoveMoney, setShowMoveMoney] = useState(false)
  const [showPayVendor, setShowPayVendor] = useState(false)
  const [showAddVendor, setShowAddVendor] = useState(false)
  const [editVendor,    setEditVendor]    = useState(null)
  const [payRow,        setPayRow]        = useState(null)   // expense row being settled

  useEffect(() => {
    loadLedgerData().finally(() => setLoading(false))
    loadTrees().catch(() => {}) // ledger still renders if trees fail to load
  }, [])

  // Tree revenue reshaped to the khata's row shape (netAmount, paymentStatus…)
  // so BuyersTab treats a thekedar and a grain trader identically.
  const treeKhataRows = treeRevenue.map(r => {
    const names = [...new Set(r.plantingIds.map(id => {
      const p  = treePlantings.find(x => x.id === id)
      const sp = p && treeSpecies.find(x => x.id === p.speciesId)
      return sp ? (sp.nameEn?.trim() || sp.nameLocal) : null
    }).filter(Boolean))]
    const kind = r.revenueType === 'timber_sale' ? '🪵 Timber sale' : '🍍🍉 Fruit lease'
    return {
      id:             r.id,
      date:           r.agreementDate || r.startDate || null,
      buyerId:        r.buyerId,
      buyerName:      r.buyerName || '',
      netAmount:      r.amount,
      amountReceived: r.amountReceived,
      paymentStatus:  r.paymentStatus,
      paymentDate:    r.paymentDate,
      treeLabel:      names.length ? `${kind} — ${names.join(', ')}` : kind,
    }
  })

  // Receipts against a buyer's carried-in opening balance — the one receivable
  // with no sale row behind it. Keyed by buyer id on the cash entry.
  const buyerReceipts = (ownerCashEntries || []).filter(e => e.entry_type === 'buyer_receipt')
  const buyerReceiptsById = buyerReceipts.reduce((m, e) => {
    if (e.reference_id) m[e.reference_id] = (m[e.reference_id] || 0) + Number(e.amount || 0)
    return m
  }, {})

  // Balance-sheet facts (cash in hand, what's owed either way) are always
  // as-of-today — they must NOT be scoped to the selected financial year,
  // or "Current Cash Balance" / "Balance Due" would misstate reality.
  const cashBalance = cashBook.length > 0
    ? Number(cashBook[cashBook.length - 1].running_balance)
    : 0
  // Each account's balance is its last row's account_running_balance.
  // The MAIN account is the first bank account — the same pick accountFor()
  // routes bank-mode transactions through (Vipul's, per the owner). It leads
  // the breakdown, then cash in hand, then the partners' accounts.
  const mainBankId = accounts.find(a => a.type === 'bank')?.id || null
  const acctRank = (a) => (a.id === mainBankId ? 0 : a.type === 'cash' ? 1 : 2)
  const accountBalances = accounts.map(a => {
    let balance = 0
    for (let i = cashBook.length - 1; i >= 0; i--) {
      if (cashBook[i].account_id === a.id) { balance = Number(cashBook[i].account_running_balance || 0); break }
    }
    return { id: a.id, name: a.name, type: a.type, balance, isMain: a.id === mainBankId }
  }).sort((x, y) => acctRank(x) - acctRank(y))
  const totalVendorDues = vendorBalances.reduce((s, v) => s + Math.max(0, Number(v.balance_due || 0)), 0)
  // Outside labour + general expenses incurred but not yet handed over. Salary is
  // NOT here — rostered workers settle through their khata, counted below.
  const totalWageDues = expenseLedger
    .filter(r => !r.is_paid && (r.expense_type === 'labour' || r.expense_type === 'farm_expense'))
    .reduce((s, r) => s + Number(r.amount || 0), 0)

  // Salary khata: only workers the farm actually owes. A worker carrying a
  // negative balance (over-drawn on advances) owes the FARM — netting him against
  // the others would hide real wage debt, so only positive balances are summed.
  const totalSalaryDues = salaryDues
    .reduce((s, w) => s + Math.max(0, Number(w.balance_due || 0)), 0)
  // Wages earned vs actually settled, month by month, narrowed to the chosen
  // period exactly as the ledger rows are. Advances count as settlement here —
  // the seven regular labourers are paid that way and nothing else, so summing
  // salary_payments alone hid ₹29,500 of real cash and called it Pending.
  // Openings matter: a worker who owed the farm at go-live has that debt paid
  // off BY his wage, so the gap between his wage and his cash is settled, not
  // pending. Ram Bachan opened August owing ₹1,790, earned ₹11,000, was handed
  // ₹9,210 — and is square. Without this the tab overstated Pending and the
  // gap looked like a missing recovery, which would have credited him twice.
  const salaryRows = useMemo(
    () => salaryMonthRows({
      accrual: salaryAccrual, payments: salaryPayments, advances,
      openings: Object.fromEntries(
        (salaryDues || []).map(d => [d.labourer_id, Number(d.opening_balance || 0)])),
      inPeriod, period: fy,
    }),
    [salaryAccrual, salaryPayments, advances, salaryDues, fy],
  )
  // Receivable = what remains after partial payments, across crop and tree deals.
  // Plus whatever buyers already owed at go-live — crop taken before the app,
  // with no sale record behind it. The mirror of a party's opening balance.
  const buyerOpeningTotal = (buyers || [])
    .reduce((s, b) => s + Math.max(0, Number(b.openingBalance || 0) - (buyerReceiptsById[b.id] || 0)), 0)
  const totalReceivables = buyerOpeningTotal + [...sales, ...treeKhataRows]
    .filter(s => s.paymentStatus !== 'paid')
    .reduce((s, r) => s + Math.max(0, Number(r.netAmount || 0) - Number(r.amountReceived || 0)), 0)

  // P&L facts (income, expenses, profit) are period-based — scoped to the
  // selected financial year.
  const incomeLedgerFY   = incomeLedger.filter(r => inPeriod(r.entry_date, fy))
  const expenseLedgerFY  = expenseLedger.filter(r => inPeriod(r.entry_date, fy))
  const vendorPaymentsFY = vendorPayments.filter(p => inPeriod(p.payment_date, fy))
  // A single month is a TRANSACTION lens: only what the app recorded that
  // month. Whole-cycle figures — opening cost, expected revenue, the crop
  // P&L tables — attach to no month, because the owner's sheet states period
  // totals ("EXP. 01.06.26 TO 31.07.26"), not month-by-month spend: anchoring
  // ₹71,371 to July because the cycle was SOWN 16 July claims a precision the
  // data does not have, and showed "expense" in months before the app began
  // (books open 1 Aug 2026; everything earlier is opening balance). At FY
  // level the settled sow_date rule still applies — cane in 2025-26, paddy
  // in 2026-27.
  const cropPnlFY        = isMonth(fy) ? [] : cropPnl.filter(r => inPeriod(r.sow_date, fy))
  const monthlySummary   = monthlySummaryAll.filter(m => inPeriod(m.month, fy))
  const totalIncome    = incomeLedgerFY.reduce((s, r) => s + Number(r.amount || 0), 0)
  const expenseTxnsFY  = expenseLedgerFY.reduce((s, r) => s + Number(r.amount || 0), 0)
  // Pre-app crop spend falling inside the period. It is a stated opening figure,
  // not a transaction, so v_expense_ledger has no row for it — but v_crop_pnl
  // does, and the crop tables on the P&L tab read exactly these rows. Counting
  // it here is what stops the headline disagreeing with its own breakdown: the
  // tab used to show ₹17,293 out above a crop table listing ₹4,72,834 of cost.
  //
  // `opening_cost`, never `total_cost` — a cycle's input and labour cost is
  // already in the expense ledger as the purchase that supplied it, so adding
  // the whole figure would double-count. Openings reach the ledger by no path.
  //
  // Attribution follows the crop cycle, via sow_date (see cropPnlFY above).
  // A cane cycle sown in October reports against the FY it was sown in, even
  // where the spend ran on into the next one. That is the rule the per-cycle
  // costing already implies, and it needs nothing from the owner to hold.
  const openingCostFY  = cropPnlFY.reduce((s, r) => s + Number(r.opening_cost || 0), 0)
  const totalExpenses  = expenseTxnsFY + openingCostFY
  // What the period's cycles should bring at harvest — same rule and same
  // rows as the Dashboard's Expected card (lib/farmOverview.js): an active
  // cycle keeps max(billed, estimate); a finished one collapses to actual.
  const expectedRevenueFY = summarizeCropPnl(cropPnlFY).expected
  // The Summary's net figure is named by the same rule as the P&L headline:
  // a shortfall is a loss only when nothing is left to sell (lib/pnlHeadline).
  const positionFY = pnlPosition({
    income: totalIncome, expenses: totalExpenses, expectedAhead: pendingExpected(cropPnlFY),
  })

  // Cash Book: list only the period's transactions, but carry forward an
  // opening balance from everything before the period started so the
  // running balance shown is still correct, not reset to zero.
  // Pockets (cash vs one combined Bank figure) are annotated on the FULL book
  // first, so pocket_running_balance is all-time — same semantics as the view's
  // account_running_balance, never rebased to the period.
  const cashBookPocketed = annotatePockets(cashBook, accounts)
  const range = periodRange(fy)
  const cashBookOpening = range
    ? cashBookPocketed.filter(r => r.entry_date < range.start).reduce((s, r) => s + (r.direction === 'in' ? Number(r.amount) : -Number(r.amount)), 0)
    : 0
  const cashBookPeriodRows = range ? cashBookPocketed.filter(r => r.entry_date >= range.start && r.entry_date <= range.end) : cashBookPocketed
  let _cashRunning = cashBookOpening
  const cashBookFY = cashBookPeriodRows.map(r => {
    _cashRunning += r.direction === 'in' ? Number(r.amount) : -Number(r.amount)
    return { ...r, running_balance: _cashRunning }
  })

  // ── Excel statement ─────────────────────────────────────────────────────────
  // One workbook, six sheets: everything the owner (or his accountant) needs to
  // know where the farm stands, in the format they already trust. The xlsx
  // library loads on click only, so it costs nothing until someone exports.
  const downloadExcel = async () => {
    const XLSX = await import('xlsx')
    const wb = XLSX.utils.book_new()
    const num = (n) => Math.round(Number(n || 0))
    const fyName = periodLabel(fy)

    const sheet = (name, rows, widths) => {
      const ws = XLSX.utils.aoa_to_sheet(rows)
      if (widths) ws['!cols'] = widths.map(wch => ({ wch }))
      XLSX.utils.book_append_sheet(wb, ws, name)
    }

    sheet('Summary', [
      ['FARM ACCOUNTS STATEMENT'],
      ['Period', fyName],
      ['Generated on', new Date().toLocaleDateString('en-IN')],
      [],
      ['PROFIT & LOSS (period)'],
      ['Total Income',   num(totalIncome)],
      ['Total Expenses', num(totalExpenses)],
      // Split out so an accountant reading this can see at a glance which part
      // is app-recorded transactions and which is the owner's stated pre-app cost.
      ...(openingCostFY > 0 ? [
        ['  of which recorded in the app',  num(expenseTxnsFY)],
        ['  of which spent before the app', num(openingCostFY)],
      ] : []),
      ['Net Profit',     num(totalIncome - totalExpenses)],
      // Forward-looking, deliberately outside the P&L arithmetic above: what
      // the period's cycles should bring at harvest, at the crop-master rates.
      // Absent under a month view, where whole-cycle figures do not report.
      ...(expectedRevenueFY > 0 ? [
        ['Expected Revenue at harvest (not in P&L)', num(expectedRevenueFY)],
      ] : []),
      [],
      ['POSITION AS OF TODAY'],
      ['Cash Balance (all accounts)',     num(cashBalance)],
      ...accountBalances.map(a => [`  ${a.name}`, num(a.balance)]),
      ['Vendor Dues (farm owes)',         num(totalVendorDues)],
      ['Salary Dues (farm owes workers)', num(totalSalaryDues)],
      ['Unpaid Wages & Expenses',         num(totalWageDues)],
      ['Receivables (owed to farm)',      num(totalReceivables)],
      [],
      ['MONTH-WISE'],
      ['Month', 'Income', 'Expenses', 'Profit'],
      ...monthlySummary.map(m => [
        MonthLabel(m.month), num(m.total_income), num(m.total_expenses), num(m.net_profit),
      ]),
    ], [26, 14, 14, 14])

    sheet('Income', [
      ['Date', 'Source', 'Description', 'From / Crop', 'Buyer', 'Amount', 'Received', 'Status'],
      ...[...incomeLedgerFY]
        .sort((a, b) => new Date(a.entry_date) - new Date(b.entry_date))
        .map(r => [
          r.entry_date, r.source_type, r.description, r.entity_name || '',
          r.buyer_name || '', num(r.amount), num(r.amount_received), r.payment_status || 'paid',
        ]),
    ], [11, 12, 22, 24, 18, 12, 12, 10])

    sheet('Expenses', [
      ['Date', 'Category', 'Description', 'Amount', 'Paid'],
      ...[...expenseLedgerFY]
        .sort((a, b) => new Date(a.entry_date) - new Date(b.entry_date))
        .map(r => [
          r.entry_date, CATEGORY_LABELS[r.category] || r.category,
          r.description, num(r.amount), r.is_paid ? 'Yes' : 'No',
        ]),
    ], [11, 20, 34, 12, 8])

    sheet('Cash Book', [
      ['Date', 'Particulars', 'Account', 'Receipt', 'Payment', 'Balance'],
      ...(fy !== 'all' ? [['', 'Opening balance', '', '', '', num(cashBookOpening)]] : []),
      ...cashBookFY.map(r => [
        r.entry_date, r.particulars, r.account_name || '',
        r.direction === 'in'  ? num(r.amount) : '',
        r.direction === 'out' ? num(r.amount) : '',
        num(r.running_balance),
      ]),
    ], [11, 30, 14, 12, 12, 12])

    sheet('Vendor Khata', [
      ['Vendor', 'Category', 'Opening', 'Purchased', 'Paid', 'Balance Due'],
      ...vendorBalances.map(v => [
        v.vendor_name, v.category || '', num(v.opening_balance || 0),
        num(v.total_purchased), num(v.total_paid), num(v.balance_due),
      ]),
    ], [26, 16, 12, 12, 12, 12])

    // The receivables side — same standing as the vendor khata. Sold/Received
    // are all-time here (the statement's other khatas are positions too).
    {
      const buyerRows = {}
      buyers.filter(b => b.isActive !== false).forEach(b => {
        buyerRows[b.id] = { name: b.name, opening: Number(b.openingBalance || 0), sold: 0,
                            // Receipts against the opening balance count as received
                            // here too, or the sheet would disagree with the screen.
                            received: buyerReceiptsById[b.id] || 0 }
      })
      ;[...sales.filter(s => s.buyerName), ...treeKhataRows.filter(s => s.buyerName)].forEach(s => {
        const key = s.buyerId || `name:${s.buyerName.trim().toLowerCase()}`
        if (!buyerRows[key]) buyerRows[key] = { name: s.buyerName, opening: 0, sold: 0, received: 0 }
        buyerRows[key].sold     += Number(s.netAmount || 0)
        buyerRows[key].received += s.paymentStatus === 'paid' ? Number(s.netAmount || 0) : Number(s.amountReceived || 0)
      })
      sheet('Buyer Khata', [
        ['Buyer', 'Opening', 'Sold', 'Received', 'Balance Due'],
        ...Object.values(buyerRows)
          .map(b => ({ ...b, due: b.opening + b.sold - b.received }))
          .sort((a, b) => b.due - a.due)
          .map(b => [b.name, num(b.opening), num(b.sold), num(b.received), num(b.due)]),
      ], [26, 12, 12, 12, 12])
    }

    sheet('Salary Khata', [
      ['Worker', 'Type', 'Opening', 'Earned', 'Advances', 'Paid', 'Balance Due'],
      ...[...salaryDues]
        .sort((a, b) => Number(b.balance_due || 0) - Number(a.balance_due || 0))
        .map(w => [
          w.name, w.sub_type === 'permanent' ? 'Staff' : 'Regular',
          num(w.opening_balance), num(w.total_earned), num(w.total_advances),
          num(w.total_paid), num(w.balance_due),
        ]),
    ], [22, 10, 12, 12, 12, 12, 13])

    // Buyer khata: same grouping the Buyer Khata tab shows — crop and tree deals
    // together, partial payments counted.
    const byBuyer = {}
    ;[...sales.filter(s => s.buyerName), ...treeKhataRows.filter(s => s.buyerName)].forEach(s => {
      const key = s.buyerId || s.buyerName.trim().toLowerCase()
      if (!byBuyer[key]) byBuyer[key] = { name: s.buyerName, sold: 0, received: 0 }
      byBuyer[key].sold     += Number(s.netAmount || 0)
      byBuyer[key].received += s.paymentStatus === 'paid' ? Number(s.netAmount || 0) : Number(s.amountReceived || 0)
    })
    sheet('Buyer Khata', [
      ['Buyer', 'Sold', 'Received', 'Balance Due'],
      ...Object.values(byBuyer)
        .sort((a, b) => (b.sold - b.received) - (a.sold - a.received))
        .map(b => [b.name, num(b.sold), num(b.received), num(b.sold - b.received)]),
    ], [26, 14, 14, 14])

    // Cash Flow — built from the same function the screen renders, so the sheet
    // and the screen cannot disagree.
    const flow = buildCashFlow(cashBookFY, {
      openingCash: cashBookOpening,
      capitalPurchases: (capitalPurchases || []).filter(c => inPeriod(c.purchase_date, fy)),
    })
    const flowRows = [
      ['CASH FLOW STATEMENT', '', fyName],
      ['Direct method — actual cash received and paid, not what was billed.'],
      [],
      ['Opening cash (all pockets)', num(flow.openingCash)],
      [],
    ]
    flow.sections.forEach(s => {
      flowRows.push([s.heading.toUpperCase() + ' — ' + s.plain])
      s.lines.forEach(l => flowRows.push(['   ' + l.label, num(l.amount)]))
      flowRows.push([s.subtotalLabel, num(s.subtotal)])
      if (s.key === 'investing') {
        flowRows.push(['   No capital cash can be shown separately — a payment settles the vendor, not the individual bill.'])
        if (flow.memo.capitalBilled > 0) {
          flowRows.push(['   MEMO (not cash) — capital items billed', num(flow.memo.capitalBilled)])
          flow.memo.items.forEach(it => flowRows.push(['      ' + (it.name || 'Capital item'), num(it.amount)]))
          flowRows.push(['   That cash sits inside "Paid to vendors" above.'])
        }
      }
      flowRows.push([])
    })
    flowRows.push(['Closing cash (all pockets)', num(flow.closingCash)])
    flowRows.push([flow.reconciles
      ? 'Matches the Cash Book closing balance.'
      : `DOES NOT match the Cash Book — out by ${num(Math.abs(flow.discrepancy))}`])
    flowRows.push(['Money moved between the farm\'s own accounts is excluded — it changes no farm total.'])
    sheet('Cash Flow', flowRows, [52, 16])

    XLSX.writeFile(wb, `Farm-Accounts-${periodSlug(fy)}.xlsx`)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full" style={{ background: 'var(--c-bg)' }}>
        <div className="text-center">
          <div className="text-2xl mb-2">📒</div>
          <div className="text-xs" style={{ color: 'var(--c-faint)' }}>Loading ledger…</div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full overflow-hidden" style={{ background: 'var(--c-bg)' }}>
      {/* The shared page head (7 Dec): title, the period being read, Excel as
          the head's one tool; the five tabs and the View control beneath. */}
      <PageHeader title="Ledger"
        actions={
          <button onClick={downloadExcel} className="head-btn" style={{ color: '#8A9A5B' }}>
            <Download size={15} /> Excel
          </button>
        }>
        <div data-ledger-tabs className="grid grid-cols-3 gap-0.5 p-1 rounded-xl" style={{ background: 'var(--c-ghost)' }}>
          {TABS.map(t => (
            <button key={t.id}
              onClick={() => setTab(t.id)}
              className="px-1.5 py-1.5 rounded-lg text-[13px] font-semibold whitespace-nowrap transition-all"
              style={tab === t.id
                ? { background: '#8A9A5B', color: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,0.12)' }
                : { background: 'transparent', color: 'var(--c-muted)' }}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Period selector — applies to every tab. Two filters, coarse then
            fine: Standing Crops sits above the FY years in the first; the
            second drills into the chosen year month by month. */}
        {tab !== 'overview' && <div className="flex items-center gap-2 mt-2.5">
          <span className="text-[12px] shrink-0" style={{ color: 'var(--c-faint)' }}>View</span>
          <SelectField
            value={yearSel}
            onChange={e => { setYearSel(e.target.value); setMonthSel('') }}
            title="Period"
            className="flex-1 px-2.5 py-1.5 rounded-xl text-xs font-medium outline-none min-w-0"
            style={{ background: 'var(--c-ghost)', color: 'var(--c-text)', border: '0.5px solid var(--c-border)' }}>
            <option value="all">Standing Crops · All</option>
            {fyOptions().map(opt => (
              <option key={opt} value={opt}>FY {fyLabel(opt)}</option>
            ))}
          </SelectField>
          <SelectField
            value={monthSel}
            onChange={e => setMonthSel(e.target.value)}
            disabled={yearSel === 'all'}
            title="Month"
            className="flex-1 px-2.5 py-1.5 rounded-xl text-xs font-medium outline-none min-w-0"
            style={{ background: 'var(--c-ghost)', border: '0.5px solid var(--c-border)',
                     color: yearSel === 'all' ? 'var(--c-faint)' : 'var(--c-text)' }}>
            <option value="">{yearSel === 'all' ? 'Month —' : 'All months'}</option>
            {yearSel !== 'all' && fyMonths(yearSel).map(m => (
              <option key={m} value={m}>{monthLabel(m)}</option>
            ))}
          </SelectField>
        </div>}
      </PageHeader>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 pt-3 pb-20">
        {tab === 'overview' && <Dashboard embedded />}
        {tab === 'summary'  && (
          <SummaryTab
            cashBalance={cashBalance}
            accountBalances={accountBalances}
            totalIncome={totalIncome}
            totalExpenses={totalExpenses}
            totalVendorDues={totalVendorDues}
            totalReceivables={totalReceivables}
            totalWageDues={totalWageDues}
            totalSalaryDues={totalSalaryDues}
            capitalSpendFY={(capitalPurchases || [])
              .filter(c => c.is_capitalised && inPeriod(c.purchase_date, fy))
              .reduce((s, c) => s + Number(c.amount || 0), 0)}
            openingCost={openingCostFY}
            expectedRevenue={expectedRevenueFY}
            position={positionFY}
            periodName={periodLabel(fy)}
            onGoSalary={() => navigate('/labour?go=salary')}
            onGoBuyers={() => { setMoneyInView('buyers'); setTab('moneyin') }}
            onGoVendors={() => { setMoneyOutView('parties'); setTab('moneyout') }}
            onGoExpenses={() => { setMoneyOutView('expenses'); setTab('moneyout') }}
            monthlySummary={monthlySummary}
          />
        )}
        {/* Cash Book — the entries, then the same rupees regrouped into where they
            came from and where they went. A toggle, not a sixth tab: a cash flow
            statement is a second reading of this exact list. */}
        {tab === 'cashbook' && (
          <>
            <ViewToggle value={cashBookView} onChange={setCashBookView}
              options={[['entries', 'Entries'], ['cashflow', 'Cash Flow']]} />
            {cashBookView === 'entries'
              ? <CashBookTab
                  cashBook={cashBookFY}
                  accounts={accounts}
                  openingBalance={cashBookOpening}
                  showOpening={fy !== 'all'}
                  onAdd={() => setShowAddCash(true)}
                  onMove={() => setShowMoveMoney(true)}
                />
              : <CashFlowTab
                  cashBook={cashBookFY}
                  openingBalance={cashBookOpening}
                  capitalPurchases={(capitalPurchases || []).filter(c => inPeriod(c.purchase_date, fy))}
                  periodLabel={periodLabel(fy)}
                />}
          </>
        )}
        {/* Money In — the same rupees two ways: what was sold, then who still
            owes for it. A toggle, not two tabs, so they read as one story. */}
        {tab === 'moneyin' && (
          <>
            <ViewToggle value={moneyInView} onChange={setMoneyInView}
              options={[['sales', 'Sales'], ['buyers', 'Buyer Khata']]} />
            {moneyInView === 'sales'
              ? <IncomeTab incomeLedger={incomeLedgerFY} cropResiduals={cropResiduals} onRecordSale={recordResidualSale} />
              : <BuyersTab
                  sales={sales} buyers={buyers}
                  harvestSessions={harvestSessions} cropCycles={cropCycles} cropMaster={cropMaster}
                  treeSales={treeKhataRows}
                  fy={fy}
                  buyerReceipts={buyerReceipts}
                  canRecordReceipt={canManage}
                  onRecordReceipt={addBuyerReceipt}
                  totalDue={totalReceivables}
                />}
          </>
        )}
        {tab === 'moneyout' && moneyOutView === 'parties' && (
          <>
            <ViewToggle value={moneyOutView} onChange={setMoneyOutView}
              options={[['expenses', 'Expenses'], ['parties', 'Party Khata']]} />
            <VendorTab
              totalDue={totalVendorDues}
              vendors={vendors}
              selectedVendor={selectedVendor}
              setSelectedVendor={setSelectedVendor}
              onPay={() => setShowPayVendor(true)}
              onAddVendor={() => setShowAddVendor(true)}
              onEditVendor={setEditVendor}
              canPay={canManage}
              fy={fy}
            />
          </>
        )}
        {tab === 'moneyout' && moneyOutView === 'expenses' && (
          <>
          <ViewToggle value={moneyOutView} onChange={setMoneyOutView}
            options={[['expenses', 'Expenses'], ['parties', 'Party Khata']]} />
          <ExpensesTab
            expenseLedger={expenseLedgerFY} vendorPayments={vendorPaymentsFY}
            salaryRows={salaryRows}
            openingCost={openingCostFY}
            purchases={purchases} inventoryMaster={inventoryMaster}
            labourLogs={labourLogs}
            canPay={canManage}
            onGoVendors={() => setMoneyOutView('parties')}
            onGoSalary={() => navigate('/labour?go=salary')}
            onPayRow={setPayRow}
          />
          </>
        )}
        {tab === 'pnl'      && (
          <PnlTab
            totalIncome={totalIncome}
            totalExpenses={totalExpenses}
            openingCost={openingCostFY}
            livestockPnl={livestockPnl}
            cropPnl={cropPnlFY}
            isMonthView={isMonth(fy)}
          />
        )}
      </div>

      {/* Modals */}
      {payRow && (
        <PayExpenseModal
          row={payRow}
          bankName={accounts.find(a => a.type === 'bank')?.name || ''}
          onClose={() => setPayRow(null)}
          onPay={async (mode) => {
            if (payRow.expense_type === 'labour') {
              await markLabourGroupPaid(payRow, { paidVia: mode })
            } else {
              await addExpensePayment({
                payment_date: localIsoDate(),
                amount:       payRow.amount,
                expense_type: 'farm_expense',
                reference_id: payRow.id,
                payment_mode: mode,
                notes:        payRow.description,
              })
            }
          }}
        />
      )}
      {showAddCash    && <AddCashModal   accounts={accounts} onClose={() => setShowAddCash(false)} onSave={addOwnerCashEntry} />}
      {showMoveMoney  && <MoveMoneyModal accounts={accounts} onClose={() => setShowMoveMoney(false)} onSave={recordTransfer} />}
      {showPayVendor  && <PayVendorModal vendors={vendors} selectedVendor={selectedVendor} onClose={() => setShowPayVendor(false)} onSave={addVendorPayment} />}
      {showAddVendor  && <VendorModal onClose={() => setShowAddVendor(false)} onSave={addVendor} />}
      {editVendor     && (
        <VendorModal vendor={editVendor} onClose={() => setEditVendor(null)}
          onSave={(form) => updateVendor(editVendor.id, form)} />
      )}
    </div>
  )
}

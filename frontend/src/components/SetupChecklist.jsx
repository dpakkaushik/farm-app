import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { X, ChevronLeft, ChevronRight, Package, Sprout, Check, Wallet, Store, Truck, Users, RotateCcw } from 'lucide-react'
import { useAppStore } from '../store'
import { useAuthStore, isAdmin, getActiveFarmRole } from '../store/auth'
import useBackClose from '../hooks/useBackClose'
import SheetIcon from './SheetIcon'

// Mid-year onboarding (docs/PLAN-mid-year-onboarding.md). A farm that signs up
// mid-season already has stock in the store and crops in the ground — some near
// harvest, with all their money spent before signup. This component renders:
//
//   • a "Finish setting up" card while the farm still looks un-set-up
//     (no crop cycles, or every stock level at zero) and not dismissed;
//   • the checklist itself:
//       Opening stock → backdated OPENING-STOCK purchases, dated the day
//                before the current FY starts, so stock and weighted-average
//                cost come out right without touching this season's expenses;
//       Standing crops → a pointer to Admin → Cycles. The cycle master is the
//                single place that starts pre-app cycles and edits their
//                "spent before the app" (crop_cycles.opening_cost) — the owner
//                explicitly rejected a duplicate form here (2026-07-31).
//
// A farm arrives owing money and owed money, not just holding stock, so the
// list covers all six positions: cash, stock, parties, buyers, labour, crops.
// Where a screen already edits the figure it links there rather than growing a
// second form — parties to the Ledger's khata, labour to Labour, crops to
// Cycles. Cash and buyers get forms here because nothing else edits them.
//
// One date governs the lot: go-live. Everything before it is a stated position,
// everything after is a transaction. It is set with the cash figure, since that
// is the one every farm has.
//
// ProfileMenu can force the checklist open via the store's setupChecklistOpen
// flag — needed on farms like Pallia where cycles and stock already exist, so
// the card's auto-visibility rule never fires.

const dismissKey = (farmId) => `setupCardDismissed:${farmId}`

// `sheetOnly` (7 Dec): the profile drawer mounts its own instance so "Opening
// balances" opens the sheet where you ARE, instead of navigating to /field just
// to find an instance. That copy draws no setup card — the card belongs to the
// Field and Reports pages — and ProfileMenu only mounts it off those two pages,
// so there is never a second sheet over the first.
export default function SetupChecklist({ sheetOnly = false }) {
  const navigate = useNavigate()
  const { activeFarm, activeFarmId } = useAuthStore()
  const {
    inventoryMaster, cropCycles, purchases, vendors, buyers, regularLabourers, permanentStaff,
    recordOpeningStock, farmOpening, loadFarmOpening, setFarmOpening,
    setBuyerOpeningBalance, accounts, setAccountOpening,
    setupChecklistOpen, closeSetupChecklist,
  } = useAppStore()

  const [view, setView]           = useState(null)   // null | 'menu' | 'stock' | 'cash' | 'buyers'
  const [dismissed, setDismissed] = useState(() => !!localStorage.getItem(dismissKey(activeFarmId)))

  useEffect(() => { setDismissed(!!localStorage.getItem(dismissKey(activeFarmId))) }, [activeFarmId])
  useEffect(() => { loadFarmOpening?.() }, [activeFarmId, loadFarmOpening])

  // ProfileMenu's "Opening balances" item sets setupChecklistOpen; the flag IS
  // the open state, cleared only by an explicit close. It must not be consumed
  // in a mount effect: ProfileMenu also navigates to /field, and router
  // navigation is a low-priority transition — the page being left could see the
  // flag first, open, clear it, then unmount, and the Field instance would
  // mount to a flag already false. Deriving the view keeps the sheet open no
  // matter which instance ends up on screen.
  const effectiveView = view || (setupChecklistOpen ? 'menu' : null)
  const close = () => { setView(null); closeSetupChecklist() }

  const looksUnSetUp = cropCycles.length === 0 || inventoryMaster.every(i => !i.currentStock)
  // A tick means "you have told us about this", not "this is non-zero" — a farm
  // may honestly owe nobody. Go-live being set is what marks cash as answered,
  // since that is the date the whole model hangs off.
  const stockDone    = purchases.some(p => p.invoiceNo === 'OPENING-STOCK') || inventoryMaster.some(i => i.currentStock > 0)
  const cropsDone    = cropCycles.length > 0
  const cashDone     = !!farmOpening?.goLiveDate
  const partiesDone  = (vendors || []).some(v => Number(v.opening_balance || 0) !== 0)
  const buyersDone   = (buyers  || []).some(b => Number(b.openingBalance  || 0) !== 0)
  // Openings live on regulars AND permanent staff — checking one group meant a
  // farm whose only balances were on staff never ticked this row.
  const labourDone   = [...(regularLabourers || []), ...(permanentStaff || [])]
    .some(l => Number(l.openingBalance || 0) !== 0)

  const dismiss = () => { localStorage.setItem(dismissKey(activeFarmId), '1'); setDismissed(true) }

  // Opening figures are the owner's statements — the database already rejects a
  // non-admin writing the column figures (0026/0031), and opening stock rows
  // deserve the same door. Managers simply don't see the card or the sheet.
  if (!isAdmin(getActiveFarmRole())) return null

  // Standing crops live in ONE place — the Cycles master (create with pre-app
  // spend, or edit it on existing cycles). This just takes the owner there.
  const goCycles  = () => { close(); navigate('/admin?tab=Cycles') }
  // A shop's opening balance is set where vendors are edited — Masters → Vendors
  // (7 Dec: one edit door). The Ledger's khata no longer edits a vendor.
  const goLedger  = () => { close(); navigate('/admin/vendors') }
  // The opening-balance editor lives in the Manpower master, not the Labour
  // screen — Labour only displays the figure.
  const goLabour  = () => { close(); navigate('/admin?tab=Manpower') }
  const goLive    = () => { close(); navigate('/go-live') }

  return (
    <>
      {!sheetOnly && looksUnSetUp && !dismissed && (
        <div className="rounded-xl border p-3.5"
          style={{ background: 'var(--c-nav)', borderColor: 'var(--c-border)', boxShadow: '0 4px 20px rgba(0,0,0,0.12)' }}>
          <div className="flex items-start gap-2.5">
            <span style={{ fontSize: '20px', lineHeight: 1.2 }}>📋</span>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-bold" style={{ color: 'var(--c-text)' }}>
                Finish setting up {activeFarm?.name || 'your farm'}
              </p>
              <p className="text-[13px] mt-0.5 leading-snug" style={{ color: 'var(--c-muted)' }}>
                Cash, stock and what is owed, as of your start date.
              </p>
            </div>
            <button onClick={dismiss} aria-label="Dismiss setup card"
              className="shrink-0 p-1" style={{ color: 'var(--c-faint)' }}>
              <X size={15} />
            </button>
          </div>
          {/* One way in, now that there are six positions to state rather than
              two — the list itself explains what each one is. */}
          <div className="flex gap-2 mt-2.5">
            <CardButton done={cashDone && stockDone && cropsDone}
              label="Opening balances" onClick={() => setView('menu')} />
          </div>
        </div>
      )}

      {effectiveView && (
        <Sheet onClose={close}>
          {effectiveView === 'menu'   && <MenuView
            done={{ cash: cashDone, stock: stockDone, parties: partiesDone,
                    buyers: buyersDone, labour: labourDone, crops: cropsDone }}
            goLiveDate={farmOpening?.goLiveDate}
            onPick={setView} onCycles={goCycles} onLedger={goLedger} onLabour={goLabour} onGoLive={goLive}
            onClose={close} />}
          {effectiveView === 'stock'  && <StockForm items={inventoryMaster} purchases={purchases}
            onBack={() => setView('menu')} onSave={recordOpeningStock} onDone={close} />}
          {effectiveView === 'cash'   && <CashForm opening={farmOpening} accounts={accounts}
            onBack={() => setView('menu')} onSave={setFarmOpening}
            onSaveAccount={setAccountOpening} onDone={close} />}
          {effectiveView === 'buyers' && <BuyersForm buyers={buyers}
            goLiveDate={farmOpening?.goLiveDate}
            onBack={() => setView('menu')} onSave={setBuyerOpeningBalance} onDone={close} />}
        </Sheet>
      )}
    </>
  )
}

function CardButton({ done, label, onClick }) {
  return (
    <button onClick={onClick}
      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-[14px] font-bold"
      style={done
        ? { background: '#8A9A5B18', color: '#8A9A5B', border: '1px solid #8A9A5B40' }
        : { background: '#8A9A5B', color: '#fff', border: '1px solid #8A9A5B' }}>
      {done && <Check size={13} />}{label}
    </button>
  )
}

// ── Bottom sheet shared by all three views ────────────────────────────────────
// Portalled to <body>: on Field this component mounts inside an absolutely
// positioned wrapper that uses a translate transform, and a transformed
// ancestor becomes the containing block for position:fixed descendants — the
// sheet would lay itself out inside that zero-height box and never be seen.

function Sheet({ onClose, children }) {
  useBackClose(onClose)   // back gesture closes the checklist, not the screen

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center">
      <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.5)' }} onClick={onClose} />
      <div className="relative w-full overflow-y-auto rounded-t-2xl"
        style={{ maxWidth: '480px', maxHeight: 'calc(90dvh / var(--zoom, 1))', background: 'var(--c-nav)',
                 paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 16px)' }}>
        {children}
      </div>
    </div>,
    document.body
  )
}

function SheetHeader({ title, sub, icon, onBack, onClose }) {
  return (
    <div className="sticky top-0 z-10 flex items-center gap-2.5 px-4 pt-4 pb-3 border-b"
      style={{ background: 'var(--c-nav)', borderColor: 'var(--c-border)' }}>
      {onBack && (
        <button onClick={onBack} className="p-1 -ml-1 shrink-0" style={{ color: 'var(--c-muted)' }} aria-label="Back">
          <ChevronLeft size={18} />
        </button>
      )}
      <SheetIcon title={title} icon={icon} />
      <div className="flex-1 min-w-0">
        <p className="font-display text-[17px] font-extrabold leading-snug" style={{ color: 'var(--c-text)' }}>{title}</p>
        {sub && <p className="text-[13px] mt-0.5 leading-snug" style={{ color: 'var(--c-muted)' }}>{sub}</p>}
      </div>
      <button onClick={onClose} className="p-1 shrink-0" style={{ color: 'var(--c-faint)' }} aria-label="Close">
        <X size={16} />
      </button>
    </div>
  )
}

// The rule that keeps the numbers honest — required copy on both forms.
function DontDoubleCount() {
  return (
    <div className="mx-4 mt-3 rounded-lg px-3 py-2.5 text-[13px] leading-snug"
      style={{ background: '#BA751715', color: '#BA7517', border: '1px solid #BA751730' }}>
      Enter each rupee once: stock still in store here, what a crop already used in Cycles.
    </div>
  )
}

function SaveBar({ onSave, saving, disabled, label = 'Save' }) {
  return (
    <div className="px-4 pt-4">
      <button onClick={onSave} disabled={saving || disabled}
        className="w-full btn-primary disabled:opacity-40">
        {saving ? 'Saving…' : label}
      </button>
    </div>
  )
}

function ErrorBox({ children }) {
  return (
    <div className="mx-4 mt-3 rounded-lg px-3 py-2 text-[14px]"
      style={{ background: '#E24B4A15', color: '#E24B4A', border: '1px solid #E24B4A40' }}>
      {children}
    </div>
  )
}

const inputStyle = {
  width: '100%', padding: '8px 10px', borderRadius: '8px', fontSize: '13px',
  border: '1px solid var(--c-border-md)', background: 'var(--c-bg)',
  color: 'var(--c-text)', outline: 'none', boxSizing: 'border-box',
}

// ── Menu (opened from ProfileMenu) ────────────────────────────────────────────

// One line per position (owner, 7 Dec: "reduce text"). A row that opens
// another screen says where in its trailing word; a row stated here opens its
// form. Go-live reset closes the list — it is the other way to set openings
// (fold history into them), so it lives with them, not as its own drawer row.
function MenuView({ done, goLiveDate, onPick, onCycles, onLedger, onLabour, onGoLive, onClose }) {
  const rows = [
    { key: 'cash',    Icon: Wallet,  done: done.cash,    title: 'Cash & bank',     go: () => onPick('cash') },
    { key: 'stock',   Icon: Package, done: done.stock,   title: 'Stock in store',  go: () => onPick('stock') },
    { key: 'buyers',  Icon: Truck,   done: done.buyers,  title: 'Buyers owe you',  go: () => onPick('buyers') },
    { key: 'parties', Icon: Store,   done: done.parties, title: 'You owe shops',   where: 'Vendors',  go: onLedger },
    { key: 'labour',  Icon: Users,   done: done.labour,  title: 'Worker balances', where: 'Manpower', go: onLabour },
    { key: 'crops',   Icon: Sprout,  done: done.crops,   title: 'Standing crops',  where: 'Cycles',   go: onCycles },
  ]
  const count = rows.filter(r => r.done).length
  return (
    <>
      <SheetHeader title="Opening Balances"
        sub={goLiveDate ? `As of ${goLiveDate} · ${count} of ${rows.length} set` : 'Start with cash & bank — it sets the date'}
        onClose={onClose} />
      <div className="p-4 flex flex-col gap-2">
        {rows.map(({ key, Icon, done, title, where, go }) => (
          <button key={key} onClick={go}
            className="flex items-center gap-3 h-12 rounded-xl border px-3.5 text-left"
            style={{ borderColor: 'var(--c-border)', background: 'var(--c-card)' }}>
            <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{ background: done ? '#8A9A5B1F' : 'var(--c-ghost)' }}>
              {done ? <Check size={15} style={{ color: '#8A9A5B' }} /> : <Icon size={15} style={{ color: 'var(--c-muted)' }} />}
            </span>
            <span className="flex-1 min-w-0 truncate text-[14px] font-semibold" style={{ color: 'var(--c-text)' }}>{title}</span>
            {where && <span className="text-[12px] shrink-0" style={{ color: 'var(--c-faint)' }}>{where}</span>}
            <ChevronRight size={15} className="shrink-0" style={{ color: 'var(--c-faint)' }} />
          </button>
        ))}

        <button onClick={onGoLive}
          className="mt-2 flex items-center gap-3 h-12 rounded-xl border px-3.5 text-left"
          style={{ borderColor: '#BA751740', background: '#BA75170D' }}>
          <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: '#BA75171F' }}>
            <RotateCcw size={15} style={{ color: '#BA7517' }} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-[14px] font-semibold" style={{ color: 'var(--c-text)' }}>Go-live reset</span>
            <span className="block text-[12px]" style={{ color: 'var(--c-faint)' }}>Fold past entries into openings</span>
          </span>
          <ChevronRight size={15} className="shrink-0" style={{ color: 'var(--c-faint)' }} />
        </button>
      </div>
    </>
  )
}

// ── Form 1 — opening stock ────────────────────────────────────────────────────

function StockForm({ items, purchases, onBack, onSave, onDone }) {
  const [rows, setRows]     = useState({})   // { itemId: { qty, rate } }
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState('')

  // An item's opening is one figure — typing over an existing one RESTATES it
  // (the store replaces the earlier OPENING-STOCK rows), it never adds to it.
  // Shown as the current figure so the owner can see what he is correcting.
  const existingOpening = {}
  purchases.filter(p => p.invoiceNo === 'OPENING-STOCK').forEach(p => {
    const e = existingOpening[p.itemId] || { qty: 0, rate: p.unitPrice }
    existingOpening[p.itemId] = { qty: e.qty + Number(p.qty || 0), rate: p.unitPrice }
  })

  const setRow = (id, patch) => setRows(r => ({ ...r, [id]: { ...(r[id] || { qty: '', rate: '' }), ...patch } }))

  const filled = Object.entries(rows)
    .map(([itemId, r]) => ({ itemId, qty: parseFloat(r.qty), unitPrice: parseFloat(r.rate) }))
    .filter(r => r.qty > 0)

  const save = async () => {
    if (filled.some(r => isNaN(r.unitPrice) || r.unitPrice < 0)) {
      setError('Each item with a quantity needs its rate.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSave(filled)
      onDone()
    } catch (err) {
      setError(err.message || 'Could not save opening stock. Please try again.')
    }
    setSaving(false)
  }

  return (
    <>
      <SheetHeader title="Opening Stock" onBack={onBack} onClose={onDone}
        sub="On your go-live date, not today" />
      <DontDoubleCount />
      {error && <ErrorBox>{error}</ErrorBox>}
      {items.length === 0 ? (
        <p className="px-4 py-6 text-[14px]" style={{ color: 'var(--c-muted)' }}>
          No items yet — add them in Masters → Inventory.
        </p>
      ) : (
        <div className="px-4 pt-3 flex flex-col gap-2">
          {items.map(item => (
            <div key={item.id} className="flex items-center gap-2 rounded-lg border px-3 py-2"
              style={{ borderColor: 'var(--c-border)', background: 'var(--c-bg)' }}>
              <div className="flex-1 min-w-0">
                <p className="text-[14px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>{item.name}</p>
                <p className="text-[12px]" style={{ color: 'var(--c-faint)' }}>
                  {existingOpening[item.id]
                    ? `opening: ${existingOpening[item.id].qty} ${item.unit} @ ₹${existingOpening[item.id].rate} — type to restate`
                    : item.currentStock > 0 ? `in app: ${item.currentStock} ${item.unit}` : item.unit}
                </p>
              </div>
              <input type="number" min="0" inputMode="decimal"
                placeholder={existingOpening[item.id] ? String(existingOpening[item.id].qty) : 'Qty'}
                style={{ ...inputStyle, width: '76px' }}
                value={rows[item.id]?.qty ?? ''} onChange={e => setRow(item.id, { qty: e.target.value })} />
              <input type="number" min="0" inputMode="decimal"
                placeholder={existingOpening[item.id] ? `₹${existingOpening[item.id].rate}` : `₹/${item.unit}`}
                style={{ ...inputStyle, width: '86px' }}
                value={rows[item.id]?.rate ?? ''} onChange={e => setRow(item.id, { rate: e.target.value })} />
            </div>
          ))}
        </div>
      )}
      <SaveBar onSave={save} saving={saving} disabled={filled.length === 0}
        label={filled.length > 0 ? `Save ${filled.length} item${filled.length > 1 ? 's' : ''}` : 'Save'} />
    </>
  )
}

// ── Form 2 — cash in hand, and the go-live date ───────────────────────────────
//
// The date is asked once, here, and becomes the farm's go-live date: the line
// every other opening figure is stated as of. Cash is the one position every
// farm has, so it is the natural place to ask.
//
// Stored on `farms`, not as a cash entry, so it can never be mistaken for a
// receipt — v_cash_book projects it as the opening line of the book.

function CashForm({ opening, accounts = [], onBack, onSave, onSaveAccount, onDone }) {
  // One amount per account: cash actually in the box, money actually in the
  // bank. The single farm-level figure (0027) is superseded — money lives in
  // named accounts now — but the go-live date still belongs to the farm.
  const [amounts, setAmounts] = useState(() =>
    Object.fromEntries(accounts.map(a => [a.id, a.opening_balance ? String(a.opening_balance) : ''])))
  const [date,   setDate]   = useState(opening?.goLiveDate || opening?.openingCashDate || '')
  const [saving, setSaving] = useState(false)
  const [error,  setError]  = useState('')

  const save = async () => {
    if (!date) { setError('Pick the go-live date.'); return }
    setSaving(true); setError('')
    try {
      // The farm keeps the go-live date; opening cash lives on the accounts.
      await onSave({ openingCash: 0, openingCashDate: null, goLiveDate: date })
      for (const a of accounts) {
        const amt = parseFloat(amounts[a.id])
        if (!isNaN(amt) && amt !== Number(a.opening_balance || 0)) {
          await onSaveAccount(a.id, amt, date)
        }
      }
      onDone()
    } catch (err) {
      setError(err.message || 'Could not save. Please try again.')
    }
    setSaving(false)
  }

  return (
    <>
      <SheetHeader title="Cash & Bank" icon={Wallet} onBack={onBack} onClose={onDone}
        sub="What each account held on go-live" />
      {error && <ErrorBox>{error}</ErrorBox>}
      <div className="px-4 pt-3 flex flex-col gap-3">
        <div>
          <label className="form-label">Go-live date</label>
          <input type="date" className="finput" value={date} onChange={e => setDate(e.target.value)} />
        </div>
        {accounts.map(a => (
          <div key={a.id}>
            <label className="form-label">
              {a.type === 'bank' ? '🏦' : '💵'} {a.name}
            </label>
            <input type="number" inputMode="decimal" placeholder="0" className="finput"
              value={amounts[a.id] ?? ''}
              onChange={e => setAmounts(m => ({ ...m, [a.id]: e.target.value }))} />
          </div>
        ))}
        {accounts.length === 0 && (
          <p className="text-[13px]" style={{ color: 'var(--c-muted)' }}>
            No accounts yet.
          </p>
        )}
      </div>
      <SaveBar onSave={save} saving={saving} disabled={!date} label="Save" />
    </>
  )
}

// ── Form 3 — what buyers already owe ──────────────────────────────────────────
//
// The mirror of a party's opening balance: crop taken before go-live that has
// not been paid for. Buyers have no edit screen of their own, so the figure is
// captured here rather than inventing one.

function BuyersForm({ buyers, goLiveDate, onBack, onSave, onDone }) {
  const [rows, setRows]     = useState({})   // { buyerId: amount }
  const [saving, setSaving] = useState(false)
  const [error,  setError]  = useState('')

  const active = (buyers || []).filter(b => b.isActive !== false)
  const filled = Object.entries(rows)
    .map(([id, v]) => ({ id, amount: parseFloat(v) }))
    .filter(r => !isNaN(r.amount))

  const save = async () => {
    setSaving(true); setError('')
    try {
      for (const r of filled) await onSave(r.id, r.amount, goLiveDate || null)
      onDone()
    } catch (err) {
      setError(err.message || 'Could not save. Please try again.')
    }
    setSaving(false)
  }

  return (
    <>
      <SheetHeader title="Buyer Balances" onBack={onBack} onClose={onDone}
        sub="Unpaid crop taken before go-live" />
      {error && <ErrorBox>{error}</ErrorBox>}
      {active.length === 0 ? (
        <p className="px-4 py-6 text-[14px]" style={{ color: 'var(--c-muted)' }}>
          No buyers yet — add them in Masters → Buyers.
        </p>
      ) : (
        <div className="px-4 pt-3 flex flex-col gap-2">
          {active.map(b => (
            <div key={b.id} className="flex items-center gap-2 rounded-lg border px-3 py-2"
              style={{ borderColor: 'var(--c-border)', background: 'var(--c-bg)' }}>
              <div className="flex-1 min-w-0">
                <p className="text-[14px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>{b.name}</p>
                {Number(b.openingBalance || 0) !== 0 && (
                  <p className="text-[12px]" style={{ color: '#8A9A5B' }}>
                    already set: ₹{Number(b.openingBalance).toLocaleString('en-IN')}
                  </p>
                )}
              </div>
              <input type="number" inputMode="decimal" placeholder="₹ owed" style={{ ...inputStyle, width: '104px' }}
                value={rows[b.id] ?? ''} onChange={e => setRows(r => ({ ...r, [b.id]: e.target.value }))} />
            </div>
          ))}
        </div>
      )}
      <SaveBar onSave={save} saving={saving} disabled={filled.length === 0}
        label={filled.length > 0 ? `Save ${filled.length} buyer${filled.length > 1 ? 's' : ''}` : 'Save'} />
    </>
  )
}


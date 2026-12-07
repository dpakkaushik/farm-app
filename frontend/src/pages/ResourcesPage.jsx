import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Package, Wrench, Boxes } from 'lucide-react'
import Inventory from './Inventory'
import Assets    from './Assets'
import PageHeader from '../components/PageHeader'
import { useAppStore } from '../store'
import { resourcesOverview } from '../lib/resourceValue'
import { localIsoDate } from '../lib/harvestWindow'

// The three registers of things the farm owns, across ONE page head (owner,
// 26 Aug: "resources can be page head with inventory, assets and machinery on
// one page"). The two histories are tiles on Inventory, under its figures
// (lib/resourceLogs); Assets' two kinds are peers here.
//
// Owner, 7 Dec: "give overall figures separately". Each tab carries what its
// register is worth under its name, and the head's corner carries the total —
// so the three figures and their sum are on screen whichever tab is open. The
// arithmetic is lib/resourceValue (tested): stock at weighted-average cost,
// machinery and assets at book value (in service only, price × quantity, worn
// straight-line over the useful life where one is set).
//
// Trees were a tab here for one round (7 Dec) and went back to their own page
// at his word the same day.
const TABS = [
  { key: 'inventory', label: 'Inventory', Icon: Package, pick: o => o.stock.value },
  { key: 'machinery', label: 'Machinery', Icon: Wrench,  pick: o => o.machinery.book },
  { key: 'assets',    label: 'Assets',    Icon: Boxes,   pick: o => o.assets.book },
]

export const fmtShort = n => {
  const v = Math.round(Number(n) || 0)
  if (v >= 10000000) return `₹${(v / 10000000).toFixed(2)}Cr`
  if (v >= 100000)   return `₹${(v / 100000).toFixed(2)}L`
  if (v >= 1000)     return `₹${(v / 1000).toFixed(1)}K`
  return `₹${v}`
}

export default function ResourcesPage() {
  // ?tab=inventory|machinery|assets picks the tab from the URL — the door the
  // Assets page's "Issue Diesel" walks through while already ON /resources,
  // where a plain navigate would never remount this page.
  const [params] = useSearchParams()
  const fromUrl  = TABS.some(t => t.key === params.get('tab')) ? params.get('tab') : null
  const [tab, setTab] = useState(fromUrl || 'inventory')
  useEffect(() => {
    const t = params.get('tab')
    if (TABS.some(x => x.key === t)) setTab(t)
  }, [params])

  const { inventoryMaster, machineryMaster, farmAssets } = useAppStore(s => ({
    inventoryMaster: s.inventoryMaster, machineryMaster: s.machineryMaster, farmAssets: s.farmAssets,
  }))
  const overview = resourcesOverview(
    { inventory: inventoryMaster, machinery: machineryMaster, assets: farmAssets }, localIsoDate())

  return (
    <div className="h-full flex flex-col" style={{ background: 'var(--c-bg)' }}>

      <PageHeader title="Resources"
        actions={
          <div className="text-right" data-resources-total>
            <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--c-muted)' }}>Total</p>
            <p className="text-lg font-bold leading-tight tabular-nums" style={{ color: '#8A9A5B' }}>{fmtShort(overview.total)}</p>
          </div>
        }>
        <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'var(--c-ghost)' }}>
          {TABS.map(({ key, label, Icon, pick }) => (
            <button key={key} onClick={() => setTab(key)}
              data-resources-tab className="flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 rounded-lg transition-all"
              style={tab === key
                ? { background: '#8A9A5B', color: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,0.12)' }
                : { background: 'transparent', color: 'var(--c-muted)' }
              }>
              <span className="flex items-center gap-1 text-[12px] font-semibold whitespace-nowrap">
                <Icon size={13} className="shrink-0" />{label}
              </span>
              <span className="text-[11px] font-bold tabular-nums" style={{ opacity: tab === key ? 0.95 : 0.8 }}>
                {fmtShort(pick(overview))}
              </span>
            </button>
          ))}
        </div>
      </PageHeader>

      <div className="flex-1 min-h-0 overflow-hidden">
        {tab === 'inventory' && <Inventory />}
        {tab === 'machinery' && <Assets kind="machinery" />}
        {tab === 'assets'    && <Assets kind="asset" />}
      </div>
    </div>
  )
}

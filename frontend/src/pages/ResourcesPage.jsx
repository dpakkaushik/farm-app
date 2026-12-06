import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Package, Wrench, Boxes, TreePine } from 'lucide-react'
import Inventory from './Inventory'
import Assets    from './Assets'
import Trees     from './Trees'
import PageHeader from '../components/PageHeader'

// The three registers of things the farm owns, across ONE page head (owner,
// 26 Aug: "resources can be page head with inventory, assets and machinery on
// one page"). It used to be two tabs here and a second tab bar inside each —
// Inventory carried Current Stock / Purchases / Issues, Assets carried
// Machinery / Farm Assets — so every screen opened under two stacked strips of
// tabs. The two histories became buttons on Current Stock (they are reference
// reading, not the daily act) and Assets' two kinds came up here as peers.
//
// Expenses was a tab here once too; it moved to Today, next to the day the
// spend happened. Money entry is a daily act, not a register.
const TABS = [
  { key: 'inventory', label: 'Inventory', Icon: Package },
  { key: 'machinery', label: 'Machinery', Icon: Wrench  },
  { key: 'assets',    label: 'Assets',    Icon: Boxes   },
  // Trees joined on 7 Dec — they are a register of what the farm owns, and the
  // drawer lost a row for it. /trees redirects here with ?tab=trees.
  { key: 'trees',     label: 'Trees',     Icon: TreePine },
]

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

  return (
    <div className="h-full flex flex-col" style={{ background: 'var(--c-bg)' }}>

      {/* Page head — one title, three registers as a segmented control */}
      <PageHeader title="Resources" subtitle="Stock, machinery, assets and trees">
        <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'var(--c-ghost)' }}>
          {TABS.map(({ key, label, Icon }) => (
            <button key={key} onClick={() => setTab(key)}
              data-resources-tab className="flex-1 min-w-0 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[12px] font-semibold whitespace-nowrap transition-all"
              style={tab === key
                ? { background: '#8A9A5B', color: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,0.12)' }
                : { background: 'transparent', color: 'var(--c-muted)' }
              }>
              <Icon size={13} className="shrink-0" />
              {label}
            </button>
          ))}
        </div>
      </PageHeader>

      <div className="flex-1 min-h-0 overflow-hidden">
        {tab === 'inventory' && <Inventory />}
        {tab === 'machinery' && <Assets kind="machinery" />}
        {tab === 'assets'    && <Assets kind="asset" />}
        {tab === 'trees'     && <Trees embedded />}
      </div>
    </div>
  )
}

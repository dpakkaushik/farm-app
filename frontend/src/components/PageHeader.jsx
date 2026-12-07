import {
  Package, Users, PawPrint, TreePine, Wheat, BookOpen, Sun, Images, LandPlot, Sprout, RefreshCw,
  HardHat, Boxes, ListChecks, Handshake, Landmark, UsersRound, Shield, RotateCcw, LayoutDashboard,
  Dog, Bird, Beef, LifeBuoy, Truck,
} from 'lucide-react'

// The one page heading for every page (owner, 7 Dec: "all left panel pages to
// have same heading"; 12th round: "better headings … bigger bolder and better
// font … all heading of pages with their icons as well").
//
//   [icon]  EYEBROW
//           Title                                   [actions]
//   children (tabs / a filter strip that belong to the head)
//
// The icon comes from the title when the page does not pass one, so every page
// gets one without each having to remember. Title is Plus Jakarta Sans (the
// .font-display class), 24px extra-bold. No subtitle — counts belong in the
// page's own summary under the head.
const TITLE_ICONS = {
  Resources: Package, Manpower: HardHat, People: Users, Livestock: PawPrint, Herd: Beef,
  Animals: Beef, Birds: Bird, Pets: Dog, Trees: TreePine, Harvest: Wheat, Ledger: BookOpen,
  Media: Images, Plots: LandPlot, Crops: Sprout, Cycles: RefreshCw, Inventory: Boxes,
  Activity: ListChecks, Buyers: Handshake, Vendors: Truck, Partners: Landmark, Users: UsersRound,
  'Super admin': Shield, 'Go-live reset': RotateCcw, Overview: LayoutDashboard,
  'Help & Support': LifeBuoy,
}

export function iconForTitle(title) {
  if (typeof title !== 'string') return Sun
  return TITLE_ICONS[title] || (/^(Hi|Good)\b/.test(title) ? Sun : LayoutDashboard)
}

export default function PageHeader({ eyebrow, title, actions, children, border = true, icon: Icon }) {
  const I = Icon || iconForTitle(title)
  return (
    <div className="shrink-0 px-4 pt-4 pb-3"
      style={{ borderBottom: border ? '1px solid var(--c-border)' : 'none' }}>
      <div className="flex items-center justify-between gap-3 min-h-[44px]">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
            style={{ background: 'linear-gradient(135deg, #8A9A5B33, #8A9A5B14)', color: '#8A9A5B', border: '1px solid #8A9A5B33' }}>
            <I size={20} strokeWidth={2.2} />
          </span>
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] leading-none mb-1" style={{ color: '#8A9A5B' }}>
                {eyebrow}
              </p>
            )}
            <h1 className="font-display text-[24px] font-extrabold leading-[1.1] truncate" style={{ color: 'var(--c-text)' }}>{title}</h1>
          </div>
        </div>
        {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
      </div>
      {children && <div className="mt-3">{children}</div>}
    </div>
  )
}

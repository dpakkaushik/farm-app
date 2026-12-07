import {
  Trash2, BadgeIndianRupee, Wallet, ReceiptText, HandCoins, ArrowLeftRight, Wheat, Sprout, LandPlot,
  TreeDeciduous, Stethoscope, PawPrint, Fuel, Boxes, Tractor, ClipboardList, UserRound, Truck,
  Landmark, Camera, Home, CloudSun, SlidersHorizontal,
} from 'lucide-react'
import { sheetIconFor } from '../lib/sheetIcons'

const ICONS = {
  trash: Trash2, 'cash-in': BadgeIndianRupee, 'cash-out': Wallet, receipt: ReceiptText,
  'hand-coins': HandCoins, transfer: ArrowLeftRight, wheat: Wheat, sprout: Sprout, plot: LandPlot,
  tree: TreeDeciduous, stethoscope: Stethoscope, paw: PawPrint, fuel: Fuel, boxes: Boxes,
  tractor: Tractor, clipboard: ClipboardList, user: UserRound, truck: Truck, landmark: Landmark,
  camera: Camera, home: Home, cloud: CloudSun, filter: SlidersHorizontal,
}

/** The 40px tinted tile at the head of a sheet. `icon` may be a lucide
 *  component, a node, false (none), or absent (derived from the title). */
export default function SheetIcon({ title, icon, color }) {
  if (icon === false) return null
  let Icon = null, tint = color || '#8A9A5B', node = null
  if (typeof icon === 'function' || (icon && icon.$$typeof && icon.render)) Icon = icon
  else if (icon) node = icon
  else {
    const hit = sheetIconFor(title)
    if (!hit) return null
    Icon = ICONS[hit.key]; tint = color || hit.color
  }
  return (
    <span className="shrink-0 w-10 h-10 rounded-[14px] flex items-center justify-center text-lg"
      style={{ background: `${tint}22`, color: tint }}>
      {Icon ? <Icon size={20} strokeWidth={2.1} /> : node}
    </span>
  )
}

import RegisterCard, { CardThumb } from '../../components/RegisterCard'
import { assetEmoji } from '../../lib/assetIcon'
import { STATUS_STYLE } from './vocab'
import { isRetired } from './assetFacts'

// A machine or a farm asset in the shared register-card shape. The figure is the
// quantity; the action is Issue Diesel for a machine that burns it, Details for
// everything else. Tapping the card body opens the detail sheet either way.
// The photo is large (owner, 7 Dec: "bigger photo for resources cards"): a set
// photo opens the viewer, an empty tile opens the picker — `onPhoto` decides.
export default function AssetCard({ item, kind, onOpen, onPhoto, onIssueDiesel }) {
  const emoji   = assetEmoji(item.name, kind === 'machinery' ? item.type : item.category)
  const retired = isRetired(item)
  const status  = STATUS_STYLE[item.status] || STATUS_STYLE.in_use
  const thumb   = <CardThumb photoUrl={item.photoUrl} emoji={emoji} alt={item.name} size={68}
    onClick={onPhoto ? () => onPhoto(item) : undefined} />

  return (
    <RegisterCard
      thumb={thumb}
      title={item.name}
      subline={kind === 'machinery' ? item.make : item.location}
      figure={Number(item.quantity) || 1}
      figureLabel="Qty"
      status={{ text: `● ${status.label}`, color: status.color }}
      borderColor={item.status === 'under_repair' ? '#BA751759' : undefined}
      dimmed={retired}
      onClick={() => onOpen(item)}
      action={item.requiresDiesel && !retired
        ? { label: '⛽ Issue Diesel →', onClick: onIssueDiesel, tone: 'warn' }
        : { label: '→ Details',          onClick: () => onOpen(item) }}
    />
  )
}

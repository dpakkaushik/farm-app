import React from 'react'
import {
  Droplets, SprayCan, FlaskConical, Shovel, Wheat, Sprout, Tractor, Scissors, Truck,
  Bone, Brush, Wrench, Leaf, CalendarDays, ClipboardList,
} from 'lucide-react'
import { activityIconFor, activityTypeIcon, chosenEmoji } from '../lib/activityIcons'

// The lucide icon behind each key of lib/activityIcons.js.
export const ACTIVITY_LUCIDE = {
  water: Droplets, spray: SprayCan, flask: FlaskConical, weed: Shovel, harvest: Wheat,
  sow: Sprout, tractor: Tractor, prune: Scissors, truck: Truck, feed: Bone, clean: Brush,
  repair: Wrench, leaf: Leaf, calendar: CalendarDays, other: ClipboardList,
}

/** [LucideIcon, colour] for a code or label — for callers that draw their own tile. */
export function activityLucide(nameOrLabel) {
  const { key, color } = activityIconFor(nameOrLabel)
  return [ACTIVITY_LUCIDE[key] || ClipboardList, color]
}

/**
 * An activity type's icon in a tinted rounded tile.
 *   <ActivityIcon type={activityTypesRow} size={40} />   — a custom type's own emoji wins
 *   <ActivityIcon name="irrigation" />                    — a code or a label
 */
export default function ActivityIcon({ type, name, size = 36, muted = false, className = '' }) {
  const emoji = chosenEmoji(type)
  const { key, color } = type ? activityTypeIcon(type) : activityIconFor(name)
  const Icon = ACTIVITY_LUCIDE[key] || ClipboardList
  const tint = muted ? 'var(--c-faint)' : color
  return (
    <span className={`shrink-0 rounded-xl flex items-center justify-center ${className}`}
      style={{ width: size, height: size, background: muted ? 'var(--c-ghost)' : color + '1F', color: tint }}>
      {emoji
        ? <span style={{ fontSize: Math.round(size * 0.55), lineHeight: 1 }}>{emoji}</span>
        : <Icon size={Math.round(size * 0.5)} strokeWidth={2.1} />}
    </span>
  )
}

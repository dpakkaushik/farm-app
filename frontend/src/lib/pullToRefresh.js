// Pull down to refresh (owner, 7 Dec: "refresh page on swiping down on pages").
//
// The rules, pure so they are tested; App.jsx owns the touch listeners.
//
// A pull may only START when the finger lands on page content that is already
// scrolled to its very top — every scrollable box between the finger and the
// page root at scrollTop 0. Otherwise a swipe that meant "scroll up" would
// reload the app. It may never start:
//   - inside anything position:fixed (a sheet, a modal, a viewer — their own
//     content scrolls, and a reload would throw away a half-filled form);
//   - on the Field map (dragging the map down is panning, not refreshing);
//   - inside anything marked data-no-ptr.
// The drag is damped (half the finger's travel, capped) so it feels elastic,
// and a mostly-sideways swipe cancels it.

export const PTR_THRESHOLD = 70   // px of (damped) pull that commits a refresh
export const PTR_MAX       = 110  // the indicator never travels further than this

/** @param {{scrollTop:number, fixed:boolean, map:boolean, noPtr:boolean}[]} chain
 *  the boxes from the touched element up to (not including) the page root */
export function canStartPull(chain) {
  for (const n of chain) {
    if (n.fixed || n.map || n.noPtr) return false
    if (n.scrollTop > 0) return false
  }
  return true
}

/** Finger travel → indicator travel. Up or sideways is no pull at all. */
export function pullDistance(dy, dx = 0) {
  if (dy <= 0) return 0
  if (Math.abs(dx) > dy) return 0
  return Math.min(PTR_MAX, dy * 0.5)
}

export const shouldRefresh = (distance) => distance >= PTR_THRESHOLD

// How far UP a finger may drift before the pull is abandoned. A real finger
// jitters a pixel or two as it lands; the first cut dropped the pull on ANY
// upward move, which is why it worked under a synthetic test drag and never on
// the owner's phone (7 Dec: "refresh not working on pages").
export const UP_TOLERANCE = 10
export const abandonsPull = (dy) => dy < -UP_TOLERANCE

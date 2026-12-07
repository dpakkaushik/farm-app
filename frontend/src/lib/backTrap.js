// Android's back gesture — the edge swipe every phone user makes reflexively —
// reaches a web app as a plain history "back". With no help it leaves the
// screen entirely: the sheet or form on top vanishes along with whatever was
// half-filled into it. This parks one extra history entry while an overlay is
// open, so the gesture spends that entry and closes the overlay instead.
//
// The browser plumbing is injected rather than reached for directly, so the
// whole thing is testable in a plain node environment. `hooks/useBackClose.js`
// wires in the real window.history.
//
// The entry's state COPIES whatever state is already there and adds one field.
// react-router keeps its own bookkeeping (`idx`, `key`) in history state and
// reads it back on popstate — clobbering that would confuse the router about
// where it is.

export const MARKER = 'overlayDepth'

const drop = (stack, token) => {
  const i = stack.indexOf(token)
  if (i !== -1) stack.splice(i, 1)
}

const depthOf = (state) => state?.[MARKER] || 0

/**
 * @param {{ pushState: (state:object)=>void, getState: ()=>object|null,
 *           back: ()=>void, onPop: (fn:()=>void)=>()=>void,
 *           schedule?: (fn:()=>void)=>void, go?: (n:number)=>void }} env
 * @returns {(onClose:()=>void) => () => void} trapBack(onClose) → dispose
 */
export function createBackTrapper(env) {
  const stack = []   // overlays currently open, most recent last

  // Closing from the UI has to spend the entry we parked, or the user's next
  // back press looks dead. Firing history.back() straight from dispose() is
  // what broke it: a drawer row that opens a modal closes the drawer AND mounts
  // the modal in ONE React commit, so the back() is still queued when the modal
  // pushes its own entry. Chromium resolves that queued traversal against the
  // entry that was current when back() was CALLED, so the modal's entry is
  // destroyed and the modal reads the popstate as the user pressing back —
  // closing itself the instant it opened. (Verified in a real browser; the
  // earlier fake, which popped whatever was last at process time, could not
  // show it.)
  //
  // So the back() waits a tick. If another overlay opens first it inherits the
  // parked entry and the back() is dropped: one entry, one overlay, no race.
  const schedule = env.schedule || ((fn) => setTimeout(fn, 0))
  let parked = null   // { depth } an entry a UI close means to spend, once idle

  // Two overlays closed from the UI in ONE commit — a form saved and the detail
  // page under it closing with it (Off farm, Sell or scrap). Only the top one
  // sees its own entry as current; the lower one finds the form's entry still
  // on top and, alone, would leave its own behind: a dead back press. So the
  // lower one leaves its depth here, and the top one's spend takes it along.
  // Either unmount order works: the list is read when the tick fires.
  let orphans = []    // depths of entries abandoned beneath another's

  const spendLater = (depth) => {
    const mine = { depth }
    parked = mine
    schedule(() => {
      if (parked !== mine) return          // an overlay inherited it
      parked = null
      if (depthOf(env.getState()) !== depth) return
      orphans = orphans.filter(d => d < depth)
      // Take each abandoned entry directly beneath, while no open overlay still
      // stands on it.
      let count = 1
      while (orphans.includes(depth - count) && !stack.some(t => t.depth >= depth - count)) {
        orphans = orphans.filter(d => d !== depth - count)
        count += 1
      }
      if (count === 1) env.back()
      else if (env.go) env.go(-count)
      else for (let i = 0; i < count; i++) env.back()
    })
  }

  return function trapBack(onClose) {
    const token = { onClose, popped: false }
    stack.push(token)
    const depth = stack.length
    token.depth = depth

    // Take over the entry a same-tick close parked for us rather than pushing a
    // second one and racing its back().
    if (parked && parked.depth === depth && depthOf(env.getState()) === depth) {
      parked = null
    } else {
      env.pushState({ ...env.getState(), [MARKER]: depth })
    }

    const off = env.onPop(() => {
      // One back press fires popstate on EVERY listener, so only the overlay on
      // top may act — otherwise a photo viewer opened over a sheet would close
      // both at once.
      if (stack[stack.length - 1] !== token) return
      // And only when the history actually moved above our own entry. A back
      // that is still in flight from a previous mount (dev fast-refresh) lands
      // on an entry at our depth, and must not close a freshly opened overlay.
      if (depthOf(env.getState()) >= depth) return
      token.popped = true
      drop(stack, token)
      off()
      token.onClose()
    })

    return function dispose() {
      off()
      drop(stack, token)
      // Closed from the UI instead — ✕, backdrop, Apply, Save. Our parked entry
      // is still the current one, so spend it; leaving it behind would make the
      // user's next back press look dead. Two cases deliberately skip this: the
      // gesture already spent it, and something navigated while we were open
      // (the marker is gone, and going back would undo that navigation).
      if (token.popped) return
      const current = depthOf(env.getState())
      if (current === depth) spendLater(depth)
      // Ours is buried under another overlay's entry that is closing too (or
      // still open): leave it for that one's spend to take — see `orphans`.
      else if (current > depth) orphans.push(depth)
    }
  }
}

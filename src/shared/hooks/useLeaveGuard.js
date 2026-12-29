import { useEffect, useRef } from 'react'

// The question asked before leaving, set by the screen that has progress to protect (one study session at a time).
let guard = null

// Runs a navigation action at once, or lets the active study session ask first.
/** @param {() => void} leave */
export function confirmLeave(leave) {
  if (guard) guard(leave)
  else leave()
}

// While `active` is true, sends every confirmLeave action to `ask`, which runs it once the student agrees.
/**
 * @param {boolean} active
 * @param {(leave: () => void) => void} ask
 */
export function useLeaveGuard(active, ask) {
  const askRef = useRef(ask)
  askRef.current = ask

  useEffect(() => {
    if (!active) return
    // Hands the pending action to the latest version of the screen's handler.
    const current = leave => askRef.current(leave)
    guard = current
    return () => { if (guard === current) guard = null }
  }, [active])
}

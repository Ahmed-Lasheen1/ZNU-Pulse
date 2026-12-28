import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { animate, useMotionValue, useTransform } from 'framer-motion'
import { PRESS_STRETCH_START_PX } from '@/shared/theme/tokens'
import { useLiquidPress } from '@/shared/ui/glass/liquidPress'
import { useLiquidThumbMotion, THUMB_TRAVEL_MS, HOLD_LIFT_MS } from '@/shared/ui/glass/useLiquidThumbMotion'
import { useLiquidStretch } from '@/shared/ui/glass/useLiquidStretch'
import { usePrefersReducedMotion } from '@/shared/hooks/usePrefersReducedMotion'

// Pixels the pointer must travel before a press on the switch becomes a drag of the thumb.
const DRAG_THRESHOLD_PX = 4

// The jelly stretch is measured in tab-row pixels; dividing by a typical tab width turns it into a ratio that suits any thumb size.
const JELLY_REFERENCE_PX = 72

// Spring the thumb settles with unless the switch asks for another one.
const DEFAULT_SETTLE_SPRING = { stiffness: 400, damping: 28 }

// After a drag toggles the switch, the thumb returns to the real state if the parent has not confirmed it by then.
const RESYNC_MS = 900

// One press on the switch, which becomes a drag once the pointer travels far enough.
interface DragState {
  pointerId: number
  startX: number
  startY: number
  startThumb: number
  unit: number
  dragging: boolean
}

// Settings each switch passes to the hook.
interface UseSwitchThumbOptions {
  on: boolean
  // Distance the thumb travels from the off side to the on side.
  travel: number
  // Width and height of the thumb in px, used to size its pull stretch.
  thumbSize: number
  // Toggles the switch (called by a tap, the keyboard, or a drag that ends on the other side).
  onToggle: () => void
  disabled?: boolean
  spring?: { stiffness: number; damping: number }
}

// Drives the thumb of a switch like the tab row highlight (same lift and jelly motion from useLiquidThumbMotion):
// it is glass while pressed, dragged or travelling, lands solid, can be dragged, and springs to the nearer side on release.
// A quick tap lifts the thumb only part of the way; dragging, or holding the thumb down for HOLD_LIFT_MS, lifts it fully,
// and letting go of a hold or drag drops the thumb back in one smooth step.
// Like the tab row lens, the thumb also stretches like a pressed button when it is pulled past an end or the switch is pulled up or down;
// the track itself never moves or stretches.
export function useSwitchThumb({ on, travel, thumbSize, onToggle, disabled = false, spring = DEFAULT_SETTLE_SPRING }: UseSwitchThumbOptions) {
  const trackRef = useRef<HTMLButtonElement>(null)
  const reduced = usePrefersReducedMotion()
  // The track's own press has no stretch: the thumb is what moves and stretches (useLiquidStretch below).
  const press = useLiquidPress({ disabled, cancelOnMove: false, stretch: false })
  const stretch = useLiquidStretch('bar')
  const x = useMotionValue(on ? travel : 0)
  const [dragging, setDragging] = useState(false)
  const [moving, setMoving] = useState(false)
  // True once a finger or mouse button has been held down on the switch for HOLD_LIFT_MS.
  const [holding, setHolding] = useState(false)
  // True after a hold or drag was let go: the glass lingers briefly, but the lift drops straight to rest.
  const [dropping, setDropping] = useState(false)
  const drag = useRef<DragState | null>(null)
  const suppressClick = useRef(false)
  const motionRef = useRef<ReturnType<typeof animate>>()
  const resyncTimer = useRef<ReturnType<typeof setTimeout>>()
  const travelTimer = useRef<ReturnType<typeof setTimeout>>()
  const holdTimer = useRef<ReturnType<typeof setTimeout>>()
  const firstState = useRef(true)
  const latest = useRef({ on, travel, thumbSize, onToggle, spring })
  latest.current = { on, travel, thumbSize, onToggle, spring }

  // Glass while held, dragged or travelling after a toggle (never with reduced motion).
  const glass = !reduced && !disabled && (press.pressed || dragging || moving)
  const glassRef = useRef(false)
  glassRef.current = glass
  // Whether the thumb is fully lifted right now (read by the release handlers).
  const liftedRef = useRef(false)
  liftedRef.current = dragging || holding
  // Full lift while dragging or holding; a quick tap, or the trip after a toggle, lifts the thumb only part of the way;
  // after a hold or drag is let go, the lift goes straight down while the glass fades.
  const liftLevel = !glass ? 'rest' : dragging || holding ? 'drag' : dropping ? 'rest' : 'press'

  const { liftMV, jellyMV, liftTo } = useLiquidThumbMotion({ position: x, isActive: () => glassRef.current, reduced })
  // Thumb position, scales and vertical drift as shown: lift, jelly and pull stretch combined.
  const thumbX = useTransform([x, stretch.shiftX], ([pos, shift]: number[]) => pos + shift)
  const scaleX = useTransform([liftMV, jellyMV, stretch.scaleX], ([lift, jelly, pull]: number[]) =>
    lift * (1 + jelly / JELLY_REFERENCE_PX) * pull)
  const scaleY = useTransform([liftMV, jellyMV, stretch.scaleY], ([lift, jelly, pull]: number[]) =>
    lift * (1 - jelly * 0.004) * pull)

  // Lifts the thumb into a lens (partly or fully, by level) while it is glass and sets it down when it lands.
  useEffect(() => {
    liftTo(liftLevel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liftLevel])

  // Keeps the thumb glass for the length of its trip after the switch state changes (not on the first render).
  useEffect(() => {
    if (firstState.current) {
      firstState.current = false
      return
    }
    clearTimeout(travelTimer.current)
    setMoving(true)
    travelTimer.current = setTimeout(() => setMoving(false), THUMB_TRAVEL_MS)
  }, [on])

  // Moves the thumb to the side that matches the switch state, unless a drag is in progress.
  function settle() {
    if (drag.current?.dragging) return
    motionRef.current?.stop()
    const { on: isOn, travel: end, spring: s } = latest.current
    motionRef.current = animate(x, isOn ? end : 0, { type: 'spring', ...s })
  }

  // Follows the switch state whenever it (or the travel distance) changes.
  useEffect(() => {
    settle()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, travel])

  // Stops animations and timers on unmount.
  useEffect(() => () => {
    clearTimeout(resyncTimer.current)
    clearTimeout(travelTimer.current)
    clearTimeout(holdTimer.current)
    motionRef.current?.stop()
  }, [])

  // iOS Safari still pans the page during a sideways drag unless touchmove is cancelled with a non-passive listener.
  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    function blockPan(e: TouchEvent) {
      if (drag.current?.dragging && e.cancelable) e.preventDefault()
    }
    el.addEventListener('touchmove', blockPan, { passive: false })
    return () => el.removeEventListener('touchmove', blockPan)
  }, [])

  // Starts waiting for a hold: after HOLD_LIFT_MS the thumb lifts fully, like a drag.
  function startHold() {
    clearTimeout(holdTimer.current)
    setDropping(false)
    setHolding(false)
    holdTimer.current = setTimeout(() => setHolding(true), HOLD_LIFT_MS)
  }

  // Forgets a hold (the finger was lifted or left the switch); a thumb that was fully lifted drops straight to rest.
  function endHold() {
    clearTimeout(holdTimer.current)
    setDropping(liftedRef.current)
    setHolding(false)
  }

  // Starts a press, remembering where the drag would begin.
  function handlePointerDown(e: PointerEvent<HTMLElement>) {
    press.handlers.onPointerDown(e)
    if (disabled || e.button !== 0 || !e.isPrimary) return
    const el = trackRef.current
    const unit = el ? el.getBoundingClientRect().width / (el.offsetWidth || 1) : 1
    drag.current = { pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, startThumb: x.get(), unit: unit || 1, dragging: false }
    startHold()
  }

  // Stretches the thumb like a pressed button: pulling it past either end, or pulling the switch up or down, rubber-bands the thumb.
  function pullThumb(d: DragState, dx: number, dy: number) {
    if (reduced || disabled || Math.hypot(dx, dy) < PRESS_STRETCH_START_PX) return
    const wanted = d.startThumb + dx
    const overshoot = wanted - Math.max(0, Math.min(latest.current.travel, wanted))
    const size = latest.current.thumbSize
    stretch.pull(overshoot, dy, size, size)
  }

  // Turns the press into a drag once the pointer has moved far enough, then moves the thumb with it.
  function handlePointerMove(e: PointerEvent<HTMLElement>) {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    // The release was missed (let go outside the switch, a menu or another window took over): a hovering mouse or pen must not drag.
    if (e.pointerType !== 'touch' && (e.buttons & 1) === 0) {
      abandonPress(e)
      return
    }
    const dx = (e.clientX - d.startX) / d.unit
    const dy = (e.clientY - d.startY) / d.unit
    pullThumb(d, dx, dy)
    if (!d.dragging) {
      if (Math.abs(dx) < DRAG_THRESHOLD_PX) return
      d.dragging = true
      setDragging(true)
      suppressClick.current = true
      motionRef.current?.stop()
      clearTimeout(resyncTimer.current)
      // Touch is already captured by the element that was pressed; capturing again would break swipes on phones.
      if (e.pointerType !== 'touch') {
        try { trackRef.current?.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ }
      }
    }
    x.set(Math.max(0, Math.min(latest.current.travel, d.startThumb + dx)))
  }

  // Ends a drag: toggles when the thumb was left on the other side, otherwise settles back.
  function finishDrag(e: PointerEvent<HTMLElement>, cancelled: boolean) {
    const d = drag.current
    drag.current = null
    if (!d?.dragging) return
    setDragging(false)
    try { trackRef.current?.releasePointerCapture(e.pointerId) } catch { /* already released */ }
    // The click that follows a drag must not toggle a second time.
    setTimeout(() => { suppressClick.current = false }, 0)
    const { on: isOn, travel: end, onToggle: toggle, spring: s } = latest.current
    const wantsOn = x.get() > end / 2
    if (!cancelled && wantsOn !== isOn) {
      toggle()
      motionRef.current?.stop()
      motionRef.current = animate(x, wantsOn ? end : 0, { type: 'spring', ...s })
      clearTimeout(resyncTimer.current)
      resyncTimer.current = setTimeout(settle, RESYNC_MS)
    } else {
      settle()
    }
  }

  // Drops a press or drag that will get no release: the thumb returns to the real state without toggling.
  function abandonPress(e: PointerEvent<HTMLElement>) {
    endHold()
    press.handlers.onBlur()
    finishDrag(e, true)
    stretch.release()
  }

  // As in TabRow, a mouse or pen that leaves before dragging ends the press; a drag holds the pointer capture and carries on.
  function handlePointerLeave(e: PointerEvent<HTMLElement>) {
    press.handlers.onPointerLeave()
    if (drag.current?.dragging) return
    endHold()
    if (e.pointerType === 'touch' || !drag.current) return
    drag.current = null
    stretch.release()
  }

  // A tap or key press toggles the switch; the click after a drag is ignored.
  function handleClick() {
    if (suppressClick.current) return
    onToggle()
  }

  // Pointer, key and focus handlers for the switch button.
  const trackHandlers = {
    onPointerDown: handlePointerDown,
    onPointerMove: handlePointerMove,
    onPointerUp: (e: PointerEvent<HTMLElement>) => { endHold(); press.handlers.onPointerUp(); finishDrag(e, false); stretch.release() },
    onPointerCancel: (e: PointerEvent<HTMLElement>) => { endHold(); press.handlers.onPointerCancel(); finishDrag(e, true); stretch.release() },
    onPointerLeave: handlePointerLeave,
    // Losing the capture mid-drag ends the drag (events bubbling up from the thumb are ignored).
    onLostPointerCapture: (e: PointerEvent<HTMLElement>) => {
      if (e.target === e.currentTarget && drag.current) abandonPress(e)
    },
    onKeyDown: press.handlers.onKeyDown,
    onKeyUp: press.handlers.onKeyUp,
    onBlur: press.handlers.onBlur,
  }

  // x, y, scaleX and scaleY are the motion values for the thumb's style (position and drift, lift, jelly and pull stretch combined).
  return { trackRef, glass, x: thumbX, y: stretch.shiftY, scaleX, scaleY, trackHandlers, onClick: handleClick }
}

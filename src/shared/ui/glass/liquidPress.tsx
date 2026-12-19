import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import {
  PRESS_SCALE, PRESS_MIN_MS, PRESS_MOVE_CANCEL_PX, PRESS_HOVER_PROGRESS, PRESS_FADE_IN_MS, PRESS_FADE_OUT_MS, PRESS_SWITCH_LIFT,
} from '@/shared/theme/tokens'

// Surface size of a pressable element: small pill, wide row or button, or large card.
export type PressSize = 'pill' | 'wide' | 'card'

// Easing curves: a springy one for presses and a smooth ease-out for the hover hint.
const PRESS_EASE_SPRING = 'cubic-bezier(.34,1.8,.5,1)'
const PRESS_EASE_SMOOTH = 'cubic-bezier(.22,1,.36,1)'

// Transition of the press progress; surfaces that define their own transition list append it.
// Duration and easing come from per-state variables, so rest, hover and pressed each animate in their own way.
export const PRESS_SCALE_TRANSITION = '--liquid-p var(--liquid-dur) var(--liquid-ease)'

// White reflection across the top of the clear glass (also used by TabRow's highlight lens).
export const LENS_SHEEN = 'linear-gradient(160deg, rgba(255,255,255,0.30), rgba(255,255,255,0) 55%)'

// Backdrop filter of the fully pressed glass (also used by TabRow's highlight lens); the shared lens builds the same look from the progress value.
export const LENS_BACKDROP = 'saturate(1.9) brightness(1.12)'

// Press styles shared by every pressable surface. One animated number, --liquid-p (0 rest, a fraction on hover, 1 pressed),
// drives the scale and the lens opacity, blur and brightness together, so hover is a lighter version of the press and
// moving between rest, hover and pressed never switches anything on or off. Plain .liquid-press uses :where() so a surface with
// its own transition list (the nav menu pills) wins; Button opts into its full list through .liquid-press-btn.
// touch-action is pan-x pan-y pinch-zoom (same as manipulation) because iOS Safari does not fire pointercancel for "manipulation".
// The lens is hidden (not rendered) at rest, so many pressable cards cost nothing while idle.
// Switches use .liquid-press-switch: the track itself never scales, its thumb (.liquid-press-lift) lifts into a glass lens.
const STYLE_ID = 'liquid-press-style'
const STYLE = `
  @property --liquid-p { syntax: '<number>'; inherits: true; initial-value: 0; }
  .liquid-press {
    --liquid-p: 0;
    --liquid-scale: ${PRESS_SCALE.pill};
    --liquid-hover-p: ${PRESS_HOVER_PROGRESS.pill};
    --liquid-dur: ${PRESS_FADE_OUT_MS}ms;
    --liquid-ease: ${PRESS_EASE_SMOOTH};
    scale: calc(1 + (var(--liquid-scale) - 1) * var(--liquid-p));
    -webkit-tap-highlight-color: transparent;
    touch-action: pan-x pan-y pinch-zoom;
  }
  :where(.liquid-press) { transition: ${PRESS_SCALE_TRANSITION}; }
  .liquid-press-wide { --liquid-scale: ${PRESS_SCALE.wide}; --liquid-hover-p: ${PRESS_HOVER_PROGRESS.wide}; }
  .liquid-press-card { --liquid-scale: ${PRESS_SCALE.card}; --liquid-hover-p: ${PRESS_HOVER_PROGRESS.card}; }
  .liquid-press-bar { --liquid-scale: ${PRESS_SCALE.bar}; --liquid-hover-p: ${PRESS_HOVER_PROGRESS.bar}; }
  .liquid-press-switch { --liquid-scale: 1; --liquid-lift: ${PRESS_SWITCH_LIFT}; --liquid-hover-p: ${PRESS_HOVER_PROGRESS.switch}; }
  .liquid-press-lift { scale: calc(1 + (var(--liquid-lift) - 1) * var(--liquid-p)); }
  .liquid-press-solid-fade { opacity: max(0, calc(1 - var(--liquid-p) * 1.25)); }
  @media (hover: none), (pointer: coarse) {
    .liquid-press { --liquid-dur: .45s; --liquid-ease: ${PRESS_EASE_SPRING}; }
  }
  @media (hover: hover) and (pointer: fine) {
    .liquid-press:not([data-pressed='true']):not(:disabled):not([aria-disabled='true']):hover {
      --liquid-p: var(--liquid-hover-p);
      --liquid-dur: ${PRESS_FADE_IN_MS}ms;
      --liquid-ease: ${PRESS_EASE_SMOOTH};
    }
    .liquid-press:not([data-pressed='true']):not(:disabled):not([aria-disabled='true']):hover > .liquid-press-lens,
    .liquid-press:not([data-pressed='true']):not(:disabled):not([aria-disabled='true']):hover .liquid-press-lens-deep {
      visibility: visible;
      transition-delay: 0s;
    }
  }
  .liquid-press[data-pressed='true'] {
    --liquid-p: 1;
    --liquid-dur: .45s;
    --liquid-ease: ${PRESS_EASE_SPRING};
  }
  button.liquid-press-btn {
    transition: ${PRESS_SCALE_TRANSITION}, transform .2s ease, opacity .2s ease, color .25s ease,
      background-color .25s ease, border-color .25s ease, box-shadow .25s ease;
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    user-select: none;
  }
  .liquid-press-lens {
    position: absolute; inset: 0; z-index: 2; border-radius: inherit; pointer-events: none;
    visibility: hidden;
    opacity: min(1, calc(var(--liquid-p) * 1.2));
    -webkit-backdrop-filter: saturate(calc(1 + 0.9 * var(--liquid-p))) brightness(calc(1 + 0.12 * var(--liquid-p)));
    backdrop-filter: saturate(calc(1 + 0.9 * var(--liquid-p))) brightness(calc(1 + 0.12 * var(--liquid-p)));
    transition: visibility 0s linear ${PRESS_FADE_OUT_MS}ms;
  }
  .liquid-press[data-pressed='true'] > .liquid-press-lens,
  .liquid-press[data-pressed='true'] .liquid-press-lens-deep {
    visibility: visible;
    transition-delay: 0s;
  }
  @media (prefers-reduced-motion: reduce) {
    .liquid-press, .liquid-press-lift { scale: 1; }
  }
`

// Adds the press styles to the page once, however many surfaces use them.
if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
  const tag = document.createElement('style')
  tag.id = STYLE_ID
  tag.textContent = STYLE
  document.head.appendChild(tag)
}

// Returns the class names that give an element the press scale of its size ('bar' is for buttons inside the study action bar).
export function pressClassName(size: PressSize | 'bar') {
  return size === 'pill' ? 'liquid-press' : `liquid-press liquid-press-${size}`
}

// Converts a hex colour to rgba (falls back to slate for anything that is not a 6-digit hex).
function toRgba(hex: string, alpha: number) {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  const n = match ? parseInt(match[1], 16) : 0x64748b
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${+alpha.toFixed(3)})`
}

// Builds the tinted-glass look of the lens; strength scales the tint for large surfaces so content stays readable.
function lensStyle(accent: string, secondary: string, filled: boolean, strength: number): CSSProperties {
  return {
    background: filled
      ? LENS_SHEEN
      : `${LENS_SHEEN}, linear-gradient(90deg, ${toRgba(accent, 0.34 * strength)}, ${toRgba(secondary, 0.26 * strength)})`,
    boxShadow: `0 10px 28px ${toRgba(accent, 0.45)}, inset 0 1.5px 1px rgba(255,255,255,0.9), inset 0 -1.5px 1px rgba(255,255,255,0.55), inset 0 0 16px ${toRgba(accent, 0.5 * strength)}`,
  }
}

interface LiquidPressLensProps {
  accent: string
  secondary: string
  // Filled surfaces (solid buttons) only gain a sheen, see-through ones also take a tint.
  filled?: boolean
  strength?: number
  // Deep lenses sit further down inside the pressable element (the thumb of a switch) instead of being its direct child.
  deep?: boolean
  style?: CSSProperties
}

// Clear tinted glass over its parent (or, when deep, inside an element with the liquid-press class); its strength follows the press progress.
export function LiquidPressLens({ accent, secondary, filled = false, strength = 1, deep = false, style }: LiquidPressLensProps) {
  return (
    <span
      aria-hidden
      className={deep ? 'liquid-press-lens liquid-press-lens-deep' : 'liquid-press-lens'}
      style={{ ...lensStyle(accent, secondary, filled, strength), ...style }}
    />
  )
}

interface UseLiquidPressOptions {
  disabled?: boolean
  // Touch presses wait this long before showing (0 shows at once).
  touchDelayMs?: number
  // Drops a touch press once the finger moves (a scroll); switches turn this off because they are dragged sideways.
  cancelOnMove?: boolean
}

const INTERACTIVE_SELECTOR = 'button, a[href], input, select, textarea, [role="button"], [role="switch"], [role="checkbox"], [role="radio"]'

// True unless the event started on a nested control inside the element, which handles its own press.
function startedOnSelf(e: { target: EventTarget | null; currentTarget: EventTarget | null }) {
  const nearest = (e.target as Element | null)?.closest?.(INTERACTIVE_SELECTOR) ?? null
  const self = e.currentTarget as Element
  return !nearest || nearest === self || !self.contains(nearest)
}

// Tracks the pressed state of one element and returns the handlers to attach to it.
// Set data-pressed on the element (the one with the liquid-press class) from `pressed`.
export function useLiquidPress({ disabled = false, touchDelayMs = 0, cancelOnMove = true }: UseLiquidPressOptions = {}) {
  const [pressed, setPressed] = useState(false)
  const startedAt = useRef(0)
  const delayTimer = useRef<ReturnType<typeof setTimeout>>()
  const releaseTimer = useRef<ReturnType<typeof setTimeout>>()
  const touchStart = useRef<{ x: number; y: number } | null>(null)

  // Stops any pending show or release.
  function clearTimers() {
    clearTimeout(delayTimer.current)
    clearTimeout(releaseTimer.current)
    delayTimer.current = undefined
  }

  // Shows the pressed state now.
  function show() {
    delayTimer.current = undefined
    startedAt.current = Date.now()
    setPressed(true)
  }

  // Starts a press, optionally after a short delay.
  function begin(deferMs: number) {
    clearTimers()
    if (deferMs > 0) delayTimer.current = setTimeout(show, deferMs)
    else show()
  }

  // Ends a press once the minimum visible time has passed; a tap released during the delay still shows briefly.
  function release() {
    touchStart.current = null
    if (delayTimer.current !== undefined) {
      clearTimeout(delayTimer.current)
      show()
    }
    clearTimeout(releaseTimer.current)
    releaseTimer.current = setTimeout(() => setPressed(false), Math.max(0, PRESS_MIN_MS - (Date.now() - startedAt.current)))
  }

  // Drops a press at once, used when a touch turns into a scroll.
  function cancel() {
    touchStart.current = null
    clearTimers()
    setPressed(false)
  }

  // A surface disabled mid-press gets no pointerup, so the press is dropped here.
  useEffect(() => {
    if (disabled) cancel()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled])

  // Clears pending timers on unmount.
  useEffect(() => () => {
    clearTimeout(delayTimer.current)
    clearTimeout(releaseTimer.current)
  }, [])

  const handlers = {
    // Starts a press from the primary button or a touch, unless a nested control owns the event.
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (e.button !== 0 || !startedOnSelf(e)) return
      const touch = e.pointerType === 'touch'
      touchStart.current = touch ? { x: e.clientX, y: e.clientY } : null
      begin(touch ? touchDelayMs : 0)
    },
    // Drops a touch press once the finger has moved far enough to be a scroll.
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const start = touchStart.current
      if (cancelOnMove && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > PRESS_MOVE_CANCEL_PX) cancel()
    },
    onPointerUp() { release() },
    onPointerCancel() { cancel() },
    onPointerLeave() { release() },
    // Starts a press from Enter or Space on the focused element itself.
    onKeyDown(e: KeyboardEvent<HTMLElement>) {
      if (!e.repeat && (e.key === ' ' || e.key === 'Enter') && e.target === e.currentTarget) begin(0)
    },
    onKeyUp() { release() },
    onBlur() { release() },
  }

  return { pressed: pressed && !disabled, handlers }
}

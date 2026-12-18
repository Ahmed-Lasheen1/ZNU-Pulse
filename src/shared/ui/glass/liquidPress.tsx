import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import {
  PRESS_SCALE, PRESS_MIN_MS, PRESS_MOVE_CANCEL_PX, PRESS_HOVER_OPACITY, PRESS_HOVER_SCALE, PRESS_FADE_IN_MS, PRESS_FADE_OUT_MS,
} from '@/shared/theme/tokens'

// Surface size of a pressable element: small pill, wide row or button, or large card.
export type PressSize = 'pill' | 'wide' | 'card'

// Spring transition of the press scale; surfaces that define their own transition list append it.
export const PRESS_SCALE_TRANSITION = 'scale .45s cubic-bezier(.34,1.8,.5,1)'

// White reflection across the top of the clear glass (also used by TabRow's highlight lens).
export const LENS_SHEEN = 'linear-gradient(160deg, rgba(255,255,255,0.30), rgba(255,255,255,0) 55%)'

// Backdrop filter of the clear glass while it is up (also used by TabRow's highlight lens).
export const LENS_BACKDROP = 'saturate(1.9) brightness(1.12)'

// Press styles shared by every pressable surface. Plain .liquid-press uses :where() so a surface with its own
// transition list (the nav menu pills) always wins; Button opts into its full list through .liquid-press-btn.
// touch-action is pan-x pan-y pinch-zoom (same as manipulation) because iOS Safari does not fire pointercancel for "manipulation".
// Hover hint (real pointers only): a soft lift plus the lens at half strength without blur (cheap). It fades in slowly,
// out even more slowly, and pressing is quicker; pressed always wins over hover. The transition used is the one of the state being entered.
const STYLE_ID = 'liquid-press-style'
const LENS_BLUR_TRANSITION = '-webkit-backdrop-filter .28s ease, backdrop-filter .28s ease'
const STYLE = `
  .liquid-press {
    --liquid-scale: ${PRESS_SCALE.pill};
    --liquid-hover-scale: ${PRESS_HOVER_SCALE.pill};
    --liquid-hover-opacity: ${PRESS_HOVER_OPACITY};
    scale: 1;
    -webkit-tap-highlight-color: transparent;
    touch-action: pan-x pan-y pinch-zoom;
  }
  :where(.liquid-press) { transition: ${PRESS_SCALE_TRANSITION}; }
  .liquid-press-wide { --liquid-scale: ${PRESS_SCALE.wide}; --liquid-hover-scale: ${PRESS_HOVER_SCALE.wide}; }
  .liquid-press-card { --liquid-scale: ${PRESS_SCALE.card}; --liquid-hover-scale: ${PRESS_HOVER_SCALE.card}; }
  .liquid-press[data-pressed='true'] { scale: var(--liquid-scale); }
  button.liquid-press-btn {
    transition: ${PRESS_SCALE_TRANSITION}, transform .2s ease, opacity .2s ease, color .25s ease,
      background-color .25s ease, border-color .25s ease, box-shadow .25s ease;
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    user-select: none;
  }
  .liquid-press-lens {
    position: absolute; inset: 0; z-index: 2; border-radius: inherit; pointer-events: none; opacity: 0;
    transition: opacity ${PRESS_FADE_OUT_MS}ms cubic-bezier(.22,1,.36,1), ${LENS_BLUR_TRANSITION};
  }
  [data-pressed='true'] > .liquid-press-lens {
    opacity: 1;
    -webkit-backdrop-filter: ${LENS_BACKDROP};
    backdrop-filter: ${LENS_BACKDROP};
    transition: opacity .18s ease-out, ${LENS_BLUR_TRANSITION};
  }
  @media (hover: hover) and (pointer: fine) {
    .liquid-press:not([data-pressed='true']):not(:disabled):not([aria-disabled='true']):hover {
      scale: var(--liquid-hover-scale);
    }
    .liquid-press:not([data-pressed='true']):not(:disabled):not([aria-disabled='true']):hover > .liquid-press-lens {
      opacity: var(--liquid-hover-opacity);
      transition: opacity ${PRESS_FADE_IN_MS}ms ease-out, ${LENS_BLUR_TRANSITION};
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .liquid-press[data-pressed='true'], .liquid-press:hover { scale: 1; }
  }
`

// Adds the press styles to the page once, however many surfaces use them.
if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
  const tag = document.createElement('style')
  tag.id = STYLE_ID
  tag.textContent = STYLE
  document.head.appendChild(tag)
}

// Returns the class names that give an element the press scale of its size.
export function pressClassName(size: PressSize) {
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
  style?: CSSProperties
}

// Clear tinted glass over its parent: faint while the parent is hovered, full while it has data-pressed="true".
export function LiquidPressLens({ accent, secondary, filled = false, strength = 1, style }: LiquidPressLensProps) {
  return <span aria-hidden className="liquid-press-lens" style={{ ...lensStyle(accent, secondary, filled, strength), ...style }} />
}

interface UseLiquidPressOptions {
  disabled?: boolean
  // Touch presses wait this long before showing (0 shows at once).
  touchDelayMs?: number
}

const INTERACTIVE_SELECTOR = 'button, a[href], input, select, textarea, [role="button"], [role="switch"], [role="checkbox"], [role="radio"]'

// True unless the event started on a nested control inside the element, which handles its own press.
function startedOnSelf(e: { target: EventTarget | null; currentTarget: EventTarget | null }) {
  const nearest = (e.target as Element | null)?.closest?.(INTERACTIVE_SELECTOR) ?? null
  const self = e.currentTarget as Element
  return !nearest || nearest === self || !self.contains(nearest)
}

// Tracks the pressed state of one element and returns the handlers to attach to it.
// Set data-pressed on the element (or its lens parent) from `pressed`.
export function useLiquidPress({ disabled = false, touchDelayMs = 0 }: UseLiquidPressOptions = {}) {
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
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > PRESS_MOVE_CANCEL_PX) cancel()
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

import { useEffect, useRef, useState, type CSSProperties, type DOMAttributes, type KeyboardEvent, type PointerEvent } from 'react'
import { animate } from 'framer-motion'
import {
  PRESS_SCALE, PRESS_MIN_MS, PRESS_MOVE_CANCEL_PX, PRESS_TOUCH_HOLD_MS, PRESS_HOVER_PROGRESS, PRESS_FADE_IN_MS, PRESS_FADE_OUT_MS,
  PRESS_RUBBER_BAND_C, PRESS_STRETCH_GAIN, PRESS_STRETCH_MAX_PX, PRESS_STRETCH_SQUASH, PRESS_STRETCH_ANCHOR, PRESS_STRETCH_DRIFT_POWER,
  PRESS_OUTSIDE_MARGIN_PX, PRESS_STRETCH_START_PX, PRESS_STRETCH_SPRING,
} from '@/shared/theme/tokens'

// Surface size of a pressable element: small pill, wide row or button, or large card.
export type PressSize = 'pill' | 'wide' | 'card'

// Surface kinds that can stretch ('bar' is for buttons inside the study action bar, and for the thumbs of switches).
export type StretchKind = PressSize | 'bar'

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
// The drag stretch (useLiquidPress) writes an inline transform matrix on the surface every frame and sets data-stretching while it
// is active; the rule below then limits the transitions to the press progress, so no other transition (for example
// .study-btn's transform) can smooth or delay the stretch. The inline transform is removed once the surface is back at rest.
// Pressable surfaces never select text or start native image/link drags, and a drag locks text selection on the whole page (body.liquid-dragging).
// touch-action is pan-x pan-y pinch-zoom (same as manipulation) because iOS Safari does not fire pointercancel for "manipulation".
// The lens is hidden (not rendered) at rest, so many pressable cards cost nothing while idle.
// .liquid-press-nohover turns the hover hint off (accordions: only their header is pressable, so hovering the body should not react).
// Switches use .liquid-press-switch: the track itself never scales; the thumb lifts with the shared spring (useLiquidThumbMotion)
// and crossfades from solid (.liquid-press-solid-fade) to a deep lens as the progress rises.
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
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    user-select: none;
    touch-action: pan-x pan-y pinch-zoom;
  }
  .liquid-press :where(img, a) { -webkit-user-drag: none; }
  body.liquid-dragging, body.liquid-dragging * { -webkit-user-select: none !important; user-select: none !important; }
  :where(.liquid-press) { transition: ${PRESS_SCALE_TRANSITION}; }
  .liquid-press[data-stretching] {
    transition-property: --liquid-p !important;
    transition-duration: var(--liquid-dur) !important;
    transition-timing-function: var(--liquid-ease) !important;
    transition-delay: 0s !important;
  }
  .liquid-press-wide { --liquid-scale: ${PRESS_SCALE.wide}; --liquid-hover-p: ${PRESS_HOVER_PROGRESS.wide}; }
  .liquid-press-card { --liquid-scale: ${PRESS_SCALE.card}; --liquid-hover-p: ${PRESS_HOVER_PROGRESS.card}; }
  .liquid-press-bar { --liquid-scale: ${PRESS_SCALE.bar}; --liquid-hover-p: ${PRESS_HOVER_PROGRESS.bar}; }
  .liquid-press-switch { --liquid-scale: 1; --liquid-hover-p: ${PRESS_HOVER_PROGRESS.switch}; }
  .liquid-press-solid-fade { opacity: max(0, calc(1 - var(--liquid-p) * 1.25)); }
  @media (hover: none), (pointer: coarse) {
    .liquid-press { --liquid-dur: .45s; --liquid-ease: ${PRESS_EASE_SPRING}; }
  }
  @media (hover: hover) and (pointer: fine) {
    .liquid-press:not(.liquid-press-nohover):not([data-pressed='true']):not(:disabled):not([aria-disabled='true']):hover {
      --liquid-p: var(--liquid-hover-p);
      --liquid-dur: ${PRESS_FADE_IN_MS}ms;
      --liquid-ease: ${PRESS_EASE_SMOOTH};
    }
    .liquid-press:not(.liquid-press-nohover):not([data-pressed='true']):not(:disabled):not([aria-disabled='true']):hover > .liquid-press-lens,
    .liquid-press:not(.liquid-press-nohover):not([data-pressed='true']):not(:disabled):not([aria-disabled='true']):hover .liquid-press-lens-deep {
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
    .liquid-press { scale: 1; }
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

// A pointer drag on a pressed surface. `handler` receives the pointer events (and the pointer capture), `el` is the surface that
// carries the .liquid-press class and is stretched; they are the same element except for cards and accordions.
interface StretchDrag {
  handler: HTMLElement
  el: HTMLElement
  pointerId: number
  touch: boolean
  startX: number
  startY: number
  lastX: number
  lastY: number
  // Where the surface was when the press began, used to tell whether the pointer has left it.
  rect: DOMRect
  width: number
  height: number
  // Size class of the surface, which sets how much it may stretch.
  kind: StretchKind
  // A mouse drag is ready at once; a finger must first rest on the surface for PRESS_TOUCH_HOLD_MS (until then a swipe scrolls).
  armed: boolean
  dragging: boolean
  // True while the pointer is outside the surface: a release there does not click (the surface itself stays pressed).
  outside: boolean
  // Pull from the press point to the pointer along each axis (signed px); each axis stretches on its own, so the surface never skews.
  dx: number
  dy: number
}

// Settings of a surface kind: how strongly it answers a pull and the growth it slows toward.
function stretchSettings(kind: StretchKind) {
  return { gain: PRESS_STRETCH_GAIN[kind], maxPx: PRESS_STRETCH_MAX_PX[kind] }
}

// Reads the surface kind from the press class of an element.
function stretchKindOf(el: HTMLElement): StretchKind {
  if (el.classList.contains('liquid-press-bar')) return 'bar'
  if (el.classList.contains('liquid-press-card')) return 'card'
  if (el.classList.contains('liquid-press-wide')) return 'wide'
  return 'pill'
}

// Rubber band: the growth for a pull of `pull` px. It starts at PRESS_RUBBER_BAND_C of the pull, gets steadily harder, and
// approaches `limit` without ever hitting a hard stop.
function rubberBand(pull: number, limit: number) {
  return (1 - 1 / ((pull * PRESS_RUBBER_BAND_C) / limit + 1)) * limit
}

// How a surface of the given size stretches when pulled (pullX, pullY) px from where it was pressed; shared by buttons, switch thumbs and the tab row lens.
// Each axis stretches on its own (a horizontal pull widens it, a vertical pull heightens it), so the shape never skews. The returned scales
// are around the surface's centre, and the other axis thins a little (PRESS_STRETCH_SQUASH). The shifts move the surface toward the pointer
// gradually: the drift share grows with the stretch (PRESS_STRETCH_DRIFT_POWER), so it starts from a standstill and never jumps.
// `t` is 1 while dragging and runs through the return spring on release; it dips below 0 on the way, which gives the bounce.
export function stretchAmounts(pullX: number, pullY: number, width: number, height: number, kind: StretchKind, t = 1) {
  const { gain, maxPx } = stretchSettings(kind)
  // Small surfaces (switch thumbs) are limited by their own length, larger ones by the size setting.
  const limitX = Math.min(maxPx, width * gain)
  const limitY = Math.min(maxPx, height * gain)
  const growthX = rubberBand(Math.abs(pullX) * gain, limitX) * t
  const growthY = rubberBand(Math.abs(pullY) * gain, limitY) * t
  const ratioX = growthX / width
  const ratioY = growthY / height
  const driftX = PRESS_STRETCH_ANCHOR * Math.pow(Math.abs(growthX) / limitX, PRESS_STRETCH_DRIFT_POWER)
  const driftY = PRESS_STRETCH_ANCHOR * Math.pow(Math.abs(growthY) / limitY, PRESS_STRETCH_DRIFT_POWER)
  return {
    scaleX: 1 + ratioX - ratioY * PRESS_STRETCH_SQUASH,
    scaleY: 1 + ratioY - ratioX * PRESS_STRETCH_SQUASH,
    shiftX: Math.sign(pullX) * (growthX / 2) * driftX,
    shiftY: Math.sign(pullY) * (growthY / 2) * driftY,
  }
}

// Writes the stretch of a drag as one transform matrix on its surface.
function applyStretch(d: StretchDrag, t: number) {
  const a = stretchAmounts(d.dx, d.dy, d.width, d.height, d.kind, t)
  d.el.style.transform = `matrix(${a.scaleX.toFixed(4)},0,0,${a.scaleY.toFixed(4)},${a.shiftX.toFixed(2)},${a.shiftY.toFixed(2)})`
}

// Removes the stretch from an element so the class defaults apply again.
function clearStretch(el: HTMLElement) {
  el.style.removeProperty('transform')
  el.removeAttribute('data-stretching')
}

// Swallows the one click that follows a drag released outside the element, like a control that was dragged off.
function suppressNextClick(el: HTMLElement) {
  // Stops the click before it reaches the element's own handlers.
  const block = (ev: Event) => { ev.stopPropagation(); ev.preventDefault() }
  el.addEventListener('click', block, { capture: true, once: true })
  setTimeout(() => el.removeEventListener('click', block, true), 0)
}

// Finds the surface to stretch for an element that receives the pointer events: the element itself when it carries
// the press class, otherwise its direct child that does (clickable cards put the class on an inner layer).
function defaultStretchTarget(handler: HTMLElement) {
  if (handler.classList.contains('liquid-press')) return handler
  return handler.querySelector<HTMLElement>(':scope > .liquid-press') ?? handler
}

interface UseLiquidPressOptions {
  disabled?: boolean
  // Touch presses wait this long before showing (0 shows at once).
  touchDelayMs?: number
  // Drops a touch press once the finger moves before it is held (a scroll); switches turn this off because they are dragged sideways.
  cancelOnMove?: boolean
  // Stretches the surface while it is dragged and springs it back on release; switches turn this off because their thumb moves instead.
  stretch?: boolean
  // Picks the surface to stretch when it is not the element that receives the pointer events (accordions stretch their whole card).
  target?: (handler: HTMLElement) => HTMLElement | null
}

const INTERACTIVE_SELECTOR = 'button, a[href], input, select, textarea, [role="button"], [role="switch"], [role="checkbox"], [role="radio"]'

// True unless the event started on a nested control inside the element, which handles its own press.
function startedOnSelf(e: { target: EventTarget | null; currentTarget: EventTarget | null }) {
  const nearest = (e.target as Element | null)?.closest?.(INTERACTIVE_SELECTOR) ?? null
  const self = e.currentTarget as Element
  return !nearest || nearest === self || !self.contains(nearest)
}

// Tracks the pressed state and the drag stretch of one element and returns the handlers to attach to it.
// Set data-pressed on the element (the one with the liquid-press class) from `pressed`.
export function useLiquidPress({
  disabled = false, touchDelayMs = 0, cancelOnMove = true, stretch = true, target,
}: UseLiquidPressOptions = {}) {
  const [pressed, setPressed] = useState(false)
  const startedAt = useRef(0)
  const delayTimer = useRef<ReturnType<typeof setTimeout>>()
  const releaseTimer = useRef<ReturnType<typeof setTimeout>>()
  const armTimer = useRef<ReturnType<typeof setTimeout>>()
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const drag = useRef<StretchDrag | null>(null)
  const returnSpring = useRef<ReturnType<typeof animate>>()
  const lastEl = useRef<HTMLElement | null>(null)
  const removeScrollLock = useRef<(() => void) | null>(null)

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

  // Stops waiting for a finger to be held and lets the page scroll again.
  function detachTouch() {
    clearTimeout(armTimer.current)
    removeScrollLock.current?.()
    removeScrollLock.current = null
  }

  // Ends a drag: the surface springs back to rest along the same line (with a bounce), and a release outside the surface does not click.
  function endDrag(cancelled: boolean) {
    detachTouch()
    const d = drag.current
    drag.current = null
    if (!d || !d.dragging) return
    document.body.classList.remove('liquid-dragging')
    try { d.handler.releasePointerCapture(d.pointerId) } catch { /* already released */ }
    if (!cancelled && d.outside) suppressNextClick(d.handler)
    returnSpring.current?.stop()
    returnSpring.current = animate(1, 0, {
      type: 'spring', ...PRESS_STRETCH_SPRING,
      onUpdate: t => applyStretch(d, t),
      onComplete: () => clearStretch(d.el),
    })
  }

  // Drops a press at once, used when a touch turns into a scroll (a drag springs back as well).
  function cancel() {
    touchStart.current = null
    clearTimers()
    setPressed(false)
    endDrag(true)
  }

  // Follows the pointer: the stretch tracks the pull from the press point to the pointer once it has travelled far enough to count as a drag.
  // The surface stays pressed (glass and glow on) for the whole drag, even far outside it; only a release outside skips the click.
  function updateDrag(d: StretchDrag, e: PointerEvent<HTMLElement>) {
    d.lastX = e.clientX
    d.lastY = e.clientY
    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY
    if (!d.dragging) {
      if (Math.hypot(dx, dy) < PRESS_STRETCH_START_PX) return
      d.dragging = true
      // Nothing on the page may be selected while the surface is pulled, and other transitions must not smooth the stretch.
      document.body.classList.add('liquid-dragging')
      d.el.setAttribute('data-stretching', '')
      // Touch is already captured by the pressed element; a mouse needs it to keep following outside the surface.
      if (!d.touch) {
        try { d.handler.setPointerCapture(d.pointerId) } catch { /* pointer already gone */ }
      }
    }
    d.dx = dx
    d.dy = dy
    applyStretch(d, 1)

    const margin = PRESS_OUTSIDE_MARGIN_PX
    d.outside = e.clientX < d.rect.left - margin || e.clientX > d.rect.right + margin
      || e.clientY < d.rect.top - margin || e.clientY > d.rect.bottom + margin
  }

  // A surface disabled mid-press gets no pointerup, so the press is dropped here.
  useEffect(() => {
    if (disabled) cancel()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled])

  // Clears pending timers and any running stretch on unmount.
  useEffect(() => () => {
    clearTimeout(delayTimer.current)
    clearTimeout(releaseTimer.current)
    detachTouch()
    returnSpring.current?.stop()
    document.body.classList.remove('liquid-dragging')
    if (lastEl.current) clearStretch(lastEl.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handlers = {
    // Starts a press from the primary button or a touch, unless a nested control owns the event; also arms the drag stretch.
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (e.button !== 0 || !startedOnSelf(e)) return
      const touch = e.pointerType === 'touch'
      touchStart.current = touch ? { x: e.clientX, y: e.clientY } : null
      begin(touch ? touchDelayMs : 0)

      returnSpring.current?.stop()
      detachTouch()
      drag.current = null
      const handler = e.currentTarget
      const el = (target ? target(handler) : defaultStretchTarget(handler)) ?? handler
      lastEl.current = el
      clearStretch(el)
      const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      if (!stretch || reduced || !e.isPrimary || disabled) return
      const d: StretchDrag = {
        handler, el, pointerId: e.pointerId, touch,
        startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY,
        rect: el.getBoundingClientRect(),
        width: el.offsetWidth || 1, height: el.offsetHeight || 1, kind: stretchKindOf(el),
        armed: !touch, dragging: false, outside: false, dx: 0, dy: 0,
      }
      drag.current = d
      if (touch) {
        // After a short rest the finger "grabs" the surface: from then on the page must not scroll under it.
        armTimer.current = setTimeout(() => { if (drag.current === d) d.armed = true }, PRESS_TOUCH_HOLD_MS)
        // Blocks page scrolling once the finger has grabbed the surface.
        const lock = (ev: TouchEvent) => { if (drag.current?.armed && ev.cancelable) ev.preventDefault() }
        handler.addEventListener('touchmove', lock, { passive: false })
        removeScrollLock.current = () => handler.removeEventListener('touchmove', lock)
      }
    },
    // Stretches the surface with the pointer; a touch that moves before it is held is a scroll, so the press is dropped.
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const d = drag.current
      const armed = !!d && d.armed
      if (d && armed && e.pointerId === d.pointerId) updateDrag(d, e)
      const start = touchStart.current
      if (!cancelOnMove || !start || armed) return
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > PRESS_MOVE_CANCEL_PX) cancel()
    },
    // Ends the press and springs the stretch back to rest.
    onPointerUp() {
      release()
      endDrag(false)
    },
    // Drops the press when the browser cancels the pointer.
    onPointerCancel() { cancel() },
    // Ends the visual press when the pointer leaves the element, except during a drag, which stays pressed until release.
    onPointerLeave() {
      if (!drag.current?.dragging) release()
    },
    // Starts a press from Enter or Space on the focused element itself.
    onKeyDown(e: KeyboardEvent<HTMLElement>) {
      if (!e.repeat && (e.key === ' ' || e.key === 'Enter') && e.target === e.currentTarget) begin(0)
    },
    // Ends the press when the key is released.
    onKeyUp() { release() },
    // Ends the press when focus leaves the element.
    onBlur() { release() },
  }

  return { pressed: pressed && !disabled, handlers }
}

// Joins the press handlers of a native button with the caller's own handlers, so neither replaces the other.
export function withPressHandlers<T extends HTMLElement>(
  press: ReturnType<typeof useLiquidPress>['handlers'], own: DOMAttributes<T>,
): DOMAttributes<T> {
  return {
    onPointerDown: e => { press.onPointerDown(e); own.onPointerDown?.(e) },
    onPointerMove: e => { press.onPointerMove(e); own.onPointerMove?.(e) },
    onPointerUp: e => { press.onPointerUp(); own.onPointerUp?.(e) },
    onPointerCancel: e => { press.onPointerCancel(); own.onPointerCancel?.(e) },
    onPointerLeave: e => { press.onPointerLeave(); own.onPointerLeave?.(e) },
    onKeyDown: e => { press.onKeyDown(e); own.onKeyDown?.(e) },
    onKeyUp: e => { press.onKeyUp(); own.onKeyUp?.(e) },
    onBlur: e => { press.onBlur(); own.onBlur?.(e) },
  }
}

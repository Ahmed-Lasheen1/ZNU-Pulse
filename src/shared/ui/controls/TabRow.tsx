import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { animate, motion, useMotionValue, useTransform, type Transition } from 'framer-motion'
import { getPulseTheme, pulseFonts } from '@/shared/theme/premiumTheme'
import { adaptColor } from '@/shared/theme/adaptColor'
import { ModuleIcon } from '@/shared/icons/medicalIcons'
import { usePrefersReducedMotion } from '@/shared/hooks/usePrefersReducedMotion'
import PulseGlassRow from '@/shared/ui/glass/PulseGlassRow'

export interface TabRowItem {
  value: string
  label: string
  // Emoji or "icon:<key>" string, resolved via ModuleIcon.
  icon?: string | null
  // Real icon component — takes precedence over `icon` when both are set.
  Icon?: (props: { color: string; size?: number }) => JSX.Element
  // Per-item color; falls back to `accentColor` when unset.
  color?: string
  completed?: boolean
}

interface TabRowProps {
  items: TabRowItem[]
  active: string | null
  // Receives null only when `allowDeselect` is on and the active tab is clicked again.
  onSelect: (value: string | null) => void
  dark: boolean
  accentColor?: string
  // Layout of the row (alignment, margins). A row that is too long stays on one line and scrolls sideways.
  style?: CSSProperties
  // 'lg' is the taller variant used for the exam-stage tabs.
  size?: 'md' | 'lg'
  // Lets a click on the active tab clear the selection.
  allowDeselect?: boolean
  ariaLabel?: string
}

interface HighlightBox {
  left: number
  right: number
  top: number
  height: number
  color: string
  direction: 1 | -1
  jump: boolean
}

// State of a press that may turn into a swipe.
interface PressState {
  pointerId: number
  startX: number
  swiping: boolean
}

// Exponential ease-out: almost all of the movement happens at the very start, then a long gentle tail.
const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1]

// Seconds the leading edge takes, and the longer time the trailing edge takes to catch up (this stretches the highlight).
const LEADING_SECONDS = 0.5
const TRAILING_SECONDS = 0.9

// Largest height loss of the highlight while stretched (0.14 = 14%) and how fast it is reached.
const MAX_SQUASH = 0.14
const SQUASH_RATE = 0.2

// Pixels a pointer must travel before a press counts as a swipe instead of a tap.
const SWIPE_THRESHOLD = 5

// Size of the highlight while it is being swiped, and the springs that lift it and make it follow the pointer.
const LIFT_SCALE = 1.08
const LIFT_SPRING = { type: 'spring', stiffness: 420, damping: 24 } as const
const FOLLOW_SPRING = { type: 'spring', stiffness: 900, damping: 55, mass: 0.6 } as const

// Picks dark or light text so the label stays readable on the highlight colour.
function readableOn(hex: string) {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  if (!match) return '#0f172a'
  const n = parseInt(match[1], 16)
  const luminance = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  return luminance > 0.55 ? '#0f172a' : '#ffffff'
}

// Converts a hex colour to an rgba string with the given alpha.
function toRgba(hex: string, alpha: number) {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  if (!match) return `rgba(100,116,139,${alpha})`
  const n = parseInt(match[1], 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`
}

// Soft coloured shadow that makes the highlight look lifted; stronger while it is being swiped.
// Both variants keep the same shadow structure so Framer Motion can interpolate between them.
function glow(color: string, lifted = false) {
  return lifted
    ? `0 12px 30px ${toRgba(color, 0.55)}, inset 0 1px 0 rgba(255,255,255,0.55)`
    : `0 8px 24px ${toRgba(color, 0.4)}, inset 0 1px 0 rgba(255,255,255,0.45)`
}

// Ease-out transitions for the two highlight edges; the edge toward the new tab finishes first.
// The return type is inferred (a plain duration/ease object) because animate() on a MotionValue
// accepts a value transition, not the full `Transition` union.
function edgeTransitions(direction: 1 | -1) {
  const leading = { duration: LEADING_SECONDS, ease: EASE_OUT_EXPO }
  const trailing = { duration: TRAILING_SECONDS, ease: EASE_OUT_EXPO }
  return direction > 0
    ? { right: leading, left: trailing }
    : { left: leading, right: trailing }
}

// Shared row of glass tabs with one highlight that launches fast, stretches, and settles on the selected tab.
// Tabs respond to taps, clicks and keyboard, and the highlight can also be swiped (mouse, touch or pen) to pick a tab.
// Used for module switching, exam-stage filters and subject filters across the app.
// The row always stays on a single line: when the tabs do not fit, it scrolls sideways and keeps the selected tab centered.
export default function TabRow({
  items, active, onSelect, dark, accentColor, style, size = 'md', allowDeselect = false, ariaLabel,
}: TabRowProps) {
  const pt = getPulseTheme(dark)
  const reduced = usePrefersReducedMotion()
  const trackRef = useRef<HTMLDivElement>(null)
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({})
  const wasVisible = useRef(false)
  const hasScrolled = useRef(false)
  const prevIndexRef = useRef(-1)
  const lastDirectionRef = useRef<1 | -1>(1)
  // Width of the selected tab; the stretch is measured against it.
  const targetWidthRef = useRef(0)
  // Leftmost and rightmost tab edges; the highlight never extends past them.
  const boundsRef = useRef({ min: 0, max: 0 })
  // Press in progress (may become a swipe), the tab currently under a swipe, and whether the next click must be ignored.
  const pressRef = useRef<PressState | null>(null)
  const swipeValueRef = useRef<string | null>(null)
  const suppressClickRef = useRef(false)
  const [box, setBox] = useState<HighlightBox | null>(null)
  // True while the highlight is being swiped, the tab under it, and whether the row needs sideways scrolling.
  const [swiping, setSwiping] = useState(false)
  const [swipeValue, setSwipeValue] = useState<string | null>(null)
  const [overflowing, setOverflowing] = useState(false)

  // Edge positions live in motion values, so the animation runs outside React's render cycle.
  const leftMV = useMotionValue(0)
  const rightMV = useMotionValue(0)
  const topMV = useMotionValue(0)
  // Uniform size of the highlight: 1 normally, LIFT_SCALE while swiping.
  const liftMV = useMotionValue(1)
  // The highlight is placed with x (left edge) and width (right edge minus left edge), inside the tab bounds.
  const xMV = useTransform(leftMV, l => Math.max(boundsRef.current.min, l))
  const widthMV = useTransform([leftMV, rightMV], (latest: number[]) => {
    const left = Math.max(boundsRef.current.min, latest[0])
    const right = Math.min(boundsRef.current.max || latest[1], latest[1])
    return Math.max(0, right - left)
  })
  // The highlight gets slightly shorter the more it is stretched, like a squeezed drop of liquid.
  const scaleYMV = useTransform(widthMV, w => {
    const base = targetWidthRef.current || w || 1
    const stretch = Math.max(0, w / base - 1)
    return 1 - Math.min(MAX_SQUASH, stretch * SQUASH_RATE)
  })
  const leftControls = useRef<ReturnType<typeof animate> | null>(null)
  const rightControls = useRef<ReturnType<typeof animate> | null>(null)
  const topControls = useRef<ReturnType<typeof animate> | null>(null)
  const liftControls = useRef<ReturnType<typeof animate> | null>(null)

  const large = size === 'lg'
  const iconSize = large ? 18 : 14
  // Changes only when tabs are added, removed or renamed, so inline `items` arrays do not re-run the effects below.
  const itemsKey = items.map(item => `${item.value}:${item.label}`).join('|')
  const shown = !!active && items.some(item => item.value === active)

  // Measures the selected tab and updates the highlight target, remembering which way it moved.
  function measure(jump: boolean) {
    const track = trackRef.current
    if (track) setOverflowing(track.scrollWidth > track.clientWidth + 1)

    const button = active ? buttons.current[active] : null
    const item = items.find(i => i.value === active)
    if (!button || !item) return
    const color = item.color || accentColor || pt.cobalt

    const index = items.findIndex(i => i.value === active)
    const prevIndex = prevIndexRef.current
    if (index !== prevIndex && prevIndex !== -1) {
      lastDirectionRef.current = index > prevIndex ? 1 : -1
    }
    prevIndexRef.current = index

    let min = Infinity
    let max = 0
    items.forEach(i => {
      const el = buttons.current[i.value]
      if (!el) return
      min = Math.min(min, el.offsetLeft)
      max = Math.max(max, el.offsetLeft + el.offsetWidth)
    })
    boundsRef.current = { min: Number.isFinite(min) ? min : 0, max }

    const left = button.offsetLeft
    const right = left + button.offsetWidth
    const top = button.offsetTop
    const height = button.offsetHeight
    targetWidthRef.current = button.offsetWidth
    const direction = lastDirectionRef.current

    setBox(prev =>
      prev && prev.left === left && prev.right === right && prev.top === top && prev.height === height
        && prev.color === color && prev.direction === direction
        ? prev
        : { left, right, top, height, color, direction, jump }
    )
  }

  // Keeps the highlight in place when the selection, the tabs or their sizes change (fonts loading, resizing).
  useLayoutEffect(() => {
    if (!shown) {
      wasVisible.current = false
      prevIndexRef.current = -1
      return
    }
    measure(!wasVisible.current)
    wasVisible.current = true
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => measure(true))
    if (trackRef.current) observer.observe(trackRef.current)
    items.forEach(item => { const el = buttons.current[item.value]; if (el) observer.observe(el) })
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, itemsKey, size, shown])

  // Moves the highlight toward the new target; stopping a running animation keeps its current position.
  // A swipe in progress owns the highlight, so layout changes are applied when it ends.
  useLayoutEffect(() => {
    if (!box) return
    if (pressRef.current?.swiping) return
    leftControls.current?.stop()
    rightControls.current?.stop()
    topControls.current?.stop()
    if (box.jump || reduced) {
      leftMV.set(box.left)
      rightMV.set(box.right)
      topMV.set(box.top)
      return
    }
    const leading: Transition = { duration: LEADING_SECONDS, ease: EASE_OUT_EXPO }
    const edges = edgeTransitions(box.direction)
    leftControls.current = animate(leftMV, box.left, edges.left)
    rightControls.current = animate(rightMV, box.right, edges.right)
    topControls.current = animate(topMV, box.top, leading)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box, reduced])

  // Scrolls only the row itself (never the page) so the selected tab stays centered when the row overflows.
  useEffect(() => {
    const track = trackRef.current
    const button = active ? buttons.current[active] : null
    if (!track || !button || track.scrollWidth <= track.clientWidth) return
    const smooth = hasScrolled.current && !reduced
    hasScrolled.current = true
    track.scrollTo({ left: button.offsetLeft - (track.clientWidth - button.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' })
  }, [active, reduced])

  // Stops every running highlight animation, keeping the current position.
  function stopHighlightAnimations() {
    leftControls.current?.stop()
    rightControls.current?.stop()
    topControls.current?.stop()
  }

  // Scales the highlight up (swipe start) or back to normal size (swipe end).
  function liftHighlight(lifted: boolean) {
    liftControls.current?.stop()
    if (reduced) {
      liftMV.set(1)
      return
    }
    liftControls.current = animate(liftMV, lifted ? LIFT_SCALE : 1, LIFT_SPRING)
  }

  // Moves the highlight edges toward the pointer with a quick spring (instantly under reduced motion).
  function followPointer(left: number, right: number) {
    stopHighlightAnimations()
    if (reduced) {
      leftMV.set(left)
      rightMV.set(right)
      return
    }
    leftControls.current = animate(leftMV, left, FOLLOW_SPRING)
    rightControls.current = animate(rightMV, right, FOLLOW_SPRING)
  }

  // Springs the highlight back onto the selected tab after a swipe that did not change the selection.
  function settleOnActive() {
    const button = active ? buttons.current[active] : null
    if (!button) return
    const left = button.offsetLeft
    const right = left + button.offsetWidth
    stopHighlightAnimations()
    if (reduced) {
      leftMV.set(left)
      rightMV.set(right)
      return
    }
    const direction = (leftMV.get() + rightMV.get()) / 2 > (left + right) / 2 ? -1 : 1
    const edges = edgeTransitions(direction)
    leftControls.current = animate(leftMV, left, edges.left)
    rightControls.current = animate(rightMV, right, edges.right)
  }

  // Converts a pointer's screen position into the track's own coordinates (including its sideways scroll).
  function trackX(clientX: number) {
    const track = trackRef.current as HTMLDivElement
    return clientX - track.getBoundingClientRect().left - track.clientLeft + track.scrollLeft
  }

  // Finds the tab whose center is closest to a horizontal position in track coordinates.
  function nearestTab(x: number) {
    let best: string | null = null
    let bestDistance = Infinity
    items.forEach(item => {
      const el = buttons.current[item.value]
      if (!el) return
      const distance = Math.abs(el.offsetLeft + el.offsetWidth / 2 - x)
      if (distance < bestDistance) {
        bestDistance = distance
        best = item.value
      }
    })
    return best
  }

  // Starts tracking a press on a tab so it can turn into a swipe.
  function handlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (!shown || pressRef.current) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (!(e.target as HTMLElement).closest('.tab-row-btn')) return
    pressRef.current = { pointerId: e.pointerId, startX: e.clientX, swiping: false }
  }

  // Turns a long enough horizontal movement into a swipe and moves the highlight under the pointer.
  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const press = pressRef.current
    const track = trackRef.current
    if (!press || !track || press.pointerId !== e.pointerId) return

    if (!press.swiping) {
      if (Math.abs(e.clientX - press.startX) < SWIPE_THRESHOLD) return
      press.swiping = true
      suppressClickRef.current = true
      try { track.setPointerCapture(e.pointerId) } catch { /* the pointer is already gone */ }
      stopHighlightAnimations()
      setSwiping(true)
      liftHighlight(true)
    }

    const x = trackX(e.clientX)
    const width = targetWidthRef.current
    const { min, max } = boundsRef.current
    const center = Math.min(max - width / 2, Math.max(min + width / 2, x))
    followPointer(center - width / 2, center + width / 2)

    const value = nearestTab(x)
    if (value !== swipeValueRef.current) {
      swipeValueRef.current = value
      setSwipeValue(value)
    }
  }

  // Ends a press: a swipe selects the tab under the highlight (or returns to the current one when cancelled).
  function finishPress(e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) {
    const press = pressRef.current
    if (!press || press.pointerId !== e.pointerId) return
    pressRef.current = null
    if (!press.swiping) return

    try { trackRef.current?.releasePointerCapture(e.pointerId) } catch { /* capture already released */ }
    const target = cancelled ? active : swipeValueRef.current ?? active
    swipeValueRef.current = null
    setSwiping(false)
    setSwipeValue(null)
    liftHighlight(false)
    // The click that follows a swipe must not select anything a second time.
    setTimeout(() => { suppressClickRef.current = false }, 0)

    if (target && target !== active) onSelect(target)
    else settleOnActive()
  }

  // Selects a tab from a click or tap, ignoring the click that ends a swipe.
  function handleTabClick(item: TabRowItem, isActive: boolean) {
    if (suppressClickRef.current) return
    onSelect(allowDeselect && isActive ? null : item.value)
  }

  const instant: Transition = { duration: 0 }
  const colorFade: Transition = box?.jump ? instant : { duration: 0.5, ease: 'easeInOut' }

  // While swiping, the tab under the highlight (not the selected one) is shown as active and lends its colour.
  const shownValue = swipeValue ?? active
  const swipeItem = swipeValue ? items.find(item => item.value === swipeValue) : null
  const highlightColor = swipeItem ? (swipeItem.color || accentColor || pt.cobalt) : box?.color

  // minWidth/maxWidth let the row shrink to its parent (also inside a flex parent) so a long row scrolls instead of widening the page.
  const outerBase: CSSProperties = { display: 'flex', marginBottom: 16, minWidth: 0, maxWidth: '100%', ...style }
  if (items.length === 0) return <div style={outerBase} />

  const trackClass = ['tab-row-track', large ? 'tab-row-lg' : '', overflowing ? '' : 'tab-row-fit', swiping ? 'tab-row-swiping' : '']
    .filter(Boolean)
    .join(' ')

  return (
    <div style={outerBase}>
      <style>{`
        .tab-row-track {
          position: relative; display: flex; gap: 4px; padding: 5px; overflow-x: auto;
          scrollbar-width: none; -webkit-overflow-scrolling: touch;
          scroll-snap-type: x proximity;
          user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
        }
        .tab-row-track::-webkit-scrollbar { display: none; }
        .tab-row-lg { gap: 6px; padding: 8px; }
        /* A row that fits hands horizontal gestures to the swipe; one that scrolls does so only on the selected tab. */
        .tab-row-fit { touch-action: pan-y; }
        .tab-row-btn[aria-pressed="true"] { touch-action: pan-y; }
        /* Scroll snapping would fight the highlight while it is being swiped. */
        .tab-row-swiping { scroll-snap-type: none; }
        .tab-row-swiping, .tab-row-swiping * { cursor: grabbing !important; }
        .tab-row-highlight {
          position: absolute; top: 0; left: 0; z-index: 0;
          border-radius: 999px; pointer-events: none;
          background-image: linear-gradient(135deg, rgba(255,255,255,0.22), rgba(255,255,255,0) 60%);
          will-change: transform, width;
        }
        .tab-row-btn {
          position: relative; z-index: 1; flex: 0 0 auto; height: 36px; padding: 0 16px;
          border: none; border-radius: 999px; background: transparent;
          cursor: pointer; white-space: nowrap; scroll-snap-align: center;
          font-weight: 700; font-size: 13px;
          transition: color 0.35s ease, background 0.2s ease;
          -webkit-tap-highlight-color: transparent;
        }
        .tab-row-lg .tab-row-btn { height: 50px; padding: 0 22px; font-weight: 800; font-size: 14.5px; letter-spacing: 0.2px; }
        .tab-row-label { display: inline-flex; align-items: center; gap: 6px; }
        .tab-row-lg .tab-row-label { gap: 9px; }
        .tab-row-icon { display: inline-flex; }
        .tab-row-btn:not([aria-pressed="true"]):hover { background: var(--tab-row-hover); }
        @media (max-width: 480px) {
          .tab-row-lg { padding: 6px; }
          .tab-row-lg .tab-row-btn { height: 44px; padding: 0 16px; font-size: 13px; }
        }
      `}</style>

      <PulseGlassRow
        dark={dark}
        radius={999}
        style={{ maxWidth: '100%', minWidth: 0, ['--tab-row-hover' as string]: dark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.55)' }}
      >
        <div
          ref={trackRef}
          className={trackClass}
          role="group"
          aria-label={ariaLabel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={e => finishPress(e, false)}
          onPointerCancel={e => finishPress(e, true)}
          onLostPointerCapture={e => finishPress(e, true)}
        >
          {box && highlightColor && (
            <motion.span
              className="tab-row-highlight"
              aria-hidden
              initial={{ opacity: 0, backgroundColor: box.color, boxShadow: glow(box.color) }}
              animate={{
                opacity: shown ? 1 : 0,
                backgroundColor: highlightColor,
                boxShadow: glow(highlightColor, swiping),
              }}
              style={{ x: xMV, y: topMV, width: widthMV, scale: liftMV, scaleY: scaleYMV, height: box.height }}
              transition={reduced || box.jump
                ? instant
                : { backgroundColor: colorFade, boxShadow: colorFade, opacity: { duration: 0.25 } }}
            />
          )}
          {items.map(item => {
            const isActive = item.value === active
            const isShownActive = item.value === shownValue
            const color = item.color || accentColor || pt.cobalt
            const onColor = readableOn(color)
            // On the highlight the icon uses the contrasting text color; otherwise the item color, adjusted to stay readable on the glass.
            const iconColor = isShownActive ? onColor : adaptColor(color, dark)
            const iconMotion = {
              animate: reduced ? undefined : { scale: isShownActive ? 1.15 : 1 },
              transition: { type: 'spring', stiffness: 380, damping: 11 } as Transition,
            }
            return (
              <motion.button
                key={item.value}
                ref={el => { buttons.current[item.value] = el }}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleTabClick(item, isActive)}
                className="tab-row-btn glass-focus-ring"
                whileTap={reduced || swiping ? undefined : { scale: 0.92 }}
                transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                style={{ color: isShownActive ? onColor : pt.textPrimary, fontFamily: pulseFonts.body }}
              >
                <span className="tab-row-label">
                  {item.Icon ? (
                    <motion.span className="tab-row-icon" {...iconMotion}>
                      <item.Icon color={iconColor} size={iconSize} />
                    </motion.span>
                  ) : item.icon ? (
                    <motion.span className="tab-row-icon" {...iconMotion}>
                      <ModuleIcon value={item.icon} size={iconSize} color={iconColor} />
                    </motion.span>
                  ) : null}
                  {item.label}
                  {item.completed && <span aria-hidden style={{ fontSize: 10, opacity: 0.7 }}>✓</span>}
                </span>
              </motion.button>
            )
          })}
        </div>
      </PulseGlassRow>
    </div>
  )
}

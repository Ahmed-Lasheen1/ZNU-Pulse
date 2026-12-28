import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type Transition } from 'framer-motion'
import { getPulseTheme, pulseFonts } from '@/shared/theme/premiumTheme'
import { adaptColor } from '@/shared/theme/adaptColor'
import { ModuleIcon } from '@/shared/icons/medicalIcons'
import { usePrefersReducedMotion } from '@/shared/hooks/usePrefersReducedMotion'
import PulseGlassRow from '@/shared/ui/glass/PulseGlassRow'
import { liquidGlassShadow, liquidGlassLift, liquidGlassTint, liquidGlassBackdrop } from '@/shared/theme/liquidGlass'
import { LENS_SHEEN, LENS_BACKDROP } from '@/shared/ui/glass/liquidPress'
import { useLiquidThumbMotion, THUMB_TRAVEL_MS, HOLD_LIFT_MS } from '@/shared/ui/glass/useLiquidThumbMotion'
import { useLiquidStretch } from '@/shared/ui/glass/useLiquidStretch'

export interface TabRowItem {
  value: string
  label: string
  // Emoji or "icon:<key>" string, resolved via ModuleIcon.
  icon?: string | null
  // Icon component; takes precedence over `icon`.
  Icon?: (props: { color: string; size?: number }) => JSX.Element
  // Falls back to `accentColor`.
  color?: string
  completed?: boolean
}

interface TabRowProps {
  items: TabRowItem[]
  active: string | null
  // Receives null only when `allowDeselect` is on.
  onSelect: (value: string | null) => void
  dark: boolean
  accentColor?: string
  style?: CSSProperties
  // 'lg' is used for the exam-stage tabs.
  size?: 'md' | 'lg'
  allowDeselect?: boolean
  ariaLabel?: string
  // Shows icons only, naming just the selected tab (the desktop top bar). Every item needs an icon.
  compact?: boolean
  // Replaces the standard backdrop blur of the glass behind the tabs.
  blur?: string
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

// A press that may turn into a swipe. The origin fields are set when the swipe starts and let the stretch be measured from the press point.
interface PressState {
  pointerId: number
  startX: number
  startY: number
  swiping: boolean
  // Track position of the press point, the track's scroll offset and the bar's scale when the swipe began.
  originX: number
  originScroll: number
  scale: number
}

// Fast start, long gentle tail.
const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1]

// The slower trailing edge stretches the highlight.
const LEADING_SECONDS = 0.42
const TRAILING_SECONDS = 0.65

// Compact rows: names and highlight share this duration and ease-in-out curve, so they move as one piece.
const NAME_SECONDS = 0.4
const NAME_EASE: [number, number, number, number] = [0.45, 0, 0.2, 1]

// Maximum squeeze of a stretched highlight, and how fast it is reached.
const MAX_SQUASH = 0.14
const SQUASH_RATE = 0.2

// Pixels before a press counts as a swipe.
const SWIPE_THRESHOLD = 5

// Bar movement under the lens: growth, how far it leans toward the finger, and how far neighbour labels move aside.
const BAR_SCALE = 1.035
const BAR_LEAN = 6
const LABEL_NUDGE = 3
const BAR_SPRING = { type: 'spring', stiffness: 300, damping: 16 } as const

// Name shown under the tab a mouse or pen is pointing at; x is its centre within the row.
interface Hint {
  value: string
  x: number
}

// Position, width and colour of one tab, used to blend the highlight between tabs.
interface Stop {
  x: number
  w: number
  rgb: number[]
}

// Blends the two tabs around a position.
function blendAt(stops: Stop[], x: number): Stop {
  if (stops.length === 0) return { x, w: 0, rgb: toRgb('') }
  const next = stops.findIndex(stop => stop.x >= x)
  if (next === 0) return stops[0]
  if (next === -1) return stops[stops.length - 1]
  const a = stops[next - 1]
  const b = stops[next]
  const t = (x - a.x) / (b.x - a.x || 1)
  const mix = (from: number, to: number) => from + (to - from) * t
  return { x, w: mix(a.w, b.w), rgb: a.rgb.map((channel, i) => Math.round(mix(channel, b.rgb[i]))) }
}

// While dragging a long row: width of the edge zone and scroll pixels per frame.
const EDGE_ZONE = 36
const EDGE_SPEED = 6

// Converts a hex colour to RGB channels.
function toRgb(hex: string) {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  const n = match ? parseInt(match[1], 16) : 0x64748b
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

// Formats RGB channels with an alpha.
function rgba(rgb: number[], alpha: number) {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`
}

// Picks dark or light text for the highlight colour.
function readableOn(hex: string) {
  const [r, g, b] = toRgb(hex)
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55 ? '#0f172a' : '#ffffff'
}

// Edge transitions; the edge facing the new tab arrives first.
function edgeTransitions(direction: 1 | -1) {
  const leading = { duration: LEADING_SECONDS, ease: EASE_OUT_EXPO }
  const trailing = { duration: TRAILING_SECONDS, ease: EASE_OUT_EXPO }
  return direction > 0
    ? { right: leading, left: trailing }
    : { left: leading, right: trailing }
}

// Row of glass tabs whose highlight lifts into a liquid lens when tapped, held or swiped.
// The lift and jelly motion and the glass look are shared with the switches (useLiquidThumbMotion, liquidPress): a quick tap lifts
// the lens part of the way, while a swipe, or holding the selected tab down for HOLD_LIFT_MS, lifts it fully.
// The lens also stretches like a pressed button when a swipe is pulled past the outer tabs or up or down (useLiquidStretch).
export default function TabRow({
  items, active, onSelect, dark, accentColor, style, size = 'md', allowDeselect = false, ariaLabel, compact = false, blur,
}: TabRowProps) {
  const pt = getPulseTheme(dark)
  const reduced = usePrefersReducedMotion()
  const trackRef = useRef<HTMLDivElement>(null)
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({})
  const wasVisible = useRef(false)
  const hasScrolled = useRef(false)
  const prevIndexRef = useRef(-1)
  const lastDirectionRef = useRef<1 | -1>(1)
  const targetWidthRef = useRef(0)
  const boundsRef = useRef({ min: 0, max: 0 })
  const pressRef = useRef<PressState | null>(null)
  const swipeValueRef = useRef<string | null>(null)
  const suppressClickRef = useRef(false)
  const pointerXRef = useRef(0)
  const pointerYRef = useRef(0)
  const frameRef = useRef(0)
  // Last highlight target sent to state.
  const boxRef = useRef<HighlightBox | null>(null)
  const [box, setBox] = useState<HighlightBox | null>(null)
  const [swiping, setSwiping] = useState(false)
  // Glass while the selected tab is held, or while the highlight travels after a tap.
  const [held, setHeld] = useState(false)
  const [moving, setMoving] = useState(false)
  const travelTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  // Lifts the lens fully once the selected tab has been held down for HOLD_LIFT_MS.
  const holdTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const glassRef = useRef(false)
  const glass = !reduced && (swiping || held || moving)
  const movingRef = useRef<HTMLDivElement>(null)
  const stopsRef = useRef<Stop[]>([])
  const stopsKeyRef = useRef('')
  glassRef.current = glass
  const [swipeValue, setSwipeValue] = useState<string | null>(null)
  const [hint, setHint] = useState<Hint | null>(null)
  // Set once a compact swipe has moved the lens, so it can be returned afterwards.
  const compactSwipedRef = useRef(false)
  const [overflowing, setOverflowing] = useState(false)

  // Motion values animate outside React's render cycle.
  const leftMV = useMotionValue(0)
  const rightMV = useMotionValue(0)
  const topMV = useMotionValue(0)
  // Track position inside the bar, its scroll offset, the bar's lean and a colour refresh counter.
  const originXMV = useMotionValue(0)
  const originYMV = useMotionValue(0)
  const scrollMV = useMotionValue(0)
  const leanMV = useMotionValue(0)
  const barScaleMV = useMotionValue(1)
  const stopsMV = useMotionValue(0)
  // Stretch of the lens while a swipe is pulled past the outer tabs or up or down.
  const stretch = useLiquidStretch('wide')
  const centerMV = useTransform([leftMV, rightMV], (latest: number[]) => (latest[0] + latest[1]) / 2)
  // Lift and jelly stretch shared with the switches: the highlight's speed drives the stretch while it is glass.
  const { liftMV, jellyMV, liftTo: liftHighlight } = useLiquidThumbMotion({
    position: centerMV, isActive: () => glassRef.current, reduced,
  })

  // Visible edges: the lift and stretch add pixels, up to 12px past the outer tabs.
  const xMV = useTransform([leftMV, liftMV, jellyMV], ([left, lift, jelly]: number[]) => {
    const extra = (lift - 1) * 28 + jelly / 2
    return Math.max(boundsRef.current.min - 12, Math.max(boundsRef.current.min, left) - extra)
  })
  const widthMV = useTransform([leftMV, rightMV, liftMV, jellyMV], ([l, r, lift, jelly]: number[]) => {
    const { min, max } = boundsRef.current
    const extra = (lift - 1) * 28 + jelly / 2
    const left = Math.max(min - 12, Math.max(min, l) - extra)
    const right = Math.min((max || r) + 12, Math.min(max || r, r) + extra)
    return Math.max(0, right - left)
  })
  // Taller when lifted, flatter when stretched.
  const scaleYMV = useTransform([widthMV, liftMV, jellyMV], ([w, lift, jelly]: number[]) => {
    const base = targetWidthRef.current || w || 1
    const stretchRatio = Math.max(0, w / base - 1)
    return lift * (1 - Math.min(MAX_SQUASH, stretchRatio * SQUASH_RATE)) - jelly * 0.004
  })
  // The solid pill stays inside the tab bounds; growing it would make the track scrollable.
  const solidXMV = useTransform(leftMV, l => Math.max(boundsRef.current.min, l))
  const solidWidthMV = useTransform([leftMV, rightMV], ([l, r]: number[]) =>
    Math.max(0, Math.min(boundsRef.current.max || r, r) - Math.max(boundsRef.current.min, l)))
  const solidScaleYMV = useTransform(solidWidthMV, w => {
    const stretchRatio = Math.max(0, w / (targetWidthRef.current || w || 1) - 1)
    return 1 - Math.min(MAX_SQUASH, stretchRatio * SQUASH_RATE)
  })
  // The lens sits outside the scrolling track (so it is never clipped) and follows it.
  const lensXMV = useTransform([xMV, originXMV, scrollMV, widthMV], ([x, origin, scroll, width]: number[]) => {
    // Keeps the lens over the visible part of the bar.
    const last = origin + (trackRef.current?.clientWidth ?? 0) - width + 12
    return Math.max(origin - 12, Math.min(last, x + origin - scroll))
  })
  const lensYMV = useTransform([topMV, originYMV], ([top, origin]: number[]) => top + origin)
  // The lens with the pull stretch added: it drifts toward the pointer a little and gets wider or taller.
  const lensShiftXMV = useTransform([lensXMV, stretch.shiftX], ([x, shift]: number[]) => x + shift)
  const lensShiftYMV = useTransform([lensYMV, stretch.shiftY], ([y, shift]: number[]) => y + shift)
  const lensScaleYMV = useTransform([scaleYMV, stretch.scaleY], ([lift, s]: number[]) => lift * s)
  // Colours of the two ends: one colour at rest, a flowing gradient while stretched or travelling.
  const colorsMV = useTransform([centerMV, widthMV, stopsMV], ([center, width]: number[]) => {
    const spread = Math.max(0, (width - targetWidthRef.current) / 2)
    return [blendAt(stopsRef.current, center - spread).rgb, blendAt(stopsRef.current, center + spread).rgb]
  })
  const solidFillMV = useTransform(colorsMV, ([a, b]: number[][]) => `linear-gradient(90deg, ${rgba(a, 1)}, ${rgba(b, 1)})`)
  const lensFillMV = useTransform(colorsMV, ([a, b]: number[][]) =>
    `${LENS_SHEEN}, linear-gradient(90deg, ${rgba(a, 0.42)}, ${rgba(b, 0.42)})`)
  const solidShadowMV = useTransform(colorsMV, () =>
    'inset 0 1px 0 rgba(255,255,255,0.45)')
  const lensShadowMV = useTransform(colorsMV, ([a, b]: number[][]) => 
    `0 10px 28px ${rgba(a, 0.45)}, inset 0 1.5px 1px rgba(255,255,255,0.9), inset 0 -1.5px 1px rgba(255,255,255,0.55), inset 0 0 16px ${rgba(b, 0.6)}`)
  const leftControls = useRef<ReturnType<typeof animate> | null>(null)
  const rightControls = useRef<ReturnType<typeof animate> | null>(null)
  const topControls = useRef<ReturnType<typeof animate> | null>(null)

  const large = size === 'lg'
  const iconSize = large ? 18 : 14
  // Stable key, so inline `items` arrays do not re-run effects.
  const itemsKey = items.map(item => `${item.value}:${item.label}:${item.color || accentColor || pt.cobalt}`).join('|')
  const shown = !!active && items.some(item => item.value === active)

  // Where a tab sits in the track. Compact rows return the resting place, not the half-animated one.
  function boxOf(value: string) {
    const button = buttons.current[value]
    if (!button) return null
    if (!compact) return { left: button.offsetLeft, width: button.offsetWidth }
    const first = buttons.current[items[0].value]
    const icon = button.querySelector<HTMLElement>('.tab-row-icon')
    const name = button.querySelector<HTMLElement>('.tab-row-name > span')
    if (!first || !icon || !name) return null
    const style = getComputedStyle(button)
    const labelGap = parseFloat(getComputedStyle(button.querySelector('.tab-row-label') as Element).columnGap) || 0
    const tabGap = parseFloat(getComputedStyle(trackRef.current as Element).columnGap) || 0
    // Every unselected compact tab is just its padding and icon.
    const closed = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + icon.offsetWidth
    const index = items.findIndex(i => i.value === value)
    return { left: first.offsetLeft + index * (closed + tabGap), width: closed + labelGap + name.scrollWidth }
  }

  // Resting boxes of all tabs when `selected` is the named one (compact rows), or their live boxes.
  function layoutFor(selected: string) {
    const chosen = boxOf(selected)
    if (!compact || !chosen) {
      return items.map(item => {
        const el = buttons.current[item.value]
        return el ? { item, left: el.offsetLeft, width: el.offsetWidth } : null
      }).filter((tab): tab is { item: TabRowItem; left: number; width: number } => !!tab)
    }
    const at = items.findIndex(i => i.value === selected)
    const icon = buttons.current[selected]?.querySelector<HTMLElement>('.tab-row-icon')
    const style = getComputedStyle(buttons.current[selected] as Element)
    const closed = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + (icon?.offsetWidth ?? 0)
    const tabGap = parseFloat(getComputedStyle(trackRef.current as Element).columnGap) || 0
    const start = buttons.current[items[0].value]?.offsetLeft ?? 0
    return items.map((item, i) => ({
      item,
      left: start + i * (closed + tabGap) + (i > at ? chosen.width - closed : 0),
      width: i === at ? chosen.width : closed,
    }))
  }

  // Stores the tab positions used for colour blending and edge limits.
  function updateStops(selected: string) {
    const layout = layoutFor(selected)
    if (layout.length === 0) return
    const stops: Stop[] = layout.map(tab => ({
      x: tab.left + tab.width / 2, w: tab.width, rgb: toRgb(tab.item.color || accentColor || pt.cobalt),
    }))
    const stopsKey = stops.map(stop => `${stop.x}:${stop.rgb}`).join('|')
    stopsRef.current = stops
    if (stopsKey !== stopsKeyRef.current) {
      stopsKeyRef.current = stopsKey
      stopsMV.set(stopsMV.get() + 1)
    }
    const last = layout[layout.length - 1]
    const end = last.left + last.width
    // A compact highlight may still be travelling from a wider layout, so it is not cut short.
    boundsRef.current = { min: layout[0].left, max: compact ? Math.max(end, rightMV.get()) : end }
  }

  // Measures the selected tab and updates the highlight target.
  function measure(jump: boolean) {
    // A compact swipe resizes tabs on its own and places the lens itself.
    if (compact && pressRef.current?.swiping) return
    const track = trackRef.current
    const button = active ? buttons.current[active] : null
    const item = items.find(i => i.value === active)
    if (!button || !item) return
    const color = item.color || accentColor || pt.cobalt

    const moved = movingRef.current
    if (track && moved) {
      const outer = moved.getBoundingClientRect()
      const inner = track.getBoundingClientRect()
      originXMV.set(inner.left - outer.left + track.clientLeft)
      originYMV.set(inner.top - outer.top + track.clientTop)
      scrollMV.set(track.scrollLeft)
    }
    if (!active) return
    updateStops(active)

    const index = items.findIndex(i => i.value === active)
    const prevIndex = prevIndexRef.current
    if (index !== prevIndex && prevIndex !== -1) {
      lastDirectionRef.current = index > prevIndex ? 1 : -1
    }
    prevIndexRef.current = index

    const target = boxOf(active)
    if (!target) return
    const left = target.left
    const right = left + target.width
    const top = button.offsetTop
    const height = button.offsetHeight
    targetWidthRef.current = target.width
    const direction = lastDirectionRef.current

    const prev = boxRef.current
    if (prev && prev.left === left && prev.right === right && prev.top === top && prev.height === height
      && prev.color === color && prev.direction === direction) return
    // A plain object, not an updater function: React may replay updates, and a new object on each replay loops the animation effect.
    const next: HighlightBox = { left, right, top, height, color, direction, jump }
    boxRef.current = next
    setBox(next)
  }

  // Tracks whether the row is wider than its space, with or without a selected tab.
  useLayoutEffect(() => {
    const track = trackRef.current
    if (!track) return

    // Compares the content width with the visible width.
    function checkOverflow() {
      const el = trackRef.current
      if (el) setOverflowing(el.scrollWidth > el.clientWidth + 1)
    }

    checkOverflow()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(checkOverflow)
    observer.observe(track)
    items.forEach(item => { const el = buttons.current[item.value]; if (el) observer.observe(el) })
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey, size])

  // Re-measures when the selection, tabs or sizes change.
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

  // Animates the highlight to its target, unless a swipe owns it.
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
    // Compact rows move both edges with the names; other rows let the far edge trail behind.
    const together: Transition = { duration: NAME_SECONDS, ease: NAME_EASE }
    const leading: Transition = compact ? together : { duration: LEADING_SECONDS, ease: EASE_OUT_EXPO }
    const edges = compact ? { left: together, right: together } : edgeTransitions(box.direction)
    // Starts the highlight; compact rows wait one frame, which is when Framer Motion starts the name animations.
    const start = () => {
      leftControls.current = animate(leftMV, box.left, edges.left)
      rightControls.current = animate(rightMV, box.right, edges.right)
      topControls.current = animate(topMV, box.top, leading)
    }
    const startFrame = compact ? requestAnimationFrame(start) : 0
    if (!compact) start()
    // Turns to glass for the trip (lifted part of the way, as for any tap), then lands solid.
    clearTimeout(travelTimer.current)
    setMoving(true)
    liftHighlight('press')
    travelTimer.current = setTimeout(() => {
      setMoving(false)
      if (!pressRef.current) liftHighlight('rest')
    }, THUMB_TRAVEL_MS)
    // Drops a pending start if the target changes first.
    return () => cancelAnimationFrame(startFrame)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box, reduced])

  // Compact rows: the tab under the finger has just taken its name, so the lens moves onto its new box.
  useLayoutEffect(() => {
    if (!compact) return
    if (swipeValue) compactSwipedRef.current = true
    else if (!compactSwipedRef.current) return
    else compactSwipedRef.current = false
    const value = swipeValue ?? active
    const button = value ? buttons.current[value] : null
    if (!button) return
    updateStops(value as string)
    const target = boxOf(value as string)
    if (!target) return
    targetWidthRef.current = target.width
    stopHighlightAnimations()
    const edge: Transition = reduced ? { duration: 0 } : { duration: NAME_SECONDS, ease: NAME_EASE }
    leftControls.current = animate(leftMV, target.left, edge)
    rightControls.current = animate(rightMV, target.left + target.width, edge)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swipeValue])

  // Clears the travel timer, hold timer and scroll loop on unmount.
  useEffect(() => () => {
    clearTimeout(travelTimer.current)
    clearTimeout(holdTimer.current)
    cancelAnimationFrame(frameRef.current)
  }, [])

  // Centers the selected tab by scrolling the row only.
  useEffect(() => {
    const track = trackRef.current
    const button = active ? buttons.current[active] : null
    if (!track || !button || track.scrollWidth <= track.clientWidth) return
    const smooth = hasScrolled.current && !reduced
    hasScrolled.current = true
    track.scrollTo({ left: button.offsetLeft - (track.clientWidth - button.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' })
  }, [active, reduced])

  // Stops iOS Safari and other browsers from cancelling a swipe to pan.
  useEffect(() => {
    const track = trackRef.current
    if (!track) return

    // Blocks native panning only for a press that may swipe.
    function handleTouchMove(e: TouchEvent) {
      const press = pressRef.current
      if (!press || !e.cancelable || e.touches.length !== 1) return
      const dx = Math.abs(e.touches[0].clientX - press.startX)
      const dy = Math.abs(e.touches[0].clientY - press.startY)
      if (press.swiping || dx > dy) e.preventDefault()
    }

    // Attached directly because React's touch listeners are passive.
    track.addEventListener('touchmove', handleTouchMove, { passive: false })
    return () => track.removeEventListener('touchmove', handleTouchMove)
  }, [itemsKey])

  // Gives the bar a soft bulge while the lens is up, and re-centers it after a swipe.
  useEffect(() => {
    // The compact bar stays still: scaling a blurred surface repaints the blur on every frame.
    if (reduced || compact) {
      barScaleMV.set(1)
      leanMV.set(0)
      return
    }
    const bulge = animate(barScaleMV, glass ? BAR_SCALE : 1, BAR_SPRING)
    const center = swiping ? null : animate(leanMV, 0, BAR_SPRING)
    return () => {
      bulge.stop()
      center?.stop()
    }
  }, [glass, swiping, reduced, compact, barScaleMV, leanMV])

  // Stops the running highlight animations.
  function stopHighlightAnimations() {
    leftControls.current?.stop()
    rightControls.current?.stop()
    topControls.current?.stop()
  }

  // Drops a press and lets the lens settle.
  function releaseHold() {
    clearTimeout(holdTimer.current)
    pressRef.current = null
    setHeld(false)
    liftHighlight('rest')
  }

  // Returns the highlight to the selected tab.
  function settleOnActive() {
    // Compact rows settle once the names have moved back.
    if (compact) return
    const button = active ? buttons.current[active] : null
    if (!button) return
    const left = button.offsetLeft
    const right = left + button.offsetWidth
    targetWidthRef.current = button.offsetWidth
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

  // Converts a screen position to track coordinates.
  function trackX(clientX: number) {
    const track = trackRef.current as HTMLDivElement
    const rect = track.getBoundingClientRect()
    // Undoes the bar's bulge so positions stay accurate.
    const scale = rect.width / track.offsetWidth || 1
    return (clientX - rect.left) / scale - track.clientLeft + track.scrollLeft
  }

  // Finds the tab closest to a track position.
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

  // Compact rows: names the unselected tab under a mouse, pen or keyboard focus, without moving any tab.
  function showHint(target: EventTarget) {
    const button = (target as HTMLElement).closest<HTMLElement>('.tab-row-btn')
    const moved = movingRef.current
    const value = button?.dataset.value
    if (!compact || !button || !moved || !value || value === active) {
      setHint(null)
      return
    }
    const box = button.getBoundingClientRect()
    const x = Math.round(box.left + box.width / 2 - moved.getBoundingClientRect().left)
    setHint(prev => (prev && prev.value === value && prev.x === x ? prev : { value, x }))
  }

  // Hides the pointed-at name on Escape.
  useEffect(() => {
    if (!hint) return
    // Closes only for the Escape key.
    function onEscape(e: KeyboardEvent) { if (e.key === 'Escape') setHint(null) }
    document.addEventListener('keydown', onEscape)
    return () => document.removeEventListener('keydown', onEscape)
  }, [hint])

  // Records a press that may become a swipe.
  function handlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    setHint(null)
    if (!shown || !e.isPrimary || pressRef.current?.swiping) return
    pressRef.current = null
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const button = (e.target as HTMLElement).closest('.tab-row-btn')
    if (!button) return
    // In a scrolling row, a finger on an unselected tab scrolls instead.
    const track = e.currentTarget
    const scrollable = track.scrollWidth > track.clientWidth + 1
    if (e.pointerType !== 'mouse' && scrollable && button.getAttribute('aria-pressed') !== 'true') return
    pressRef.current = { pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, swiping: false, originX: 0, originScroll: 0, scale: 1 }
    // Holding the selected tab lifts it part of the way straight away, and fully once it has been held for HOLD_LIFT_MS.
    if (button.getAttribute('aria-pressed') === 'true') {
      setHeld(true)
      liftHighlight('press')
      clearTimeout(holdTimer.current)
      holdTimer.current = setTimeout(() => {
        if (pressRef.current && !pressRef.current.swiping) liftHighlight('drag')
      }, HOLD_LIFT_MS)
    }
  }

  // Starts the swipe and moves the highlight with the pointer.
  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const press = pressRef.current
    const track = trackRef.current
    // A hovering mouse or pen (nothing pressed) reveals the name it points at.
    if (!press && e.pointerType !== 'touch' && e.buttons === 0) showHint(e.target)
    if (!press || !track || press.pointerId !== e.pointerId) return

    if (!press.swiping) {
      // Forgets a mouse press released outside the row.
      if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) {
        releaseHold()
        return
      }
      const dx = Math.abs(e.clientX - press.startX)
      const dy = Math.abs(e.clientY - press.startY)
      if (Math.max(dx, dy) < SWIPE_THRESHOLD) return
      // A mostly vertical finger movement is a page scroll.
      if (e.pointerType !== 'mouse' && dy > dx) {
        releaseHold()
        return
      }
      if (dx < SWIPE_THRESHOLD) return
      // Remembers where the press was on the track, so the stretch is measured from the press point.
      press.scale = track.getBoundingClientRect().width / track.offsetWidth || 1
      press.originX = trackX(press.startX)
      press.originScroll = track.scrollLeft
      press.swiping = true
      suppressClickRef.current = true
      // Touch is already captured by the tab; moving that capture breaks swipes on phones.
      if (e.pointerType !== 'touch') {
        try { track.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ }
      }
      stopHighlightAnimations()
      clearTimeout(holdTimer.current)
      setSwiping(true)
      // A swipe lifts the lens fully.
      liftHighlight('drag')
    }

    pointerXRef.current = e.clientX
    pointerYRef.current = e.clientY
    dragTo(e.clientX, e.clientY)
    if (!frameRef.current) frameRef.current = requestAnimationFrame(scrollAtEdge)
  }

  // Puts the lens under a screen position, and stretches the lens when the pointer is past the outer tabs or pulled up or down.
  function dragTo(clientX: number, clientY: number) {
    const x = trackX(clientX)
    const stops = stopsRef.current
    if (stops.length === 0) return
    const { min, max } = boundsRef.current
    if (compact) {
      // Equal slices of the bar: tabs change width as names move, so their edges cannot be the hit targets.
      const rect = trackRef.current!.getBoundingClientRect()
      const slice = Math.floor(((clientX - rect.left) / rect.width) * items.length)
      const value = items[Math.max(0, Math.min(items.length - 1, slice))].value
      swipeValueRef.current = value
      setSwipeValue(value)
    }
    const center = Math.min(stops[stops.length - 1].x, Math.max(stops[0].x, x))
    // The lens takes the width of the tabs it passes over.
    const width = blendAt(stops, center).w
    targetWidthRef.current = width
    // Set directly, so the highlight follows the finger without lag.
    if (!compact) {
      leftMV.set(center - width / 2)
      rightMV.set(center + width / 2)
    }
    // The bar leans a little toward the finger.
    leanMV.set(reduced || compact ? 0 : Math.max(-1, Math.min(1, (x - (min + max) / 2) / ((max - min) / 2 || 1))) * BAR_LEAN)

    // The pull is measured from the press point, and the lens stretches by its own size.
    const press = pressRef.current
    const track = trackRef.current
    if (!reduced && press && track) {
      const pointerTrackX = press.originX + (clientX - press.startX) / press.scale + (track.scrollLeft - press.originScroll)
      const overshoot = pointerTrackX > max ? pointerTrackX - max : pointerTrackX < min ? pointerTrackX - min : 0
      const lensHeight = (active ? buttons.current[active]?.offsetHeight : 0) || 36
      stretch.pull(overshoot, (clientY - press.startY) / press.scale, widthMV.get(), lensHeight)
    }

    const value = compact ? swipeValueRef.current : nearestTab(x)
    if (value !== swipeValueRef.current) {
      swipeValueRef.current = value
      setSwipeValue(value)
    }
  }

  // Scrolls a long row while the finger rests near an edge, so hidden tabs can be reached.
  function scrollAtEdge() {
    const track = trackRef.current
    const press = pressRef.current
    if (!track || !press?.swiping) {
      frameRef.current = 0
      return
    }
    const rect = track.getBoundingClientRect()
    const x = pointerXRef.current
    // Only scrolls toward the side the finger has moved to.
    const step = x < rect.left + EDGE_ZONE && x < press.startX ? -EDGE_SPEED
      : x > rect.right - EDGE_ZONE && x > press.startX ? EDGE_SPEED : 0
    if (step) {
      const before = track.scrollLeft
      track.scrollLeft += step
      if (track.scrollLeft !== before) {
        scrollMV.set(track.scrollLeft)
        dragTo(x, pointerYRef.current)
      }
    }
    frameRef.current = requestAnimationFrame(scrollAtEdge)
  }

  // Ends a press and selects the swiped-to tab unless cancelled.
  function finishPress(e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) {
    const press = pressRef.current
    if (!press || press.pointerId !== e.pointerId) return
    releaseHold()
    if (!press.swiping) return
    stretch.release()
    cancelAnimationFrame(frameRef.current)
    frameRef.current = 0

    try { trackRef.current?.releasePointerCapture(e.pointerId) } catch { /* already released */ }
    const target = cancelled ? active : swipeValueRef.current ?? active
    swipeValueRef.current = null
    setSwiping(false)
    setSwipeValue(null)
    // Ignores the click that follows a swipe.
    setTimeout(() => { suppressClickRef.current = false }, 0)

    if (target && target !== active) onSelect(target)
    else settleOnActive()
  }

  // Selects a tab from a tap or click.
  function handleTabClick(item: TabRowItem, isActive: boolean) {
    if (suppressClickRef.current) return
    onSelect(allowDeselect && isActive ? null : item.value)
  }

  const instant: Transition = { duration: 0 }

  // While swiping, the tab under the highlight looks active.
  const shownValue = swipeValue ?? active
  const shownIndex = items.findIndex(item => item.value === shownValue)
  const fade: Transition = reduced ? instant : { duration: 0.28, ease: 'easeInOut' }

  // Lets a long row scroll instead of widening the page.
  const outerBase: CSSProperties = { display: 'flex', marginBottom: 16, minWidth: 0, maxWidth: '100%', ...style }
  if (items.length === 0) return <div style={outerBase} />

  const trackClass = ['tab-row-track', large ? 'tab-row-lg' : '', overflowing ? '' : 'tab-row-fit', swiping ? 'tab-row-swiping' : '', compact ? 'tab-row-compact' : '']
    .filter(Boolean)
    .join(' ')

  return (
    <div style={outerBase}>
      <style>{`
        .tab-row-track {
          position: relative; display: flex; gap: 4px; padding: 5px; overflow-x: auto; overflow-y: hidden;
          scrollbar-width: none;
          scroll-snap-type: x proximity;
          user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
        }
        .tab-row-track::-webkit-scrollbar { display: none; }
        .tab-row-lg { gap: 6px; padding: 8px; }
        /* Horizontal gestures belong to the swipe when the row fits, or on the selected tab. */
        .tab-row-fit, .tab-row-fit .tab-row-btn { touch-action: pan-y pinch-zoom; }
        .tab-row-btn[aria-pressed="true"] { touch-action: pan-y pinch-zoom; }
        /* Scroll snapping would fight a swipe. */
        .tab-row-swiping { scroll-snap-type: none; }
        .tab-row-swiping, .tab-row-swiping * { cursor: grabbing !important; }
        .tab-row-highlight {
          position: absolute; top: 0; left: 0; z-index: 0;
          border-radius: 999px; pointer-events: none;
          will-change: transform, width;
        }
        /* Lifted state: a tinted lens floating above the labels. */
        .tab-row-lens {
          z-index: 2;
          -webkit-backdrop-filter: ${LENS_BACKDROP};
          backdrop-filter: ${LENS_BACKDROP};
        }
        .tab-row-hint { position: absolute; top: calc(100% + 8px); left: 0; z-index: 3; pointer-events: none; }
        .tab-row-label { transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1); }
        .tab-row-btn {
          position: relative; z-index: 1; flex: 0 0 auto; height: 36px; padding: 0 16px;
          border: none; border-radius: 999px; background: transparent;
          cursor: pointer; white-space: nowrap; scroll-snap-align: center;
          font-weight: 700; font-size: 13px;
          transition: color 0.35s ease, background 0.2s ease;
          -webkit-tap-highlight-color: transparent;
        }
        .tab-row-lg .tab-row-btn { height: 50px; padding: 0 22px; font-weight: 800; font-size: 14.5px; letter-spacing: 0.2px; }
        .tab-row-compact .tab-row-btn { padding: 0 12px; }
        .tab-row-label { display: inline-flex; align-items: center; gap: 6px; }
        .tab-row-lg .tab-row-label { gap: 9px; }
        .tab-row-icon { display: inline-flex; }
        /* Compact names are clipped while they open and close. */
        .tab-row-name { display: inline-block; overflow: hidden; }
        .tab-row-name > span { display: inline-block; }
      `}</style>

      <motion.div ref={movingRef} style={{ position: 'relative', display: 'flex', minWidth: 0, maxWidth: '100%', x: leanMV, scale: barScaleMV }}>
      <PulseGlassRow
        dark={dark}
        radius={999}
        blur={blur}
        style={{ maxWidth: '100%', minWidth: 0, ['--tab-row-hover' as string]: dark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.55)' }}
      >
        <div
          ref={trackRef}
          className={trackClass}
          role="group"
          aria-label={ariaLabel}
          onScroll={e => scrollMV.set(e.currentTarget.scrollLeft)}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={e => finishPress(e, false)}
          onPointerCancel={e => finishPress(e, true)}
          // Releases a held lens when the mouse leaves before swiping.
          // Keyboard focus reveals the name too.
          onFocus={e => { if (e.target.matches(':focus-visible')) showHint(e.target) }}
          onBlur={() => setHint(null)}
          onPointerLeave={e => { setHint(null); if (e.pointerType === 'mouse' && pressRef.current && !pressRef.current.swiping) releaseHold() }}
          // Ignores this event when it bubbles up from a tab.
          onLostPointerCapture={e => { if (e.target === e.currentTarget) finishPress(e, true) }}
        >
          {box && (
            <motion.span
              className="tab-row-highlight"
              aria-hidden
              initial={{ opacity: 0 }}
              animate={{ opacity: shown && !glass ? 1 : 0 }}
              style={{ x: solidXMV, y: topMV, width: solidWidthMV, scaleY: solidScaleYMV, height: box.height, backgroundImage: solidFillMV, boxShadow: solidShadowMV }}
              transition={fade}
            />
          )}
          {items.map((item, index) => {
            const isActive = item.value === active
            const isShownActive = item.value === shownValue
            const color = item.color || accentColor || pt.cobalt
            const onColor = readableOn(color)
            // Under the clear lens the label keeps a readable tint instead of the on-fill colour.
            const filled = isShownActive && !glass
            const iconColor = filled ? onColor : adaptColor(color, dark)
            const iconMotion = {
              animate: reduced ? undefined : { scale: isShownActive ? 1.15 : 1 },
              transition: { type: 'spring', stiffness: 380, damping: 11 } as Transition,
            }
            return (
              <motion.button
                key={item.value}
                ref={el => { buttons.current[item.value] = el }}
                type="button"
                data-value={item.value}
                aria-pressed={isActive}
                aria-label={compact ? item.label : undefined}
                onClick={() => handleTabClick(item, isActive)}
                className="tab-row-btn glass-focus-ring"
                whileTap={reduced || swiping ? undefined : { scale: 0.92 }}
                transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                style={{ color: filled ? onColor : pt.textPrimary, fontFamily: pulseFonts.body }}
              >
                <span className="tab-row-label" style={{ transform: !glass ? 'none' : isShownActive ? 'scale(1.14)' : `translateX(${Math.sign(index - shownIndex) * LABEL_NUDGE}px)` }}>
                  {item.Icon ? (
                    <motion.span className="tab-row-icon" {...iconMotion}>
                      <item.Icon color={iconColor} size={iconSize} />
                    </motion.span>
                  ) : item.icon ? (
                    <motion.span className="tab-row-icon" {...iconMotion}>
                      <ModuleIcon value={item.icon} size={iconSize} color={iconColor} />
                    </motion.span>
                  ) : null}
                  {compact ? (
                    // Animated by Framer Motion, on the same clock as the highlight; the negative margin cancels the icon gap.
                    <motion.span
                      className="tab-row-name"
                      initial={false}
                      animate={{ width: isShownActive ? 'auto' : 0, marginLeft: isShownActive ? 0 : -6, opacity: isShownActive ? 1 : 0 }}
                      transition={reduced ? instant : { duration: NAME_SECONDS, ease: NAME_EASE }}
                    >
                      <span>{item.label}</span>
                    </motion.span>
                  ) : item.label}
                  {item.completed && <span aria-hidden style={{ fontSize: 10, opacity: 0.7 }}>✓</span>}
                </span>
              </motion.button>
            )
          })}
        </div>
      </PulseGlassRow>
      {box && (
        <motion.span
          className="tab-row-highlight tab-row-lens"
          aria-hidden
          initial={{ opacity: 0 }}
          animate={{ opacity: shown && glass ? 1 : 0 }}
          style={{
            x: lensShiftXMV, y: lensShiftYMV, width: widthMV, scaleX: stretch.scaleX, scaleY: lensScaleYMV,
            height: box.height, backgroundImage: lensFillMV, boxShadow: lensShadowMV,
          }}
          transition={fade}
        />
      )}
      {/* Slides from tab to tab under the bar; the buttons already carry these names for screen readers. */}
      <AnimatePresence>
        {hint && hint.value !== active && (
          <motion.span
            className="tab-row-hint"
            aria-hidden
            initial={{ opacity: 0, y: reduced ? 0 : -6, x: hint.x }}
            animate={{ opacity: 1, y: 0, x: hint.x }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={reduced ? instant : { type: 'spring', stiffness: 500, damping: 34 }}
          >
            <span style={{
              display: 'block', transform: 'translateX(-50%)', whiteSpace: 'nowrap', padding: '5px 12px', borderRadius: 999,
              fontFamily: pulseFonts.body, fontSize: 12, fontWeight: 700, color: pt.textPrimary,
              background: liquidGlassTint(dark), boxShadow: `${liquidGlassShadow(dark)}, ${liquidGlassLift(dark)}`,
              ...liquidGlassBackdrop(blur),
            }}>
              {items.find(item => item.value === hint.value)?.label}
            </span>
          </motion.span>
        )}
      </AnimatePresence>
      </motion.div>
    </div>
  )
}

interface StageTab {
  value: string
  title: string
  color: string
  emoji?: string
  Icon?: (props: { color: string; size?: number }) => JSX.Element
}

// Exam-stage tabs shared by every module page: large, centered, and tapping the selected stage returns to 'all'.
export function StageTabRow({ stages, active, onSelect, dark }: {
  stages: StageTab[]; active: string; onSelect: (value: string | null) => void; dark: boolean
}) {
  return (
    <TabRow
      items={stages.map(s => ({ value: s.value, label: s.title, color: s.color, icon: s.emoji, Icon: s.Icon }))}
      active={active === 'all' ? null : active}
      onSelect={onSelect}
      dark={dark}
      size="lg"
      allowDeselect
      ariaLabel="Exam stage"
      style={{ justifyContent: 'center' }}
    />
  )
}

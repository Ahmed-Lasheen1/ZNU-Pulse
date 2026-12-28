import { useEffect, useLayoutEffect, useRef, type MutableRefObject, type RefObject } from 'react'
import { animate, type MotionValue } from 'framer-motion'

// Duration and ease-in-out curve of a compact tab change.
const SECONDS = 0.4
const EASE: [number, number, number, number] = [0.45, 0, 0.2, 1]

// Cancels the gap between the icon and a closed name.
const CLOSED_MARGIN = -6

interface CompactTabsOptions {
  enabled: boolean
  // The tab that should show its name, or null when the open page is not in the row.
  target: string | null
  // Changes when the tabs are re-measured (fonts, sizes), so the resting place is applied again.
  layout: unknown
  reduced: boolean
  buttons: MutableRefObject<Record<string, HTMLButtonElement | null>>
  trackRef: RefObject<HTMLDivElement>
  // Resting box of a tab once the change has finished.
  boxOf: (value: string) => { left: number; width: number } | null
  left: MotionValue<number>
  right: MotionValue<number>
}

// Opens and closes the names of a compact TabRow and moves its highlight from ONE animation value,
// so the two cannot drift apart, however busy the page being opened is.
export function useCompactTabs({ enabled, target, layout, reduced, buttons, trackRef, boxOf, left, right }: CompactTabsOptions) {
  const previousRef = useRef<string | null>(null)
  const mountedRef = useRef(false)
  const controlsRef = useRef<ReturnType<typeof animate> | null>(null)

  // Starts a change from wherever the row is now toward the target's resting place.
  useLayoutEffect(() => {
    if (!enabled || !trackRef.current) return
    controlsRef.current?.stop()

    // Every name with its current and final width, margin and opacity.
    const names = Object.entries(buttons.current).flatMap(([value, button]) => {
      const el = button?.querySelector<HTMLElement>('.tab-row-name')
      if (!el) return []
      const open = value === target
      return [{
        el,
        from: [el.offsetWidth, parseFloat(getComputedStyle(el).marginLeft) || 0, parseFloat(getComputedStyle(el).opacity) || 0],
        to: [open ? (el.firstElementChild as HTMLElement).offsetWidth : 0, open ? 0 : CLOSED_MARGIN, open ? 1 : 0],
      }]
    })

    // Coming from a page outside the row, the highlight grows out of the closed tab.
    const first = !mountedRef.current
    const appearing = previousRef.current === null && target !== null
    if (appearing && !first) {
      const button = buttons.current[target]
      if (button) {
        left.set(button.offsetLeft)
        right.set(button.offsetLeft + button.offsetWidth)
      }
    }

    // Leaving the row, the highlight shrinks back with its closing tab while it fades.
    const leaving = target === null ? buttons.current[previousRef.current ?? ''] : null
    const goal = target ? boxOf(target) : null
    const fromLeft = left.get()
    const fromRight = right.get()

    // Applies one step of the change to the names and the highlight together.
    function apply(t: number) {
      names.forEach(({ el, from, to }) => {
        const [width, margin, opacity] = from.map((value, i) => value + (to[i] - value) * t)
        el.style.width = `${width}px`
        el.style.marginLeft = `${margin}px`
        el.style.opacity = `${opacity}`
      })
      // The closing tab is read live, because it moves as the other names change.
      const toLeft = goal ? goal.left : leaving?.offsetLeft
      const toRight = goal ? goal.left + goal.width : leaving && leaving.offsetLeft + leaving.offsetWidth
      if (toLeft === undefined || toRight === undefined || toRight === null) return
      left.set(fromLeft + (toLeft - fromLeft) * t)
      right.set(fromRight + (toRight - fromRight) * t)
    }

    previousRef.current = target
    mountedRef.current = true

    // The first paint and reduced motion go straight to the end.
    if (first || reduced) apply(1)
    else controlsRef.current = animate(0, 1, { duration: SECONDS, ease: EASE, onUpdate: apply })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, target, layout, reduced])

  // Stops the animation when the row unmounts.
  useEffect(() => () => controlsRef.current?.stop(), [])
}

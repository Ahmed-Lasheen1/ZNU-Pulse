import { useEffect, useRef } from 'react'
import { animate, useMotionValue, useTransform } from 'framer-motion'
import { PRESS_STRETCH_SPRING } from '@/shared/theme/tokens'
import { stretchAmounts, type StretchKind } from '@/shared/ui/glass/liquidPress'

// Rubber-band stretch for surfaces that animate through motion values (switch tracks, the tab row bar): the same maths, size limits
// and return spring as the drag stretch of buttons (liquidPress.tsx). Spread the four motion values into a motion element's style
// (x/y for the shifts, scaleX/scaleY for the scales), or combine them with the element's own motion values.
export function useLiquidStretch(kind: StretchKind) {
  const pullX = useMotionValue(0)
  const pullY = useMotionValue(0)
  // 1 while the surface is held and pulled, 0 at rest; the return spring runs it through 0 with a bounce.
  const grip = useMotionValue(0)
  const size = useRef({ width: 1, height: 1 })
  const spring = useRef<ReturnType<typeof animate>>()

  const amounts = useTransform([pullX, pullY, grip], ([px, py, t]: number[]) =>
    stretchAmounts(px, py, size.current.width, size.current.height, kind, t))
  const scaleX = useTransform(amounts, a => a.scaleX)
  const scaleY = useTransform(amounts, a => a.scaleY)
  const shiftX = useTransform(amounts, a => a.shiftX)
  const shiftY = useTransform(amounts, a => a.shiftY)

  // Pulls the surface: (x, y) is how far the pointer has gone past what the surface follows on its own, width and height its size.
  function pull(x: number, y: number, width: number, height: number) {
    spring.current?.stop()
    size.current = { width: Math.max(1, width), height: Math.max(1, height) }
    pullX.set(x)
    pullY.set(y)
    grip.set(1)
  }

  // Lets go: the surface springs back to rest with a bounce.
  function release() {
    spring.current?.stop()
    spring.current = animate(grip, 0, {
      type: 'spring', ...PRESS_STRETCH_SPRING,
      onComplete: () => { pullX.set(0); pullY.set(0) },
    })
  }

  // Stops a running spring-back on unmount.
  useEffect(() => () => spring.current?.stop(), [])

  return { scaleX, scaleY, shiftX, shiftY, pull, release }
}

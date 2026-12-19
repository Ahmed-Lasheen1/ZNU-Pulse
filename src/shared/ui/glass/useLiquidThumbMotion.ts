import { useRef } from 'react'
import { animate, useMotionValue, useSpring, useTransform, useVelocity, type MotionValue } from 'framer-motion'

// Glass lens size reached while lifted, and the bouncy spring that lifts it.
export const LIFT_SCALE = 1.42
export const LIFT_SPRING = { type: 'spring', stiffness: 380, damping: 17 } as const

// Jelly stretch from speed (pixels per pixel-per-second, capped); the loose spring makes it wobble when it stops.
export const STRETCH_PER_SPEED = 0.022
export const MAX_STRETCH = 26
export const JELLY_SPRING = { stiffness: 320, damping: 14, mass: 0.6 }

// How long a moved thumb or highlight stays glass while it travels, before it lands solid.
export const THUMB_TRAVEL_MS = 360

interface UseLiquidThumbMotionOptions {
  // Horizontal position of the thumb or highlight; its speed drives the jelly stretch.
  position: MotionValue<number>
  // Tells whether the thumb is currently glass (the stretch only applies then); read on every frame.
  isActive: () => boolean
  reduced: boolean
}

// Lift and jelly motion shared by the tab row highlight and the switches: `liftMV` grows from 1 to LIFT_SCALE
// when lifted, `jellyMV` is the extra stretch in pixels while the thumb moves fast, and `liftTo` lifts or lowers it.
export function useLiquidThumbMotion({ position, isActive, reduced }: UseLiquidThumbMotionOptions) {
  const liftMV = useMotionValue(1)
  const velocityMV = useVelocity(position)
  const speedStretchMV = useTransform(velocityMV, v => (isActive() ? Math.min(MAX_STRETCH, Math.abs(v) * STRETCH_PER_SPEED) : 0))
  const jellyMV = useSpring(speedStretchMV, JELLY_SPRING)
  const liftControls = useRef<ReturnType<typeof animate> | null>(null)

  // Lifts the thumb into a lens, or sets it back down.
  function liftTo(lifted: boolean) {
    liftControls.current?.stop()
    if (reduced) {
      liftMV.set(1)
      return
    }
    liftControls.current = animate(liftMV, lifted ? LIFT_SCALE : 1, LIFT_SPRING)
  }

  return { liftMV, jellyMV, liftTo }
}

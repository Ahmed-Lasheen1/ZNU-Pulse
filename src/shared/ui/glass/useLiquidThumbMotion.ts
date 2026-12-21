import { useRef } from 'react'
import { animate, useMotionValue, useSpring, useTransform, useVelocity, type MotionValue } from 'framer-motion'

// Glass lens size reached while dragged or held, and the lively spring that lifts it straight from rest.
export const LIFT_SCALE = 1.45
export const LIFT_SPRING = { type: 'spring', stiffness: 380, damping: 17 } as const

// A quick tap lifts the lens only part of the way, with a quicker spring that barely bounces.
export const PRESS_LIFT_SCALE = 1.2
export const PRESS_LIFT_SPRING = { type: 'spring', stiffness: 640, damping: 32 } as const

// Growing from a press to a hold or drag is soft and does not overshoot, so it feels like one continuous motion.
export const HOLD_LIFT_SPRING = { type: 'spring', stiffness: 260, damping: 26 } as const

// Letting go of a hold or drag drops the lens in one smooth step with only a slight settle.
export const RELEASE_LIFT_SPRING = { type: 'spring', stiffness: 320, damping: 24 } as const

// A finger held down this long (without dragging) lifts the lens fully, like a drag.
export const HOLD_LIFT_MS = 220

// Jelly stretch from speed (pixels per pixel-per-second, capped); the loose spring makes it wobble when it stops.
export const STRETCH_PER_SPEED = 0.022
export const MAX_STRETCH = 26
export const JELLY_SPRING = { stiffness: 320, damping: 14, mass: 0.6 }

// How long a moved thumb or highlight stays glass while it travels, before it lands solid.
export const THUMB_TRAVEL_MS = 360

// How far the lens is lifted: down, tapped (partly up), or dragged or held (fully up).
export type LiftLevel = 'rest' | 'press' | 'drag'

interface UseLiquidThumbMotionOptions {
  // Horizontal position of the thumb or highlight; its speed drives the jelly stretch.
  position: MotionValue<number>
  // Tells whether the thumb is currently glass (the stretch only applies then); read on every frame.
  isActive: () => boolean
  reduced: boolean
}

// Lift and jelly motion shared by the tab row highlight and the switches: `liftMV` grows from 1 to PRESS_LIFT_SCALE on a tap
// or LIFT_SCALE on a drag or hold, `jellyMV` is the extra stretch in pixels while the thumb moves fast, and `liftTo` sets the lift level.
export function useLiquidThumbMotion({ position, isActive, reduced }: UseLiquidThumbMotionOptions) {
  const liftMV = useMotionValue(1)
  const velocityMV = useVelocity(position)
  const speedStretchMV = useTransform(velocityMV, v => (isActive() ? Math.min(MAX_STRETCH, Math.abs(v) * STRETCH_PER_SPEED) : 0))
  const jellyMV = useSpring(speedStretchMV, JELLY_SPRING)
  const liftControls = useRef<ReturnType<typeof animate> | null>(null)
  const liftLevel = useRef<LiftLevel>('rest')

  // Lifts the thumb into a lens (partly for a tap, fully for a drag or hold), or sets it back down.
  // Press to hold is soft, rest to full is lively, a drop from a hold or drag is one smooth step, and a drop from a tap is quick.
  function liftTo(level: LiftLevel) {
    const previous = liftLevel.current
    liftLevel.current = level
    liftControls.current?.stop()
    if (reduced) {
      liftMV.set(1)
      return
    }
    if (level === 'drag') liftControls.current = animate(liftMV, LIFT_SCALE, previous === 'press' ? HOLD_LIFT_SPRING : LIFT_SPRING)
    else if (level === 'press') liftControls.current = animate(liftMV, PRESS_LIFT_SCALE, PRESS_LIFT_SPRING)
    else liftControls.current = animate(liftMV, 1, previous === 'drag' ? RELEASE_LIFT_SPRING : PRESS_LIFT_SPRING)
  }

  return { liftMV, jellyMV, liftTo }
}

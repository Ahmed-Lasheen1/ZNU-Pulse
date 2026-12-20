// Shared design tokens that were previously repeated as literals across pages.

// Corner radii: small controls, cards/inputs, large cards, fully round pills.
export const RADIUS = { sm: 8, md: 12, lg: 18, pill: 999 }

// Stacking order of fixed layers; keep every z-index in the app on this scale.
export const Z = {
  backBar: 400,
  actionBar: 450,
  header: 500,
  offline: 600,
  navMenu: 2000,
  viewer: 2100,
  panel: 3000,
  dialog: 4000,
  toast: 4100,
}

// Text color drawn on a solid accent fill (buttons, badges).
export const ON_ACCENT = '#0f172a'

// Opacity of disabled controls.
export const DISABLED_OPACITY = 0.6

// Press feedback shared by Button, glass rows, clickable cards and the nav menu (see ui/glass/liquidPress.tsx).
// Scale reached while pressed, per surface size: small pills, wide rows and buttons, large cards,
// and buttons inside the study action bar (which clips anything that grows past its edge).
export const PRESS_SCALE = { pill: 1.09, wide: 1.025, card: 1.02, bar: 1.02 }

// Shortest time a press stays visible, so quick taps are still seen.
export const PRESS_MIN_MS = 220

// Touch presses on rows and cards wait this long before showing, so a scroll gesture never flashes them.
export const PRESS_TOUCH_DELAY_MS = 70

// A touch press is dropped once the finger moves this many pixels before it is held (it is a scroll, not a tap).
export const PRESS_MOVE_CANCEL_PX = 10

// A finger must rest this long on a surface before dragging stretches it; until then a swipe scrolls the page.
export const PRESS_TOUCH_HOLD_MS = 160

// Hover hint of a pressable surface with a mouse: how far (0 = rest, 1 = fully pressed) the hover state goes, per surface size.
export const PRESS_HOVER_PROGRESS = { pill: 0.25, wide: 0.3, card: 0.35, bar: 0.3, switch: 0.2 }

// The hover hint eases in slowly and trails off even more slowly, so it never snaps on or off.
export const PRESS_FADE_IN_MS = 700
export const PRESS_FADE_OUT_MS = 1200

// Drag stretch of a pressed surface (see ui/glass/liquidPress.tsx). It is a rubber band like iOS's UIScrollView, applied to each axis
// separately (horizontal pull widens, vertical pull heightens, so the surface never skews): pulling by x pixels along an axis of length d
// grows it by (1 - 1 / (x * c / d + 1)) * d. The constant c is the initial slope: how closely the surface follows the pointer at first
// (Apple uses 0.55; lower means more resistance from the first pixel). Growth never reaches d.
// Each feel below sets: c (rubberBandC); the share of the growth each surface size uses (gain) and the most it may grow in px along an
// axis (maxPx); how much the perpendicular side thins (squash, share of the growth); how much of the growth is a shift toward the
// pointer (anchor: 0 stretches around the centre so the surface stays in place, 1 keeps the far edge fixed so the surface slides toward
// the pointer); and the spring that returns the surface to rest (lower damping bounces more).
// 'soft' is small and stiff and stays in place, 'apple' follows the iOS 26 glass (pulled toward the pointer, clearly thinner across,
// one gentle overshoot), 'gel' is the most liquid (far edge fixed, large growth, bouncy return), 'mix' sits halfway between 'apple' and 'gel'.
const PRESS_STRETCH_FEELS = {
  soft: {
    rubberBandC: 0.12,
    gain: { pill: 0.5, wide: 0.6, card: 0.7, bar: 0.4 },
    maxPx: { pill: 8, wide: 10, card: 10, bar: 5 },
    squash: 0.15,
    anchor: 0,
    spring: { stiffness: 420, damping: 22 },
  },
  apple: {
    rubberBandC: 0.3,
    gain: { pill: 0.8, wide: 0.9, card: 1, bar: 0.6 },
    maxPx: { pill: 14, wide: 18, card: 16, bar: 8 },
    squash: 0.4,
    anchor: 0.5,
    spring: { stiffness: 380, damping: 18 },
  },
  mix: {
    rubberBandC: 0.375,
    gain: { pill: 0.9, wide: 0.95, card: 1, bar: 0.65 },
    maxPx: { pill: 18, wide: 23, card: 20, bar: 9 },
    squash: 0.45,
    anchor: 0.75,
    spring: { stiffness: 400, damping: 14 },
  },
  gel: {
    rubberBandC: 0.45,
    gain: { pill: 1, wide: 1, card: 1, bar: 0.7 },
    maxPx: { pill: 22, wide: 28, card: 24, bar: 10 },
    squash: 0.5,
    anchor: 1,
    spring: { stiffness: 420, damping: 11 },
  },
}

// The feel in use: change this one word to 'soft', 'apple', 'mix' or 'gel'.
export const PRESS_STRETCH_FEEL = 'mix'

// Settings of the chosen feel; an unknown name falls back to 'mix'.
const FEEL = PRESS_STRETCH_FEELS[PRESS_STRETCH_FEEL] ?? PRESS_STRETCH_FEELS.mix

// Drag stretch values read by useLiquidPress, taken from the chosen feel.
export const PRESS_RUBBER_BAND_C = FEEL.rubberBandC
export const PRESS_STRETCH_GAIN = FEEL.gain
export const PRESS_STRETCH_MAX_PX = FEEL.maxPx
export const PRESS_STRETCH_SQUASH = FEEL.squash
export const PRESS_STRETCH_ANCHOR = FEEL.anchor
export const PRESS_STRETCH_SPRING = FEEL.spring

// How far outside the surface (px) the pointer may go before a release no longer clicks (the pressed glass stays on while dragging).
export const PRESS_OUTSIDE_MARGIN_PX = 12

// Pointer travel (px) before a press counts as a drag.
export const PRESS_STRETCH_START_PX = 3

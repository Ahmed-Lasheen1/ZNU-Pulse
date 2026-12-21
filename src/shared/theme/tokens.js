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
// Share of that rubber-band growth each surface size uses, and the most it may grow (px) along an axis; how much the
// perpendicular side thins (share of the growth); how much of the growth drifts toward the pointer at full stretch (0 stretches around
// the centre so the surface stays in place, 1 keeps the far edge fixed) and how slowly that drift builds (the drift grows with the
// stretch, relative to its maximum, raised to this power plus one: higher is slower and later); how far outside the surface (px) the
// pointer may go before a release no longer clicks (the pressed glass stays on while dragging); the pointer travel before a press
// counts as a drag; and the spring that returns the surface to rest (lower damping bounces more).
export const PRESS_RUBBER_BAND_C = 0.375
export const PRESS_STRETCH_GAIN = { pill: 0.9, wide: 0.95, card: 1, bar: 0.65 }
export const PRESS_STRETCH_MAX_PX = { pill: 18, wide: 23, card: 20, bar: 9 }
export const PRESS_STRETCH_SQUASH = 0.45
export const PRESS_STRETCH_ANCHOR = 0.5
export const PRESS_STRETCH_DRIFT_POWER = 15
export const PRESS_OUTSIDE_MARGIN_PX = 12
export const PRESS_STRETCH_START_PX = 3
export const PRESS_STRETCH_SPRING = { stiffness: 400, damping: 14 }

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
// Scale reached while pressed, per surface size: small pills, wide rows and buttons, large cards.
export const PRESS_SCALE = { pill: 1.09, wide: 1.025, card: 1.02 }

// Shortest time a press stays visible, so quick taps are still seen.
export const PRESS_MIN_MS = 220

// Touch presses on rows and cards wait this long before showing, so a scroll gesture never flashes them.
export const PRESS_TOUCH_DELAY_MS = 70

// A touch press is dropped once the finger moves this many pixels (it is a scroll, not a tap).
export const PRESS_MOVE_CANCEL_PX = 10

// Hover hint of a pressable surface with a mouse: lens opacity and a soft lift before the press.
export const PRESS_HOVER_OPACITY = 0.5
export const PRESS_HOVER_SCALE = { pill: 1.03, wide: 1.01, card: 1 }

// The hover hint eases in quickly enough to feel responsive and fades out slowly so it never snaps off.
export const PRESS_FADE_IN_MS = 400
export const PRESS_FADE_OUT_MS = 800

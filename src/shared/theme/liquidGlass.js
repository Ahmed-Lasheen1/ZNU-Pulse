// Shared "liquid glass" recipe used by cards, rows, glass buttons, inputs and the nav menu — tune the look only here.
//
// Every surface uses the same tint, blur, edge and lift. Depth comes from one light above:
// a bright top edge, light gathering along the bottom, and a soft shadow underneath. No sheen across the face.

// Inner layers that give the glass its thickness, drawn inside the surface.
export const LIQUID_GLASS_SHADOW_DARK =
  'inset 0 0 0 1px rgba(255,255,255,0.06), inset 0 1.5px 0 rgba(255,255,255,0.26), inset 0 14px 18px -14px rgba(255,255,255,0.20), inset 0 -1px 0 rgba(255,255,255,0.11), inset 0 -16px 20px -16px rgba(125,180,255,0.36)'

export const LIQUID_GLASS_SHADOW_LIGHT =
  'inset 0 0 0 1px rgba(255,255,255,0.55), inset 0 1.5px 0 rgba(255,255,255,1), inset 0 14px 18px -14px rgba(255,255,255,1), inset 0 -1px 0 rgba(6,43,80,0.10), inset 0 -16px 20px -16px rgba(37,99,200,0.26)'

// Inner shadow layers of a glass surface.
export function liquidGlassShadow(dark) {
  return dark ? LIQUID_GLASS_SHADOW_DARK : LIQUID_GLASS_SHADOW_LIGHT
}

// Drop shadow that lifts a surface off the page. It must sit on the element that clips the glass,
// not on a layer inside it, or overflow: hidden cuts it off.
export function liquidGlassLift(dark) {
  return dark
    ? '0 2px 4px rgba(0,0,0,0.28), 0 14px 28px -12px rgba(0,0,0,0.60)'
    : '0 1px 3px rgba(6,43,80,0.10), 0 14px 28px -12px rgba(6,43,80,0.26)'
}

// Whether the browser can blur what is behind a surface.
const SUPPORTS_BACKDROP_FILTER =
  typeof window !== 'undefined' &&
  typeof CSS !== 'undefined' &&
  typeof CSS.supports === 'function' &&
  (CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)'))

// One filter for both the standard and -webkit- properties. No saturate(): it tints the clear glass with the colors behind it.
const GLASS_FILTER = 'blur(2px) brightness(1.06)'

// Stronger blur of the navigation (top bar and menu), which floats over scrolling text. Higher values cost more to paint.
export const NAV_BLUR = 'blur(8px) brightness(1.06)'

// Backdrop blur styles, or none when the browser lacks backdrop-filter.
export function liquidGlassBackdrop(filter = GLASS_FILTER) {
  if (!SUPPORTS_BACKDROP_FILTER) return {}
  return {
    backdropFilter: filter,
    WebkitBackdropFilter: filter,
  }
}

// One glass tint per color mode, shared by every surface.
const TINT = { dark: 'rgba(255,255,255,0.035)', light: 'rgba(255,255,255,0.20)' }

// Tints used when the browser cannot blur: more opaque so text stays readable without the blur.
const FALLBACK_TINTS = {
  dark: {
    standard: 'rgba(27, 45, 74, 0.88)',
    hero: 'rgba(36, 58, 94, 0.94)',
    quiet: 'rgba(27, 45, 74, 0.72)',
  },
  light: {
    standard: 'rgba(255,255,255,0.82)',
    hero: 'rgba(255,255,255,0.94)',
    quiet: 'rgba(255,255,255,0.66)',
  },
}

// Glass background tint of a color mode. Tones look the same; without blur, their fallbacks keep text readable.
/**
 * @param {boolean} dark
 * @param {'standard' | 'hero' | 'quiet'} [tone]
 */
export function liquidGlassTint(dark, tone = 'standard') {
  const mode = dark ? 'dark' : 'light'
  if (SUPPORTS_BACKDROP_FILTER) return TINT[mode]
  return FALLBACK_TINTS[mode][tone] ?? FALLBACK_TINTS[mode].standard
}

// Border color used on glass panels.
export function glassBorderColor(dark) {
  return dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.55)'
}

// Hover overlay tint shared by glass rows and pills.
export function glassHoverTint(dark) {
  return dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.35)'
}

// Flat fill of rows and options that sit inside a glass card.
export function glassRowTint(dark) {
  return dark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.45)'
}

// Thin edge of a flat row.
export function glassRowBorder(dark) {
  return dark ? 'rgba(255,255,255,0.10)' : 'rgba(6,43,80,0.10)'
}

// Empty part of a progress bar.
export function glassTrack(dark) {
  return dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)'
}

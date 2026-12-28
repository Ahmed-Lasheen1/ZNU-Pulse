// Shared "liquid glass" recipe used by cards, rows, glass buttons, inputs and the nav menu — tune the look only here.
//
// Every surface uses the same tint, blur and edge.

// A faint inset rim and inner glow, then a soft drop shadow.
export const LIQUID_GLASS_SHADOW_DARK =
  'inset 0 0 0 1px rgba(255,255,255,0.06), inset 0 1px 0 rgba(255,255,255,0.20), inset 1px 0 0 rgba(255,255,255,0.07), inset 0 -1px 0 rgba(255,255,255,0.09), inset 0 0 16px rgba(255,255,255,0.03), 0 2px 8px rgba(0,0,0,0.12)'

export const LIQUID_GLASS_SHADOW_LIGHT =
  'inset 0 0 0 1px rgba(255,255,255,0.35), inset 0 1px 0 rgba(255,255,255,0.55), inset 1px 0 0 rgba(255,255,255,0.35), inset 0 -1px 0 rgba(255,255,255,0.40), inset 0 0 16px rgba(255,255,255,0.20), 0 2px 8px rgba(6,43,80,0.10)'

// Shadow layers that give glass panels their edge and lift.
export function liquidGlassShadow(dark) {
  return dark ? LIQUID_GLASS_SHADOW_DARK : LIQUID_GLASS_SHADOW_LIGHT
}

// Whether the browser can blur what is behind a surface.
const SUPPORTS_BACKDROP_FILTER =
  typeof window !== 'undefined' &&
  typeof CSS !== 'undefined' &&
  typeof CSS.supports === 'function' &&
  (CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)'))

// One filter for both the standard and -webkit- properties. No saturate(): it tints the clear glass with the colors behind it.
const GLASS_FILTER = 'blur(2px) brightness(1.06)'

// Backdrop blur styles, or none when the browser lacks backdrop-filter.
export function liquidGlassBackdrop() {
  if (!SUPPORTS_BACKDROP_FILTER) return {}
  return {
    backdropFilter: GLASS_FILTER,
    WebkitBackdropFilter: GLASS_FILTER,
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

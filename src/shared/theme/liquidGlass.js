// Shared "liquid glass" recipe used by LiquidGlassCard, PulseGlassRow,
// and NavMenu's own glass — tune the look only here.
//
// Surfaces come in three tones: 'standard' (the default everywhere), 'hero' (one main card per page,
// more opaque and lifted) and 'quiet' (repeated shortcuts and secondary rows, more transparent).

export const LIQUID_GLASS_SHADOW_DARK =
  'inset 0 1px 0 rgba(255,255,255,0.45), inset 1px 0 0 rgba(255,255,255,0.16), inset 0 -1px 0 rgba(255,255,255,0.20), inset 0 0 16px rgba(255,255,255,0.07), 0 2px 8px rgba(0,0,0,0.12)'

export const LIQUID_GLASS_SHADOW_LIGHT =
  'inset 0 1px 0 rgba(255,255,255,1), inset 1px 0 0 rgba(255,255,255,0.7), inset 0 -1px 0 rgba(255,255,255,0.8), inset 0 0 16px rgba(255,255,255,0.45), 0 2px 8px rgba(6,43,80,0.10)'

// Shadow layers that give glass panels their edge highlight.
export function liquidGlassShadow(dark) {
  return dark ? LIQUID_GLASS_SHADOW_DARK : LIQUID_GLASS_SHADOW_LIGHT
}

const SUPPORTS_BACKDROP_FILTER =
  typeof window !== 'undefined' &&
  typeof CSS !== 'undefined' &&
  typeof CSS.supports === 'function' &&
  (CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)'))

// Backdrop blur styles, or none when the browser lacks backdrop-filter.
export function liquidGlassBackdrop() {
  if (!SUPPORTS_BACKDROP_FILTER) return {}
  return {
    backdropFilter: 'blur(2px) saturate(180%) brightness(1.06)',
    WebkitBackdropFilter: 'blur(2px) saturate(180%) brightness(1.06)',
  }
}

// Glass tints per color mode and tone. The dark tint is a light blue wash so cards separate from the navy page;
// the light tint is white over the pale-blue page.
const TINTS = {
  dark: {
    standard: 'rgba(110, 140, 195, 0.10)',
    hero: 'rgba(125, 160, 215, 0.17)',
    quiet: 'rgba(110, 140, 195, 0.05)',
  },
  light: {
    standard: 'rgba(255,255,255,0.34)',
    hero: 'rgba(255,255,255,0.52)',
    quiet: 'rgba(255,255,255,0.20)',
  },
}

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

// Glass background tint for a color mode and tone ('standard' when omitted or unknown).
/**
 * @param {boolean} dark
 * @param {'standard' | 'hero' | 'quiet'} [tone]
 */
export function liquidGlassTint(dark, tone = 'standard') {
  const table = (SUPPORTS_BACKDROP_FILTER ? TINTS : FALLBACK_TINTS)[dark ? 'dark' : 'light']
  return table[tone] ?? table.standard
}

// Drop shadow that lifts a hero card off the page. Other tones have none, so existing cards are unchanged.
// Applied outside the card's clipped glass box, otherwise it would be cut off.
/**
 * @param {boolean} dark
 * @param {'standard' | 'hero' | 'quiet'} [tone]
 */
export function glassLift(dark, tone = 'standard') {
  if (tone !== 'hero') return 'none'
  return dark ? '0 14px 34px -10px rgba(0,0,0,0.5)' : '0 14px 34px -12px rgba(6,43,80,0.30)'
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

// The rim needs mask compositing; without it the gradient would cover the whole card.
export const SUPPORTS_GLASS_RIM =
  typeof CSS !== 'undefined' && typeof CSS.supports === 'function' &&
  (CSS.supports('mask-composite', 'exclude') || CSS.supports('-webkit-mask-composite', 'xor'))

// Light from above, shared with the sphere and calendar: a faint sheen on top and the accent rising from below.
export function glassLight(dark, accent) {
  const sheen = dark ? 'rgba(255,255,255,0.11)' : 'rgba(255,255,255,0.65)'
  const streak = dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.45)'
  // A soft top reflection plus one sharper diagonal streak, which reads as shine rather than frost.
  const top = `linear-gradient(115deg, transparent 18%, ${streak} 27%, transparent 36%), linear-gradient(180deg, ${sheen}, transparent 34%)`
  return accent ? `${top}, radial-gradient(120% 70% at 50% 115%, ${accent}30, transparent 70%)` : top
}

// One-pixel rim: bright at the top left, fading, then picking up the accent at the bottom right.
export function glassRim(dark, accent) {
  const cut = 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)'
  const bright = dark ? 0.75 : 1
  return {
    padding: 1,
    background: `linear-gradient(135deg, rgba(255,255,255,${bright}), rgba(255,255,255,0.12) 30%, rgba(255,255,255,0.08) 62%, ${accent}b3 88%, rgba(255,255,255,${bright * 0.8}))`,
    WebkitMask: cut,
    mask: cut,
    WebkitMaskComposite: 'xor',
    maskComposite: 'exclude',
  }
}

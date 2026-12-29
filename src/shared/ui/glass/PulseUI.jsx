import { RADIUS } from '@/shared/theme/tokens'
import { pulseFonts } from '@/shared/theme/premiumTheme'
import { liquidGlassBackdrop, liquidGlassTint } from '@/shared/theme/liquidGlass'

// Shared glass-style input primitive used by Auth, Profile, Checklist, Review, Pulse Check and Admin —
// background and blur derive from theme/liquidGlass.js, so tuning glass opacity is a one-file change.
// Buttons live in shared/ui/controls/Button.

// Glass input style. Typed as CSSProperties so TSX callers can spread it into `style`.
// `compact` is the shorter field used inside cards. Text stays 16px so iOS does not zoom on focus.
/**
 * @param {import('@/shared/theme/types').PulseTheme} pt
 * @param {boolean} dark
 * @param {{ compact?: boolean }} [options]
 * @returns {import('react').CSSProperties}
 */
export function glassInput(pt, dark, { compact = false } = {}) {
  return {
    width: '100%', padding: compact ? '13px 20px' : '15px 20px', marginBottom: 14,
    borderRadius: RADIUS.pill, border: `1px solid ${pt.border}`,
    background: liquidGlassTint(dark),
    ...liquidGlassBackdrop(),
    color: pt.text, fontSize: 16, fontFamily: pulseFonts.body, boxSizing: 'border-box'
  }
}

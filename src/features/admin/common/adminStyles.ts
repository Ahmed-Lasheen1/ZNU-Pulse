import type { CSSProperties } from 'react'
import { glassInput } from '@/shared/ui/glass/PulseUI'
import type { PulseTheme } from '@/shared/theme/types'
import { RADIUS } from '@/shared/theme/tokens'

export const LIST_LIMIT = 200

// Glass input style used by every admin form field.
export function inStyle(pt: PulseTheme, dark: boolean): CSSProperties {
  return { ...glassInput(pt, dark), borderRadius: RADIUS.md }
}

// Monospace look of the bulk-add text areas; 16px keeps iOS from zooming on focus.
export const BULK_TEXT: CSSProperties = { resize: 'vertical', fontFamily: 'monospace', fontSize: 16, lineHeight: 1.5 }

// Label above an admin form field.
export function fieldLabel(pt: PulseTheme): CSSProperties {
  return { color: pt.textMuted, fontSize: 12, display: 'block', marginBottom: 4, fontWeight: 600 }
}

// Heading above a group of admin rows.
export function groupHeading(color: string): CSSProperties {
  return { color, marginBottom: 8, fontWeight: 800, fontSize: 14, display: 'flex', alignItems: 'center', gap: 8 }
}

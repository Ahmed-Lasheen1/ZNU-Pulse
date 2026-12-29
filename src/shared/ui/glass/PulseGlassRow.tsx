import type { CSSProperties, ReactNode, KeyboardEvent } from 'react'
import { liquidGlassBackdrop, liquidGlassShadow, liquidGlassLift, liquidGlassTint, glassRowTint, glassRowBorder } from '@/shared/theme/liquidGlass'
import { getPulseTheme } from '@/shared/theme/premiumTheme'
import { PRESS_TOUCH_DELAY_MS, RADIUS } from '@/shared/theme/tokens'
import { useLiquidPress, LiquidPressLens, pressClassName, type PressSize } from '@/shared/ui/glass/liquidPress'
import { useContext } from 'react'
import { GlassDepthContext } from '@/shared/ui/glass/GlassDepth'

interface PulseGlassRowProps {
  dark: boolean
  radius?: number
  active?: boolean
  activeTint?: string
  // Deprecated and ignored: the hover hint now comes from the shared lens of every clickable row.
  hoverTint?: string
  // Press scale of a clickable row; defaults to pill for fully round rows and wide otherwise.
  pressScale?: PressSize
  onClick?: () => void
  style?: CSSProperties
  // Replaces the standard backdrop blur.
  blur?: string
  children: ReactNode
  role?: string
  tabIndex?: number
  onKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => void
  'aria-label'?: string
  'aria-pressed'?: boolean
}

// Lens strength per size: pill rows are small, so the tint can be full; wide rows hold more content.
const LENS_STRENGTH: Record<PressSize, number> = { pill: 1, wide: 0.7, card: 0.45 }

// Glass row with the shared recipe (backdrop blur, inner edge, neutral tint and, outside cards, a drop shadow).
// A row with an onClick is a keyboard-accessible button by default (role, tab stop, Enter/Space) and
// shares the liquid press (hover hint, scale and clear lens); callers may still pass their own role, tabIndex or onKeyDown.
export default function PulseGlassRow({
  dark, radius = RADIUS.lg, active, activeTint, hoverTint: _hoverTint, pressScale, onClick, style = {}, blur, children, role, tabIndex, onKeyDown, ...rest
}: PulseGlassRowProps) {
  const interactive = !!onClick
  // A row inside a card is flat: tint and edge only.
  const nested = useContext(GlassDepthContext)
  const pt = getPulseTheme(dark)
  const press = useLiquidPress({ disabled: !interactive, touchDelayMs: PRESS_TOUCH_DELAY_MS })
  const size: PressSize = pressScale ?? (radius >= 999 ? 'pill' : 'wide')

  // Activates the row with Enter or Space when the row itself (not a nested control) has focus.
  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onClick?.()
    }
  }

  // Shows the press, then runs the caller's key handler or the default activation.
  function handlePressKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    press.handlers.onKeyDown(e)
    ;(onKeyDown ?? handleKeyDown)(e)
  }

  return (
    <div
      {...rest}
      {...(interactive ? press.handlers : {})}
      role={role ?? (interactive ? 'button' : undefined)}
      tabIndex={tabIndex ?? (interactive ? 0 : undefined)}
      onKeyDown={interactive ? handlePressKeyDown : onKeyDown}
      onClick={onClick}
      className={interactive ? pressClassName(size) : undefined}
      data-pressed={interactive ? press.pressed : undefined}
      style={{
        position: 'relative', overflow: 'hidden', borderRadius: radius,
        cursor: interactive ? 'pointer' : 'default',
        boxShadow: nested ? undefined : liquidGlassLift(dark),
        ...style,
      }}
    >
      {!nested && <div aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', ...liquidGlassBackdrop(blur) }} />}
      {!nested && <div aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', boxShadow: liquidGlassShadow(dark) }} />}
      <div aria-hidden style={{
        position: 'absolute', inset: 0, borderRadius: 'inherit',
        background: active && activeTint ? activeTint : nested ? glassRowTint(dark) : liquidGlassTint(dark),
        boxShadow: nested ? `inset 0 0 0 1px ${glassRowBorder(dark)}` : undefined,
      }} />
      <div style={{ position: 'relative', zIndex: 1 }}>{children}</div>
      {interactive && <LiquidPressLens accent={pt.cobalt} secondary={pt.indigo} strength={LENS_STRENGTH[size]} />}
    </div>
  )
}

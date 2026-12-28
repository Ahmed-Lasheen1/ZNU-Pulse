import { useContext } from 'react'
import { GlassDepthContext } from '@/shared/ui/glass/GlassDepth'
import { forwardRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react'
import { getPulseTheme, pulseFonts } from '@/shared/theme/premiumTheme'
import { liquidGlassBackdrop, liquidGlassShadow, liquidGlassLift, liquidGlassTint } from '@/shared/theme/liquidGlass'
import { ON_ACCENT, DISABLED_OPACITY, RADIUS } from '@/shared/theme/tokens'
import { useLiquidPress, LiquidPressLens, pressClassName } from '@/shared/ui/glass/liquidPress'

// solid: filled; tinted: soft fill; outline: accent border; ghost: neutral border; primary: gradient; glass: glass pill.
export type ButtonVariant = 'solid' | 'tinted' | 'outline' | 'ghost' | 'primary' | 'glass'
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'field'

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color'> {
  dark: boolean
  variant?: ButtonVariant
  // xs: tools; sm: row actions; md: main action; lg: full-width action; field: under form fields.
  size?: ButtonSize
  // Accent color (text color for the glass variant).
  color?: string
  // Text color on a solid or primary fill.
  onColor?: string
  fullWidth?: boolean
  children: ReactNode
}

// Padding and type of each size.
const SIZES: Record<ButtonSize, CSSProperties> = {
  xs: { padding: '6px 12px', fontSize: 11.5, fontWeight: 700 },
  sm: { padding: '8px 16px', fontSize: 12, fontWeight: 700 },
  md: { padding: '12px 24px', fontSize: 14, fontWeight: 800 },
  lg: { padding: '15px', fontSize: 14, fontWeight: 800 },
  field: { padding: '11px', fontSize: 13, fontWeight: 700 },
}

// Shared pill button that lifts into tinted liquid glass while pressed (press logic lives in ui/glass/liquidPress).
const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    dark, variant = 'solid', size = 'sm', color, onColor, fullWidth = false, type = 'button', disabled, className, style, children,
    onPointerDown, onPointerUp, onPointerCancel, onPointerLeave, onKeyDown, onKeyUp, onBlur, ...rest
  },
  ref
) {
  const pt = getPulseTheme(dark)
  const accent = color ?? pt.cobalt
  const glass = variant === 'glass'
  const filled = variant === 'solid' || variant === 'primary'
  const wide = fullWidth || size === 'lg' || size === 'field'
  const press = useLiquidPress({ disabled })
  // Inside a card the card already blurs, so the button adds no blur and no drop shadow.
  const nested = useContext(GlassDepthContext)
  const blur = nested ? {} : liquidGlassBackdrop()
  // Set through a class and a variable, so the focus ring can still replace the shadow.
  const lifted = glass && !nested

  const looks: Record<ButtonVariant, CSSProperties> = {
    solid: { background: accent, color: onColor ?? ON_ACCENT, border: 'none' },
    tinted: { background: `${accent}18`, color: accent, border: `1px solid ${accent}55` },
    outline: { background: 'transparent', color: accent, border: `1px solid ${accent}66` },
    ghost: { background: 'transparent', color: pt.sub, border: `1px solid ${pt.border}` },
    primary: {
      background: `linear-gradient(135deg, ${pt.cobalt}cc, ${pt.indigo}cc)`, color: onColor ?? '#fff', border: 'none',
      boxShadow: `0 8px 28px ${pt.cobalt}35`, ...blur,
    },
    glass: {
      overflow: 'hidden', isolation: 'isolate',
      background: 'transparent', color: color ?? pt.sub, border: 'none', ...blur,
    },
  }

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      {...rest}
      data-pressed={press.pressed}
      // Press handlers also call the caller's own handlers.
      onPointerDown={e => { press.handlers.onPointerDown(e); onPointerDown?.(e) }}
      onPointerMove={press.handlers.onPointerMove}
      onPointerUp={e => { press.handlers.onPointerUp(); onPointerUp?.(e) }}
      onPointerCancel={e => { press.handlers.onPointerCancel(); onPointerCancel?.(e) }}
      onPointerLeave={e => { press.handlers.onPointerLeave(); onPointerLeave?.(e) }}
      onKeyDown={e => { press.handlers.onKeyDown(e); onKeyDown?.(e) }}
      onKeyUp={e => { press.handlers.onKeyUp(); onKeyUp?.(e) }}
      onBlur={e => { press.handlers.onBlur(); onBlur?.(e) }}
      className={['study-btn', 'glass-focus-ring', pressClassName(wide ? 'wide' : 'pill'), 'liquid-press-btn', lifted ? 'glass-lift' : '', className].filter(Boolean).join(' ')}
      style={{
        position: 'relative',
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        borderRadius: RADIUS.pill, fontFamily: pulseFonts.body, whiteSpace: 'nowrap',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? DISABLED_OPACITY : 1,
        width: fullWidth ? '100%' : undefined,
        ...SIZES[size],
        ...looks[variant],
        ...(lifted ? ({ '--glass-lift': liquidGlassLift(dark) } as CSSProperties) : {}),
        ...style,
      }}
    >
      {glass ? (
        <>
          <span aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', boxShadow: liquidGlassShadow(dark), pointerEvents: 'none' }} />
          <span aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', background: liquidGlassTint(dark), pointerEvents: 'none' }} />
          <span style={{ position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>{children}</span>
        </>
      ) : children}
      <LiquidPressLens accent={accent} secondary={pt.indigo} filled={filled} />
    </button>
  )
})

export default Button

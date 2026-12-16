import { forwardRef, useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react'
import { getPulseTheme, pulseFonts } from '@/shared/theme/premiumTheme'
import { liquidGlassBackdrop, liquidGlassShadow, liquidGlassTint } from '@/shared/theme/liquidGlass'
import { ON_ACCENT, DISABLED_OPACITY, RADIUS } from '@/shared/theme/tokens'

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

// Shortest time a press stays glass, so quick taps are still visible.
const MIN_PRESS_MS = 220

// `scale` is used so existing `transform` press styles still apply.
const STYLE_ID = 'liquid-button-style'
const STYLE = `
  button.liquid-press {
    --liquid-scale: 1.09;
    scale: 1;
    transition: scale .45s cubic-bezier(.34,1.8,.5,1), transform .2s ease, opacity .2s ease, color .25s ease,
      background-color .25s ease, border-color .25s ease, box-shadow .25s ease;
    -webkit-tap-highlight-color: transparent;
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    user-select: none;
    touch-action: manipulation;
  }
  button.liquid-press-wide { --liquid-scale: 1.025; }
  button.liquid-press[data-pressed='true'] { scale: var(--liquid-scale); }
  .liquid-press-lens {
    position: absolute; inset: 0; z-index: 2; border-radius: inherit; pointer-events: none; opacity: 0;
    -webkit-backdrop-filter: saturate(1.9) brightness(1.12);
    backdrop-filter: saturate(1.9) brightness(1.12);
    transition: opacity .28s ease;
  }
  button[data-pressed='true'] > .liquid-press-lens { opacity: 1; }
  @media (prefers-reduced-motion: reduce) {
    button.liquid-press[data-pressed='true'] { scale: 1; }
  }
`

// Adds the press styles to the page once, however many buttons there are.
if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
  const tag = document.createElement('style')
  tag.id = STYLE_ID
  tag.textContent = STYLE
  document.head.appendChild(tag)
}

// Converts a hex colour to rgba.
function toRgba(hex: string, alpha: number) {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  const n = match ? parseInt(match[1], 16) : 0x64748b
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`
}

// Shared pill button that lifts into tinted liquid glass while pressed.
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
  const [pressed, setPressed] = useState(false)
  const startedAt = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  // Clears the pending release on unmount.
  useEffect(() => () => clearTimeout(timer.current), [])

  // Starts a press.
  function press() {
    clearTimeout(timer.current)
    startedAt.current = Date.now()
    setPressed(true)
  }

  // Ends a press once the minimum time has passed.
  function release() {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setPressed(false), Math.max(0, MIN_PRESS_MS - (Date.now() - startedAt.current)))
  }

  // Drops a press at once, used when a touch turns into a scroll.
  function cancel() {
    clearTimeout(timer.current)
    setPressed(false)
  }

  // A button disabled mid-press gets no pointerup, so the press is dropped here.
  useEffect(() => {
    if (disabled) cancel()
  }, [disabled])

  const looks: Record<ButtonVariant, CSSProperties> = {
    solid: { background: accent, color: onColor ?? ON_ACCENT, border: 'none' },
    tinted: { background: `${accent}18`, color: accent, border: `1px solid ${accent}55` },
    outline: { background: 'transparent', color: accent, border: `1px solid ${accent}66` },
    ghost: { background: 'transparent', color: pt.sub, border: `1px solid ${pt.border}` },
    primary: {
      background: `linear-gradient(135deg, ${pt.cobalt}cc, ${pt.indigo}cc)`, color: onColor ?? '#fff', border: 'none',
      boxShadow: `0 8px 28px ${pt.cobalt}35`, ...liquidGlassBackdrop(),
    },
    glass: {
      overflow: 'hidden', isolation: 'isolate',
      background: 'transparent', color: color ?? pt.sub, border: 'none', ...liquidGlassBackdrop(),
    },
  }

  // Filled buttons only gain shine; see-through ones also take a two-colour tint.
  const sheen = 'linear-gradient(160deg, rgba(255,255,255,0.30), rgba(255,255,255,0) 55%)'
  const lens: CSSProperties = {
    background: filled ? sheen : `${sheen}, linear-gradient(90deg, ${toRgba(accent, 0.34)}, ${toRgba(pt.indigo, 0.26)})`,
    boxShadow: `0 10px 28px ${toRgba(accent, 0.45)}, inset 0 1.5px 1px rgba(255,255,255,0.9), inset 0 -1.5px 1px rgba(255,255,255,0.55), inset 0 0 16px ${toRgba(accent, 0.5)}`,
  }

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      {...rest}
      data-pressed={pressed && !disabled}
      // Press handlers also call the caller's own handlers.
      onPointerDown={e => { if (e.button === 0) press(); onPointerDown?.(e) }}
      onPointerUp={e => { release(); onPointerUp?.(e) }}
      onPointerCancel={e => { cancel(); onPointerCancel?.(e) }}
      onPointerLeave={e => { release(); onPointerLeave?.(e) }}
      onKeyDown={e => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) press(); onKeyDown?.(e) }}
      onKeyUp={e => { release(); onKeyUp?.(e) }}
      onBlur={e => { release(); onBlur?.(e) }}
      className={['study-btn', 'glass-focus-ring', 'liquid-press', wide && 'liquid-press-wide', className].filter(Boolean).join(' ')}
      style={{
        position: 'relative',
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        borderRadius: RADIUS.pill, fontFamily: pulseFonts.body, whiteSpace: 'nowrap',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? DISABLED_OPACITY : 1,
        width: fullWidth ? '100%' : undefined,
        ...SIZES[size],
        ...looks[variant],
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
      <span aria-hidden className="liquid-press-lens" style={lens} />
    </button>
  )
})

export default Button

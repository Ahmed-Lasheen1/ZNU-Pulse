import { forwardRef, useEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { getPulseTheme, pulseFonts } from '@/shared/theme/premiumTheme'
import { Z } from '@/shared/theme/tokens'
import PulseGlassRow from '@/shared/ui/glass/PulseGlassRow'
import { useLiquidPress, LiquidPressLens, pressClassName } from '@/shared/ui/glass/liquidPress'

// The bar is a dark glass strip in both color modes, so everything inside it uses light text.
const BAR_TINT = 'rgba(1,12,74,0.55)'

// Text colors for content placed inside the bar.
export const BAR_TEXT = '#FFFFFF'
export const BAR_TEXT_MUTED = 'rgba(255,255,255,0.7)'

// Base look of the pill buttons placed inside the bar.
export const BAR_BUTTON_BASE: CSSProperties = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
  height: 46, padding: 0, boxSizing: 'border-box', borderRadius: 999, cursor: 'pointer',
  fontFamily: pulseFonts.body, fontWeight: 700, fontSize: 13, whiteSpace: 'nowrap',
}

// The bar is dark in both modes, so the lens secondary tint always comes from the dark theme.
const BAR_LENS_SECONDARY = getPulseTheme(true).indigo

interface BarButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  // Lens tint color; solid buttons pass their fill color.
  accent?: string
  // Solid buttons only gain a sheen under the lens.
  filled?: boolean
}

// Pill button of the action bar: the bar look plus the shared liquid press at the small "bar" size, so a pressed
// button never grows past the clipped edge of the bar; callers pass colors through style.
export const BarButton = forwardRef<HTMLButtonElement, BarButtonProps>(function BarButton(
  {
    accent = '#38bdf8', filled = false, className, style, disabled, children,
    onPointerDown, onPointerUp, onPointerCancel, onPointerLeave, onKeyDown, onKeyUp, onBlur, ...rest
  },
  ref
) {
  const press = useLiquidPress({ disabled })

  return (
    <button
      ref={ref}
      type="button"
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
      className={['glass-focus-ring', pressClassName('bar'), 'liquid-press-btn', className].filter(Boolean).join(' ')}
      style={{ ...BAR_BUTTON_BASE, position: 'relative', ...style }}
    >
      {children}
      <LiquidPressLens accent={accent} secondary={BAR_LENS_SECONDARY} filled={filled} />
    </button>
  )
})

interface StudyActionBarProps {
  dark: boolean
  ariaLabel: string
  onHeightChange?: (height: number) => void
  maxWidth?: string
  hint?: ReactNode
  children: ReactNode
}

// Fixed bottom action bar; reports its height and lifts toasts above itself.
export default function StudyActionBar({
  dark, ariaLabel, onHeightChange, maxWidth = 'min(1080px, 92vw)', hint, children
}: StudyActionBarProps) {
  const barRef = useRef<HTMLDivElement>(null)

  // Reports the bar height to the page and keeps toasts above the bar.
  useEffect(() => {
    const el = barRef.current
    if (!el) return
    const update = () => {
      const h = el.offsetHeight
      onHeightChange?.(h)
      document.documentElement.style.setProperty('--toast-bottom', `${h + 12}px`)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => {
      observer.disconnect()
      document.documentElement.style.removeProperty('--toast-bottom')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return createPortal(
    <div
      ref={barRef}
      style={{
        position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: Z.actionBar,
        display: 'flex', justifyContent: 'center', pointerEvents: 'none',
        paddingBottom: 'calc(10px + env(safe-area-inset-bottom, 0px))',
        fontFamily: pulseFonts.body,
      }}
    >
      <div style={{
        width: maxWidth, boxSizing: 'border-box',
        padding: '0 clamp(16px, 3vw, 36px)', pointerEvents: 'auto',
      }}>
        <PulseGlassRow dark={dark} radius={24} active activeTint={BAR_TINT} role="toolbar" aria-label={ariaLabel}>
          <div style={{ padding: '8px 10px' }}>
            {children}
            {hint && (
              <div className="kbd-hint" style={{
                textAlign: 'center', color: BAR_TEXT_MUTED,
                fontSize: 10, fontWeight: 600, letterSpacing: 0.3, marginTop: 4,
              }}>{hint}</div>
            )}
          </div>
        </PulseGlassRow>
      </div>
    </div>,
    document.body
  )
}

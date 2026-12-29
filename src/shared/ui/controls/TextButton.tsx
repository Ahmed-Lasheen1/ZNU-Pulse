import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { getPulseTheme, pulseFonts } from '@/shared/theme/premiumTheme'
import { DISABLED_OPACITY } from '@/shared/theme/tokens'

interface TextButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  dark: boolean
  muted?: boolean
}

// Borderless button that reads as text: links, "Cancel" and back actions.
const TextButton = forwardRef<HTMLButtonElement, TextButtonProps>(function TextButton(
  { dark, muted, disabled, className, style, ...rest }, ref
) {
  const pt = getPulseTheme(dark)
  return (
    <button
      ref={ref} type="button" disabled={disabled} {...rest}
      className={['glass-focus-ring', className].filter(Boolean).join(' ')}
      style={{
        background: 'none', border: 'none', padding: 0, cursor: disabled ? 'not-allowed' : 'pointer',
        fontFamily: pulseFonts.body, fontSize: 12, fontWeight: 600,
        color: muted ? pt.textMuted : pt.cobalt, opacity: disabled ? DISABLED_OPACITY : 1, ...style,
      }}
    />
  )
})

export default TextButton

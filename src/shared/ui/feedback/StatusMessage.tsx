import { getPulseTheme, pulseFonts } from '@/shared/theme/premiumTheme'
import { RADIUS } from '@/shared/theme/tokens'
import PulseGlassRow from '@/shared/ui/glass/PulseGlassRow'
import { isSuccessMessage } from '@/shared/utils/messageStyle'

interface StatusMessageProps {
  message: string
  // flat: tinted banner; glass: auth pages; text: one line inside a form.
  variant?: 'flat' | 'glass' | 'text'
  // Needed by the glass and text variants.
  dark?: boolean
}

// Success or error message of a form action, announced to screen readers.
export default function StatusMessage({ message, variant = 'flat', dark = true }: StatusMessageProps) {
  if (!message) return null
  const ok = isSuccessMessage(message)
  const role = ok ? 'status' : 'alert'
  const pt = getPulseTheme(dark)
  const color = ok ? pt.success : pt.danger

  if (variant === 'text') return <div role={role} style={{ color, fontSize: 13, marginBottom: 8 }}>{message}</div>

  if (variant === 'glass') {
    return (
      <div role={role} style={{ marginBottom: 16 }}>
        <PulseGlassRow dark={dark} radius={RADIUS.md} active activeTint={`${color}2E`}>
          <div style={{ padding: '11px 16px', fontSize: 12, fontWeight: 700, color, fontFamily: pulseFonts.body, textAlign: 'center' }}>{message}</div>
        </PulseGlassRow>
      </div>
    )
  }

  return (
    <div role={role} style={{
      background: ok ? 'rgba(34,197,94,0.125)' : 'rgba(239,68,68,0.125)',
      border: `1px solid ${ok ? 'rgba(34,197,94,0.25)' : 'rgba(239,68,68,0.25)'}`,
      borderRadius: RADIUS.md, padding: '12px 16px', marginBottom: 16,
      color: ok ? 'var(--success-text)' : 'var(--danger-text)', fontSize: 13, textAlign: 'center', fontWeight: 600,
    }}>{message}</div>
  )
}

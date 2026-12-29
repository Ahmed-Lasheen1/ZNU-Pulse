import type { ReactNode, CSSProperties, InputHTMLAttributes } from 'react'
import { Eye, EyeOff, Lock } from 'lucide-react'
import { getPulseTheme, pulseFonts } from '@/shared/theme/premiumTheme'
import PulseGlassRow from '@/shared/ui/glass/PulseGlassRow'
import type { PulseTheme } from '@/shared/theme/types'

// Shared shell for every full-screen auth-style page (Auth, Reset
// Password): a pill-shaped glass field and its input style. Buttons come from shared/ui/controls/Button and
// toggles from shared/ui/controls/PillTabs.

// Pill-shaped glass field that wraps an input.
export function GlassField({ dark, children }: { dark: boolean; children: ReactNode }) {
  return (
    <PulseGlassRow dark={dark} radius={999}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '14px 20px' }}>
        {children}
      </div>
    </PulseGlassRow>
  )
}

// Shared plain-<input> reset — same box model every field in the auth
// shell needs, parameterized just enough for the OTP input's centered
// large digits.
export function inputResetStyle(pt: PulseTheme, opts: Partial<CSSProperties> = {}): CSSProperties {
  return {
    flex: 1, minWidth: 0, background: 'transparent', border: 'none',
    color: pt.text, fontSize: 16, fontFamily: pulseFonts.body, fontWeight: 600,
    ...opts
  }
}

interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'style'> {
  dark: boolean
  shown: boolean
  onToggleShown: () => void
}

// Glass password field with a lock icon and a show/hide button.
export function PasswordField({ dark, shown, onToggleShown, ...input }: PasswordFieldProps) {
  const pt = getPulseTheme(dark)

  return (
    <GlassField dark={dark}>
      <Lock size={15} color={pt.faint} style={{ flexShrink: 0 }} />
      <input {...input} type={shown ? 'text' : 'password'} style={inputResetStyle(pt)} />
      <button
        type="button" aria-label={shown ? 'Hide password' : 'Show password'} onClick={onToggleShown}
        style={{ background: 'none', border: 'none', cursor: 'pointer', color: pt.sub, flexShrink: 0 }}
      >
        {shown ? <EyeOff size={15} /> : <Eye size={15} />}
      </button>
    </GlassField>
  )
}

import StatusMessage from '@/shared/ui/feedback/StatusMessage'
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/core/supabase'
import { getPulseTheme, pulseFonts, ON_BACKGROUND } from '@/shared/theme/premiumTheme'
import PulseBrand from '@/shared/ui/display/PulseBrand'
import Button from '@/shared/ui/controls/Button'
import { GlassField, inputResetStyle } from '@/features/account/AuthPrimitives'
import { MIN_PASSWORD_LENGTH } from '@/features/account/passwordRules'

// Reset-password page opened from the emailed link.
export default function ResetPassword({ dark = true }: { dark?: boolean }) {
  const navigate = useNavigate()
  const pt = getPulseTheme(dark)
  const [ready, setReady] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  // Checks that the reset link produced a valid session.
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setReady(!!session)
      if (!session) setMessage('❌ This reset link is invalid or expired. Please request a new one.')
    })
  }, [])

  // Saves the new password.
  async function handleSubmit() {
    if (!password || password.length < MIN_PASSWORD_LENGTH) return setMessage(`❌ Password must be at least ${MIN_PASSWORD_LENGTH} characters`)
    if (password !== confirm) return setMessage('❌ Passwords do not match')
    setLoading(true); setMessage('')
    const { error } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (error) return setMessage('❌ ' + error.message)
    setMessage('✅ Password updated! Redirecting...')
    setTimeout(() => navigate('/'), 1500)
  }

  return (
    <div style={{ position: 'relative', minHeight: '100dvh' }}>
      <div style={{
        position: 'relative', zIndex: 1, minHeight: '100dvh',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24
      }}>
        <div style={{ width: '100%', maxWidth: 400 }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}>
            <PulseBrand dark={dark} logoSize={56} fontSize={26} />
          </div>
          <p style={{ textAlign: 'center', fontSize: 12, color: ON_BACKGROUND.secondary, marginBottom: 20, fontFamily: pulseFonts.body }}>
            Set a new password
          </p>

          <StatusMessage variant="glass" dark={dark} message={message} />

          {ready ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <GlassField dark={dark}>
                <input type="password" value={password} onChange={e => setPassword(e.target.value)}
                  placeholder={`New password (min ${MIN_PASSWORD_LENGTH} characters)`} style={inputResetStyle(pt)} />
              </GlassField>
              <GlassField dark={dark}>
                <input type="password" value={confirm} onChange={e => setConfirm(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                  placeholder="Confirm new password" style={inputResetStyle(pt)} />
              </GlassField>
              <Button dark={dark} variant="primary" size="lg" fullWidth disabled={loading} onClick={handleSubmit}>
                {loading ? 'Saving...' : 'Save New Password'}
              </Button>
            </div>
          ) : (
            <Button dark={dark} variant="glass" size="field" fullWidth color={pt.text} onClick={() => navigate('/auth')}>
              ← Back to Sign In
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

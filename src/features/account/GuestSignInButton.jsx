import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogIn } from 'lucide-react'
import { ON_BACKGROUND } from '@/shared/theme/premiumTheme'
import { useAuth } from '@/core/contexts'
import { readStoredUser } from '@/app/session'
import { useLimitedAppearance } from '@/shared/hooks/useLimitedAppearance'
import Button from '@/shared/ui/controls/Button'

// Same page-load budget as NotifyPermissionButton: guests are nudged a few times; signing in stays available in the menu.
const MAX_PROMPT_SHOWS = 3

// Pill that invites guests to sign in (shown only a few times); uses the shared Button for the liquid press.
export default function GuestSignInButton({ dark }) {
  const navigate = useNavigate()
  const { user, authLoaded } = useAuth()

  // Known before the session check ends: no saved user and no sign-in code in the address means a guest.
  // Deciding this early lets the button take its space on the first paint instead of pushing the page down.
  const [likelyGuest] = useState(() => !readStoredUser() && !new URLSearchParams(window.location.search).has('code'))
  // Signed-in users never match, so they never spend the guest budget.
  const wouldShow = !user && (authLoaded || likelyGuest)
  const allowedByBudget = useLimitedAppearance('znu_guest_cta', wouldShow, MAX_PROMPT_SHOWS)

  if (!wouldShow || !allowedByBudget) return null

  return (
    <Button
      dark={dark} variant="ghost" size="sm" onClick={() => navigate('/auth')}
      style={{ display: 'flex', padding: '6px 16px', color: ON_BACKGROUND.secondary, margin: '0 auto 16px', whiteSpace: 'normal', textAlign: 'center' }}
    >
      <LogIn size={13} color={ON_BACKGROUND.secondary} />
      Get started — sign in or create an account
    </Button>
  )
}

import { useState, useEffect } from 'react'
import { ON_BACKGROUND } from '@/shared/theme/premiumTheme'
import { useToast } from '@/shared/ui/feedback/ToastProvider'
import Button from '@/shared/ui/controls/Button'
import { useNotificationStatus } from '@/features/notifications/useNotificationStatus'
import { subscribeToPush } from '@/services/notifications/pushNotifications'
import { useOncePerSession } from '@/shared/hooks/useOncePerSession'
import { useLimitedAppearance } from '@/shared/hooks/useLimitedAppearance'
import { NOTIFICATION_MESSAGES, subscribeErrorMessage } from '@/services/notifications/notificationMessages'
import { BellIcon } from '@/shared/icons/tool-icons'

const MAX_PROMPT_SHOWS = 3

// Removes a leading emoji or symbol from a label.
function stripLeadingEmoji(text) {
  return text.replace(/^[^\p{L}\p{N}]+/u, '').trim()
}

// Small pill that asks the user to enable push notifications (shown only a few times); uses the shared Button for the liquid press.
export default function NotifyPermissionButton({ dark, label = 'Enable notifications' }) {
  const showToast = useToast()
  const { supported, permission, enabled, checked, refresh } = useNotificationStatus()
  const [busy, setBusy] = useState(false)

  const canToastUnsupported = useOncePerSession('znu_notif_unsupported_toast')
  const canToastDenied = useOncePerSession('znu_notif_denied_toast')

  // A never-asked permission cannot have a subscription, so it needs no async check and shows on the first paint.
  // Granted permission still waits for the check, to avoid flashing the button at subscribed users.
  const wouldShow = supported && (permission === 'default' || (checked && permission !== 'denied' && !enabled))
  const allowedByBudget = useLimitedAppearance('znu_notif_prompt', wouldShow, MAX_PROMPT_SHOWS)

  // Explains once per session when this browser can't do push notifications.
  useEffect(() => {
    if (!checked || !canToastUnsupported) return
    if (!supported) showToast(NOTIFICATION_MESSAGES.unsupported, 'info')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checked, supported])

  // Explains once per session when notifications are blocked.
  useEffect(() => {
    if (!checked || !canToastDenied) return
    if (supported && permission === 'denied') showToast(NOTIFICATION_MESSAGES.blocked, 'info')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checked, supported, permission])

  // Asks for permission and subscribes this device to push notifications.
  async function handleClick() {
    setBusy(true)
    let perm = permission
    if (perm === 'default') {
      perm = await Notification.requestPermission()
    }

    if (perm !== 'granted') {
      setBusy(false)
      showToast(perm === 'denied' ? NOTIFICATION_MESSAGES.blocked : NOTIFICATION_MESSAGES.notGranted, 'info')
      await refresh()
      return
    }

    const result = await subscribeToPush()
    setBusy(false)
    await refresh()

    if (result.success) {
      showToast('✅ Notifications enabled!')
      return
    }

    showToast(subscribeErrorMessage(result.reason), 'error')
  }

  if (!wouldShow || !allowedByBudget) return null

  return (
    <Button
      dark={dark} variant="ghost" size="sm" onClick={handleClick} disabled={busy}
      style={{ display: 'flex', padding: '6px 16px', color: ON_BACKGROUND.secondary, margin: '0 auto 16px', whiteSpace: 'normal', textAlign: 'center' }}
    >
      <BellIcon color={ON_BACKGROUND.secondary} size={13} />
      {busy ? 'Enabling...' : (permission === 'granted' ? 'Finish enabling notifications' : stripLeadingEmoji(label))}
    </Button>
  )
}

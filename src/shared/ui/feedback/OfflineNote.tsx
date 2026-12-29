import InfoNotice from '@/shared/ui/feedback/InfoNotice'
import { OfflineIcon } from '@/shared/icons/tool-icons'
import { useOnlineStatus } from '@/shared/hooks/useOnlineStatus'

interface OfflineNoteProps {
  dark: boolean
  message?: string
  alwaysShow?: boolean
}

// Notice shown while the device is offline (or always, when the page already knows it shows a saved copy).
export default function OfflineNote({
  dark,
  message = "You're offline — showing your saved copy.",
  alwaysShow = false,
}: OfflineNoteProps) {
  const online = useOnlineStatus()
  if (!alwaysShow && online) return null

  return (
    <InfoNotice dark={dark} tone="warning" Icon={OfflineIcon} marginBottom={16}>{message}</InfoNotice>
  )
}

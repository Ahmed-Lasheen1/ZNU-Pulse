import { useRef, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useDialogKeyboard } from '@/shared/hooks/useDialogKeyboard'
import { Z, RADIUS } from '@/shared/theme/tokens'
import { liquidGlassBackdrop, NAV_BLUR } from '@/shared/theme/liquidGlass'

interface DialogShellProps {
  open: boolean
  onClose: () => void
  // Id of the element that holds the dialog's visible title.
  labelledBy: string
  maxWidth?: number
  zIndex?: number
  initialFocusRef?: RefObject<HTMLElement>
  children: ReactNode
}

// Modal layer and dialog (APG pattern): backdrop click and Escape close it, Tab stays inside, focus returns to the opener.
// Portaled to the body so no transformed ancestor can shift it.
export default function DialogShell({
  open, onClose, labelledBy, maxWidth = 360, zIndex = Z.dialog, initialFocusRef, children,
}: DialogShellProps) {
  const dialogRef = useRef<HTMLDivElement>(null)

  useDialogKeyboard({ open, onClose, dialogRef, initialFocusRef })

  if (!open) return null

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex,
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
      }}
    >
      <div
        ref={dialogRef}
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        // Same as the navigation: only the panel blurs, over an untouched page; the card adds tint and edges.
        style={{ width: '100%', maxWidth, borderRadius: RADIUS.lg, ...liquidGlassBackdrop(NAV_BLUR) }}
      >
        {children}
      </div>
    </div>,
    document.body
  )
}

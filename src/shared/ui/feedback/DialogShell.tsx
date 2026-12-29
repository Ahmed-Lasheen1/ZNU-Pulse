import { useRef, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useBodyScrollLock } from '@/shared/hooks/useBodyScrollLock'
import { useDialogKeyboard } from '@/shared/hooks/useDialogKeyboard'
import { Z, RADIUS } from '@/shared/theme/tokens'
import { liquidGlassBackdrop, NAV_BLUR } from '@/shared/theme/liquidGlass'

// Soft blur of the page behind an open dialog; the dim color is --scrim in src/styles/index.css.
const SCRIM_BLUR = 'blur(4px)'

// Props of the shared modal shell.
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

// Modal layer and dialog (APG pattern): dims the page and locks its scroll; backdrop click and Escape close it,
// Tab stays inside, focus returns to the opener.
// Portaled to the body so no transformed ancestor can shift it.
export default function DialogShell({
  open, onClose, labelledBy, maxWidth = 360, zIndex = Z.dialog, initialFocusRef, children,
}: DialogShellProps) {
  const dialogRef = useRef<HTMLDivElement>(null)

  useBodyScrollLock(open)
  useDialogKeyboard({ open, onClose, dialogRef, initialFocusRef })

  if (!open) return null

  return createPortal(
    <div
      role="presentation"
      style={{
        position: 'fixed', inset: 0, zIndex,
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
      }}
    >
      {/* A sibling of the panel, not its parent: a blurred parent would limit what the panel's own glass can blur. */}
      <div
        aria-hidden="true"
        onClick={onClose}
        style={{ position: 'absolute', inset: 0, background: 'var(--scrim)', ...liquidGlassBackdrop(SCRIM_BLUR) }}
      />
      <div
        ref={dialogRef}
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        // The panel blurs what is behind it like the navigation does; the card adds tint and edges.
        // Positioned, so it paints above the backdrop.
        style={{ position: 'relative', width: '100%', maxWidth, borderRadius: RADIUS.lg, ...liquidGlassBackdrop(NAV_BLUR) }}
      >
        {children}
      </div>
    </div>,
    document.body
  )
}

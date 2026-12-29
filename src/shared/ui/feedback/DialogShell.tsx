import { useRef, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { usePrefersReducedMotion } from '@/shared/hooks/usePrefersReducedMotion'
import { useBodyScrollLock } from '@/shared/hooks/useBodyScrollLock'
import { useDialogKeyboard } from '@/shared/hooks/useDialogKeyboard'
import { Z, RADIUS } from '@/shared/theme/tokens'
import { liquidGlassBackdrop, NAV_BLUR } from '@/shared/theme/liquidGlass'

// Soft blur of the page behind an open dialog; the dim color is --scrim in src/styles/index.css.
const SCRIM_BLUR = 'blur(4px)'

// Spring of the bottom sheet's entrance.
const SHEET_SPRING = { type: 'spring' as const, stiffness: 380, damping: 32 }

// Props of the shared modal shell.
interface DialogShellProps {
  open: boolean
  onClose: () => void
  // Id of the element that holds the dialog's visible title.
  labelledBy: string
  maxWidth?: number
  zIndex?: number
  initialFocusRef?: RefObject<HTMLElement>
  // Bottom sheet on phones (centered from 640px up) that slides in and out; wrap it in AnimatePresence to animate the exit.
  sheet?: boolean
  children: ReactNode
}

// Modal layer and dialog (APG pattern): dims the page and locks its scroll; backdrop click and Escape close it,
// Tab stays inside, focus returns to the opener.
// Portaled to the body so no transformed ancestor can shift it.
export default function DialogShell({
  open, onClose, labelledBy, maxWidth = 360, zIndex = Z.dialog, initialFocusRef, sheet = false, children,
}: DialogShellProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const reduced = usePrefersReducedMotion()

  useBodyScrollLock(open)
  useDialogKeyboard({ open, onClose, dialogRef, initialFocusRef })

  if (!open) return null

  return createPortal(
    <div
      role="presentation"
      className={sheet ? 'dialog-root dialog-root-sheet' : 'dialog-root'}
      style={{ position: 'fixed', inset: 0, zIndex, display: 'flex', justifyContent: 'center' }}
    >
      <style>{`
        .dialog-root { align-items: center; padding: 20px; }
        @media (max-width: 639px) {
          .dialog-root-sheet { align-items: flex-end; padding: 0 12px calc(12px + env(safe-area-inset-bottom, 0px)); }
        }
      `}</style>
      {/* A sibling of the panel, not its parent: a blurred parent would limit what the panel's own glass can blur. */}
      <motion.div
        aria-hidden="true"
        onClick={onClose}
        {...(sheet ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: reduced ? 0 : 0.2 } } : {})}
        style={{ position: 'absolute', inset: 0, background: 'var(--scrim)', ...liquidGlassBackdrop(SCRIM_BLUR) }}
      />
      <motion.div
        ref={dialogRef}
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        // The panel blurs what is behind it like the navigation does; the card adds tint and edges.
        // Positioned, so it paints above the backdrop.
        style={{ position: 'relative', width: '100%', maxWidth, borderRadius: RADIUS.lg, ...liquidGlassBackdrop(NAV_BLUR) }}
        {...(sheet ? {
          initial: reduced ? false : { opacity: 0, y: 48, scale: 0.96 },
          animate: { opacity: 1, y: 0, scale: 1 },
          exit: { opacity: 0, y: 32, scale: 0.97, transition: { duration: reduced ? 0 : 0.18 } },
          transition: reduced ? { duration: 0 } : SHEET_SPRING,
        } : {})}
      >
        {children}
      </motion.div>
    </div>,
    document.body
  )
}

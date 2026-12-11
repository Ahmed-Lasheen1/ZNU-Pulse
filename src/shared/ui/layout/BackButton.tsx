import type { CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { useGoBack } from '@/shared/hooks/useGoBack'
import { getPulseTheme, pulseType } from '@/shared/theme/premiumTheme'
import PulseGlassRow from '@/shared/ui/glass/PulseGlassRow'
import { glassHoverTint } from '@/shared/theme/liquidGlass'
import { Z } from '@/shared/theme/tokens'

interface BackButtonProps {
  dark: boolean
  fallback?: string
  onClick?: () => void
  style?: CSSProperties
}

// Back pill fixed just below the header (16px padding + 44px row + 16px padding, plus the notch inset).
// Portaled to the body so the page-transition transform can never move it.
export default function BackButton({ dark, fallback = '/', onClick, style }: BackButtonProps) {
  const pt = getPulseTheme(dark)
  const goBack = useGoBack(fallback)
  const handleClick = onClick || goBack
  const hoverTint = glassHoverTint(dark)

  return createPortal(
    <div
      style={{
        position: 'fixed',
        top: 'calc(16px + 60px + env(safe-area-inset-top, 0px))',
        left: 'clamp(20px, 4vw, 64px)',
        zIndex: Z.backBar,
      }}
    >
      <PulseGlassRow
        dark={dark} radius={999} hoverTint={hoverTint} onClick={handleClick}
        style={{ display: 'inline-flex', width: 'fit-content', ...style }}
      >
        <div style={{ padding: '8px 18px', ...pulseType.small, fontWeight: 700, color: pt.sub }}>← Back</div>
      </PulseGlassRow>
    </div>,
    document.body
  )
}

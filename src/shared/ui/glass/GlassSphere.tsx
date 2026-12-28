import { useContext, type HTMLAttributes, type ReactNode } from 'react'
import { adaptColor } from '@/shared/theme/adaptColor'
import { liquidGlassBackdrop, liquidGlassTint } from '@/shared/theme/liquidGlass'
import { GlassDepthContext } from '@/shared/ui/glass/GlassDepth'
import { ModuleIcon } from '@/shared/icons/medicalIcons'
import { BookIcon } from '@/shared/icons/tool-icons'

// Width and height of the sphere including its progress ring, in pixels.
export const SPHERE_SIZE = 90

// Circumference of the progress ring (radius 38).
const RING = 2 * Math.PI * 38

interface GlassSphereProps {
  dark: boolean
  color: string
  icon?: string | null
  // Filled part of the progress ring, from 0 to 1.
  share: number
  // Adds a glow to the glass and its base.
  selected?: boolean
  // Class of the outer box, used for animations.
  className?: string
  // Extra attributes of the glass ball, used for the press effect.
  glassProps?: HTMLAttributes<HTMLSpanElement> & { 'data-pressed'?: boolean }
  // Decoration drawn behind the glass ball.
  behind?: ReactNode
  // Content drawn inside the glass ball, above the icon.
  children?: ReactNode
}

// See-through glass ball with a module or subject icon inside a progress ring.
export default function GlassSphere({
  dark, color, icon, share, selected = false, className, glassProps, behind, children,
}: GlassSphereProps) {
  // Inside a card the card already blurs, so the ball adds none.
  const blur = useContext(GlassDepthContext) ? {} : liquidGlassBackdrop()
  // Module or subject color adjusted for the current mode, used by the whole orb (base, edge, icon and ring).
  const tone = adaptColor(color, dark)

  return (
    <span className={className} style={{ position: 'relative', display: 'block', width: SPHERE_SIZE, height: SPHERE_SIZE }}>
      {/* Faint colored shadow under the sphere. */}
      <span aria-hidden style={{
        position: 'absolute', left: 12, right: 12, bottom: -4, height: 12, borderRadius: '50%',
        background: `radial-gradient(ellipse, ${tone}${selected ? '88' : '33'}, transparent 70%)`,
      }} />
      {behind}

      <span
        {...glassProps}
        style={{
          position: 'absolute', inset: 9, borderRadius: '50%', overflow: 'hidden',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          // Clear fill with only a hint of the module color at the bottom, so the page shows through.
          background: `radial-gradient(circle at 50% 110%, ${tone}33, transparent 55%), ${liquidGlassTint(dark)}`,
          ...blur,
          border: `1px solid ${tone}66`,
          boxShadow: `inset 0 -6px 12px ${tone}33, inset 0 4px 10px rgba(255,255,255,0.18)${selected ? `, 0 0 18px ${tone}66` : ''}`,
        }}
      >
        {icon
          ? <ModuleIcon value={icon} size={32} color={tone} />
          : <BookIcon size={32} color={tone} />}
        {/* Top reflection that makes the sphere read as glass. */}
        <span aria-hidden style={{
          position: 'absolute', top: 3, left: '16%', right: '16%', height: '34%', borderRadius: '50%',
          background: 'linear-gradient(180deg, rgba(255,255,255,0.55), rgba(255,255,255,0))', opacity: 0.55,
        }} />
        {children}
      </span>

      <svg viewBox="0 0 84 84" aria-hidden style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)', pointerEvents: 'none' }}>
        <circle cx="42" cy="42" r="38" fill="none" stroke={`${tone}33`} strokeWidth="3" />
        {share > 0 && (
          <circle cx="42" cy="42" r="38" fill="none" stroke={tone} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${RING * share} ${RING}`} />
        )}
      </svg>
    </span>
  )
}

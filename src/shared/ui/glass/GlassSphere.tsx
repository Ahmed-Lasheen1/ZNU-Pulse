import type { HTMLAttributes, ReactNode } from 'react'
import { getPulseTheme } from '@/shared/theme/premiumTheme'
import { adaptColor } from '@/shared/theme/adaptColor'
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

// Glass ball with a module or subject icon inside a progress ring.
export default function GlassSphere({
  dark, color, icon, share, selected = false, className, glassProps, behind, children,
}: GlassSphereProps) {
  const pt = getPulseTheme(dark)
  // Module or subject color adjusted for the current mode, used by the whole orb (base, glass, icon and ring).
  const tone = adaptColor(color, dark)

  return (
    <span className={className} style={{ position: 'relative', display: 'block', width: SPHERE_SIZE, height: SPHERE_SIZE }}>
      {/* Glowing base under the sphere. */}
      <span aria-hidden style={{
        position: 'absolute', left: 12, right: 12, bottom: -4, height: 12, borderRadius: '50%',
        background: `radial-gradient(ellipse, ${tone}${selected ? 'cc' : '55'}, transparent 70%)`,
      }} />
      {behind}

      <span
        {...glassProps}
        style={{
          position: 'absolute', inset: 9, borderRadius: '50%', overflow: 'hidden',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: `radial-gradient(circle at 50% 110%, ${tone}cc, transparent 60%), radial-gradient(circle at 35% 30%, ${tone}55, ${tone}1f 55%, ${tone}55), ${pt.surface}`,
          border: '1px solid rgba(255,255,255,0.35)',
          boxShadow: `inset 0 -8px 16px ${tone}88, inset 0 5px 12px rgba(255,255,255,0.35)${selected ? `, 0 0 22px ${tone}aa` : ''}`,
        }}
      >
        {icon
          ? <ModuleIcon value={icon} size={32} color={tone} />
          : <BookIcon size={32} color={tone} />}
        {/* Top reflection that makes the sphere read as glass. */}
        <span aria-hidden style={{
          position: 'absolute', top: 3, left: '16%', right: '16%', height: '38%', borderRadius: '50%',
          background: 'linear-gradient(180deg, rgba(255,255,255,0.75), rgba(255,255,255,0.04))', opacity: 0.6,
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

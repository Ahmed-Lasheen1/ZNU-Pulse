import { getPulseTheme, pulseType } from '@/shared/theme/premiumTheme'
import LiquidGlassCard from '@/shared/ui/glass/liquid-glass-card'
import GlassSphere, { SPHERE_SIZE } from '@/shared/ui/glass/GlassSphere'
import { useModuleProgress } from '@/features/study/module'

interface HomeModuleCardProps {
  dark: boolean
  module: { id: string; name: string; icon?: string | null; color: string }
  delay: number
  instant: boolean
  onOpen: () => void
}

// Width and height of the sphere on the Home card.
const CARD_SPHERE_SIZE = 68

// Active module pill on Home: a glass sphere whose ring shows the done lessons, and the module name.
export default function HomeModuleCard({ dark, module, delay, instant, onOpen }: HomeModuleCardProps) {
  const pt = getPulseTheme(dark)
  const { done, total } = useModuleProgress(module.id)

  return (
    <LiquidGlassCard
      dark={dark}
      delay={delay}
      instant={instant}
      onClick={onOpen}
      accent={module.color}
      aria-label={total > 0 ? `${module.name}, ${done} of ${total} lessons done` : module.name}
      style={{ borderRadius: 999, padding: '8px 18px 8px 8px', display: 'flex', alignItems: 'center', gap: 14 }}
    >
      <div style={{ width: CARD_SPHERE_SIZE, height: CARD_SPHERE_SIZE, flexShrink: 0 }}>
        <div style={{ transform: `scale(${CARD_SPHERE_SIZE / SPHERE_SIZE})`, transformOrigin: 'top left' }}>
          <GlassSphere dark={dark} color={module.color} icon={module.icon} share={total > 0 ? done / total : 0} />
        </div>
      </div>
      <div style={{ ...pulseType.cardTitle, color: pt.textPrimary, flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
        {module.name}
      </div>
    </LiquidGlassCard>
  )
}

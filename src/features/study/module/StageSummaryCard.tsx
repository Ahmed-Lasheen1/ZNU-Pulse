import { getPulseTheme, pulseType } from '@/shared/theme/premiumTheme'
import { adaptColor } from '@/shared/theme/adaptColor'
import { ON_ACCENT } from '@/shared/theme/tokens'
import LiquidGlassCard from '@/shared/ui/glass/liquid-glass-card'
import { ModuleIcon } from '@/shared/icons/medicalIcons'
import { wrapText } from '@/shared/utils/textStyles'

interface StageSummaryCardProps {
  dark: boolean
  // Subject name shown as the card's heading.
  name: string
  // Summary title shown under the name.
  title: string
  icon: string | null
  color: string
  onOpen: () => void
}

// Large tappable card for one summary of an exam stage.
export default function StageSummaryCard({ dark, name, title, icon, color, onOpen }: StageSummaryCardProps) {
  const pt = getPulseTheme(dark)
  // Icon color adjusted to stay readable on the card; fills keep the original color.
  const iconColor = adaptColor(color, dark)

  return (
    <LiquidGlassCard
      dark={dark} delay={0}
      onClick={onOpen}
      style={{
        padding: 'clamp(16px, 3vw, 20px) clamp(16px, 3vw, 24px)',
        display: 'flex', alignItems: 'center', gap: 14,
      }}
    >
      <div style={{
        width: 48, height: 48, borderRadius: 14, flexShrink: 0,
        background: `${color}20`, border: `1px solid ${color}40`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <ModuleIcon value={icon} size={24} color={iconColor} />
      </div>

      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ ...pulseType.cardTitle, fontSize: 16, color: pt.textPrimary, ...wrapText }}>{name}</div>
        <div dir="auto" style={{ ...pulseType.small, color: pt.textMuted, marginTop: 3, ...wrapText }}>{title}</div>
      </div>

      <div style={{
        background: color, color: ON_ACCENT, borderRadius: 999,
        padding: '7px 16px', fontSize: 12, fontWeight: 700, flexShrink: 0, whiteSpace: 'nowrap',
      }}>Open →</div>
    </LiquidGlassCard>
  )
}

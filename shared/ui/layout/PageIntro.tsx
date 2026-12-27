import type { ReactNode } from 'react'
import { pulseType, ON_BACKGROUND } from '@/shared/theme/premiumTheme'
import { adaptColor } from '@/shared/theme/adaptColor'
import { ModuleIcon } from '@/shared/icons/medicalIcons'

interface PageIntroProps {
  dark: boolean
  // Icon element (or emoji) shown above the title; the prop keeps its old name so callers don't change.
  emoji: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  paddingBottom?: number
}

// Shared "icon + title + optional subtitle" header used at the top of
// Schedule, Checklist, FilesPage, PulseCheck, Search, and Review.
// Sits directly on the flat page background (no glass surface), so it
// uses the ON_BACKGROUND text tokens, which follow the color mode.
export default function PageIntro({ dark, emoji, title, subtitle, paddingBottom = 24 }: PageIntroProps) {
  return (
    <div style={{ textAlign: 'center', padding: `10px 0 ${paddingBottom}px` }}>
      <div style={{ fontSize: 40, marginBottom: 8 }}>{emoji}</div>
      <h1 style={{ ...pulseType.miniPageTitle, color: ON_BACKGROUND.primary, marginBottom: 4 }}>{title}</h1>
      {subtitle && <p style={{ color: ON_BACKGROUND.muted, fontSize: 13 }}>{subtitle}</p>}
    </div>
  )
}

// Centered line naming the module, shown under a page's header.
export function ModuleNameRow({ dark, module }: { dark: boolean; module: { name: string; icon?: string | null; color: string } }) {
  const color = adaptColor(module.color, dark)
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 16, color, fontWeight: 700, fontSize: 14 }}>
      <ModuleIcon value={module.icon} size={18} color={color} />
      <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{module.name}</span>
    </div>
  )
}

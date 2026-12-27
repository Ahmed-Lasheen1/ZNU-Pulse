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

// Header of a module's pages: large module icon and name, with the page's own line underneath.
export function ModuleHeader({ dark, module, subtitle }: {
  dark: boolean; module: { name: string; icon?: string | null; color: string }; subtitle?: ReactNode
}) {
  const color = adaptColor(module.color, dark)
  return (
    <div style={{ textAlign: 'center', padding: '20px 0 24px' }}>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
        <ModuleIcon value={module.icon} size={52} color={color} />
      </div>
      <h1 style={{ ...pulseType.pageTitle, fontSize: 26, color, marginBottom: 6, wordBreak: 'break-word', overflowWrap: 'anywhere' }}>{module.name}</h1>
      {subtitle && <p style={{ color: ON_BACKGROUND.muted, fontSize: 13 }}>{subtitle}</p>}
    </div>
  )
}

import type { ReactNode } from 'react'
import { getPulseTheme } from '@/shared/theme/premiumTheme'
import LiquidGlassCard from '@/shared/ui/glass/liquid-glass-card'
import Checkbox from '@/shared/ui/controls/Checkbox'
import { EditIcon, TrashIcon } from '@/shared/icons/tool-icons'
import Button from '@/shared/ui/controls/Button'

interface AdminRowProps {
  dark: boolean
  noun: string
  label: string
  active?: boolean
  // Shows a selection checkbox for bulk actions when onSelect is given.
  selected?: boolean
  onSelect?: () => void
  actions?: ReactNode
  onEdit: () => void
  onDelete: () => void
  children: ReactNode
}

// Admin list row: content on the left, optional bulk-select checkbox, and edit/delete buttons on the right.
export default function AdminRow({ dark, noun, label, active = false, selected = false, onSelect, actions, onEdit, onDelete, children }: AdminRowProps) {
  const pt = getPulseTheme(dark)

  return (
    <LiquidGlassCard dark={dark} style={{
      padding: '12px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      flexWrap: 'wrap', gap: 10,
      boxShadow: active ? `inset 0 0 0 2px ${pt.cobalt}` : undefined
    }}>
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, minWidth: 0, flex: 1 }}>
        {onSelect && (
          <Checkbox dark={dark} checked={selected} onChange={onSelect} label={`Select ${noun}: ${label}`} color={pt.cobalt} size={18} />
        )}
        {children}
      </div>
      <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
        {actions}
        <Button dark={dark} variant="outline" size="xs" color={pt.cobalt} onClick={onEdit} aria-label={`Edit ${noun}: ${label}`}>
          <EditIcon color={pt.cobalt} size={12} />
        </Button>
        <Button dark={dark} variant="outline" size="xs" color={pt.danger} onClick={onDelete} aria-label={`Delete ${noun}: ${label}`}>
          <TrashIcon color={pt.danger} size={12} />
        </Button>
      </div>
    </LiquidGlassCard>
  )
}

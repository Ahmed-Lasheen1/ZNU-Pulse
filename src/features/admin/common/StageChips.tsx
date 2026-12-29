import { getPulseTheme } from '@/shared/theme/premiumTheme'
import { fieldLabel } from '@/features/admin/common/adminStyles'
import { FALLBACK_STAGE_COLOR } from '@/features/admin/common/adminHelpers'
import { CheckCircleIcon } from '@/shared/icons/tool-icons'
import Badge from '@/shared/ui/display/Badge'
import type { StageOption } from '@/features/admin/common/useStageOptions'

interface StageChipsProps {
  dark: boolean
  label?: string
  options: StageOption[]
  value: string[]
  onChange: (next: string[]) => void
}

// Row of toggle chips for choosing which exam stages something belongs to; stages without a definition stay listed so they can be removed.
export default function StageChips({ dark, label = 'Exam stages — pre-ticked from the lesson, change freely', options, value, onChange }: StageChipsProps) {
  const pt = getPulseTheme(dark)
  const all: StageOption[] = [
    ...options,
    ...value.filter(v => !options.some(o => o.value === v)).map(v => ({ value: v, label: v, color: FALLBACK_STAGE_COLOR })),
  ]

  if (all.length === 0) return null

  // Adds the stage to the list, or removes it when it is already there.
  function toggle(stage: string) {
    onChange(value.includes(stage) ? value.filter(v => v !== stage) : [...value, stage])
  }

  return (
    <div style={{ marginBottom: 12 }}>
      <label style={fieldLabel(pt)}>{label}</label>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {all.map(stage => {
          const on = value.includes(stage.value)
          return (
            <button
              key={stage.value}
              type="button"
              onClick={() => toggle(stage.value)}
              aria-pressed={on}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 14px', borderRadius: 999,
                cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, fontWeight: 700,
                border: `1.5px solid ${on ? stage.color : pt.border}`,
                background: on ? `${stage.color}22` : 'transparent',
                color: on ? stage.color : pt.sub
              }}
            >
              {on && <CheckCircleIcon color={stage.color} size={13} />}
              {stage.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// Read-only badges naming the stages an admin row is tagged with.
export function StageBadges({ dark, values, options }: { dark: boolean; values?: string[] | null; options: StageOption[] }) {
  const pt = getPulseTheme(dark)

  return (
    <>
      {(values || []).map(value => (
        <Badge key={value} color={pt.indigo} variant="outline" size="sm">
          {options.find(o => o.value === value)?.label ?? value}
        </Badge>
      ))}
    </>
  )
}

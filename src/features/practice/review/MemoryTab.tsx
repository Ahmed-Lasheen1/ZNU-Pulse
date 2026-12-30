import { getPulseTheme, pulseType } from '@/shared/theme/premiumTheme'
import LiquidGlassCard from '@/shared/ui/glass/liquid-glass-card'
import Button from '@/shared/ui/controls/Button'
import { MCQ_ACCENT } from '@/shared/theme/accents'
import { plural } from '@/shared/utils/format'
import { useDueQuestions } from '@/services/question-memory/dueQuestions'

// Questions in one review session.
const SESSION_SIZE = 20

// Review tab showing the questions due today and starting a review session.
export default function MemoryTab({ dark, userId, moduleId, onStart }: {
  dark: boolean
  userId: string
  // Limits the tab to one module when opened from its MCQ page.
  moduleId?: string
  onStart: (questions: any[]) => void
}) {
  const pt = getPulseTheme(dark)
  const all = useDueQuestions(userId)
  const due = all && (moduleId ? all.filter(q => q.module_id === moduleId) : all)
  // Counts the due questions of one level.
  const count = (level: string) => due?.filter(q => q.level === level).length ?? 0

  return (
    <LiquidGlassCard dark={dark} style={{ padding: '22px 24px', textAlign: 'center' }}>
      <h3 style={{ ...pulseType.sectionTitle, color: pt.textPrimary, marginBottom: 8 }}>
        {!due ? 'Loading…' : due.length ? `${plural(due.length, 'question')} due today` : 'Nothing due today'}
      </h3>
      <p style={{ ...pulseType.small, color: pt.textSecondary, marginBottom: 16 }}>
        {due?.length
          ? `${count('weak')} weak · ${count('learning')} learning · ${count('mastered')} mastered`
          : 'Questions come back here when it is time to review them.'}
      </p>
      {!!due?.length && (
        <Button dark={dark} variant="solid" size="md" color={MCQ_ACCENT} onClick={() => onStart(due.slice(0, SESSION_SIZE))}>
          Start review →
        </Button>
      )}
    </LiquidGlassCard>
  )
}

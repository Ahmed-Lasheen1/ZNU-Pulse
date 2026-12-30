import { useEffect, useState } from 'react'
import { useModules } from '@/core/contexts'
import { saveModulePref } from '@/services/question-memory/modulePrefs'
import { getPulseTheme, pulseType } from '@/shared/theme/premiumTheme'
import LiquidGlassCard from '@/shared/ui/glass/liquid-glass-card'
import Button from '@/shared/ui/controls/Button'
import { MCQ_ACCENT } from '@/shared/theme/accents'
import { plural } from '@/shared/utils/format'
import { useDueQuestions, loadSessionQuestions } from '@/services/question-memory/dueQuestions'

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
  // Bumped after a Stop or Resume to read the choices again.
  const [reload, setReload] = useState(0)
  const [saveFailed, setSaveFailed] = useState(false)
  const { modules } = useModules() as { modules: { id: string; name: string }[] }
  const data = useDueQuestions(userId, reload)
  const all = data?.questions
  const shownModules = data?.modules.filter(m => !moduleId || m.id === moduleId) ?? []
  // Stops or resumes reviewing one module.
  async function setReviewing(id: string, reviewing: boolean) {
    const saved = await saveModulePref(userId, id, reviewing)
    setSaveFailed(!saved)
    if (saved) setReload(n => n + 1)
  }
  const due = all && (moduleId ? all.filter(q => q.module_id === moduleId) : all)
  // Counts the due questions of one level.
  const count = (level: string) => due?.filter(q => q.level === level).length ?? 0

  // The next session's questions, loaded ahead so Start is instant and works offline afterwards.
  const [session, setSession] = useState<any[]>([])
  const sessionIds = due?.slice(0, SESSION_SIZE).map(q => q.id).join(',') ?? ''
  useEffect(() => {
    let active = true
    setSession([])
    if (sessionIds) loadSessionQuestions(userId, sessionIds.split(',')).then(list => { if (active) setSession(list) })
    return () => { active = false }
  }, [userId, sessionIds])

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
      {!!session.length && (
        <Button dark={dark} variant="solid" size="md" color={MCQ_ACCENT} onClick={() => onStart(session)}>
          Start review →
        </Button>
      )}
      {shownModules.map(m => (
        <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 14, textAlign: 'left' }}>
          <span dir="auto" style={{ ...pulseType.small, color: pt.textPrimary }}>
            {modules.find(x => x.id === m.id)?.name ?? 'Module'} · {m.active ? `${m.count} due` : 'stopped'}
          </span>
          <Button dark={dark} variant="glass" onClick={() => setReviewing(m.id, !m.active)}>
            {m.active ? 'Stop reviewing' : 'Resume'}
          </Button>
        </div>
      ))}
      {saveFailed && (
        <p style={{ ...pulseType.small, color: pt.danger, marginTop: 10 }}>Could not save. Check your connection and try again.</p>
      )}
    </LiquidGlassCard>
  )
}

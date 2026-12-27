import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getPulseTheme } from '@/shared/theme/premiumTheme'
import { adaptColor } from '@/shared/theme/adaptColor'
import { ModuleIcon, NotesIcon, ExamIcon } from '@/shared/icons/medicalIcons'
import { StudyByLessonIcon } from '@/shared/icons/tool-icons'
import { FlashcardIcon } from '@/shared/icons/FlashcardIcon'
import Button from '@/shared/ui/controls/Button'
import Checkbox from '@/shared/ui/controls/Checkbox'
import SectionHeader from '@/shared/ui/layout/SectionHeader'
import SubjectDeck from '@/shared/ui/layout/SubjectDeck'
import PulseGlassRow from '@/shared/ui/glass/PulseGlassRow'
import { MCQ_ACCENT, FLASHCARD_ACCENT } from '@/shared/theme/accents'
import { accuracyColor } from '@/shared/utils/accuracy'
import { getPreviewUrl } from '@/shared/utils/embedUrl'
import { useDoneState } from '@/shared/hooks/useDoneState'
import { useRememberedChoice } from '@/shared/hooks/useRememberedChoice'
import { useModules } from '@/core/contexts'
import { useWeakSpots } from '@/features/practice'
import { prefetchSummaries } from '@/features/study/summaries'
import StageSummaryCard from '@/features/study/module/StageSummaryCard'
import { useLessonCompletion } from '@/features/study/module/useLessonCompletion'
import { fetchModuleQuestions } from '@/services/content/moduleContent'
import { modulePagePath } from '@/services/content/modules'
import { stageLessonTitle } from '@/services/content/lessonStages'
import { useLessonStages } from '@/services/content/useLessonStages'
import { WEAK_BELOW } from '@/services/history/weakSpots'

interface AccordionSubject {
  id: string
  name: string
  icon?: string | null
  color?: string | null
}
interface AccordionLesson {
  id: string
  title: string
  icon?: string | null
  subject_id: string
}
interface AccordionSummary {
  id: string
  title: string
  url: string
  subject_id?: string | null
}

interface StudyByLessonSectionProps {
  dark: boolean
  moduleId: string
  // Text that identifies the module in links (its slug, or its id when it has none).
  moduleKey: string
  stage?: string | null
  subjects: AccordionSubject[]
  lessons: AccordionLesson[]
  lessonQuestionIds: Set<string>
  lessonFlashcardIds: Set<string>
  lessonSummaries: Record<string, AccordionSummary[]>
  // Summaries shown on their own: module-wide, or belonging to one subject.
  looseSummaries: AccordionSummary[]
  onOpenSummary: (summary: AccordionSummary) => void
}

// Builds the storage key of a module's ticked lessons.
const doneKey = (moduleId: string) => `module_lessons_done_${moduleId}`

// Full-width row for a summary that belongs to no lesson, in its subject's or module's color.
function SummaryRow({ dark, title, color, onOpen }: { dark: boolean; title: string; color: string; onOpen: () => void }) {
  const pt = getPulseTheme(dark)
  const textColor = adaptColor(color, dark)
  return (
    <div className="deck-wide">
      <PulseGlassRow dark={dark} radius={12} onClick={onOpen}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px', borderRadius: 12,
          background: `linear-gradient(90deg, ${color}30, ${color}08)`, borderLeft: `4px solid ${color}`,
        }}>
          <NotesIcon color={textColor} size={20} />
          <span dir="auto" style={{ flex: 1, minWidth: 0, color: pt.textPrimary, fontSize: 14, fontWeight: 800, overflowWrap: 'anywhere' }}>{title}</span>
          <span style={{ color: textColor, fontSize: 12, fontWeight: 800, whiteSpace: 'nowrap' }}>Open →</span>
        </div>
      </PulseGlassRow>
    </div>
  )
}

// Module summaries, then the subject orbit with the chosen subject's lessons.
export default function StudyByLessonSection({
  dark, moduleId, moduleKey, stage, subjects, lessons, lessonQuestionIds, lessonFlashcardIds, lessonSummaries,
  looseSummaries, onOpenSummary
}: StudyByLessonSectionProps) {
  const pt = getPulseTheme(dark)
  const navigate = useNavigate()
  const { modules } = useModules() as { modules: { id: string; icon?: string | null; color: string }[] }
  const [savedSubjectId, chooseSubject] = useRememberedChoice(`study_subject_${moduleId}`)
  const [openPickerLessonId, setOpenPickerLessonId] = useState<string | null>(null)
  const [moduleQuestions, setModuleQuestions] = useState<any[]>([])
  const { titles: stageTitles } = useLessonStages()
  const lessonAccuracy = useWeakSpots(moduleQuestions)
  const completedLessons = useLessonCompletion(moduleId, lessons.map(l => l.id))
  const { isDone: isLessonDone, toggle: toggleDone } = useDoneState(doneKey(moduleId), completedLessons)
  const mcqText = adaptColor(MCQ_ACCENT, dark)
  const flashcardText = adaptColor(FLASHCARD_ACCENT, dark)
  const onDone = dark ? '#08300f' : '#FFFFFF'
  const looseKey = looseSummaries.map(s => s.id).join('|')

  // Module look for summaries without their own icon or color.
  const module = modules.find(m => m.id === moduleId)
  const fallbackIcon = module?.icon || null
  const fallbackColor = module?.color || pt.cobalt

  // Summaries without a known subject count as module-wide.
  const knownSubjects = new Set(subjects.map(s => s.id))
  const moduleSummaries = looseSummaries.filter(s => !s.subject_id || !knownSubjects.has(s.subject_id))

  // Subjects that have lessons or their own summaries.
  const bySubject = subjects
    .map(sub => ({
      sub,
      lessonsForSub: lessons.filter(l => l.subject_id === sub.id),
      summariesForSub: looseSummaries.filter(s => s.subject_id === sub.id),
    }))
    .filter(g => g.lessonsForSub.length > 0 || g.summariesForSub.length > 0)

  // The remembered subject ('' means none); the first with lessons when there is no usable memory.
  const active = savedSubjectId === ''
    ? undefined
    : bySubject.find(g => g.sub.id === savedSubjectId)
      ?? bySubject.find(g => g.lessonsForSub.length > 0)
      ?? bySubject[0]
  const activeId = active?.sub.id
  const activeLessonCount = active?.lessonsForSub.length ?? 0

  // Loads the module's questions (shared cache) so answers can be matched to lessons.
  useEffect(() => {
    let ignore = false
    fetchModuleQuestions(moduleId).then(({ data }: { data: any[] | null }) => { if (!ignore && data) setModuleQuestions(data) })
    return () => { ignore = true }
  }, [moduleId])

  // Saves the standalone summaries for offline use.
  useEffect(() => {
    if (!looseKey) return
    prefetchSummaries(looseSummaries.map(s => getPreviewUrl(s.url)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [looseKey])

  // Saves the shown subject's lesson summaries for offline use (bounded, one at a time).
  useEffect(() => {
    if (!activeId) return
    const urls = lessons
      .filter(l => l.subject_id === activeId)
      .flatMap(l => (lessonSummaries[l.id] || []).map(s => getPreviewUrl(s.url)))
    prefetchSummaries(urls)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, activeLessonCount])

  // Returns the lesson's name for the active stage.
  const lessonName = (lesson: AccordionLesson) => stageLessonTitle(lesson, stage ?? 'all', stageTitles)

  if (bySubject.length === 0 && moduleSummaries.length === 0) return null

  // A summaries-only stage shows large cards instead of the orbit.
  const hasLessons = bySubject.some(g => g.lessonsForSub.length > 0)

  // Opens practice questions for one lesson.
  function practiceLesson(lessonId: string) {
    navigate(modulePagePath('mcq', moduleKey, { stage, params: { lesson: lessonId } }))
  }
  // Opens practice questions for a whole subject.
  function practiceSubject(subjectId: string) {
    navigate(modulePagePath('mcq', moduleKey, { stage, params: { subject: subjectId } }))
  }
  // Opens the flashcards of one lesson.
  function studyFlashcards(lessonId: string) {
    navigate(modulePagePath('flashcards', moduleKey, { stage, params: { lesson: lessonId } }))
  }
  // Opens the lesson's only summary, or toggles the picker when it has several.
  function handleSummary(lessonId: string, list: AccordionSummary[]) {
    if (list.length === 1) { onOpenSummary(list[0]); return }
    setOpenPickerLessonId(prev => prev === lessonId ? null : lessonId)
  }

  // Draws one lesson with its done box and a single line of study buttons.
  function renderLesson(lesson: AccordionLesson) {
    const summaries = lessonSummaries[lesson.id] || []
    const hasQuestions = lessonQuestionIds.has(lesson.id)
    const hasFlashcards = lessonFlashcardIds.has(lesson.id)
    const stat = lessonAccuracy[lesson.id]
    const weak = hasQuestions && !!stat && stat.accuracy < WEAK_BELOW
    const weakColor = stat ? accuracyColor(stat.accuracy, pt) : pt.textMuted
    const isDone = isLessonDone(lesson.id)
    const name = lessonName(lesson)
    const buttonStyle = { flex: '1 1 auto', minWidth: 0, gap: 5, whiteSpace: 'nowrap' as const }

    return (
      <div key={lesson.id}>
        <PulseGlassRow dark={dark} radius={12}>
          <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Checkbox
                dark={dark}
                checked={isDone}
                onChange={() => toggleDone(lesson.id)}
                label={`Mark ${name} as done`}
                color={pt.success}
                checkColor={onDone}
                className="glass-focus-ring"
              />
              <span dir="auto" style={{
                flex: 1, minWidth: 0, overflowWrap: 'anywhere', fontSize: 14, fontWeight: 700,
                color: isDone ? pt.textMuted : pt.textPrimary,
              }}>{name}</span>
              {weak && (
                <span
                  title="Your recent accuracy in this lesson"
                  aria-label={`Accuracy ${stat.accuracy} percent, needs practice`}
                  style={{
                    flexShrink: 0, fontSize: 10.5, fontWeight: 800, borderRadius: 999, padding: '3px 8px',
                    color: weakColor, background: `${weakColor}22`, border: `1px solid ${weakColor}44`,
                  }}
                >{stat.accuracy}%</span>
              )}
            </div>
            <div className="lesson-actions" style={{ display: 'flex', flexWrap: 'nowrap', gap: 6 }}>
              {summaries.length > 0 && (
                <Button dark={dark} variant="tinted" size="xs" color={pt.success} onClick={() => handleSummary(lesson.id, summaries)} style={buttonStyle}>
                  <NotesIcon color={pt.success} size={12} /> Summary
                </Button>
              )}
              {hasFlashcards && (
                <Button dark={dark} variant="tinted" size="xs" color={flashcardText} onClick={() => studyFlashcards(lesson.id)} style={buttonStyle}>
                  <FlashcardIcon color={flashcardText} size={12} /> Flashcards
                </Button>
              )}
              {hasQuestions && (
                <Button dark={dark} variant="tinted" size="xs" color={mcqText} onClick={() => practiceLesson(lesson.id)} style={buttonStyle}>
                  <ExamIcon color={mcqText} size={12} /> Practice
                </Button>
              )}
              {!hasQuestions && !hasFlashcards && summaries.length === 0 && (
                <span style={{ color: pt.faint, fontSize: 11 }}>No content yet</span>
              )}
            </div>
            {openPickerLessonId === lesson.id && summaries.length > 1 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {summaries.map(s => (
                  <button key={s.id} onClick={() => onOpenSummary(s)} style={{
                    background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer',
                    color: pt.sub, fontSize: 12, fontWeight: 600, padding: '4px 0', fontFamily: 'inherit'
                  }}>• {s.title}</button>
                ))}
              </div>
            )}
          </div>
        </PulseGlassRow>
      </div>
    )
  }

  return (
    <div style={{ marginBottom: 32 }}>
      {/* Narrow phones drop the button icons so all three stay on one line. */}
      <style>{`@media (max-width: 380px) { .lesson-actions svg { display: none; } }`}</style>

      {hasLessons && <SectionHeader Icon={StudyByLessonIcon} center marginBottom={4}>Study by Lesson</SectionHeader>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {moduleSummaries.map(s => hasLessons
          ? <SummaryRow key={s.id} dark={dark} title={s.title} color={fallbackColor} onOpen={() => onOpenSummary(s)} />
          : <StageSummaryCard key={s.id} dark={dark} name="General" title={s.title} icon={fallbackIcon} color={fallbackColor} onOpen={() => onOpenSummary(s)} />
        )}

        {!hasLessons && bySubject.flatMap(({ sub, summariesForSub }) => summariesForSub.map(s => (
          <StageSummaryCard
            key={s.id} dark={dark} name={sub.name} title={s.title}
            icon={sub.icon || fallbackIcon} color={sub.color || fallbackColor} onOpen={() => onOpenSummary(s)}
          />
        )))}

        {hasLessons && (
          <SubjectDeck
            dark={dark}
            activeId={activeId ?? null}
            onSelect={chooseSubject}
            allowDeselect
            subjects={bySubject.map(({ sub, lessonsForSub }) => ({
              id: sub.id,
              name: sub.name,
              icon: sub.icon,
              color: sub.color || '#34d399',
              done: lessonsForSub.filter(l => isLessonDone(l.id)).length,
              total: lessonsForSub.length,
            }))}
            action={active && active.lessonsForSub.length > 0 ? (
              <Button dark={dark} variant="solid" size="sm" color={MCQ_ACCENT} onClick={() => practiceSubject(active.sub.id)} style={{ flexShrink: 0 }}>
                Practice All
              </Button>
            ) : null}
          >
            {active?.summariesForSub.map(s => (
              <SummaryRow key={s.id} dark={dark} title={s.title} color={active.sub.color || fallbackColor} onOpen={() => onOpenSummary(s)} />
            ))}
            {active?.lessonsForSub.map(renderLesson)}
          </SubjectDeck>
        )}
      </div>
    </div>
  )
}

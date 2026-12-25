import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getPulseTheme } from '@/shared/theme/premiumTheme'
import { adaptColor } from '@/shared/theme/adaptColor'
import { ModuleIcon, NotesIcon, ExamIcon } from '@/shared/icons/medicalIcons'
import { StudyByLessonIcon, BookIcon } from '@/shared/icons/tool-icons'
import { FlashcardIcon } from '@/shared/icons/FlashcardIcon'
import Button from '@/shared/ui/controls/Button'
import Checkbox from '@/shared/ui/controls/Checkbox'
import SectionHeader from '@/shared/ui/layout/SectionHeader'
import SubjectAccordion from '@/shared/ui/layout/SubjectAccordion'
import PulseGlassRow from '@/shared/ui/glass/PulseGlassRow'
import { MCQ_ACCENT, FLASHCARD_ACCENT } from '@/shared/theme/accents'
import { accuracyColor } from '@/shared/utils/accuracy'
import { getPreviewUrl } from '@/shared/utils/embedUrl'
import { useDoneState } from '@/shared/hooks/useDoneState'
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
  // Summaries shown as standalone cards: module-wide, or belonging to one subject.
  looseSummaries: AccordionSummary[]
  onOpenSummary: (summary: AccordionSummary) => void
}

// Builds the storage key of a module's ticked lessons.
const doneKey = (moduleId: string) => `module_lessons_done_${moduleId}`

// Module summary cards, then each subject's lesson accordion and summary cards.
export default function StudyByLessonSection({
  dark, moduleId, moduleKey, stage, subjects, lessons, lessonQuestionIds, lessonFlashcardIds, lessonSummaries,
  looseSummaries, onOpenSummary
}: StudyByLessonSectionProps) {
  const pt = getPulseTheme(dark)
  const navigate = useNavigate()
  const { modules } = useModules() as { modules: { id: string; icon?: string | null; color: string }[] }
  const [openSubjectId, setOpenSubjectId] = useState<string | null>(null)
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

  // Module look for summary cards without their own icon or color.
  const module = modules.find(m => m.id === moduleId)
  const fallbackIcon = module?.icon || null
  const fallbackColor = module?.color || pt.cobalt

  // Loads the module's questions (shared cache) so answers can be matched to lessons.
  useEffect(() => {
    let ignore = false
    fetchModuleQuestions(moduleId).then(({ data }: { data: any[] | null }) => { if (!ignore && data) setModuleQuestions(data) })
    return () => { ignore = true }
  }, [moduleId])

  // Saves the visible summary cards for offline use.
  useEffect(() => {
    if (!looseKey) return
    prefetchSummaries(looseSummaries.map(s => getPreviewUrl(s.url)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [looseKey])

  // Saves the summaries of the expanded subject's lessons for offline use (bounded, one at a time).
  useEffect(() => {
    if (!openSubjectId) return
    const urls = lessons
      .filter(l => l.subject_id === openSubjectId)
      .flatMap(l => (lessonSummaries[l.id] || []).map(s => getPreviewUrl(s.url)))
    prefetchSummaries(urls)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openSubjectId])

  // Returns the lesson's name for the active stage.
  const lessonName = (lesson: AccordionLesson) => stageLessonTitle(lesson, stage ?? 'all', stageTitles)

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

  if (bySubject.length === 0 && moduleSummaries.length === 0) return null

  // With lessons, summaries match the accordions; without, they stay large cards.
  const hasLessons = bySubject.some(g => g.lessonsForSub.length > 0)

  // Draws one standalone summary in the size that fits the stage.
  function renderSummary(summary: AccordionSummary, name: string, icon: string | null, color: string) {
    const open = () => onOpenSummary(summary)
    if (!hasLessons) {
      return (
        <StageSummaryCard
          key={summary.id} dark={dark} name={name} title={summary.title}
          icon={icon} color={color} onOpen={open}
        />
      )
    }
    return (
      <SubjectAccordion
        key={summary.id}
        dark={dark}
        id={`summary-card-${summary.id}`}
        label={summary.title}
        icon={<ModuleIcon value={icon} size={20} color={adaptColor(color, dark)} />}
        title={summary.title}
        subtitle={name}
        action={
          <Button dark={dark} variant="solid" size="sm" color={color} onClick={open} style={{ flexShrink: 0 }}>
            Open
          </Button>
        }
        expanded={false}
        onToggle={open}
      >
        {null}
      </SubjectAccordion>
    )
  }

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

  return (
    <div style={{ marginBottom: 32 }}>
      <style>{`
        .study-lesson-row { display: flex; align-items: center; gap: 10px; padding: 10px 14px; flex-wrap: wrap; }
        .study-lesson-main { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 160px; }
        .study-lesson-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .study-lesson-badge { flex-shrink: 0; font-size: 10.5px; font-weight: 800; line-height: 1; border-radius: 999px; padding: 3px 8px; font-variant-numeric: tabular-nums; }
        .study-lesson-actions { display: flex; gap: 6px; flex-shrink: 0; }
        .study-lesson-check { width: 28px; height: 28px; margin: -5px 0 -5px -5px; align-items: center; justify-content: center; }
        @media (max-width: 480px) {
          .study-lesson-main { min-width: 100%; }
          .study-lesson-actions { min-width: 100%; justify-content: center; flex-wrap: wrap; }
        }
      `}</style>

      {hasLessons && <SectionHeader Icon={StudyByLessonIcon}>Study by Lesson</SectionHeader>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {moduleSummaries.map(s => renderSummary(s, 'General', fallbackIcon, fallbackColor))}

        {bySubject.map(({ sub, lessonsForSub, summariesForSub }) => {
          const open = openSubjectId === sub.id
          const subColor = adaptColor(sub.color || '#34d399', dark)
          return (
            <div key={sub.id} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {lessonsForSub.length > 0 && (
                <SubjectAccordion
                  dark={dark}
                  id={`subject-lessons-${sub.id}`}
                  label={`${sub.name} lessons`}
                  icon={sub.icon
                    ? <ModuleIcon value={sub.icon} size={20} color={subColor} />
                    : <BookIcon color={subColor} size={20} />}
                  title={sub.name}
                  subtitle={`${lessonsForSub.length} lesson${lessonsForSub.length === 1 ? '' : 's'}`}
                  action={
                    <Button dark={dark} variant="solid" size="sm" color={MCQ_ACCENT} onClick={() => practiceSubject(sub.id)} style={{ flexShrink: 0 }}>
                      Practice All
                    </Button>
                  }
                  expanded={open}
                  onToggle={() => setOpenSubjectId(open ? null : sub.id)}
                >
                  {lessonsForSub.map(lesson => {
                    const summaries = lessonSummaries[lesson.id] || []
                    const hasQuestions = lessonQuestionIds.has(lesson.id)
                    const hasFlashcards = lessonFlashcardIds.has(lesson.id)
                    const pickerOpen = openPickerLessonId === lesson.id
                    const stat = lessonAccuracy[lesson.id]
                    const weak = hasQuestions && !!stat && stat.accuracy < WEAK_BELOW
                    const weakColor = stat ? accuracyColor(stat.accuracy, pt) : pt.textMuted
                    const isDone = isLessonDone(lesson.id)
                    const name = lessonName(lesson)
                    return (
                      <div key={lesson.id}>
                        <PulseGlassRow dark={dark} radius={12}>
                          <div className="study-lesson-row">
                            <div className="study-lesson-main">
                              <Checkbox
                                dark={dark}
                                checked={isDone}
                                onChange={() => toggleDone(lesson.id)}
                                label={`Mark ${name} as done`}
                                color={pt.success}
                                checkColor={onDone}
                                tabIndex={open ? 0 : -1}
                                className="study-lesson-check glass-focus-ring"
                              />
                              {lesson.icon
                                ? <ModuleIcon value={lesson.icon} size={16} color={pt.success} />
                                : <NotesIcon color={pt.success} size={16} />}
                              <span className="study-lesson-title" style={{
                                color: isDone ? pt.textMuted : pt.textPrimary, fontSize: 13, fontWeight: 600,
                                textDecoration: isDone ? 'line-through' : 'none',
                              }}>{name}</span>
                              {weak && (
                                <span
                                  className="study-lesson-badge"
                                  title="Your recent accuracy in this lesson"
                                  aria-label={`Accuracy ${stat.accuracy} percent, needs practice`}
                                  style={{ color: weakColor, background: `${weakColor}22`, border: `1px solid ${weakColor}44` }}
                                >{stat.accuracy}%</span>
                              )}
                            </div>
                            <div className="study-lesson-actions">
                              {summaries.length > 0 && (
                                <Button dark={dark} variant="tinted" size="xs" color={pt.success} onClick={() => handleSummary(lesson.id, summaries)} style={{ gap: 5 }}>
                                  <NotesIcon color={pt.success} size={12} /> Summary
                                </Button>
                              )}
                              {hasFlashcards && (
                                <Button dark={dark} variant="tinted" size="xs" color={flashcardText} onClick={() => studyFlashcards(lesson.id)} style={{ gap: 5 }}>
                                  <FlashcardIcon color={flashcardText} size={12} /> Flashcards
                                </Button>
                              )}
                              {hasQuestions && (
                                <Button dark={dark} variant="tinted" size="xs" color={mcqText} onClick={() => practiceLesson(lesson.id)} style={{ gap: 5 }}>
                                  <ExamIcon color={mcqText} size={12} /> Practice
                                </Button>
                              )}
                              {!hasQuestions && !hasFlashcards && summaries.length === 0 && (
                                <span style={{ color: pt.faint, fontSize: 11 }}>No content yet</span>
                              )}
                            </div>
                          </div>
                        </PulseGlassRow>
                        {pickerOpen && summaries.length > 1 && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '4px 4px 0 34px' }}>
                            {summaries.map(s => (
                              <button key={s.id} onClick={() => onOpenSummary(s)} style={{
                                background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer',
                                color: pt.sub, fontSize: 12, fontWeight: 600, padding: '4px 0', fontFamily: 'inherit'
                              }}>• {s.title}</button>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </SubjectAccordion>
              )}

              {summariesForSub.map(s => renderSummary(s, sub.name, sub.icon || fallbackIcon, sub.color || fallbackColor))}
            </div>
          )
        })}
      </div>
    </div>
  )
}

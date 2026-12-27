import { useState, useEffect, useMemo, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth, useModules } from '@/core/contexts'
import ModuleFallbackPage from '@/shared/ui/layout/ModuleFallbackPage'
import { FlashcardsBodySkeleton, StudySessionSkeleton } from '@/shared/ui/feedback/PageSkeletons'
import { useToast } from '@/shared/ui/feedback/ToastProvider'
import { useGoBack } from '@/shared/hooks/useGoBack'
import { useGiveUpTimer } from '@/shared/hooks/useGiveUpTimer'
import { fetchModuleFlashcards } from '@/services/content/moduleContent'
import { resolveModule, modulePath } from '@/services/content/modules'
import { useModuleRoute } from '@/services/content/useModuleRoute'
import { fetchLessonsForModule } from '@/services/content/lessons'
import { fetchSubjectsForModule } from '@/services/content/subjects'
import { fetchModuleStages } from '@/services/content/moduleStages'
import { fetchLessonStageMap, inStage, stageLessonTitle } from '@/services/content/lessonStages'
import { loadProgress, saveReview, syncProgress } from '@/services/flashcards/progress'
import { SESSION_SIZE, buildPracticeSession, buildSession, emptyCard, fromStored, isDue, newerProgress, reviewCard, toStored, type Answer, type ProgressMap, } from '@/services/flashcards/scheduler'
import { FLASHCARD_ACCENT } from '@/shared/theme/accents'
import FlashcardStudy from '@/features/practice/flashcards/FlashcardStudy'
import FlashcardsBrowse, { type SubjectGroup } from '@/features/practice/flashcards/FlashcardsBrowse'

interface FlashcardModule { id: string; slug?: string | null; name: string; icon?: string | null; color: string; status: 'active' | 'completed' }
interface FlashcardRow { id: string; lesson_id: string; front: string; back: string; created_at: string; stages?: string[] }
interface FlashcardLesson { id: string; title: string; subject_id: string }
interface FlashcardSubject { id: string; name: string; icon?: string | null; color?: string | null }
// `lessonId` and `subjectId` are both null for the "study all due" session; `practice` sessions never change the saved schedule.
// `fromLink` is true when the session was auto-started from a link (Schedule, module page), so leaving it returns there.
// `dueSubjectId` limits a due-cards session to one subject.
interface Session {
  lessonId: string | null; subjectId: string | null; dueSubjectId?: string | null
  title: string; queue: FlashcardRow[]; run: number; practice: boolean; fromLink: boolean
}

const PAGE_MAX_WIDTH = 900

// Loads a module's flashcards, runs study sessions and shows the browse page.
function ModuleFlashcards({ mod, dark, stage: initialStage, initialLessonId }: {
  mod: FlashcardModule; dark: boolean; stage: string; initialLessonId?: string
}) {
  const { user } = useAuth() as { user: { id: string } | null }
  const showToast = useToast() as (message: string, type?: 'success' | 'error' | 'info') => void
  const goBack = useGoBack(modulePath(mod))
  const userId = user?.id ?? null

  const [cards, setCards] = useState<FlashcardRow[]>([])
  const [lessons, setLessons] = useState<FlashcardLesson[]>([])
  const [subjects, setSubjects] = useState<FlashcardSubject[]>([])
  const [stages, setStages] = useState<any[]>([])
  const [activeStage, setActiveStage] = useState(initialStage)
  const [lessonStageMap, setLessonStageMap] = useState<Record<string, string[]>>({})
  const [lessonStageTitles, setLessonStageTitles] = useState<Record<string, string>>({})
  const [progress, setProgress] = useState<ProgressMap>({})
  const [loading, setLoading] = useState(true)
  const [progressLoaded, setProgressLoaded] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  // True once the link auto-start has run (it either began a session or found no cards).
  const [autoStartDone, setAutoStartDone] = useState(false)
  // True when the link auto-start took too long, so the browse page is shown instead of the loading screen.
  const autoStartGaveUp = useGiveUpTimer(!!initialLessonId)
  const autoStartedRef = useRef(false)

  // Loads the module's cards (cached), lessons, subjects, stages and lesson stages.
  useEffect(() => {
    let ignore = false
    setLoading(true)
    Promise.all([
      fetchModuleFlashcards(mod.id, ({ data, error }: any) => { if (!ignore && !error) setCards(data) }),
      fetchLessonsForModule(mod.id),
      fetchLessonStageMap(),
      fetchSubjectsForModule(mod.id),
      fetchModuleStages(mod.id),
    ]).then(([cardsRes, lessonsRes, stageRes, subjectsRes, stagesRes]: any[]) => {
      if (ignore) return
      if (cardsRes.data) setCards(cardsRes.data)
      setLessons(lessonsRes.lessons)
      setLessonStageMap(stageRes.map)
      setLessonStageTitles(stageRes.titles)
      setSubjects(subjectsRes.subjects)
      setStages(stagesRes)
      if (cardsRes.error || lessonsRes.error || subjectsRes.error) setLoadError(true)
      setLoading(false)
    })
    return () => { ignore = true }
  }, [mod.id])

  // Loads saved progress from the device, then syncs with the server: a full sync (upload and, at most every few minutes,
  // download) on open and reconnect, and upload-only syncs when the tab is hidden or the page is left.
  useEffect(() => {
    let ignore = false
    setProgressLoaded(false)
    loadProgress(userId, mod.id).then(local => {
      if (ignore) return
      setProgress(prev => newerProgress(local, prev))
      setProgressLoaded(true)
    })

    // Uploads pending reviews and applies newer server progress.
    function pull() {
      syncProgress(userId, mod.id).then(merged => {
        if (!ignore && merged) setProgress(prev => newerProgress(prev, merged))
      })
    }
    // Uploads pending reviews when the tab is hidden (no download).
    function onHidden() {
      if (document.visibilityState === 'hidden') syncProgress(userId, mod.id, { pull: false })
    }

    pull()
    window.addEventListener('online', pull)
    document.addEventListener('visibilitychange', onHidden)
    return () => {
      ignore = true
      window.removeEventListener('online', pull)
      document.removeEventListener('visibilitychange', onHidden)
      syncProgress(userId, mod.id, { pull: false })
    }
  }, [userId, mod.id])

  // Stages that contain at least one card (cards carry their own stage tags).
  const visibleStages = useMemo(
    () => stages.filter(s => cards.some(c => inStage(c, s.value, lessonStageMap))),
    [stages, cards, lessonStageMap]
  )
  const stage = loading || activeStage === 'all' || visibleStages.some(s => s.value === activeStage) ? activeStage : 'all'

  // Cards of the current stage (used by the "study all due" session).
  const visibleCards = useMemo(
    () => cards.filter(c => inStage(c, stage, lessonStageMap)),
    [cards, lessonStageMap, stage]
  )

  // A lesson's name for the current stage (falls back to its normal title).
  const lessonName = (lesson: FlashcardLesson) => stageLessonTitle(lesson, stage, lessonStageTitles)

  // Starts a session for a card list: due and new cards first, or a "review anyway" practice session when none are left.
  function begin(pool: FlashcardRow[], meta: Pick<Session, 'lessonId' | 'subjectId' | 'title'>, run: number, fromLink = false) {
    const due = buildSession(pool, progress, new Date())
    const practice = due.length === 0
    const queue = practice ? buildPracticeSession(pool) : due
    if (queue.length === 0) {
      showToast('No cards here yet', 'info')
      setSession(null)
      return
    }
    setSession({ ...meta, queue, run, practice, fromLink })
    window.scrollTo({ top: 0 })
  }

  // Starts a session for the cards of one lesson in the current stage.
  function start(lessonId: string, run = 0, fromLink = false) {
    const lesson = lessons.find(l => l.id === lessonId)
    begin(
      cards.filter(c => c.lesson_id === lessonId && inStage(c, stage, lessonStageMap)),
      { lessonId, subjectId: null, title: lesson ? lessonName(lesson) : 'Flashcards' },
      run,
      fromLink
    )
  }

  // Starts a session for the cards of every lesson of a subject in the current stage.
  function startSubject(subjectId: string, run = 0) {
    const lessonIds = new Set(lessons.filter(l => l.subject_id === subjectId).map(l => l.id))
    begin(
      cards.filter(c => lessonIds.has(c.lesson_id) && inStage(c, stage, lessonStageMap)),
      { lessonId: null, subjectId, title: subjects.find(s => s.id === subjectId)?.name || 'Flashcards' },
      run
    )
  }

  // Starts a session of due cards from one subject, or from all of them (never-studied cards are left out);
  // exits when nothing is due.
  function startAllDue(subjectId: string | null = null, run = 0) {
    const lessonIds = subjectId ? new Set(lessons.filter(l => l.subject_id === subjectId).map(l => l.id)) : null
    const pool = lessonIds ? visibleCards.filter(c => lessonIds.has(c.lesson_id)) : visibleCards
    const title = subjects.find(s => s.id === subjectId)?.name || 'All due cards'
    const queue = buildSession(pool, progress, new Date(), SESSION_SIZE, 0)
    if (queue.length === 0) {
      showToast("You're all caught up", 'info')
      setSession(null)
      return
    }
    setSession({ lessonId: null, subjectId: null, dueSubjectId: subjectId, title, queue, run, practice: false, fromLink: false })
    window.scrollTo({ top: 0 })
  }

  // Opens the lesson from the link once cards and saved progress are ready.
  useEffect(() => {
    if (!initialLessonId || autoStartedRef.current || loading || !progressLoaded) return
    autoStartedRef.current = true
    start(initialLessonId, 0, true)
    setAutoStartDone(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, progressLoaded])

  // Schedules the card from the answer and saves it on the device (never called in practice sessions).
  function rate(cardId: string, answer: Answer) {
    const now = new Date()
    const saved = progress[cardId]
    const next = toStored(reviewCard(saved ? fromStored(saved) : emptyCard(now), answer, now), now)
    setProgress(prev => ({ ...prev, [cardId]: next }))
    saveReview(userId, mod.id, cardId, next)
  }

  // Uploads reviews made in the session (upload only, no download).
  function pushProgress() {
    syncProgress(userId, mod.id, { pull: false }).then(merged => { if (merged) setProgress(prev => newerProgress(prev, merged)) })
  }

  // Ends the session and uploads its reviews; a session started from a link returns to the page that linked it.
  function exitSession() {
    const returnToOrigin = session?.fromLink
    setSession(null)
    pushProgress()
    if (returnToOrigin) goBack()
  }

  if (session) return (
    <FlashcardStudy
      key={`${session.lessonId ?? session.subjectId ?? 'due'}-${session.run}`}
      dark={dark}
      accent={FLASHCARD_ACCENT}
      title={session.title}
      queue={session.queue}
      practice={session.practice}
      onRate={rate}
      onFinish={pushProgress}
      onMore={() => {
        if (session.lessonId) start(session.lessonId, session.run + 1, session.fromLink)
        else if (session.subjectId) startSubject(session.subjectId, session.run + 1)
        else startAllDue(session.dueSubjectId ?? null, session.run + 1)
      }}
      onExit={exitSession}
    />
  )

  // While a link-started session is still waiting for its cards, a study-session skeleton replaces the browse page.
  if (initialLessonId && !autoStartDone && !autoStartGaveUp && !loadError) return <StudySessionSkeleton />

  const now = new Date()
  const groups: SubjectGroup[] = subjects
    .map(subject => {
      const rows = lessons
        .filter(l => l.subject_id === subject.id)
        .map(lesson => {
          const lessonCards = cards.filter(c => c.lesson_id === lesson.id && inStage(c, stage, lessonStageMap))
          const due = lessonCards.filter(c => progress[c.id] && isDue(progress[c.id], now)).length
          const fresh = lessonCards.filter(c => !progress[c.id]).length
          return { lesson: { ...lesson, title: lessonName(lesson) }, total: lessonCards.length, due, toStudy: due + fresh }
        })
        .filter(row => row.total > 0)
      return {
        subject,
        rows,
        total: rows.reduce((sum, r) => sum + r.total, 0),
        due: rows.reduce((sum, r) => sum + r.due, 0),
        toStudy: rows.reduce((sum, r) => sum + r.toStudy, 0),
      }
    })
    .filter(group => group.rows.length > 0)

  const dueTotal = groups.reduce((sum, g) => sum + g.due, 0)
  const dueLessons = groups.reduce((sum, g) => sum + g.rows.filter(r => r.due > 0).length, 0)
  const totalCards = groups.reduce((sum, g) => sum + g.total, 0)

  return (
    <FlashcardsBrowse
      dark={dark}
      mod={mod}
      signedIn={!!user}
      loading={loading}
      loadError={loadError}
      progressLoaded={progressLoaded}
      stages={visibleStages}
      activeStage={stage}
      onSelectStage={setActiveStage}
      groups={groups}
      totalCards={totalCards}
      dueTotal={dueTotal}
      dueLessons={dueLessons}
      onStartDue={subjectId => startAllDue(subjectId)}
      onStartSubject={subjectId => startSubject(subjectId)}
      onStartLesson={lessonId => start(lessonId)}
    />
  )
}

// Flashcards page: resolves the module from the address ("/flashcards/slug/stage") and shows its lessons.
export default function Flashcards({ dark }: { dark: boolean }) {
  const { modules, modulesLoaded, modulesError } = useModules() as { modules: FlashcardModule[]; modulesLoaded: boolean; modulesError: boolean }
  const route = useModuleRoute()
  const lessonParam = new URLSearchParams(useLocation().search).get('lesson')
  const resolvedModule = resolveModule(modules, route.moduleKey)

  if (resolvedModule) return (
    <ModuleFlashcards
      key={resolvedModule.id}
      mod={resolvedModule}
      dark={dark}
      stage={route.stage || 'all'}
      initialLessonId={lessonParam || undefined}
    />
  )

  return (
    <ModuleFallbackPage
      dark={dark}
      hasError={modulesError}
      loaded={modulesLoaded}
      maxWidth={PAGE_MAX_WIDTH}
      loadingContent={<FlashcardsBodySkeleton />}
    />
  )
}

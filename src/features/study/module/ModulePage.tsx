import { useEffect, useMemo, useState } from 'react'
import { useParams, useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { getPulseTheme, pulseType, ON_BACKGROUND } from '@/shared/theme/premiumTheme'
import { adaptColor } from '@/shared/theme/adaptColor'
import LiquidGlassCard from '@/shared/ui/glass/liquid-glass-card'
import PageShell from '@/shared/ui/layout/PageShell'
import SectionHeader from '@/shared/ui/layout/SectionHeader'
import ModuleNotFoundState from '@/features/study/module/ModuleNotFoundState'
import StudyMaterialsSection from '@/features/study/module/StudyMaterialsSection'
import StudyByLessonSection from '@/features/study/module/StudyByLessonSection'
import StageSubjectSummaries from '@/features/study/module/StageSubjectSummaries'
import { useModuleOfflineStatus } from '@/features/study/module/useModuleOfflineStatus'
import TabRow from '@/shared/ui/controls/TabRow'
import { PageSectionsSkeleton } from '@/shared/ui/feedback/Skeletons'
import ErrorBanner from '@/shared/ui/feedback/ErrorBanner'
import { SummaryOverlay } from '@/features/study/summaries'
import { SimulatorCard } from '@/features/practice'
import { useModules } from '@/core/contexts'
import { findModule, moduleKey, modulePath, modulePagePath } from '@/services/content/modules'
import { fetchModuleStages, stageMetaFrom } from '@/services/content/moduleStages'
import { fetchSubjectsForModule } from '@/services/content/subjects'
import { fetchLessonsForModule } from '@/services/content/lessons'
import { fetchDriveUrl } from '@/services/content/siteSettings'
import { fetchLessonStageMap, inStage, stagesOf } from '@/services/content/lessonStages'
import { fetchModuleFacets, fetchModuleQuestions, fetchModuleSummaries } from '@/services/content/moduleContent'
import { fetchSimulatorConfig, simulatorPool } from '@/services/exam/stageSimulator'
import { useHistoryOverlay } from '@/shared/hooks/useHistoryOverlay'
import { getPreviewUrl } from '@/shared/utils/embedUrl'
import { ModuleIcon, ExamIcon, NotesIcon } from '@/shared/icons/medicalIcons'
import { ExamStageIcon, SmartSummariesIcon, PracticeIcon, TargetIcon } from '@/shared/icons/tool-icons'
import { FlashcardIcon } from '@/shared/icons/FlashcardIcon'
import { MCQ_ACCENT, FLASHCARD_ACCENT } from '@/shared/theme/accents'

interface PageModule {
  id: string; slug?: string | null; name: string; icon?: string | null; color: string; status: 'active' | 'completed'
}
interface PageSubject { id: string; module_id: string; name: string; icon?: string | null; color?: string | null }
interface PageLesson { id: string; title: string; icon?: string | null; subject_id: string }
interface ModuleSummary { id: string; title: string; url: string; lesson_id?: string | null; subject_id?: string | null }
interface ExamStage { value: string; title: string; emoji?: string; Icon?: (p: { color: string; size?: number }) => JSX.Element; color: string }
interface ContentFacet { kind: 'file' | 'question' | 'summary' | 'flashcard'; item_type: string | null; lesson_id: string | null }
interface SimulatorRow { stage: string; subject_id: string; question_count: number }

// Module page at "/slug" or "/slug/stage": stage tabs, lessons, materials, simulator and study cards.
export default function ModulePage({ dark }: { dark: boolean }) {
  const pt = getPulseTheme(dark)
  const { moduleKey: moduleParam, stage: stagePathParam } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const { modules, modulesLoaded, modulesError } = useModules() as { modules: PageModule[]; modulesLoaded: boolean; modulesError: boolean }
  const module = findModule(modules, moduleParam)
  // Real id used for data loading and storage; undefined until the module list has loaded.
  const moduleId = module?.id

  // Text and icon colors adjusted for the current mode (fills keep the original).
  const modColor = module ? adaptColor(module.color, dark) : pt.cobalt
  const mcqText = adaptColor(MCQ_ACCENT, dark)
  const flashcardText = adaptColor(FLASHCARD_ACCENT, dark)

  const [loadError, setLoadError] = useState(false)
  const [driveUrl, setDriveUrl] = useState('')
  const [examStages, setExamStages] = useState<ExamStage[]>([])
  const [subjects, setSubjects] = useState<PageSubject[]>([])
  const [lessons, setLessons] = useState<PageLesson[]>([])
  const [facets, setFacets] = useState<ContentFacet[]>([])
  const [summaries, setSummaries] = useState<ModuleSummary[]>([])
  const [stageMap, setStageMap] = useState<Record<string, string[]>>({})
  const [simRows, setSimRows] = useState<SimulatorRow[]>([])
  const [simStats, setSimStats] = useState({ total: 0, subjects: 0 })
  const [selectedSummary, setSelectedSummary] = useState<ModuleSummary | null>(null)
  const [contentLoaded, setContentLoaded] = useState(false)

  // Lets the back button close the open summary.
  useHistoryOverlay(!!selectedSummary, () => setSelectedSummary(null))

  const offlineStatus = useModuleOfflineStatus(moduleId ?? '')

  // Stages that have content; memoized so the tabs keep a stable identity.
  const visibleExamStages = useMemo(() => {
    const withContent = new Set<string>()
    facets.forEach(row => { stagesOf(row, stageMap).forEach((s: string) => withContent.add(s)) })
    return examStages.filter(stage => withContent.has(stage.value))
  }, [examStages, facets, stageMap])

  // Stage tabs in the shape TabRow expects (emoji stages pass their emoji as the icon).
  const tabItems = useMemo(
    () => visibleExamStages.map(s => ({ value: s.value, label: s.title, color: s.color, icon: s.emoji, Icon: s.Icon })),
    [visibleExamStages]
  )

  // The stage comes from the path; the older ?stage= query is still read so old links keep working.
  const requestedStage = stagePathParam || searchParams.get('stage') || 'all'
  const activeStage = requestedStage !== 'all' && contentLoaded && !visibleExamStages.some(s => s.value === requestedStage)
    ? 'all'
    : requestedStage
  const stageActive = activeStage !== 'all'

  // Rewrites an id-based, wrongly cased or ?stage= address to the module's slug address.
  useEffect(() => {
    if (!module?.slug) return
    if (moduleParam === module.slug && !searchParams.has('stage')) return
    navigate(modulePath(module, requestedStage === 'all' ? null : requestedStage), { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [module?.slug, moduleParam, searchParams])

  // Shows the module's name in the browser tab.
  useEffect(() => {
    if (module?.name) document.title = `${module.name} | ZNU Pulse`
  }, [module?.name, location.pathname])

  // Loads the Google Drive link setting.
  useEffect(() => {
    let ignore = false
    fetchDriveUrl().then(url => { if (!ignore && url) setDriveUrl(url) })
    return () => { ignore = true }
  }, [])

  // Loads the module's stages, subjects, lessons, simulator settings, facets and summaries.
  useEffect(() => {
    if (!moduleId) return
    let ignore = false

    setContentLoaded(false)
    setFacets([])
    setSummaries([])
    setSimRows([])

    fetchModuleStages(moduleId).then(result => { if (!ignore) setExamStages(result) })

    fetchSubjectsForModule(moduleId).then(({ subjects, error }) => {
      if (ignore) return
      setSubjects(subjects)
      if (error) setLoadError(true)
    })

    fetchLessonsForModule(moduleId).then(({ lessons, error }) => {
      if (ignore) return
      setLessons(lessons)
      if (error) setLoadError(true)
    })

    fetchSimulatorConfig(moduleId).then(({ rows }) => { if (!ignore) setSimRows(rows as SimulatorRow[]) })

    Promise.all([
      fetchModuleFacets(moduleId),
      fetchModuleSummaries(moduleId),
      fetchLessonStageMap(),
    ]).then(([facetsRes, summariesRes, stageMapRes]) => {
      if (ignore) return
      if (facetsRes.error || summariesRes.error) setLoadError(true)
      setFacets((facetsRes.data || []) as ContentFacet[])
      setSummaries((summariesRes.data || []) as ModuleSummary[])
      setStageMap(stageMapRes.map)
      setContentLoaded(true)
    })

    return () => { ignore = true }
  }, [moduleId])

  // Counts the simulator questions available for the active stage.
  useEffect(() => {
    let ignore = false
    setSimStats({ total: 0, subjects: 0 })
    if (!stageActive || !moduleId) return
    const stageRows = simRows.filter(r => r.stage === activeStage && r.question_count > 0)
    if (stageRows.length === 0) return
    fetchModuleQuestions(moduleId).then(({ data }) => {
      if (ignore) return
      const questions = data || []
      let total = 0
      let subjectCount = 0
      stageRows.forEach(r => {
        const pool = simulatorPool(questions, r.subject_id, activeStage, stageMap).length
        total += Math.min(r.question_count, pool)
        if (pool > 0) subjectCount++
      })
      setSimStats({ total, subjects: subjectCount })
    })
    return () => { ignore = true }
  }, [moduleId, activeStage, stageActive, simRows, stageMap])

  if (!module) return (
    <ModuleNotFoundState
      dark={dark}
      hasError={loadError || modulesError}
      loaded={modulesLoaded}
      errorMessage="Couldn't load this module — check your connection."
    />
  )

  if (selectedSummary) return (
    <SummaryOverlay dark={dark} onBack={() => setSelectedSummary(null)} title={selectedSummary.title} url={getPreviewUrl(selectedSummary.url)} />
  )

  // Text used for this module in links to other pages.
  const linkKey = moduleKey(module)
  // Stage carried into links to sub-pages (none when "all" is selected).
  const linkStage = stageActive ? activeStage : null

  // True when an item belongs to the active stage.
  const here = (row: any) => inStage(row, activeStage, stageMap)
  const stageFacets = facets.filter(here)
  const stageSummaries = summaries.filter(here)
  // Summaries tied to no lesson are listed in Study by Lesson only inside a stage.
  const looseSummaries = stageActive ? stageSummaries.filter(s => !s.lesson_id) : []

  const presentFileTypes = new Set(stageFacets.filter(r => r.kind === 'file').map(r => r.item_type as string))
  const hasQuestions = stageFacets.some(r => r.kind === 'question')
  const hasSummaries = stageSummaries.length > 0
  const lessonQuestionIds = new Set(stageFacets.filter(r => r.kind === 'question' && r.lesson_id).map(r => r.lesson_id as string))
  const lessonFlashcardIds = new Set(stageFacets.filter(r => r.kind === 'flashcard' && r.lesson_id).map(r => r.lesson_id as string))
  const hasFlashcards = lessonFlashcardIds.size > 0

  const lessonSummaries: Record<string, ModuleSummary[]> = {}
  const stageLessonIds = new Set<string>()
  stageSummaries.forEach(s => {
    if (!s.lesson_id) return
    ;(lessonSummaries[s.lesson_id] ||= []).push(s)
    stageLessonIds.add(s.lesson_id)
  })
  stageFacets.forEach(r => { if (r.lesson_id) stageLessonIds.add(r.lesson_id) })
  const visibleLessons = stageActive ? lessons.filter(l => stageLessonIds.has(l.id)) : lessons

  // A stage with only summaries shows just its summaries, grouped by subject.
  const summariesOnly = stageActive && contentLoaded && hasSummaries
    && !hasQuestions && !hasFlashcards && presentFileTypes.size === 0
  const showActions = contentLoaded && !summariesOnly && (hasSummaries || hasFlashcards || hasQuestions)

  const meta = stageActive ? stageMetaFrom(examStages, activeStage) : null
  const stageName = meta ? meta.title : 'this module'

  // Switches the exam stage by changing the address; the page stays mounted.
  function selectStage(value: string | null) {
    navigate(modulePath(module as PageModule, value), { replace: true })
  }

  // Opens the summary list, or the only summary of the stage directly.
  function openSummaries() {
    if (stageActive && stageSummaries.length === 1) { setSelectedSummary(stageSummaries[0]); return }
    navigate(modulePagePath('summaries', linkKey, { stage: linkStage }))
  }
  // Opens the MCQ bank for this module and stage.
  function openPractice() {
    navigate(modulePagePath('mcq', linkKey, { stage: linkStage }))
  }
  // Opens the flashcards lesson list for this module and stage.
  function openFlashcards() {
    navigate(modulePagePath('flashcards', linkKey, { stage: linkStage }))
  }
  // Starts the exam simulator of the active stage.
  function openSimulator() {
    navigate(modulePagePath('mcq', linkKey, { stage: linkStage, params: { simulator: '1' } }))
  }

  const simulatorVisible = stageActive && simStats.total > 0 && hasQuestions

  return (
    <PageShell dark={dark} backFallback="/" maxWidth={900}>
      <div style={{ textAlign: 'center', padding: '20px 0 24px' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
          <ModuleIcon value={module.icon} size={52} color={modColor} />
        </div>
        <h1 style={{ ...pulseType.pageTitle, fontSize: 26, color: modColor, marginBottom: 6, wordBreak: 'break-word', overflowWrap: 'anywhere' }}>{module.name}</h1>
        {module.status === 'completed' && (
          <div style={{
            display: 'inline-block',
            background: dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
            color: ON_BACKGROUND.muted,
            border: `1px solid ${pt.border}`,
            borderRadius: 999, padding: '4px 14px', fontSize: 12, fontWeight: 700
          }}>
            ✓ Completed
          </div>
        )}
        {offlineStatus !== 'missing' && (
          <div style={{ ...pulseType.small, color: ON_BACKGROUND.muted, marginTop: 10 }}>
            {offlineStatus === 'ready' ? '✓ Available offline' : 'Saving for offline…'}
          </div>
        )}
      </div>

      {loadError && <div style={{ marginBottom: 24 }}><ErrorBanner message="Some content couldn't load — check your connection." /></div>}

      {!contentLoaded && <PageSectionsSkeleton />}

      {visibleExamStages.length > 0 && (
        <div style={{ marginBottom: 32 }}>
          <SectionHeader Icon={ExamStageIcon} center marginBottom={14}>Exam Stage</SectionHeader>
          <TabRow
            items={tabItems}
            active={stageActive ? activeStage : null}
            onSelect={selectStage}
            dark={dark}
            size="lg"
            allowDeselect
            ariaLabel="Exam stage"
            style={{ justifyContent: 'center', marginBottom: 0 }}
          />
        </div>
      )}

      {contentLoaded && summariesOnly && (
        <StageSubjectSummaries
          dark={dark}
          subjects={subjects}
          summaries={stageSummaries}
          fallbackIcon={module.icon}
          fallbackColor={module.color}
          onOpenSummary={setSelectedSummary}
        />
      )}

      {contentLoaded && !summariesOnly && (
        <>
          <StudyByLessonSection
            dark={dark}
            moduleId={module.id}
            moduleKey={linkKey}
            stage={linkStage}
            subjects={subjects}
            lessons={visibleLessons}
            lessonQuestionIds={lessonQuestionIds}
            lessonFlashcardIds={lessonFlashcardIds}
            lessonSummaries={lessonSummaries}
            looseSummaries={looseSummaries}
            onOpenSummary={setSelectedSummary}
          />

          <StudyMaterialsSection dark={dark} moduleKey={linkKey} presentFileTypes={presentFileTypes} driveUrl={driveUrl} />
        </>
      )}

      {simulatorVisible && meta && (
        <div style={{ marginBottom: 32 }}>
          <SectionHeader Icon={TargetIcon}>Exam Simulator</SectionHeader>
          <SimulatorCard
            dark={dark}
            title={meta.title}
            total={simStats.total}
            subjectCount={simStats.subjects}
            onStart={openSimulator}
          />
        </div>
      )}

      {showActions && (
        <>
          <style>{`
            .module-actions-row { display: grid; grid-template-columns: 1fr; gap: 20px; align-items: start; }
            @media (min-width: 768px) {
              .module-actions-row { grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); grid-template-columns: none; }
            }
          `}</style>
          <div className="module-actions-row" style={{ marginBottom: 32 }}>
            {hasSummaries && (
              <div>
                <SectionHeader Icon={SmartSummariesIcon}>Smart Summaries</SectionHeader>
                <LiquidGlassCard dark={dark} delay={0} onClick={openSummaries} style={{ padding: 24, textAlign: 'center' }}>
                  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
                    <NotesIcon color={pt.success} size={30} />
                  </div>
                  <div style={{ ...pulseType.cardTitle, color: pt.textPrimary }}>{stageActive ? 'Summaries' : 'All Summaries'}</div>
                  <div style={{ ...pulseType.small, color: pt.textMuted, marginTop: 4 }}>
                    {!stageActive
                      ? 'View summaries for this module'
                      : stageSummaries.length === 1 ? stageSummaries[0].title : `${stageSummaries.length} available`}
                  </div>
                </LiquidGlassCard>
              </div>
            )}

            {hasFlashcards && (
              <div>
                <SectionHeader Icon={FlashcardIcon}>Flashcards</SectionHeader>
                <LiquidGlassCard dark={dark} delay={0} onClick={openFlashcards} style={{ padding: 24, textAlign: 'center' }}>
                  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
                    <FlashcardIcon color={flashcardText} size={30} />
                  </div>
                  <div style={{ ...pulseType.cardTitle, color: pt.textPrimary }}>Flashcards</div>
                  <div style={{ ...pulseType.small, color: pt.textMuted, marginTop: 4 }}>
                    {stageActive ? `Review ${stageName} cards` : 'Review with spaced repetition'}
                  </div>
                </LiquidGlassCard>
              </div>
            )}

            {hasQuestions && (
              <div>
                <SectionHeader Icon={PracticeIcon}>Practice</SectionHeader>
                <LiquidGlassCard dark={dark} delay={0} onClick={openPractice} style={{ padding: 24, textAlign: 'center' }}>
                  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
                    <ExamIcon color={mcqText} size={30} />
                  </div>
                  <div style={{ ...pulseType.cardTitle, color: pt.textPrimary }}>MCQ Bank</div>
                  <div style={{ ...pulseType.small, color: pt.textMuted, marginTop: 4 }}>
                    {stageActive ? `Practice ${stageName} questions` : 'Practice questions for this module'}
                  </div>
                </LiquidGlassCard>
              </div>
            )}
          </div>
        </>
      )}
    </PageShell>
  )
}

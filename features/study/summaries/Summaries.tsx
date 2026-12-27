import { useState, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { getPulseTheme } from '@/shared/theme/premiumTheme'
import ErrorBanner from '@/shared/ui/feedback/ErrorBanner'
import SummaryOverlay from '@/features/study/summaries/SummaryOverlay'
import PageShell from '@/shared/ui/layout/PageShell'
import PageIntro, { ModuleNameRow } from '@/shared/ui/layout/PageIntro'
import SubjectDeck, { SummaryRow } from '@/shared/ui/layout/SubjectDeck'
import ModuleFallbackPage from '@/shared/ui/layout/ModuleFallbackPage'
import { StageTabRow } from '@/shared/ui/controls/TabRow'
import SkeletonSwap from '@/shared/ui/motion/SkeletonSwap'
import { SummaryListSkeleton, TabRowSkeleton } from '@/shared/ui/feedback/Skeletons'
import { SummariesBodySkeleton } from '@/shared/ui/feedback/PageSkeletons'
import { NotesIcon } from '@/shared/icons/medicalIcons'
import EmptyState from '@/shared/ui/feedback/EmptyState'
import { useModules } from '@/core/contexts'
import { resolveModule, modulePath } from '@/services/content/modules'
import { useModuleRoute } from '@/services/content/useModuleRoute'
import { fetchModuleStages } from '@/services/content/moduleStages'
import { fetchSubjectsForModule } from '@/services/content/subjects'
import { fetchLessonStageMap, stagesOf, inStage } from '@/services/content/lessonStages'
import { fetchModuleSummaries } from '@/services/content/moduleContent'
import { useHistoryOverlay } from '@/shared/hooks/useHistoryOverlay'
import { useRememberedChoice, useRememberedFilter } from '@/shared/hooks/useRememberedChoice'
import { useGoBack } from '@/shared/hooks/useGoBack'
import { getPreviewUrl } from '@/shared/utils/embedUrl'
import { ConstructionIcon } from '@/shared/icons/tool-icons'

interface SummaryModule {
  id: string; slug?: string | null; name: string; icon?: string | null; color: string; status: 'active' | 'completed'
}
interface Summary {
  id: string; title: string; url: string; module_id: string; subject_id?: string | null; lesson_id?: string | null; stages?: string[]
}
interface SummarySubject { id: string; module_id: string; name: string; icon?: string | null; color?: string | null }
interface ExamStage { value: string; title: string; emoji?: string; Icon?: (p: { color: string; size?: number }) => JSX.Element; color: string }

const PAGE_MAX_WIDTH = 900

// "1 summary" / "N summaries" label.
const summaryCount = (n: number) => `${n} ${n === 1 ? 'summary' : 'summaries'}`

// Summaries of one module: page header, module name, stage tabs, subject orbit with its summaries, and the full-screen viewer.
function ModuleSummaries({ mod, dark, initialStage, initialSummaryId }: {
  mod: SummaryModule; dark: boolean; initialStage?: string; initialSummaryId?: string
}) {
  const pt = getPulseTheme(dark)
  const goBack = useGoBack(modulePath(mod))
  const { search } = useLocation()
  const [summaries, setSummaries] = useState<Summary[]>([])
  const [selected, setSelected] = useState<Summary | null>(null)
  // True when the open summary came from the URL; closing it then leaves the page through history.
  const [linkedOpen, setLinkedOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [activeStage, setActiveStage] = useState(initialStage || 'all')
  const [savedSubject, chooseSubject] = useRememberedChoice(`study_subject_${mod.id}`)
  const [stages, setStages] = useState<ExamStage[]>([])
  const [subjects, setSubjects] = useState<SummarySubject[]>([])
  const [subjectsLoaded, setSubjectsLoaded] = useState(false)
  const [lessonStageMap, setLessonStageMap] = useState<Record<string, string[]>>({})
  const openedLinkRef = useRef<string | null>(null)

  // A summary opened from the list needs a history entry for the back button; a linked one already has its route entry.
  useHistoryOverlay(!!selected && !linkedOpen, () => setSelected(null))

  // Loads the module's exam stages.
  useEffect(() => {
    let ignore = false
    fetchModuleStages(mod.id).then(result => { if (!ignore) setStages(result) })
    return () => { ignore = true }
  }, [mod.id])

  // Loads which stages each lesson belongs to.
  useEffect(() => {
    let ignore = false
    fetchLessonStageMap().then(({ map }) => { if (!ignore) setLessonStageMap(map) })
    return () => { ignore = true }
  }, [])

  // Loads the module's subjects for the subject filter.
  useEffect(() => {
    let ignore = false
    fetchSubjectsForModule(mod.id).then(({ subjects: list, error }) => {
      if (ignore) return
      setSubjects(list)
      setSubjectsLoaded(true)
      if (error) setLoadError(true)
    })
    return () => { ignore = true }
  }, [mod.id])

  // Loads the module's summaries (saved copy first, then fresh).
  useEffect(() => {
    let ignore = false
    setLoading(true)
    fetchModuleSummaries(mod.id, ({ data, error }) => { if (!ignore && !error) setSummaries(data) })
      .then(({ data, error }) => {
        if (ignore) return
        if (data) setSummaries(data)
        if (error) setLoadError(true)
        setLoading(false)
      })
    return () => { ignore = true }
  }, [mod.id])

  // Opens the summary named in the link once, after the list has loaded, and switches to its first real stage tab.
  useEffect(() => {
    if (!initialSummaryId || summaries.length === 0 || openedLinkRef.current === initialSummaryId) return
    const match = summaries.find(s => s.id === initialSummaryId)
    if (match) {
      openedLinkRef.current = initialSummaryId
      setLinkedOpen(true)
      setSelected(match)
      const linkedStage = stagesOf(match, lessonStageMap).find(stage => stage !== 'general')
      if (linkedStage) setActiveStage(linkedStage)
    }
  }, [initialSummaryId, summaries, lessonStageMap])

  const stagesWithSummaries = new Set(summaries.flatMap(s => stagesOf(s, lessonStageMap)))
  const visibleStages = stages.filter(s => stagesWithSummaries.has(s.value))

  // Remembers the chosen stage; a link with a query keeps its own view.
  const chooseStage = useRememberedFilter(
    `stage_${mod.id}`, activeStage, loading ? [] : visibleStages.map(s => s.value), setActiveStage, !search,
  )

  // Closes the viewer: a linked summary returns to the page that linked it, a list summary just closes.
  function closeSummary() {
    if (linkedOpen) goBack()
    else setSelected(null)
  }

  if (selected) return (
    <SummaryOverlay dark={dark} onBack={closeSummary} title={selected.title} url={getPreviewUrl(selected.url)} />
  )

  // Summaries of the chosen stage, split into module-wide ones and those of each subject.
  const filtered = summaries.filter(s => inStage(s, activeStage, lessonStageMap))
  const ready = !loading && subjectsLoaded
  const moduleSummaries = filtered.filter(s => !subjects.some(sub => sub.id === s.subject_id))
  const groups = subjects
    .map(sub => ({ sub, items: filtered.filter(s => s.subject_id === sub.id) }))
    .filter(g => g.items.length > 0)
  // The remembered subject ('' means none), or the first one.
  const active = savedSubject === '' ? undefined : groups.find(g => g.sub.id === savedSubject) ?? groups[0]

  // Opens a summary chosen from the list.
  function openSummary(summary: Summary) {
    setLinkedOpen(false)
    setSelected(summary)
  }

  return (
    <PageShell dark={dark} backFallback={modulePath(mod)} maxWidth={PAGE_MAX_WIDTH}>
      <PageIntro
        dark={dark}
        emoji={<NotesIcon color={pt.success} size={40} />}
        title="Summaries"
        // A blank line holds the subtitle's height while loading.
        subtitle={ready ? summaryCount(summaries.length) : '\u00a0'}
        paddingBottom={16}
      />

      <ModuleNameRow dark={dark} module={mod} />

      {loadError && <ErrorBanner />}

      {loading && <TabRowSkeleton widths={[72, 104, 92]} center large />}
      {!loading && visibleStages.length > 0 && (
        <StageTabRow stages={visibleStages} active={activeStage} onSelect={chooseStage} dark={dark} />
      )}

      <SkeletonSwap loading={!ready} skeleton={<SummaryListSkeleton />}>
        {ready && filtered.length === 0 && (
          <EmptyState dark={dark} icon={<ConstructionIcon color={pt.sub} size={14} />} message="No summaries here yet" />
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {ready && moduleSummaries.map(s => (
            <SummaryRow key={s.id} dark={dark} title={s.title} color={mod.color} onOpen={() => openSummary(s)} />
          ))}
          {ready && groups.length > 0 && (
            <SubjectDeck
              dark={dark}
              activeId={active?.sub.id ?? null}
              onSelect={chooseSubject}
              allowDeselect
              subjects={groups.map(({ sub }) => ({
                id: sub.id, name: sub.name, icon: sub.icon, color: sub.color || mod.color, done: 0, total: 0,
              }))}
              action={active && (
                <span style={{ color: pt.textMuted, fontSize: 11.5, flexShrink: 0 }}>
                  {summaryCount(active.items.length)}
                </span>
              )}
            >
              {active?.items.map(s => (
                <SummaryRow key={s.id} dark={dark} title={s.title} color={active.sub.color || mod.color} onOpen={() => openSummary(s)} />
              ))}
            </SubjectDeck>
          )}
        </div>
      </SkeletonSwap>
    </PageShell>
  )
}

// Summaries page: resolves the module from the address ("/summaries/slug/stage") and shows its summaries.
export default function Summaries({ dark }: { dark: boolean }) {
  const { modules, modulesLoaded, modulesError } = useModules() as { modules: SummaryModule[]; modulesLoaded: boolean; modulesError: boolean }
  const route = useModuleRoute()
  const summaryParam = new URLSearchParams(useLocation().search).get('summary')
  const resolvedModule = resolveModule(modules, route.moduleKey)

  if (resolvedModule) return (
    <ModuleSummaries
      mod={resolvedModule}
      dark={dark}
      initialStage={route.stage || 'all'}
      initialSummaryId={summaryParam || undefined}
    />
  )

  return (
    <ModuleFallbackPage
      dark={dark}
      hasError={modulesError}
      loaded={modulesLoaded}
      maxWidth={PAGE_MAX_WIDTH}
      loadingContent={<SummariesBodySkeleton />}
    />
  )
}

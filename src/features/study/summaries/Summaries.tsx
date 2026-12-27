import { useState, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { getPulseTheme, pulseType } from '@/shared/theme/premiumTheme'
import { adaptColor } from '@/shared/theme/adaptColor'
import { ON_ACCENT } from '@/shared/theme/tokens'
import ErrorBanner from '@/shared/ui/feedback/ErrorBanner'
import SummaryOverlay from '@/features/study/summaries/SummaryOverlay'
import LiquidGlassCard from '@/shared/ui/glass/liquid-glass-card'
import PageShell from '@/shared/ui/layout/PageShell'
import ModuleFallbackPage from '@/shared/ui/layout/ModuleFallbackPage'
import TabRow, { StageTabRow } from '@/shared/ui/controls/TabRow'
import SkeletonSwap from '@/shared/ui/motion/SkeletonSwap'
import { SummaryListSkeleton, TabRowSkeleton } from '@/shared/ui/feedback/Skeletons'
import { SummariesBodySkeleton } from '@/shared/ui/feedback/PageSkeletons'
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
import { ModuleIcon, NotesIcon } from '@/shared/icons/medicalIcons'
import { ConstructionIcon } from '@/shared/icons/tool-icons'

interface SummaryModule {
  id: string; slug?: string | null; name: string; icon?: string | null; color: string; status: 'active' | 'completed'
}
interface Summary {
  id: string; title: string; url: string; module_id: string; subject_id?: string | null; lesson_id?: string | null; stages?: string[]
}
interface SummarySubject { id: string; module_id: string; name: string }
interface ExamStage { value: string; title: string; emoji?: string; Icon?: (p: { color: string; size?: number }) => JSX.Element; color: string }

const PAGE_MAX_WIDTH = 900

// Summaries of one module: stage and subject filters, the list, and the full-screen viewer.
function ModuleSummaries({ mod, dark, initialStage, initialSummaryId }: {
  mod: SummaryModule; dark: boolean; initialStage?: string; initialSummaryId?: string
}) {
  const pt = getPulseTheme(dark)
  const modColor = adaptColor(mod.color, dark)
  const goBack = useGoBack(modulePath(mod))
  const { search } = useLocation()
  const [summaries, setSummaries] = useState<Summary[]>([])
  const [selected, setSelected] = useState<Summary | null>(null)
  // True when the open summary came from the URL; closing it then leaves the page through history.
  const [linkedOpen, setLinkedOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [activeStage, setActiveStage] = useState(initialStage || 'all')
  const [savedSubject, chooseSubject] = useRememberedChoice(`filter_subject_summaries_${mod.id}`)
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
  // The remembered subject, or 'all' when it is not one of this module's subjects.
  const activeSubject = subjects.find(s => s.id === savedSubject)?.id ?? 'all'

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

  const filtered = summaries.filter(s =>
    inStage(s, activeStage, lessonStageMap) &&
    (activeSubject === 'all' || s.subject_id === activeSubject)
  )

  return (
    <PageShell dark={dark} backFallback={modulePath(mod)} maxWidth={PAGE_MAX_WIDTH}>
      <div style={{ textAlign: 'center', padding: '10px 0 24px' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
          <ModuleIcon value={mod.icon} size={44} color={modColor} />
        </div>
        <h1 style={{
          ...pulseType.pageTitle, fontSize: 24, color: modColor, marginBottom: 6,
          wordBreak: 'break-word', overflowWrap: 'anywhere'
        }}>{mod.name}</h1>
      </div>

      {loadError && <ErrorBanner />}

      {loading && <TabRowSkeleton widths={[72, 104, 92]} center large />}
      {!loading && visibleStages.length > 0 && (
        <StageTabRow stages={visibleStages} active={activeStage} onSelect={chooseStage} dark={dark} />
      )}

      {!subjectsLoaded && <TabRowSkeleton widths={[110, 120]} center marginBottom={20} />}
      {subjects.length > 0 && (
        <TabRow
          items={subjects.map(sub => ({ value: sub.id, label: sub.name }))}
          active={activeSubject === 'all' ? null : activeSubject}
          onSelect={chooseSubject}
          dark={dark}
          accentColor={mod.color}
          allowDeselect
          ariaLabel="Subject"
          style={{ justifyContent: 'center', marginBottom: 20 }}
        />
      )}

      <SkeletonSwap loading={loading} skeleton={<SummaryListSkeleton />}>
        {filtered.length === 0 && (
          <EmptyState dark={dark} icon={<ConstructionIcon color={pt.sub} size={14} />} message="No summaries here yet" />
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filtered.map((sum, i) => (
            <LiquidGlassCard
              key={sum.id} dark={dark} delay={i * 70}
              onClick={() => { setLinkedOpen(false); setSelected(sum) }}
              style={{
                padding: 'clamp(14px, 3vw, 18px) clamp(14px, 3vw, 22px)',
                display: 'flex', alignItems: 'center', gap: 12,
              }}
            >
              <div style={{
                width: 40, height: 40, borderRadius: 12, flexShrink: 0,
                background: `${modColor}20`, border: `1px solid ${modColor}40`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <NotesIcon color={modColor} size={20} />
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{
                  ...pulseType.cardTitle, color: pt.textPrimary, fontSize: 15,
                  display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2,
                  overflow: 'hidden', wordBreak: 'break-word', overflowWrap: 'anywhere',
                }}>{sum.title}</div>
                <div style={{ ...pulseType.small, color: pt.textMuted, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{mod.name}</div>
              </div>
              <div style={{
                background: mod.color, color: ON_ACCENT, borderRadius: 999,
                padding: '6px 14px', fontSize: 12, fontWeight: 700, flexShrink: 0, whiteSpace: 'nowrap',
              }}>Open →</div>
            </LiquidGlassCard>
          ))}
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

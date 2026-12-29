import { useState, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '@/core/supabase'
import { getPulseTheme, ON_BACKGROUND } from '@/shared/theme/premiumTheme'
import { ErrorBanner } from '@/shared/ui/feedback/StatusMessage'
import TabRow from '@/shared/ui/controls/TabRow'
import PillTabs from '@/shared/ui/controls/PillTabs'
import FullscreenViewer from '@/shared/ui/overlay/FullscreenViewer'
import PageShell from '@/shared/ui/layout/PageShell'
import PageIntro from '@/shared/ui/layout/PageIntro'
import EmptyState from '@/shared/ui/feedback/EmptyState'
import { ScheduleSkeleton, TabRowSkeleton } from '@/shared/ui/feedback/Skeletons'
import OfflineNote from '@/shared/ui/feedback/OfflineNote'
import SkeletonSwap from '@/shared/ui/motion/SkeletonSwap'
import { useToast } from '@/shared/ui/feedback/ToastProvider'
import { cachedSnapshot } from '@/core/dataCache'
import { getDriveOrRawUrl } from '@/shared/utils/embedUrl'
import { useModules } from '@/core/contexts'
import { selectableModules, findModule, moduleKeyById, modulePagePath } from '@/services/content/modules'
import { useModuleRoute } from '@/services/content/useModuleRoute'
import { useHistoryOverlay } from '@/shared/hooks/useHistoryOverlay'
import { usePrefersReducedMotion } from '@/shared/hooks/usePrefersReducedMotion'
import { ScheduleIcon, EmptyBoxIcon } from '@/shared/icons/tool-icons'
import { ExamIcon } from '@/shared/icons/medicalIcons'
import { SECTION_GAP } from '@/shared/theme/layout'
import StudyPlanCard from '@/features/tools/schedule/StudyPlanCard'
import ExamScheduleCard from '@/features/tools/schedule/ExamScheduleCard'
import { examSlots, nextExamSlot, examSlotSortKey } from '@/features/tools/schedule/scheduleDates'
import type { ScheduleRow } from '@/features/tools/schedule/types'
import { VIOLET_ACCENT } from '@/shared/theme/accents'

const SCHEDULE_ACCENT = VIOLET_ACCENT

const TASK_GAP = 16

// Space left above a card scrolled into view so the fixed header never covers it.
const SCROLL_OFFSET = 90

// Sort keys that place undated exams after upcoming ones and finished exams last (most recent first).
const UNDATED_SORT_KEY = 1e13
const FINISHED_SORT_BASE = 1e14

interface ScheduleModule {
  id: string
  slug?: string | null
  name: string
  icon?: string | null
  color: string
  status: 'active' | 'completed'
}

type ScheduleType = 'study' | 'exam'

// Tabs that switch between study plans and exam schedules.
const SCHEDULE_TABS: { id: ScheduleType; label: string; Icon: (p: { color: string; size?: number }) => JSX.Element }[] = [
  { id: 'study', label: 'Study Planner', Icon: ScheduleIcon },
  { id: 'exam', label: 'Exam Schedule', Icon: ExamIcon },
]

// Sort key for an exam: upcoming first (soonest), then undated, then finished (most recent first).
function examSortKey(exam: ScheduleRow, now: number) {
  const slots = examSlots(exam.dates, exam.exam_times)
  const next = nextExamSlot(slots, now)
  if (next) return examSlotSortKey(next)
  if (slots.length === 0) return UNDATED_SORT_KEY
  return FINISHED_SORT_BASE - examSlotSortKey(slots[slots.length - 1])
}

// Schedules page: study plans and exam schedules per module, with an optional image for each.
export default function Schedule({ dark }: { dark: boolean }) {
  const pt = getPulseTheme(dark)
  const location = useLocation()
  const navigate = useNavigate()
  const reduced = usePrefersReducedMotion()
  const showToast = useToast() as (message: string, type?: 'success' | 'error' | 'info') => void
  const { modules, modulesLoaded, modulesError } = useModules() as {
    modules: ScheduleModule[]
    modulesLoaded: boolean
    modulesError: boolean
  }
  const [schedules, setSchedules] = useState<ScheduleRow[]>([])
  const [activeModule, setActiveModule] = useState<string | null>(null)

  // Module named by the address ("/schedule/slug"); the older "?module=" form is still read.
  const moduleParam = useModuleRoute().moduleKey
  const params = new URLSearchParams(location.search)
  const typeParam = params.get('type')
  const itemParam = params.get('item')

  const [activeType, setActiveType] = useState<ScheduleType>(() => (typeParam === 'exam' ? 'exam' : 'study'))
  const [loading, setLoading] = useState(true)
  const [viewer, setViewer] = useState<ScheduleRow | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [savedCopy, setSavedCopy] = useState(false)

  const appliedModuleParamRef = useRef<string | null>(null)
  const openedItemRef = useRef<string | null>(null)

  useHistoryOverlay(!!viewer, () => setViewer(null))

  // Tabs show active modules; a completed module stays listed while selected (e.g. from a search link).
  const baseModules = selectableModules(modules)
  const currentModule = modules.find(m => m.id === activeModule)
  const tabModules = currentModule && !baseModules.some(m => m.id === currentModule.id)
    ? [...baseModules, currentModule]
    : baseModules

  // Picks the module from the address (slug or id), or the first selectable one.
  useEffect(() => {
    const linked = findModule(modules, moduleParam)
    if (linked) {
      if (appliedModuleParamRef.current !== moduleParam) {
        appliedModuleParamRef.current = moduleParam
        setActiveModule(linked.id)
      }
      return
    }
    if (!modulesLoaded) return
    if (tabModules.length === 0) {
      setLoading(false)
      return
    }
    if (!activeModule) setActiveModule(tabModules[0].id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modulesLoaded, modules, moduleParam])

  // Loads the module's schedules from the saved copy, refreshing in the background.
  useEffect(() => {
    if (!activeModule) return
    let ignore = false
    // Fetches the schedules and records whether a saved copy is showing.
    async function fetchData() {
      setLoading(true)
      setLoadError(false)
      const { data, error, fromCache } = await cachedSnapshot(
        `schedules:${activeModule}`,
        () => supabase.from('schedules').select('*').eq('module_id', activeModule).order('created_at'),
        {
          onUpdate: fresh => {
            if (ignore || !fresh) return
            setSchedules(fresh as ScheduleRow[])
            setSavedCopy(false)
          },
        }
      )
      if (ignore) return
      if (data) setSchedules(data as ScheduleRow[])
      setSavedCopy(fromCache)
      if (error) setLoadError(true)
      setLoading(false)
    }
    fetchData()
    return () => { ignore = true }
  }, [activeModule])

  // Scrolls a schedule card into view once it is on screen.
  function scrollToSchedule(id: string) {
    setTimeout(() => {
      document.getElementById(`schedule-${id}`)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
    }, 60)
  }

  // Opens a schedule linked from search: plans with items expand in place, anything else opens its image.
  useEffect(() => {
    if (!itemParam || loading || viewer || schedules.length === 0 || openedItemRef.current === itemParam) return
    const match = schedules.find(s => s.id === itemParam)
    if (!match || match.module_id !== activeModule) return
    openedItemRef.current = itemParam
    if (match.type !== activeType) setActiveType(match.type)
    scrollToSchedule(match.id)
    const isPlan = match.type === 'study' && (match.items?.length ?? 0) > 0
    if (!isPlan) openSchedule(match)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemParam, schedules, loading])

  // Opens a schedule's image (needs a connection); schedules without an image do nothing.
  function openSchedule(sch: ScheduleRow) {
    if (!sch.url) return
    if (!navigator.onLine) {
      showToast("Schedule images need a connection — try again when you're online", 'info')
      return
    }
    setViewer(sch)
  }

  // Switches module and rewrites the address so it names the chosen module; the selected type stays in the link.
  function selectModule(id: string | null) {
    if (!id) return
    setActiveModule(id)
    navigate(
      modulePagePath('schedule', moduleKeyById(modules, id), { params: { type: activeType === 'exam' ? 'exam' : null } }),
      { replace: true }
    )
  }

  // Only the selected module's schedules are shown, so a failed load never leaks another module's rows.
  const filtered = schedules.filter(s => s.module_id === activeModule && s.type === activeType)
  const sortNow = Date.now()
  const visible = activeType === 'exam'
    ? [...filtered].sort((a, b) => examSortKey(a, sortNow) - examSortKey(b, sortNow))
    : filtered

  return (
    <PageShell dark={dark} backFallback="/" maxWidth={900}>
      {(loadError || modulesError) && <ErrorBanner />}
      {savedCopy && <OfflineNote dark={dark} message="You're offline — showing the last saved schedules." />}

      {viewer && viewer.url && (
        <FullscreenViewer
          dark={dark}
          onClose={() => setViewer(null)}
          src={getDriveOrRawUrl(viewer.url)}
          title={viewer.title}
          fileType="image"
        />
      )}

      <PageIntro dark={dark} emoji={<ScheduleIcon color={ON_BACKGROUND.primary} size={40} />} title="Schedules" subtitle="Study plans and exam dates, module by module" />

      {modulesLoaded ? (
        <TabRow
          items={tabModules.map(m => ({ value: m.id, label: m.name, icon: m.icon, color: m.color, completed: m.status === 'completed' }))}
          active={activeModule}
          onSelect={selectModule}
          dark={dark}
          style={{ justifyContent: 'center', marginBottom: SECTION_GAP }}
        />
      ) : (
        <TabRowSkeleton widths={[110, 96, 120]} center marginBottom={SECTION_GAP} />
      )}

      <PillTabs dark={dark} tabs={SCHEDULE_TABS} active={activeType} onSelect={setActiveType} marginBottom={SECTION_GAP} size="auto" />

      <SkeletonSwap loading={!modulesLoaded || loading} skeleton={<ScheduleSkeleton type={activeType} />}>
        {visible.length === 0 ? (
          !loadError && (
            <EmptyState
              dark={dark}
              icon={<EmptyBoxIcon color={pt.sub} size={16} />}
              message={activeType === 'study' ? 'No study plans yet' : 'No exams scheduled yet'}
            />
          )
        ) : (
          <div>
            {visible.map((sch, i) => (
              <div
                key={sch.id}
                id={`schedule-${sch.id}`}
                style={{ marginBottom: i === visible.length - 1 ? 0 : TASK_GAP, scrollMarginTop: SCROLL_OFFSET }}
              >
                {sch.type === 'exam' ? (
                  <ExamScheduleCard dark={dark} schedule={sch} accent={SCHEDULE_ACCENT} delay={i * 90} onViewImage={() => openSchedule(sch)} />
                ) : (
                  // The newest plan (last in the list) opens by default.
                  <StudyPlanCard
                    dark={dark}
                    schedule={sch}
                    accent={SCHEDULE_ACCENT}
                    delay={i * 90}
                    defaultOpen={i === visible.length - 1 || sch.id === itemParam}
                    onViewImage={() => openSchedule(sch)}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </SkeletonSwap>
    </PageShell>
  )
}

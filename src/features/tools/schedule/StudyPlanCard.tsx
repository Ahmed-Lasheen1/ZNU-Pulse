import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { getPulseTheme, pulseType } from '@/shared/theme/premiumTheme'
import { adaptColor } from '@/shared/theme/adaptColor'
import { ON_ACCENT } from '@/shared/theme/tokens'
import LiquidGlassCard from '@/shared/ui/glass/liquid-glass-card'
import PulseGlassRow from '@/shared/ui/glass/PulseGlassRow'
import Button from '@/shared/ui/controls/Button'
import Checkbox from '@/shared/ui/controls/Checkbox'
import Collapse from '@/shared/ui/layout/Collapse'
import { useToast } from '@/shared/ui/feedback/ToastProvider'
import { ScheduleIcon, SearchIcon2 } from '@/shared/icons/tool-icons'
import { ModuleIcon } from '@/shared/icons/medicalIcons'
import { useDoneState } from '@/shared/hooks/useDoneState'
import { useModules } from '@/core/contexts'
import { moduleKeyById, modulePagePath } from '@/services/content/modules'
import { wrapText } from '@/shared/utils/textStyles'
import { daysFromToday, formatDayHeading } from '@/features/tools/schedule/scheduleDates'
import { usePlanProgress } from '@/features/tools/schedule/usePlanProgress'
import { usePlanLookups, type PlanLookups } from '@/features/tools/schedule/usePlanLookups'
import { PLAN_TOOL_META, planToolColor, itemLessonId, itemTools } from '@/features/tools/schedule/planItems'
import type { PlanItem, PlanLinkKind, ScheduleRow } from '@/features/tools/schedule/types'
import { glassTrack } from '@/shared/theme/liquidGlass'
import { SUBJECT_ACCENT } from '@/shared/theme/accents'

interface StudyPlanCardProps {
  dark: boolean
  schedule: ScheduleRow
  accent: string
  delay: number
  defaultOpen: boolean
  onViewImage: () => void
}

interface SubjectGroup {
  key: string
  name: string
  color: string | null
  icon: string | null
  items: PlanItem[]
}

const NO_SUBJECT = 'none'

// Storage key of the plan items a student has ticked on this device.
const doneKey = (scheduleId: string) => `schedule_plan_done_${scheduleId}`

// Orders items by date (oldest first); items without a date go last.
function sortByDate(items: PlanItem[]) {
  return [...items].sort((a, b) => (a.date && b.date ? a.date.localeCompare(b.date) : a.date ? -1 : b.date ? 1 : 0))
}

// Groups items by subject in the module's subject order; items without a known subject go last under "General".
function groupBySubject(items: PlanItem[], lookups: PlanLookups): SubjectGroup[] {
  if (!lookups.loaded) return [{ key: NO_SUBJECT, name: '', color: null, icon: null, items: sortByDate(items) }]

  const lessonSubject = new Map(lookups.lessons.map(l => [l.id, l.subject_id]))
  const known = new Set(lookups.subjects.map(s => s.id))
  const buckets = new Map<string, PlanItem[]>()
  items.forEach(item => {
    const raw = item.subject_id || lessonSubject.get(itemLessonId(item) ?? '') || null
    const key = raw && known.has(raw) ? raw : NO_SUBJECT
    buckets.set(key, [...(buckets.get(key) || []), item])
  })

  const groups: SubjectGroup[] = lookups.subjects
    .filter(s => buckets.has(s.id))
    .map(s => ({ key: s.id, name: s.name, color: s.color || SUBJECT_ACCENT, icon: s.icon || null, items: sortByDate(buckets.get(s.id) as PlanItem[]) }))
  if (buckets.has(NO_SUBJECT)) groups.push({ key: NO_SUBJECT, name: 'General', color: null, icon: null, items: sortByDate(buckets.get(NO_SUBJECT) as PlanItem[]) })
  return groups
}

// Collapsible study plan grouped by subject (or a plain image row when it has no items).
// Items tick themselves once the lesson is studied, and can be unticked.
export default function StudyPlanCard({ dark, schedule, accent, delay, defaultOpen, onViewImage }: StudyPlanCardProps) {
  const pt = getPulseTheme(dark)
  // The accent as text/icon color, adjusted to stay readable in the current mode (fills keep the original).
  const accentText = adaptColor(accent, dark)
  const navigate = useNavigate()
  const showToast = useToast() as (message: string, type?: 'success' | 'error' | 'info') => void
  const { modules } = useModules() as { modules: { id: string; slug?: string | null }[] }
  // Text that identifies this plan's module in links to other pages.
  const moduleLinkKey = moduleKeyById(modules, schedule.module_id)
  const items = schedule.items || []
  const hasItems = items.length > 0
  const [open, setOpen] = useState(defaultOpen)
  const [pickerItemId, setPickerItemId] = useState<string | null>(null)
  const autoDone = usePlanProgress(schedule, hasItems)
  const { isDone: isItemDone, toggle: toggleItem } = useDoneState(doneKey(schedule.id), autoDone)
  const lookups = usePlanLookups(schedule.module_id, hasItems)
  const panelId = `plan-items-${schedule.id}`

  const doneCount = items.filter(item => isItemDone(item.id)).length
  const percent = hasItems ? Math.round((doneCount / items.length) * 100) : 0
  const groups = groupBySubject(items, lookups)
  const showHeaders = groups.some(g => g.key !== NO_SUBJECT)

  // Expands the plan, or opens the image when there are no plan items.
  function handleHeader() {
    if (hasItems) setOpen(o => !o)
    else onViewImage()
  }

  // Opens one summary in the Summaries page.
  function openSummaryPage(summaryId: string) {
    navigate(modulePagePath('summaries', moduleLinkKey, { params: { summary: summaryId } }))
  }

  // Opens a tool of an item: practice and flashcards go to their lesson, summaries open directly or via a small picker.
  function openTool(item: PlanItem, kind: PlanLinkKind) {
    const lessonId = itemLessonId(item)
    if (!lessonId) return
    if (kind === 'practice') { navigate(modulePagePath('mcq', moduleLinkKey, { params: { lesson: lessonId } })); return }
    if (kind === 'flashcards') { navigate(modulePagePath('flashcards', moduleLinkKey, { params: { lesson: lessonId } })); return }
    // Summaries are unknown until the lookups finish, so an early tap is ignored instead of opening an empty picker.
    if (!lookups.loaded) return
    const list = lookups.summariesByLesson[lessonId] || []
    if (list.length === 0) { showToast('No summary added for this lesson yet', 'info'); return }
    if (list.length === 1) { openSummaryPage(list[0].id); return }
    setPickerItemId(prev => (prev === item.id ? null : item.id))
  }

  // Renders one plan item as a glass row: checkbox, name and date on the left, tool buttons on the right, note below.
  function renderItem(item: PlanItem) {
    const isDone = isItemDone(item.id)
    const tools = itemTools(item)
    const lessonId = itemLessonId(item)
    const diff = item.date ? daysFromToday(item.date) : null
    const dateColor = diff === 0 ? accentText : diff !== null && diff < 0 && !isDone ? pt.amber : pt.textMuted
    const summaries = lessonId ? lookups.summariesByLesson[lessonId] || [] : []

    return (
      <div key={item.id}>
        <PulseGlassRow dark={dark} radius={12}>
          <div className="plan-item-row" style={item.note ? { paddingBottom: 4 } : undefined}>
            <div className="plan-item-main">
              <Checkbox
                dark={dark}
                checked={isDone}
                onChange={() => toggleItem(item.id)}
                label={`Mark ${item.text} as done`}
                color={accent}
                size={18}
                markSize={11}
                className="glass-focus-ring"
                style={{ marginTop: 1 }}
              />
              <span style={{ flex: 1, minWidth: 0 }} onClick={() => toggleItem(item.id)}>
                <span dir="auto" style={{
                  ...pulseType.body, display: 'block', color: isDone ? pt.textMuted : pt.textPrimary,
                  textDecoration: isDone ? 'line-through' : 'none', ...wrapText,
                }}>{item.text}</span>
                {item.date && (
                  <span style={{ ...pulseType.small, display: 'block', color: dateColor, fontWeight: 700, marginTop: 1 }}>
                    {formatDayHeading(item.date)}
                  </span>
                )}
              </span>
            </div>

            {tools.length > 0 && lessonId && (
              <div className="plan-item-actions">
                {tools.map(kind => {
                  const meta = PLAN_TOOL_META[kind]
                  const color = adaptColor(planToolColor(kind, pt), dark)
                  return (
                    <Button
                      key={kind} dark={dark} variant="tinted" size="xs" color={color}
                      onClick={() => openTool(item, kind)}
                      aria-label={`${meta.label}: ${item.text}`}
                      style={{ gap: 5 }}
                    >
                      <meta.Icon color={color} size={12} /> {meta.label}
                    </Button>
                  )
                })}
              </div>
            )}
          </div>

          {item.note && (
            <div dir="auto" className="plan-item-note" style={{ ...pulseType.small, color: pt.textMuted, ...wrapText }}>
              {item.note}
            </div>
          )}
        </PulseGlassRow>

        {pickerItemId === item.id && summaries.length > 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '6px 4px 0 34px' }}>
            {summaries.map(s => (
              <button key={s.id} onClick={() => openSummaryPage(s.id)} style={{
                background: 'transparent', border: 'none', textAlign: 'start', cursor: 'pointer',
                color: pt.sub, fontSize: 12, fontWeight: 600, padding: '4px 0', fontFamily: 'inherit',
              }}>• {s.title}</button>
            ))}
          </div>
        )}
      </div>
    )
  }

  const subtitle = [hasItems ? `${doneCount}/${items.length} done` : null, schedule.week].filter(Boolean).join(' · ')

  return (
    <LiquidGlassCard dark={dark} delay={delay} style={{ padding: 0 }}>
      <style>{`
        .plan-item-row { display: flex; align-items: center; gap: 10px; padding: 10px 14px; flex-wrap: wrap; }
        .plan-item-main {
          flex: 1; min-width: 200px; display: flex; align-items: flex-start; gap: 10px;
          cursor: pointer; text-align: start; font-family: inherit; color: inherit;
        }
        .plan-item-actions { display: flex; flex-wrap: wrap; gap: 6px; flex-shrink: 0; }
        .plan-item-note { padding: 0 14px 10px; padding-inline-start: 42px; }
        @media (max-width: 480px) {
          .plan-item-main { min-width: 100%; }
          .plan-item-actions { min-width: 100%; padding-inline-start: 28px; }
        }
      `}</style>

      <button
        type="button"
        onClick={handleHeader}
        aria-expanded={hasItems ? open : undefined}
        aria-controls={hasItems ? panelId : undefined}
        style={{
          display: 'flex', alignItems: 'center', gap: 14, width: '100%',
          background: 'transparent', border: 'none', padding: '14px 18px',
          cursor: 'pointer', textAlign: 'start', fontFamily: 'inherit', color: 'inherit',
        }}
      >
        <div style={{
          width: 42, height: 42, borderRadius: '50%', flexShrink: 0,
          background: `${accent}22`, border: `1px solid ${accent}55`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <ScheduleIcon color={accentText} size={19} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div dir="auto" style={{ ...pulseType.cardTitle, color: pt.textPrimary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {schedule.title}
          </div>
          {subtitle && <div style={{ ...pulseType.small, color: pt.textMuted, marginTop: 2 }}>{subtitle}</div>}
        </div>
        {hasItems ? (
          <span style={{ display: 'inline-flex', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease', flexShrink: 0 }}>
            <ChevronDown size={16} color={pt.textMuted} />
          </span>
        ) : (
          <span style={{
            background: accent, color: ON_ACCENT, borderRadius: 12, padding: '7px 13px',
            fontWeight: 700, fontSize: 12, flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 6,
          }}>
            <SearchIcon2 color={ON_ACCENT} size={13} /> View
          </span>
        )}
      </button>

      {hasItems && (
        <div
          role="progressbar" aria-label="Plan progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
          style={{ height: 4, borderRadius: 999, margin: open ? '0 18px 12px' : '0 18px 16px', background: glassTrack(dark), overflow: 'hidden', transition: 'margin 0.25s ease' }}
        >
          <div style={{ height: '100%', width: `${percent}%`, background: accent, borderRadius: 999, transition: 'width 0.3s ease' }} />
        </div>
      )}

      {hasItems && (
        <Collapse open={open} id={panelId} label={`${schedule.title} items`} panelStyle={{ padding: '0 12px 16px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {groups.map(group => {
              // Subject color as text/icon color, adjusted for the current mode.
              const groupColor = group.color ? adaptColor(group.color, dark) : pt.textMuted
              return (
                <div key={group.key}>
                  {showHeaders && (
                    <div style={{
                      ...pulseType.sectionLabel, fontSize: 11, margin: '0 4px 8px',
                      color: groupColor, display: 'flex', alignItems: 'center', gap: 6,
                    }}>
                      {group.icon && <ModuleIcon value={group.icon} size={14} color={groupColor} />}
                      <span style={{ minWidth: 0, ...wrapText }}>{group.name}</span>
                      <span style={{ color: pt.textMuted, fontWeight: 600, letterSpacing: 0, textTransform: 'none' }}>
                        · {group.items.filter(item => isItemDone(item.id)).length}/{group.items.length}
                      </span>
                    </div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {group.items.map(renderItem)}
                  </div>
                </div>
              )
            })}
          </div>

          {schedule.url && (
            <Button
              dark={dark} variant="outline" size="sm" color={accentText} onClick={onViewImage}
              style={{ marginTop: 16, padding: '7px 14px', border: `1px solid ${accentText}66` }}
            >
              <SearchIcon2 color={accentText} size={12} /> View schedule image
            </Button>
          )}
        </Collapse>
      )}
    </LiquidGlassCard>
  )
}

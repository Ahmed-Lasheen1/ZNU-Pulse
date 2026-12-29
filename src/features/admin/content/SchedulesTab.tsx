import { useState, useMemo, useEffect } from 'react'
import { getPulseTheme } from '@/shared/theme/premiumTheme'
import StatusMessage from '@/shared/ui/feedback/StatusMessage'
import PillTabs from '@/shared/ui/controls/PillTabs'
import AdminContextBar from '@/features/admin/common/AdminContextBar'
import AdminSplitLayout from '@/features/admin/common/AdminSplitLayout'
import AdminFormCard from '@/features/admin/common/AdminFormCard'
import AdminRow from '@/features/admin/common/AdminRow'
import AdminGroupedList from '@/features/admin/common/AdminGroupedList'
import AdminDeleteDialog from '@/features/admin/common/AdminDeleteDialog'
import { miniBtn, inStyle as adminInStyle, fieldLabel } from '@/features/admin/common/adminStyles'
import { useAdminMessage } from '@/features/admin/common/useAdminMessage'
import { useAdminEntityCrud } from '@/features/admin/common/useAdminEntityCrud'
import { useConfirmDelete } from '@/features/admin/common/useConfirmDelete'
import { useAdminList } from '@/features/admin/common/useAdminList'
import { PICK_MODULE_MESSAGE, REQUIRED_FIELDS_MESSAGE } from '@/features/admin/common/useAdminContext'
import { plural } from '@/shared/utils/format'
import { fetchModuleStages } from '@/services/content/moduleStages'
import { PlusIcon, TrashIcon, ConstructionIcon, CalendarDotIcon, XCircleIcon } from '@/shared/icons/tool-icons'
import { ExamIcon } from '@/shared/icons/medicalIcons'
import { PLAN_TOOL_ORDER, PLAN_TOOL_META, planToolColor, itemTools, itemLessonId } from '@/features/tools/schedule/planItems'
import type { AdminModule, AdminSubject, AdminLesson, AdminContext } from '@/features/admin/common/adminTypes'
import type { ExamTimes, PlanItem, PlanLinkKind, ScheduleRow } from '@/features/tools/schedule/types'
import { RADIUS } from '@/shared/theme/tokens'

// An exam date field with its optional start time (HH:mm, Cairo time; '' = no time).
interface DateEntry {
  id: string
  value: string
  time: string
}

// A plan item being edited. `subjectId` and `lessonId` are the item's own choice ('' = none).
interface PlanDraft {
  id: string
  date: string
  text: string
  subjectId: string
  lessonId: string
  tools: PlanLinkKind[]
  note: string
}

interface SchedulesTabProps {
  dark: boolean
  modules: AdminModule[]
  subjects: AdminSubject[]
  lessons: AdminLesson[]
  context: AdminContext
}

type ScheduleType = ScheduleRow['type']

const TYPE_OPTIONS = [
  { id: 'study', label: 'Study Plan', Icon: CalendarDotIcon },
  { id: 'exam', label: 'Exam Schedule', Icon: ExamIcon },
] as const

// Creates an empty (or pre-filled) exam date field.
const createDateEntry = (value = '', time = ''): DateEntry => ({ id: crypto.randomUUID(), value, time })

// Creates a plan item: new ones start on the given subject, saved ones keep their stored subject and lesson.
function createPlanDraft(item?: PlanItem, subjectId = ''): PlanDraft {
  if (!item) return { id: crypto.randomUUID(), date: '', text: '', subjectId, lessonId: '', tools: [], note: '' }
  return {
    id: item.id,
    date: item.date || '',
    text: item.text || '',
    subjectId: item.subject_id || '',
    lessonId: itemLessonId(item) || '',
    tools: itemTools(item),
    note: item.note || '',
  }
}

// Builds the saved date-to-time map from the filled exam date fields; null when no date has a time.
function examTimesOf(entries: { date: string; time: string }[]): ExamTimes | null {
  const times: ExamTimes = {}
  entries.forEach(entry => { if (entry.time) times[entry.date] = entry.time })
  return Object.keys(times).length > 0 ? times : null
}

// Admin tab for adding, editing and deleting study plans and exam schedules; an image link is optional.
// The module comes from this tab's context bar (module only); subjects and lessons are chosen per plan item.
export default function SchedulesTab({ dark, modules, subjects, lessons, context }: SchedulesTabProps) {
  const pt = getPulseTheme(dark)
  const inStyle = adminInStyle(pt, dark)
  const { message, showMessage } = useAdminMessage()
  const { rows: schedules, loading, error, refresh } = useAdminList<ScheduleRow>({ table: 'schedules', moduleId: context.moduleId })

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingType, setEditingType] = useState<ScheduleType | null>(null)
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [type, setType] = useState<ScheduleType>('study')
  const [dates, setDates] = useState<DateEntry[]>(() => [createDateEntry()])
  const [plan, setPlan] = useState<PlanDraft[]>(() => [createPlanDraft()])
  // Exam stage chosen in the form ('' = none).
  const [stage, setStage] = useState('')
  // Stages of the selected module, tagged with their module so a stale list is never used.
  const [stageList, setStageList] = useState<{ moduleId: string; stages: { value: string; title: string }[] } | null>(null)

  // Loads the exam stages of the selected module.
  useEffect(() => {
    let ignore = false
    const moduleId = context.moduleId
    fetchModuleStages(moduleId).then((stages: { value: string; title: string }[]) => {
      if (!ignore) setStageList({ moduleId, stages })
    })
    return () => { ignore = true }
  }, [context.moduleId])

  const stageOptions = stageList?.moduleId === context.moduleId ? stageList.stages : null
  // A stage from another module is never saved; the saved one is kept while the list is still loading.
  const examStage = !stageOptions || stageOptions.some(s => s.value === stage) ? stage : ''

  // Subjects and lessons of the selected module (the lists come from the Admin shell).
  const moduleSubjects = useMemo(() => subjects.filter(s => s.module_id === context.moduleId), [subjects, context.moduleId])
  const moduleLessons = useMemo(() => lessons.filter(l => l.module_id === context.moduleId), [lessons, context.moduleId])

  // Works out an item's real subject and lesson; choices from another module are ignored, so they are never saved.
  function resolveDraft(p: PlanDraft) {
    const lessonId = moduleLessons.some(l => l.id === p.lessonId) ? p.lessonId : ''
    const lessonSubject = moduleLessons.find(l => l.id === lessonId)?.subject_id || ''
    const subjectId = moduleSubjects.some(s => s.id === p.subjectId) ? p.subjectId : lessonSubject
    return { subjectId, lessonId }
  }

  // Exam dates with their times from the form, skipping empty date fields.
  const cleanDates = () => dates.map(d => ({ date: d.value.trim(), time: d.time })).filter(d => d.date)

  // Plan items with text from the form; the text falls back to the lesson title, and tools are kept only with a lesson.
  const cleanPlan = (): PlanItem[] =>
    plan
      .map(p => {
        const { subjectId, lessonId } = resolveDraft(p)
        const lesson = moduleLessons.find(l => l.id === lessonId)
        const item: PlanItem = { id: p.id, date: p.date || null, text: p.text.trim() || lesson?.title || '' }
        if (subjectId) item.subject_id = subjectId
        if (lessonId) item.lesson_id = lessonId
        if (lessonId && p.tools.length > 0) item.tools = PLAN_TOOL_ORDER.filter(kind => p.tools.includes(kind))
        if (p.note.trim()) item.note = p.note.trim()
        return item
      })
      .filter(p => p.text)

  // True when a plan item has links but no lesson to open them for.
  const hasLinksWithoutLesson = () => plan.some(p => p.tools.length > 0 && !resolveDraft(p).lessonId)

  // Loads a schedule into the form and moves the context bar to its module.
  function editSchedule(schedule: ScheduleRow) {
    setEditingId(schedule.id)
    setEditingType(schedule.type)
    setTitle(schedule.title)
    setUrl(schedule.url || '')
    setStage(schedule.stage || '')
    setType(schedule.type)
    setDates((schedule.dates && schedule.dates.length > 0 ? schedule.dates : ['']).map(value => createDateEntry(value, schedule.exam_times?.[value] ?? '')))
    setPlan(schedule.items && schedule.items.length > 0 ? schedule.items.map(item => createPlanDraft(item)) : [createPlanDraft()])
    context.setContext({ moduleId: schedule.module_id, subjectId: '', lessonId: '' })
  }

  // Clears the form after a save or cancel; a finished edit also returns the type to Study Plan.
  function resetForm() {
    if (editingId) setType('study')
    setEditingId(null)
    setEditingType(null)
    setTitle('')
    setUrl('')
    setStage('')
    setDates([createDateEntry()])
    setPlan([createPlanDraft()])
  }

  // Updates the date or the time of one exam date field.
  function updateDate(id: string, changes: Partial<DateEntry>) {
    setDates(prev => prev.map(d => d.id === id ? { ...d, ...changes } : d))
  }

  // Adds another exam date field.
  function addDate() {
    setDates(prev => [...prev, createDateEntry()])
  }

  // Removes an exam date field (the last one is just cleared).
  function removeDate(id: string) {
    setDates(prev => prev.length === 1 ? [createDateEntry()] : prev.filter(d => d.id !== id))
  }

  // Updates one field of a plan item.
  function updatePlan(id: string, changes: Partial<PlanDraft>) {
    setPlan(prev => prev.map(p => p.id === id ? { ...p, ...changes } : p))
  }

  // Sets an item's own subject and drops its lesson when that lesson belongs to another subject.
  function changeSubject(p: PlanDraft, subjectId: string) {
    const { lessonId } = resolveDraft(p)
    const keepLesson = moduleLessons.some(l => l.id === lessonId && l.subject_id === subjectId)
    updatePlan(p.id, { subjectId, lessonId: keepLesson ? lessonId : '', tools: keepLesson ? p.tools : [] })
  }

  // Sets an item's own lesson, taking the lesson's subject.
  function changeLesson(p: PlanDraft, lessonId: string) {
    const lesson = moduleLessons.find(l => l.id === lessonId)
    updatePlan(p.id, { lessonId, subjectId: lesson ? lesson.subject_id : resolveDraft(p).subjectId, tools: lessonId ? p.tools : [] })
  }

  // Turns one lesson link of a plan item on or off.
  function toggleTool(p: PlanDraft, kind: PlanLinkKind) {
    updatePlan(p.id, { tools: p.tools.includes(kind) ? p.tools.filter(k => k !== kind) : [...p.tools, kind] })
  }

  // Adds another plan item, starting on the previous item's subject.
  function addPlanItem() {
    setPlan(prev => {
      const previousSubject = prev.length > 0 ? resolveDraft(prev[prev.length - 1]).subjectId : ''
      return [...prev, createPlanDraft(undefined, previousSubject)]
    })
  }

  // Removes a plan item (the last one is just cleared).
  function removePlanItem(id: string) {
    setPlan(prev => prev.length === 1 ? [createPlanDraft()] : prev.filter(p => p.id !== id))
  }

  const crud = useAdminEntityCrud({
    table: 'schedules',
    label: 'Schedule',
    editingId,
    buildPayload: () => {
      const cleanedDates = cleanDates()
      const cleanedPlan = cleanPlan()
      return {
        title: title.trim(),
        url: url.trim() || null,
        type,
        module_id: context.moduleId,
        stage: type === 'exam' ? examStage || null : null,
        dates: type === 'exam' && cleanedDates.length > 0 ? cleanedDates.map(d => d.date) : null,
        exam_times: type === 'exam' ? examTimesOf(cleanedDates) : null,
        items: type === 'study' && cleanedPlan.length > 0 ? cleanedPlan : null,
      }
    },
    resetForm,
    refresh,
    showMessage,
  })
  const del = useConfirmDelete(crud.remove)

  // Validates the form (a title plus an image link, plan items or exam dates) and saves.
  function saveSchedule() {
    if (crud.saving) return
    if (!context.moduleId) return showMessage(PICK_MODULE_MESSAGE)
    if (!title.trim()) return showMessage(REQUIRED_FIELDS_MESSAGE)
    const hasContent = !!url.trim() || (type === 'exam' ? cleanDates().length > 0 : cleanPlan().length > 0)
    if (!hasContent) {
      return showMessage(type === 'exam' ? '❌ Add an exam date or an image link' : '❌ Add at least one plan item or an image link')
    }
    if (type === 'study' && hasLinksWithoutLesson()) return showMessage('❌ Choose a lesson for plan items that have links')
    crud.save()
  }

  const typeChangeWarning = editingId && editingType && type !== editingType
    ? `Saving as ${type === 'exam' ? 'an exam schedule' : 'a study plan'} removes this schedule's ${editingType === 'exam' ? 'exam dates' : 'plan items'}.`
    : null

  const form = (
    <AdminFormCard
      dark={dark}
      noun="Schedule"
      editing={!!editingId}
      addLabel="Add Schedule"
      saving={crud.saving}
      onSave={saveSchedule}
      onCancel={editingId ? resetForm : undefined}
    >
      <label style={fieldLabel(pt)}>Type</label>
      <PillTabs dark={dark} tabs={TYPE_OPTIONS} active={type} onSelect={setType} marginBottom={typeChangeWarning ? 8 : 16} size="compact" fill />
      {typeChangeWarning && <p style={{ color: pt.amber, fontSize: 12, fontWeight: 600, marginBottom: 14 }}>{typeChangeWarning}</p>}

      <input placeholder={type === 'study' ? 'Title (e.g. Week 1 plan)' : 'Title (e.g. Midterm)'} value={title} onChange={e => setTitle(e.target.value)} style={inStyle} />

      {type === 'study' && (
        <>
          <label style={fieldLabel(pt)}>Plan items — pick a subject and lesson for each item (date, links and note are optional)</label>
          {plan.map(p => {
            const { subjectId, lessonId } = resolveDraft(p)
            const lessonOptions = subjectId ? moduleLessons.filter(l => l.subject_id === subjectId) : moduleLessons
            const chosenLesson = moduleLessons.find(l => l.id === lessonId)
            return (
              <div key={p.id} style={{ border: `1px solid ${pt.border}`, borderRadius: RADIUS.md, padding: 12, marginBottom: 10 }}>
                <div style={{ display: 'flex', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                  {/* Date field with a clear button that shows once a date is set. */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '0 0 auto' }}>
                    <input
                      type="date"
                      value={p.date}
                      onChange={e => updatePlan(p.id, { date: e.target.value })}
                      aria-label="Plan item date"
                      style={{ ...inStyle, marginBottom: 0, width: 150, flex: '0 0 150px', minWidth: 0 }}
                    />
                    {p.date && (
                      <button
                        type="button"
                        onClick={() => updatePlan(p.id, { date: '' })}
                        aria-label="Clear this plan item's date"
                        title="Clear date"
                        style={miniBtn(pt.sub)}
                      >
                        <XCircleIcon color={pt.sub} size={12} />
                      </button>
                    )}
                  </div>
                  <input
                    dir="auto"
                    placeholder={chosenLesson?.title || 'e.g. Review lecture 3'}
                    value={p.text}
                    onChange={e => updatePlan(p.id, { text: e.target.value })}
                    style={{ ...inStyle, marginBottom: 0, flex: '1 1 180px', minWidth: 0 }}
                  />
                  <button onClick={() => removePlanItem(p.id)} aria-label="Remove this plan item" style={miniBtn(pt.danger)}>
                    <TrashIcon color={pt.danger} size={12} />
                  </button>
                </div>

                <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                  <select
                    value={subjectId}
                    onChange={e => changeSubject(p, e.target.value)}
                    aria-label="Subject of this plan item"
                    style={{ ...inStyle, marginBottom: 0, flex: '1 1 150px', minWidth: 0 }}
                  >
                    <option value="">No subject</option>
                    {moduleSubjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                  <select
                    value={lessonId}
                    onChange={e => changeLesson(p, e.target.value)}
                    aria-label="Lesson of this plan item"
                    style={{ ...inStyle, marginBottom: 0, flex: '1 1 180px', minWidth: 0 }}
                  >
                    <option value="">No lesson</option>
                    {lessonOptions.map(l => <option key={l.id} value={l.id}>{l.title}</option>)}
                  </select>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                  {PLAN_TOOL_ORDER.map(kind => {
                    const meta = PLAN_TOOL_META[kind]
                    const color = planToolColor(kind, pt)
                    const on = p.tools.includes(kind)
                    return (
                      <button
                        key={kind} type="button" aria-pressed={on}
                        disabled={!lessonId}
                        onClick={() => toggleTool(p, kind)}
                        style={{
                          ...miniBtn(color),
                          border: `1px solid ${on ? color : `${color}66`}`,
                          background: on ? `${color}22` : 'transparent',
                          opacity: lessonId ? 1 : 0.5,
                          cursor: lessonId ? 'pointer' : 'not-allowed',
                        }}
                      >
                        <meta.Icon color={color} size={12} /> {meta.label}
                      </button>
                    )
                  })}
                </div>

                <input
                  dir="auto"
                  placeholder="Note for students (optional)"
                  value={p.note}
                  onChange={e => updatePlan(p.id, { note: e.target.value })}
                  style={{ ...inStyle, marginBottom: 0 }}
                />
              </div>
            )
          })}
          <button onClick={addPlanItem} style={{ ...miniBtn(pt.sub), width: '100%', justifyContent: 'center', borderStyle: 'dashed', marginBottom: 12 }}>
            <PlusIcon color={pt.sub} size={11} /> Add Plan Item
          </button>
        </>
      )}

      {type === 'exam' && (
        <>
          {/* Stage the exam covers; its flashcard reminders stop once the exam is over. */}
          <label style={fieldLabel(pt)}>Exam stage — due flashcard reminders for this stage stop after the exam</label>
          <select value={examStage} onChange={e => setStage(e.target.value)} aria-label="Exam stage" style={inStyle}>
            <option value="">No stage</option>
            {stageOptions?.map(s => <option key={s.value} value={s.value}>{s.title}</option>)}
          </select>
          <label style={fieldLabel(pt)}>Exam date(s) and start time — time is optional and uses Egypt (Cairo) time. Also used for reminder notifications and the Home countdown</label>
          {dates.map(d => (
            <div key={d.id} style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
              <input
                type="date"
                value={d.value}
                onChange={e => updateDate(d.id, { value: e.target.value })}
                aria-label="Exam date"
                style={{ ...inStyle, marginBottom: 0, flex: '1 1 150px', minWidth: 0 }}
              />
              {/* Start time field with a clear button that shows once a time is set. */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '0 0 auto' }}>
                <input
                  type="time"
                  value={d.time}
                  onChange={e => updateDate(d.id, { time: e.target.value })}
                  aria-label="Exam start time (Cairo time)"
                  style={{ ...inStyle, marginBottom: 0, width: 130, flex: '0 0 130px', minWidth: 0 }}
                />
                {d.time && (
                  <button
                    type="button"
                    onClick={() => updateDate(d.id, { time: '' })}
                    aria-label="Clear this exam's start time"
                    title="Clear time"
                    style={miniBtn(pt.sub)}
                  >
                    <XCircleIcon color={pt.sub} size={12} />
                  </button>
                )}
              </div>
              <button onClick={() => removeDate(d.id)} aria-label="Remove this date" style={miniBtn(pt.danger)}>
                <TrashIcon color={pt.danger} size={12} />
              </button>
            </div>
          ))}
          <button onClick={addDate} style={{ ...miniBtn(pt.sub), width: '100%', justifyContent: 'center', borderStyle: 'dashed', marginBottom: 12 }}>
            <PlusIcon color={pt.sub} size={11} /> Add Another Exam Date
          </button>
        </>
      )}

      <input placeholder="Image URL (Google Drive) — optional" value={url} onChange={e => setUrl(e.target.value)} style={inStyle} />
    </AdminFormCard>
  )

  const list = (
    <AdminGroupedList
      dark={dark}
      modules={modules}
      items={schedules}
      moduleOf={s => s.module_id}
      loading={loading}
      error={error}
      noun="schedules"
      emptyMessage={<><ConstructionIcon color={pt.sub} size={14} /> No schedules yet — add one on the left</>}
      renderItem={s => (
        <AdminRow
          key={s.id}
          dark={dark}
          noun="schedule"
          label={s.title}
          active={editingId === s.id}
          onEdit={() => editSchedule(s)}
          onDelete={() => del.requestDelete(s.id)}
        >
          {s.type === 'exam' ? <ExamIcon color={pt.text} size={14} /> : <CalendarDotIcon color={pt.text} size={14} />}
          <span style={{ color: pt.text, fontWeight: 600 }}>{s.title}</span>
          <span style={{ color: pt.textMuted, fontSize: 12 }}>
            · {s.type}
            {s.type === 'exam' ? ` · ${s.stage || 'no stage'}` : ''}
            {s.items && s.items.length > 0 ? ` · ${plural(s.items.length, 'item')}` : ''}
            {s.dates && s.dates.length > 0 ? ` · ${s.dates.slice().sort().map(d => s.exam_times?.[d] ? `${d} ${s.exam_times[d]}` : d).join(', ')}` : ''}
            {!s.url ? ' · no image' : ''}
          </span>
        </AdminRow>
      )}
    />
  )

  return (
    <div>
      <AdminContextBar dark={dark} modules={modules} subjects={subjects} lessons={lessons} context={context} depth={1} />
      <StatusMessage message={message} />
      <AdminSplitLayout form={form} list={list} />
      <AdminDeleteDialog dark={dark} noun="schedule" del={del} />
    </div>
  )
}

import { useState, useEffect } from 'react'
import { supabase } from '@/core/supabase'
import { getPulseTheme } from '@/shared/theme/premiumTheme'
import IconPicker from '@/features/admin/common/IconPicker'
import AdminFormCard from '@/features/admin/common/AdminFormCard'
import StageChips from '@/features/admin/common/StageChips'
import ConfirmDialog from '@/shared/ui/feedback/ConfirmDialog'
import { inStyle as adminInStyle, fieldLabel } from '@/features/admin/common/adminStyles'
import { useAdminEntityCrud } from '@/features/admin/common/useAdminEntityCrud'
import { useStageOptions } from '@/features/admin/common/useStageOptions'
import { REQUIRED_FIELDS_MESSAGE } from '@/features/admin/common/useAdminContext'
import { fetchLessonStageMap, invalidateLessonStagesCache } from '@/services/content/lessonStages'
import type { AdminModule, AdminSubject, AdminLesson } from '@/features/admin/common/adminTypes'

interface LessonFormProps {
  dark: boolean
  lesson: AdminLesson | null
  module: AdminModule
  subject: AdminSubject
  showMessage: (message: string) => void
  onSaved: () => void
  onDone: () => void
  // Called with the lesson's id after it was created or updated successfully.
  onLessonSaved?: (lessonId: string) => void
}

// Form for adding or editing a lesson, including the exam stages it belongs to and its optional name in each stage.
export default function LessonForm({ dark, lesson, module, subject, showMessage, onSaved, onDone, onLessonSaved }: LessonFormProps) {
  const pt = getPulseTheme(dark)
  const inStyle = adminInStyle(pt, dark)
  const stageOptions = useStageOptions(module.id)
  const editing = !!lesson
  const lessonId = lesson?.id

  const [title, setTitle] = useState(lesson?.title ?? '')
  const [icon, setIcon] = useState(lesson?.icon || '')
  const [stages, setStages] = useState<string[]>([])
  const [stageTitles, setStageTitles] = useState<Record<string, string>>({})
  // Stages the lesson had when the form opened, used to detect removals.
  const [savedStages, setSavedStages] = useState<string[]>([])
  const [confirmRemovalOpen, setConfirmRemovalOpen] = useState(false)

  // Loads the lesson's saved stages and stage names when editing.
  useEffect(() => {
    if (!lessonId) return
    let ignore = false
    fetchLessonStageMap().then(({ map, titles }) => {
      if (ignore) return
      const current: string[] = map[lessonId] || []
      const names: Record<string, string> = {}
      current.forEach(stage => {
        const name = titles[`${lessonId}:${stage}`]
        if (name) names[stage] = name
      })
      setStages(current)
      setSavedStages(current)
      setStageTitles(names)
    })
    return () => { ignore = true }
  }, [lessonId])

  // Clears the form and tells the parent the edit is finished.
  function resetForm() {
    setTitle('')
    setIcon('')
    setStages([])
    setStageTitles({})
    setSavedStages([])
    onDone()
  }

  // Applies the stage changes: new stages tag the lesson's items, removed stages untag them, and kept stages only update their name.
  async function syncLessonStages(id: string) {
    const { data: existing, error: readError } = await supabase.from('lesson_exam_stages').select('stage, title').eq('lesson_id', id)
    if (readError) return { error: readError }

    const have = new Map<string, string>((existing || []).map((r: any) => [r.stage, r.title || '']))

    for (const stage of stages) {
      const stageTitle = (stageTitles[stage] || '').trim()
      if (!have.has(stage)) {
        const { error } = await supabase.rpc('admin_set_lesson_stage', { p_lesson_id: id, p_stage: stage, p_include: true, p_title: stageTitle || null })
        if (error) return { error }
      } else if (have.get(stage) !== stageTitle) {
        const { error } = await supabase.from('lesson_exam_stages').update({ title: stageTitle || null }).eq('lesson_id', id).eq('stage', stage)
        if (error) return { error }
      }
    }

    for (const stage of have.keys()) {
      if (stages.includes(stage)) continue
      const { error } = await supabase.rpc('admin_set_lesson_stage', { p_lesson_id: id, p_stage: stage, p_include: false, p_title: null })
      if (error) return { error }
    }
    return { error: null }
  }

  const crud = useAdminEntityCrud({
    table: 'lessons',
    label: 'Lesson',
    editingId: lesson?.id ?? null,
    buildPayload: () => ({ title, subject_id: subject.id, module_id: module.id, icon: icon || null }),
    resetForm,
    refresh: () => {
      invalidateLessonStagesCache()
      onSaved()
    },
    showMessage,
    insertFn: async payload => {
      const { data, error } = await supabase.from('lessons').insert([payload]).select('id').single()
      if (error || !data) return { error: error || new Error('Could not create the lesson') }
      const stageResult = await syncLessonStages(data.id)
      if (stageResult.error) {
        await supabase.from('lessons').delete().eq('id', data.id)
        return stageResult
      }
      // Lets the admin context bar select the lesson that was just added.
      onLessonSaved?.(data.id)
      return stageResult
    },
    updateFn: async (id, payload) => {
      const { error } = await supabase.from('lessons').update(payload).eq('id', id)
      if (error) return { error }
      const stageResult = await syncLessonStages(id)
      // Lets the admin context bar select the lesson that was just edited.
      if (!stageResult.error) onLessonSaved?.(id)
      return stageResult
    },
  })

  // Validates the form and saves; removing a stage from a lesson asks for confirmation first.
  function save() {
    if (crud.saving) return
    if (!title) return showMessage(REQUIRED_FIELDS_MESSAGE)
    const removed = savedStages.filter(stage => !stages.includes(stage))
    if (editing && removed.length > 0) {
      setConfirmRemovalOpen(true)
      return
    }
    crud.save()
  }

  // Readable name of an exam stage value.
  const stageLabel = (value: string) => stageOptions.find(o => o.value === value)?.label ?? value

  return (
    <>
      <AdminFormCard
        dark={dark}
        noun="Lesson"
        description={`In ${module.name} › ${subject.name}`}
        editing={editing}
        addLabel="Add Lesson"
        saving={crud.saving}
        onSave={save}
        onCancel={editing ? resetForm : undefined}
      >
        <input placeholder="Lesson title" value={title} onChange={e => setTitle(e.target.value)} style={inStyle} />
        <IconPicker value={icon} onChange={setIcon} inStyle={inStyle} pt={pt} />

        <StageChips dark={dark} label="Exam stages (optional) — adding a stage tags every item of this lesson" options={stageOptions} value={stages} onChange={setStages} />

        {stages.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <label style={fieldLabel(pt)}>Lesson name inside a stage (optional)</label>
            {stages.map(stage => (
              <input
                key={stage}
                dir="auto"
                placeholder={`Name in ${stageLabel(stage)} — leave empty to use the lesson title`}
                value={stageTitles[stage] || ''}
                maxLength={80}
                onChange={e => setStageTitles(prev => ({ ...prev, [stage]: e.target.value }))}
                style={{ ...inStyle, marginBottom: 8 }}
              />
            ))}
          </div>
        )}
      </AdminFormCard>

      <ConfirmDialog
        dark={dark}
        open={confirmRemovalOpen}
        title="Remove this lesson from a stage?"
        message="The stage tag will be removed from every question, flashcard, summary and file of this lesson. The lesson itself stays."
        confirmLabel="Remove and save"
        confirmColor={pt.danger}
        onCancel={() => setConfirmRemovalOpen(false)}
        onConfirm={() => { setConfirmRemovalOpen(false); crud.save() }}
      />
    </>
  )
}

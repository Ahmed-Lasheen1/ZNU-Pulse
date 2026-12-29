import { useState, useEffect, type CSSProperties } from 'react'
import { supabase } from '@/core/supabase'
import { getPulseTheme, pulseFonts } from '@/shared/theme/premiumTheme'
import StatusMessage from '@/shared/ui/feedback/StatusMessage'
import QuestionSourceBadge from '@/shared/ui/display/QuestionSourceBadge'
import Badge from '@/shared/ui/display/Badge'
import SearchInput from '@/shared/ui/controls/SearchInput'
import AdminSplitLayout from '@/features/admin/common/AdminSplitLayout'
import AdminFormCard from '@/features/admin/common/AdminFormCard'
import AdminRow from '@/features/admin/common/AdminRow'
import AdminGroupedList from '@/features/admin/common/AdminGroupedList'
import AdminDeleteDialog from '@/features/admin/common/AdminDeleteDialog'
import StageChips from '@/features/admin/common/StageChips'
import BulkStageBar from '@/features/admin/common/BulkStageBar'
import { inStyle as adminInStyle, fieldLabel, miniBtn, LIST_LIMIT } from '@/features/admin/common/adminStyles'
import type { PulseTheme } from '@/shared/theme/types'
import { useAdminMessage } from '@/features/admin/common/useAdminMessage'
import { useAdminEntityCrud } from '@/features/admin/common/useAdminEntityCrud'
import { useConfirmDelete } from '@/features/admin/common/useConfirmDelete'
import { useAdminList } from '@/features/admin/common/useAdminList'
import { useIdSelection } from '@/features/admin/common/useIdSelection'
import { useStageOptions } from '@/features/admin/common/useStageOptions'
import { isDuplicateText, splitDuplicates, skippedNote } from '@/features/admin/common/duplicates'
import { PICK_MODULE_MESSAGE, REQUIRED_FIELDS_MESSAGE } from '@/features/admin/common/useAdminContext'
import { syncContentVersions } from '@/services/content/contentVersions'
import { useLessonStages } from '@/services/content/useLessonStages'
import { EditIcon, ListIcon, ConstructionIcon, SearchIcon2 } from '@/shared/icons/tool-icons'
import type { AdminModule, AdminContext } from '@/features/admin/common/adminTypes'
import { RADIUS } from '@/shared/theme/tokens'

interface QuestionRow {
  id: string
  question: string
  module_id: string
  subject_id?: string | null
  lesson_id?: string | null
  exam_type: string
  stages?: string[]
  source?: string | null
  created_at: string
}

interface QuestionDraft {
  question: string
  optionA: string
  optionB: string
  optionC: string
  optionD: string
  correct: string
  explanation: string
  examType: string
  source: string
}

interface QuestionPayload {
  question: string
  option_a: string
  option_b: string
  option_c: string
  option_d: string
  correct: string
  explanation: string
  exam_type: string
  stages: string[]
  module_id: string
  subject_id: string | null
  lesson_id: string | null
  source: string | null
}

type ParsedQuestion = Pick<QuestionPayload, 'question' | 'option_a' | 'option_b' | 'option_c' | 'option_d' | 'correct' | 'explanation'>

interface QuestionsTabProps {
  dark: boolean
  modules: AdminModule[]
  context: AdminContext
}

const QUESTION_COLUMNS = 'id, question, module_id, subject_id, lesson_id, exam_type, stages, source, created_at'
const DUPLICATE_CHECK_FAILED_MESSAGE = '❌ Could not check for duplicates — try again'

const EMPTY_DRAFT: QuestionDraft = {
  question: '', optionA: '', optionB: '', optionC: '', optionD: '',
  correct: 'a', explanation: '', examType: 'both', source: '',
}

const OPTION_FIELDS = [
  { key: 'optionA', label: 'A' },
  { key: 'optionB', label: 'B' },
  { key: 'optionC', label: 'C' },
  { key: 'optionD', label: 'D' },
] as const

const EXAM_TYPES = [
  { value: 'both', label: 'Practice + Mock' },
  { value: 'practice', label: 'Practice only' },
  { value: 'mock', label: 'Mock only' },
]

const SOURCES = [
  { value: '', label: 'No tag' },
  { value: 'ai', label: 'AI' },
  { value: 'courses', label: 'Courses' },
  { value: 'university', label: 'University Doctors' },
]

const BULK_PLACEHOLDER = `Q: What is the powerhouse of the cell?
A) Nucleus
B) Mitochondria
C) Ribosome
D) Golgi apparatus
Correct: B
Explanation: Mitochondria produce ATP.

Q: Second question here...
A) ...
B) ...
C) ...
D) ...
Correct: A`

// Splits pasted text into questions and reports blocks that cannot be read.
function parseBulkQuestions(text: string) {
  const blocks = text.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean)
  const questions: ParsedQuestion[] = []
  const errors: string[] = []

  blocks.forEach((block, index) => {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean)
    const qLine = lines.find(l => /^Q[:\-]/i.test(l))
    const aLine = lines.find(l => /^A[)\.\-]/i.test(l))
    const bLine = lines.find(l => /^B[)\.\-]/i.test(l))
    const cLine = lines.find(l => /^C[)\.\-]/i.test(l))
    const dLine = lines.find(l => /^D[)\.\-]/i.test(l))
    const correctLine = lines.find(l => /^Correct[:\-]/i.test(l))
    const explanationLine = lines.find(l => /^Explanation[:\-]/i.test(l))

    if (!qLine || !aLine || !bLine || !cLine || !dLine || !correctLine) {
      errors.push(`Question ${index + 1}: missing Q/A/B/C/D/Correct line`)
      return
    }
    const correct = correctLine.replace(/^Correct[:\-]/i, '').trim().toLowerCase().charAt(0)
    if (!['a', 'b', 'c', 'd'].includes(correct)) {
      errors.push(`Question ${index + 1}: "Correct" must be A, B, C or D`)
      return
    }
    questions.push({
      question: qLine.replace(/^Q[:\-]/i, '').trim(),
      option_a: aLine.replace(/^A[)\.\-]/i, '').trim(),
      option_b: bLine.replace(/^B[)\.\-]/i, '').trim(),
      option_c: cLine.replace(/^C[)\.\-]/i, '').trim(),
      option_d: dLine.replace(/^D[)\.\-]/i, '').trim(),
      correct,
      explanation: explanationLine ? explanationLine.replace(/^Explanation[:\-]/i, '').trim() : '',
    })
  })

  return { questions, errors }
}

// Asks the server which of the given texts already exist in the module (optionally ignoring one question), or null when the lookup fails.
async function findExistingQuestionTexts(moduleId: string, texts: string[], excludeId: string | null) {
  const { data, error } = await supabase.rpc('admin_find_existing_questions', {
    p_module_id: moduleId,
    p_texts: texts,
    p_exclude_id: excludeId,
  })
  if (error || !Array.isArray(data)) return null
  return data as string[]
}

// Style of the round "correct answer" letter button.
function correctBadge(pt: PulseTheme, active: boolean): CSSProperties {
  return {
    flexShrink: 0, width: 30, height: 30, borderRadius: '50%', cursor: 'pointer',
    fontWeight: 800, fontSize: 12, fontFamily: pulseFonts.body,
    border: `1.5px solid ${active ? pt.success : pt.border}`,
    background: active ? `${pt.success}30` : 'transparent',
    color: active ? pt.success : pt.sub,
  }
}

// Admin tab for adding questions one at a time or in bulk, and for editing or deleting them.
export default function QuestionsTab({ dark, modules, context }: QuestionsTabProps) {
  const pt = getPulseTheme(dark)
  const baseStyle = adminInStyle(pt, dark)
  const inStyle: CSSProperties = { ...baseStyle, padding: '10px 14px', fontSize: 13, marginBottom: 8 }
  const selectStyle: CSSProperties = { ...inStyle, marginBottom: 0 }
  const compactLabel: CSSProperties = { ...fieldLabel(pt), fontSize: 11, marginBottom: 3 }
  const { message, showMessage } = useAdminMessage(5000)
  const stageOptions = useStageOptions(context.moduleId)
  const { map: lessonStageMap } = useLessonStages()
  const selection = useIdSelection()

  const [search, setSearch] = useState('')
  const { rows: questions, loading, error, refresh } = useAdminList<QuestionRow>({
    table: 'questions',
    moduleId: context.moduleId,
    select: QUESTION_COLUMNS,
    search: { column: 'question', term: search },
  })

  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<QuestionDraft>(EMPTY_DRAFT)
  const [stages, setStages] = useState<string[]>([])
  const [bulkMode, setBulkMode] = useState(true)
  const [bulkText, setBulkText] = useState('')
  const [bulkSaving, setBulkSaving] = useState(false)
  const [checking, setChecking] = useState(false)

  const bulkActive = bulkMode && !editingId

  // Pre-ticks the stages of the chosen lesson for a new question; an edit keeps its own stages.
  useEffect(() => {
    if (editingId) return
    setStages(lessonStageMap[context.lessonId] || [])
  }, [context.lessonId, lessonStageMap, editingId])

  // Updates one field of the single-question form.
  function setField<K extends keyof QuestionDraft>(key: K, value: QuestionDraft[K]) {
    setDraft(prev => ({ ...prev, [key]: value }))
  }

  // Loads a question (with its answer key) into the form and moves the context bar to it.
  async function editQuestion(row: QuestionRow) {
    const { data, error: loadError } = await supabase.rpc('admin_get_question', { p_question_id: row.id })
    if (loadError || !data || data.length === 0) return showMessage('❌ Could not load this question for editing')
    const full = data[0]
    setEditingId(full.id)
    setDraft({
      question: full.question,
      optionA: full.option_a,
      optionB: full.option_b,
      optionC: full.option_c,
      optionD: full.option_d,
      correct: full.correct || 'a',
      explanation: full.explanation || '',
      examType: full.exam_type,
      source: full.source || '',
    })
    setStages(full.stages || [])
    context.setContext({ moduleId: full.module_id, subjectId: full.subject_id || '', lessonId: full.lesson_id || '' })
  }

  // Clears the form after a save or cancel, keeping the scope settings for the next question.
  function resetForm() {
    setEditingId(null)
    setDraft(prev => ({ ...EMPTY_DRAFT, examType: prev.examType, source: prev.source }))
  }

  // Module, lesson and tag fields shared by single and bulk saves.
  function scopeFields() {
    return {
      exam_type: draft.examType,
      stages,
      module_id: context.moduleId,
      subject_id: context.subjectId || null,
      lesson_id: context.lessonId || null,
      source: draft.source || null,
    }
  }

  const crud = useAdminEntityCrud<QuestionPayload>({
    table: 'questions',
    label: 'Question',
    editingId,
    buildPayload: () => ({
      question: draft.question,
      option_a: draft.optionA,
      option_b: draft.optionB,
      option_c: draft.optionC,
      option_d: draft.optionD,
      correct: draft.correct,
      explanation: draft.explanation,
      ...scopeFields(),
    }),
    resetForm,
    refresh,
    showMessage,
    updateFn: (id, p) => supabase.rpc('admin_update_question', {
      p_id: id,
      p_question: p.question,
      p_option_a: p.option_a,
      p_option_b: p.option_b,
      p_option_c: p.option_c,
      p_option_d: p.option_d,
      p_correct: p.correct,
      p_explanation: p.explanation,
      p_exam_type: p.exam_type,
      p_module_id: p.module_id,
      p_subject_id: p.subject_id,
      p_lesson_id: p.lesson_id,
      p_source: p.source,
      p_stages: p.stages,
    }),
  })
  const del = useConfirmDelete(crud.remove)

  // Validates the single-question form, rejects duplicates in the module, then saves.
  async function saveQuestion() {
    if (crud.saving || checking) return
    if (!context.moduleId) return showMessage(PICK_MODULE_MESSAGE)
    if (!draft.question || !draft.optionA || !draft.optionB || !draft.optionC || !draft.optionD) {
      return showMessage(REQUIRED_FIELDS_MESSAGE)
    }

    setChecking(true)
    const existingTexts = await findExistingQuestionTexts(context.moduleId, [draft.question], editingId)
    setChecking(false)
    if (!existingTexts) return showMessage(DUPLICATE_CHECK_FAILED_MESSAGE)
    if (isDuplicateText(draft.question, existingTexts)) return showMessage('❌ This question already exists in this module')

    crud.save()
  }

  // Parses the pasted text and inserts every non-duplicate question into the selected module.
  async function bulkAddQuestions() {
    if (bulkSaving) return
    if (!context.moduleId) return showMessage(PICK_MODULE_MESSAGE)
    if (!bulkText.trim()) return showMessage('❌ Paste some questions first')

    const { questions: parsed, errors } = parseBulkQuestions(bulkText)
    if (errors.length > 0) return showMessage(`❌ ${errors.length} question(s) have a formatting problem — ${errors[0]}`)
    if (parsed.length === 0) return showMessage('❌ No questions found in the text')

    setBulkSaving(true)
    const existingTexts = await findExistingQuestionTexts(context.moduleId, parsed.map(q => q.question), null)
    if (!existingTexts) {
      setBulkSaving(false)
      return showMessage(DUPLICATE_CHECK_FAILED_MESSAGE)
    }

    const { fresh, duplicates } = splitDuplicates(parsed, q => q.question, existingTexts)
    if (fresh.length === 0) {
      setBulkSaving(false)
      return showMessage(`❌ All ${parsed.length} question(s) already exist in this module`)
    }

    const { error: insertError } = await supabase.from('questions').insert(fresh.map(q => ({ ...q, ...scopeFields() })))
    setBulkSaving(false)

    if (insertError) return showMessage('❌ ' + insertError.message)
    syncContentVersions({ force: true })
    showMessage(`✅ ${fresh.length} questions added!${skippedNote(duplicates.length)}`)
    setBulkText('')
    refresh()
  }

  // Readable name of an exam stage value.
  const stageLabel = (value: string) => stageOptions.find(s => s.value === value)?.label ?? value

  // Left side: bulk or single question form.
  const form = (
    <AdminFormCard
      dark={dark}
      noun="Question"
      title={bulkActive ? 'Bulk Add Questions' : undefined}
      Icon={bulkActive ? ListIcon : undefined}
      editing={!!editingId}
      addLabel={bulkActive ? 'Parse & Add All' : 'Add Question'}
      savingLabel={bulkActive ? 'Adding...' : 'Saving...'}
      saving={bulkActive ? bulkSaving : crud.saving || checking}
      onSave={bulkActive ? bulkAddQuestions : saveQuestion}
      onCancel={editingId ? resetForm : undefined}
      headerAction={!editingId && (
        <button onClick={() => setBulkMode(m => !m)} style={miniBtn(pt.sub)}>
          {bulkMode ? <><EditIcon color={pt.sub} size={12} /> Single Add</> : <><ListIcon color={pt.sub} size={12} /> Bulk Add</>}
        </button>
      )}
    >
      {bulkActive ? (
        <textarea
          placeholder={BULK_PLACEHOLDER}
          value={bulkText}
          onChange={e => setBulkText(e.target.value)}
          style={{ ...inStyle, minHeight: 'clamp(150px, 30vh, 260px)', resize: 'vertical', fontFamily: 'monospace', fontSize: 12, lineHeight: 1.5 }}
        />
      ) : (
        <>
          <textarea
            placeholder="Question"
            value={draft.question}
            onChange={e => setField('question', e.target.value)}
            style={{ ...inStyle, minHeight: 64, resize: 'vertical' }}
          />
          <label style={compactLabel}>Options — tap a letter to mark the correct answer</label>
          <div className="admin-form-row-2" style={{ marginBottom: 0, rowGap: 0 }}>
            {OPTION_FIELDS.map(option => {
              const letter = option.label.toLowerCase()
              const isCorrect = draft.correct === letter
              return (
                <div key={option.key} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <button
                    type="button"
                    onClick={() => setField('correct', letter)}
                    aria-pressed={isCorrect}
                    aria-label={`Mark option ${option.label} as the correct answer`}
                    style={correctBadge(pt, isCorrect)}
                  >{option.label}</button>
                  <input
                    placeholder={`Option ${option.label}`}
                    value={draft[option.key]}
                    onChange={e => setField(option.key, e.target.value)}
                    style={{ ...inStyle, marginBottom: 0, flex: 1, minWidth: 0, width: 'auto' }}
                  />
                </div>
              )
            })}
          </div>
          <textarea
            placeholder="Explanation (optional)"
            value={draft.explanation}
            onChange={e => setField('explanation', e.target.value)}
            style={{ ...inStyle, minHeight: 48, resize: 'vertical' }}
          />
        </>
      )}

      <StageChips dark={dark} label="Exam stages — pre-ticked from the lesson, change freely" options={stageOptions} value={stages} onChange={setStages} />

      <div className="admin-form-row-2">
        <div>
          <label style={compactLabel}>Use in</label>
          <select aria-label="Exam type" value={draft.examType} onChange={e => setField('examType', e.target.value)} style={selectStyle}>
            {EXAM_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div>
          <label style={compactLabel}>Source</label>
          <select aria-label="Question source" value={draft.source} onChange={e => setField('source', e.target.value)} style={selectStyle}>
            {SOURCES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
      </div>
    </AdminFormCard>
  )

  const searchTerm = search.trim()

  // Right side: searchable list of the module's questions.
  const list = (
    <div>
      <SearchInput
        dark={dark}
        value={search}
        onChange={setSearch}
        placeholder="Search questions..."
        wrapperStyle={{ marginBottom: 16 }}
        style={{ borderRadius: RADIUS.md }}
      />

      <BulkStageBar
        dark={dark}
        kind="question"
        ids={selection.ids}
        stageOptions={stageOptions}
        showMessage={showMessage}
        onDone={() => { selection.clear(); refresh() }}
        onClear={selection.clear}
      />

      <AdminGroupedList
        dark={dark}
        modules={modules}
        items={questions}
        moduleOf={q => q.module_id}
        loading={loading}
        error={error}
        noun="questions"
        limitNote={`Showing the most recent ${LIST_LIMIT}${searchTerm ? ' matches' : ' — use search to find older questions'}.`}
        emptyMessage={searchTerm
          ? <><SearchIcon2 color={pt.sub} size={14} /> No questions match your search</>
          : <><ConstructionIcon color={pt.sub} size={14} /> No questions yet — add one on the left</>}
        renderItem={q => (
          <AdminRow
            key={q.id}
            dark={dark}
            noun="question"
            label={q.question}
            active={editingId === q.id}
            selected={selection.has(q.id)}
            onSelect={() => selection.toggle(q.id)}
            onEdit={() => editQuestion(q)}
            onDelete={() => del.requestDelete(q.id)}
          >
            <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <p style={{
                color: pt.text, fontWeight: 600, fontSize: 13, lineHeight: 1.45, margin: 0,
                wordBreak: 'break-word', overflowWrap: 'anywhere',
                display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden'
              }}>{q.question}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                <Badge color={pt.cobalt} variant="outline" size="sm">
                  {EXAM_TYPES.find(t => t.value === q.exam_type)?.label ?? q.exam_type}
                </Badge>
                {(q.stages || []).map(stage => <Badge key={stage} color={pt.indigo} variant="outline" size="sm">{stageLabel(stage)}</Badge>)}
                {q.source && <QuestionSourceBadge source={q.source} dark={dark} />}
              </div>
            </div>
          </AdminRow>
        )}
      />
    </div>
  )

  return (
    <div>
      <StatusMessage message={message} />
      <AdminSplitLayout form={form} list={list} />
      <AdminDeleteDialog dark={dark} noun="question" del={del} />
    </div>
  )
}

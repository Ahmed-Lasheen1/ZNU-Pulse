import { useState, useEffect } from 'react'
import { supabase } from '@/core/supabase'
import { fetchAllRows } from '@/core/fetchAllRows'
import { getPulseTheme } from '@/shared/theme/premiumTheme'
import StatusMessage from '@/shared/ui/feedback/StatusMessage'
import SearchInput from '@/shared/ui/controls/SearchInput'
import Badge from '@/shared/ui/display/Badge'
import AdminSplitLayout from '@/features/admin/common/AdminSplitLayout'
import AdminFormCard from '@/features/admin/common/AdminFormCard'
import AdminRow from '@/features/admin/common/AdminRow'
import AdminGroupedList from '@/features/admin/common/AdminGroupedList'
import AdminDeleteDialog from '@/features/admin/common/AdminDeleteDialog'
import StageChips from '@/features/admin/common/StageChips'
import BulkStageBar from '@/features/admin/common/BulkStageBar'
import { inStyle as adminInStyle, LIST_LIMIT, BULK_TEXT } from '@/features/admin/common/adminStyles'
import { useTimedMessage } from '@/shared/hooks/useTimedMessage'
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
import type { AdminModule, AdminLesson, AdminContext } from '@/features/admin/common/adminTypes'
import { RADIUS } from '@/shared/theme/tokens'
import Button from '@/shared/ui/controls/Button'

interface FlashcardRow {
  id: string
  module_id: string
  lesson_id: string
  front: string
  back: string
  stages?: string[]
  created_at: string
}

interface FlashcardsTabProps {
  dark: boolean
  modules: AdminModule[]
  lessons: AdminLesson[]
  context: AdminContext
}

const FLASHCARD_COLUMNS = 'id, module_id, lesson_id, front, back, stages, created_at'
const PICK_LESSON_MESSAGE = '❌ Pick a subject and lesson above first'
const DUPLICATE_CHECK_FAILED_MESSAGE = '❌ Could not check for duplicates — try again'
const MAX_TEXT_LENGTH = 2000
const MAX_BULK_CARDS = 300

const BULK_PLACEHOLDER = `F: What is the powerhouse of the cell?
B: Mitochondria

F: Which nerve supplies the diaphragm?
B: The phrenic nerve (C3, C4, C5)

Each card is a blank-line separated block: an F: line, then a B: line.
A side may continue on following lines, but with no blank lines inside a card.`

// Splits pasted text into cards (F: front, B: back) and reports blocks that cannot be read.
function parseBulkFlashcards(text: string) {
  const blocks = text.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean)
  const cards: { front: string; back: string }[] = []
  const errors: string[] = []

  blocks.forEach((block, index) => {
    const lines = block.split('\n').map(l => l.trimEnd())
    const backAt = lines.findIndex(l => /^B:/i.test(l.trim()))
    if (!/^F:/i.test(lines[0].trim()) || backAt < 1) {
      errors.push(`Card ${index + 1}: needs an F: line followed by a B: line`)
      return
    }
    const front = [lines[0].trim().replace(/^F:/i, ''), ...lines.slice(1, backAt)].join('\n').trim()
    const back = [lines[backAt].trim().replace(/^B:/i, ''), ...lines.slice(backAt + 1)].join('\n').trim()
    if (!front || !back) {
      errors.push(`Card ${index + 1}: the front and the back cannot be empty`)
      return
    }
    if (front.length > MAX_TEXT_LENGTH || back.length > MAX_TEXT_LENGTH) {
      errors.push(`Card ${index + 1}: each side must be under ${MAX_TEXT_LENGTH} characters`)
      return
    }
    cards.push({ front, back })
  })

  return { cards, errors }
}

// Loads every card front of a lesson (optionally leaving one card out), or null when the lookup fails.
async function loadLessonFronts(lessonId: string, excludeId: string | null) {
  const { data, error } = await fetchAllRows(() => supabase
    .from('flashcards')
    .select('id, front')
    .eq('lesson_id', lessonId)
    .order('id'))
  if (error || !data) return null
  return (data as { id: string; front: string }[]).filter(row => row.id !== excludeId).map(row => row.front)
}

// Admin tab for adding flashcards one at a time or in bulk, and for editing or deleting them.
export default function FlashcardsTab({ dark, modules, lessons, context }: FlashcardsTabProps) {
  const pt = getPulseTheme(dark)
  const baseStyle = adminInStyle(pt, dark)
  const { message, showMessage } = useTimedMessage(5000)
  const stageOptions = useStageOptions(context.moduleId)
  const { map: lessonStageMap } = useLessonStages()
  const selection = useIdSelection()

  const [search, setSearch] = useState('')
  const { rows: flashcards, loading, error, refresh } = useAdminList<FlashcardRow>({
    table: 'flashcards',
    moduleId: context.moduleId,
    select: FLASHCARD_COLUMNS,
    search: { column: 'front', term: search },
  })

  const [editingId, setEditingId] = useState<string | null>(null)
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [stages, setStages] = useState<string[]>([])
  const [bulkMode, setBulkMode] = useState(true)
  const [bulkText, setBulkText] = useState('')
  const [bulkSaving, setBulkSaving] = useState(false)
  const [checking, setChecking] = useState(false)

  const bulkActive = bulkMode && !editingId
  // Title of a lesson, or '' when unknown.
  const lessonTitle = (id: string) => lessons.find(l => l.id === id)?.title ?? ''
  // Display name of a stage value.
  const stageLabel = (value: string) => stageOptions.find(s => s.value === value)?.label ?? value

  // Pre-ticks the stages of the chosen lesson for a new card; an edit keeps its own stages.
  useEffect(() => {
    if (editingId) return
    setStages(lessonStageMap[context.lessonId] || [])
  }, [context.lessonId, lessonStageMap, editingId])

  // Loads a card into the form and moves the context bar to its lesson.
  function editCard(row: FlashcardRow) {
    setEditingId(row.id)
    setFront(row.front)
    setBack(row.back)
    setStages(row.stages || [])
    const lesson = lessons.find(l => l.id === row.lesson_id)
    context.setContext({ moduleId: row.module_id, subjectId: lesson?.subject_id || '', lessonId: row.lesson_id })
  }

  // Clears the form after a save or cancel.
  function resetForm() {
    setEditingId(null)
    setFront('')
    setBack('')
  }

  const crud = useAdminEntityCrud({
    table: 'flashcards',
    label: 'Flashcard',
    editingId,
    buildPayload: () => ({ front: front.trim(), back: back.trim(), module_id: context.moduleId, lesson_id: context.lessonId, stages }),
    resetForm,
    refresh,
    showMessage,
  })
  const del = useConfirmDelete(crud.remove)

  // Validates the single-card form, rejects duplicates in the lesson, then saves.
  async function saveCard() {
    if (crud.saving || checking) return
    if (!context.moduleId) return showMessage(PICK_MODULE_MESSAGE)
    if (!context.lessonId) return showMessage(PICK_LESSON_MESSAGE)
    if (!front.trim() || !back.trim()) return showMessage(REQUIRED_FIELDS_MESSAGE)
    if (front.length > MAX_TEXT_LENGTH || back.length > MAX_TEXT_LENGTH) {
      return showMessage(`❌ Each side must be under ${MAX_TEXT_LENGTH} characters`)
    }

    setChecking(true)
    const existingFronts = await loadLessonFronts(context.lessonId, editingId)
    setChecking(false)
    if (!existingFronts) return showMessage(DUPLICATE_CHECK_FAILED_MESSAGE)
    if (isDuplicateText(front, existingFronts)) return showMessage('❌ This flashcard already exists in this lesson')

    crud.save()
  }

  // Parses the pasted text and inserts every non-duplicate card into the selected lesson.
  async function bulkAddCards() {
    if (bulkSaving) return
    if (!context.moduleId) return showMessage(PICK_MODULE_MESSAGE)
    if (!context.lessonId) return showMessage(PICK_LESSON_MESSAGE)
    if (!bulkText.trim()) return showMessage('❌ Paste some flashcards first')

    const { cards, errors } = parseBulkFlashcards(bulkText)
    if (errors.length > 0) return showMessage(`❌ ${errors.length} card(s) have a formatting problem — ${errors[0]}`)
    if (cards.length === 0) return showMessage('❌ No flashcards found in the text')
    if (cards.length > MAX_BULK_CARDS) return showMessage(`❌ Add at most ${MAX_BULK_CARDS} cards at a time`)

    setBulkSaving(true)
    const existingFronts = await loadLessonFronts(context.lessonId, null)
    if (!existingFronts) {
      setBulkSaving(false)
      return showMessage(DUPLICATE_CHECK_FAILED_MESSAGE)
    }

    const { fresh, duplicates } = splitDuplicates(cards, c => c.front, existingFronts)
    if (fresh.length === 0) {
      setBulkSaving(false)
      return showMessage(`❌ All ${cards.length} card(s) already exist in this lesson`)
    }

    const { error: insertError } = await supabase
      .from('flashcards')
      .insert(fresh.map(c => ({ ...c, module_id: context.moduleId, lesson_id: context.lessonId, stages })))
    setBulkSaving(false)

    if (insertError) return showMessage('❌ ' + insertError.message)
    syncContentVersions({ force: true })
    showMessage(`✅ ${fresh.length} flashcards added!${skippedNote(duplicates.length)}`)
    setBulkText('')
    refresh()
  }

  const form = (
    <AdminFormCard
      dark={dark}
      noun="Flashcard"
      title={bulkActive ? 'Bulk Add Flashcards' : undefined}
      Icon={bulkActive ? ListIcon : undefined}
      description={context.lessonId ? `In ${lessonTitle(context.lessonId)}` : 'Pick a subject and lesson above'}
      editing={!!editingId}
      addLabel={bulkActive ? 'Parse & Add All' : 'Add Flashcard'}
      savingLabel={bulkActive ? 'Adding...' : 'Saving...'}
      saving={bulkActive ? bulkSaving : crud.saving || checking}
      onSave={bulkActive ? bulkAddCards : saveCard}
      onCancel={editingId ? resetForm : undefined}
      headerAction={!editingId && (
        <Button dark={dark} variant="outline" size="xs" color={pt.sub} onClick={() => setBulkMode(m => !m)}>
          {bulkMode ? <><EditIcon color={pt.sub} size={12} /> Single Add</> : <><ListIcon color={pt.sub} size={12} /> Bulk Add</>}
        </Button>
      )}
    >
      {bulkActive ? (
        <textarea
          dir="auto"
          placeholder={BULK_PLACEHOLDER}
          value={bulkText}
          onChange={e => setBulkText(e.target.value)}
          style={{ ...baseStyle, minHeight: 'clamp(180px, 34vh, 300px)', ...BULK_TEXT }}
        />
      ) : (
        <>
          <textarea
            dir="auto"
            placeholder="Front (question)"
            value={front}
            onChange={e => setFront(e.target.value)}
            style={{ ...baseStyle, minHeight: 90, resize: 'vertical' }}
          />
          <textarea
            dir="auto"
            placeholder="Back (answer)"
            value={back}
            onChange={e => setBack(e.target.value)}
            style={{ ...baseStyle, minHeight: 90, resize: 'vertical' }}
          />
        </>
      )}

      <StageChips dark={dark} label="Exam stages — pre-ticked from the lesson, change freely" options={stageOptions} value={stages} onChange={setStages} />
    </AdminFormCard>
  )

  const searchTerm = search.trim()

  const list = (
    <div>
      <SearchInput
        dark={dark}
        value={search}
        onChange={setSearch}
        placeholder="Search flashcards..."
        wrapperStyle={{ marginBottom: 16 }}
        style={{ borderRadius: RADIUS.md }}
      />

      <BulkStageBar
        dark={dark}
        kind="flashcard"
        ids={selection.ids}
        stageOptions={stageOptions}
        showMessage={showMessage}
        onDone={() => { selection.clear(); refresh() }}
        onClear={selection.clear}
      />

      <AdminGroupedList
        dark={dark}
        modules={modules}
        items={flashcards}
        moduleOf={c => c.module_id}
        loading={loading}
        error={error}
        noun="flashcards"
        limitNote={`Showing the most recent ${LIST_LIMIT}${searchTerm ? ' matches' : ' — use search to find older cards'}.`}
        emptyMessage={searchTerm
          ? <><SearchIcon2 color={pt.sub} size={14} /> No flashcards match your search</>
          : <><ConstructionIcon color={pt.sub} size={14} /> No flashcards yet — add some on the left</>}
        renderItem={c => (
          <AdminRow
            key={c.id}
            dark={dark}
            noun="flashcard"
            label={c.front}
            active={editingId === c.id}
            selected={selection.has(c.id)}
            onSelect={() => selection.toggle(c.id)}
            onEdit={() => editCard(c)}
            onDelete={() => del.requestDelete(c.id)}
          >
            <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <p dir="auto" style={{
                color: pt.text, fontWeight: 600, fontSize: 13, lineHeight: 1.45, margin: 0,
                wordBreak: 'break-word', overflowWrap: 'anywhere',
                display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
              }}>{c.front}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                <span style={{ color: pt.textMuted, fontSize: 11 }}>{lessonTitle(c.lesson_id)}</span>
                {(c.stages || []).map(stage => <Badge key={stage} color={pt.indigo} variant="outline" size="sm">{stageLabel(stage)}</Badge>)}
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
      <AdminDeleteDialog dark={dark} noun="flashcard" del={del} />
    </div>
  )
}

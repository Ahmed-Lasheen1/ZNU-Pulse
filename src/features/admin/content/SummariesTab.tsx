import { useState, useEffect } from 'react'
import { getPulseTheme } from '@/shared/theme/premiumTheme'
import StatusMessage from '@/shared/ui/feedback/StatusMessage'
import PillTabs from '@/shared/ui/controls/PillTabs'
import Badge from '@/shared/ui/display/Badge'
import AdminSplitLayout from '@/features/admin/common/AdminSplitLayout'
import AdminFormCard from '@/features/admin/common/AdminFormCard'
import AdminRow from '@/features/admin/common/AdminRow'
import AdminGroupedList from '@/features/admin/common/AdminGroupedList'
import AdminDeleteDialog from '@/features/admin/common/AdminDeleteDialog'
import StageChips from '@/features/admin/common/StageChips'
import BulkStageBar from '@/features/admin/common/BulkStageBar'
import { inStyle as adminInStyle, fieldLabel } from '@/features/admin/common/adminStyles'
import { useTimedMessage } from '@/shared/hooks/useTimedMessage'
import { useAdminEntityCrud } from '@/features/admin/common/useAdminEntityCrud'
import { useConfirmDelete } from '@/features/admin/common/useConfirmDelete'
import { useAdminList } from '@/features/admin/common/useAdminList'
import { useIdSelection } from '@/features/admin/common/useIdSelection'
import { useStageOptions } from '@/features/admin/common/useStageOptions'
import { PICK_MODULE_MESSAGE, REQUIRED_FIELDS_MESSAGE } from '@/features/admin/common/useAdminContext'
import { syncContentVersions } from '@/services/content/contentVersions'
import { useLessonStages } from '@/services/content/useLessonStages'
import { ConstructionIcon, LinkIcon, UploadIcon } from '@/shared/icons/tool-icons'
import { publishSummary, MAX_UPLOAD_BYTES } from '@/features/admin/content/publishSummary'
import type { AdminModule, AdminSubject, AdminContext } from '@/features/admin/common/adminTypes'

interface SummaryRow {
  id: string
  title: string
  url: string
  module_id: string
  subject_id?: string | null
  lesson_id?: string | null
  stages?: string[]
}

interface SummariesTabProps {
  dark: boolean
  modules: AdminModule[]
  subjects: AdminSubject[]
  context: AdminContext
}

type PublishMode = 'link' | 'upload'

const PUBLISH_MODES = [
  { id: 'link', label: 'Paste a Link', Icon: LinkIcon },
  { id: 'upload', label: 'Upload HTML', Icon: UploadIcon },
] as const

// Admin tab for adding summaries by link or HTML upload, and for editing or deleting them.
export default function SummariesTab({ dark, modules, subjects, context }: SummariesTabProps) {
  const pt = getPulseTheme(dark)
  const inStyle = adminInStyle(pt, dark)
  const { message, showMessage } = useTimedMessage(4000)
  const stageOptions = useStageOptions(context.moduleId)
  const { map: lessonStageMap } = useLessonStages()
  const selection = useIdSelection()
  const { rows: summaries, loading, error, refresh } = useAdminList<SummaryRow>({ table: 'summaries', moduleId: context.moduleId })

  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [stages, setStages] = useState<string[]>([])
  const [publishMode, setPublishMode] = useState<PublishMode>('link')
  const [htmlFile, setHtmlFile] = useState<File | null>(null)
  const [imageFiles, setImageFiles] = useState<File[]>([])
  const [fileInputKey, setFileInputKey] = useState(0)
  const [publishing, setPublishing] = useState(false)

  // Display name of a stage value.
  const stageLabel = (value: string) => stageOptions.find(s => s.value === value)?.label ?? value

  // Pre-ticks the stages of the chosen lesson for a new summary; an edit keeps its own stages.
  useEffect(() => {
    if (editingId) return
    setStages(lessonStageMap[context.lessonId] || [])
  }, [context.lessonId, lessonStageMap, editingId])

  // Loads a summary into the form and moves the context bar to it.
  function editSummary(summary: SummaryRow) {
    setEditingId(summary.id)
    setPublishMode('link')
    setTitle(summary.title)
    setUrl(summary.url)
    setStages(summary.stages || [])
    context.setContext({ moduleId: summary.module_id, subjectId: summary.subject_id || '', lessonId: summary.lesson_id || '' })
  }

  // Clears the form after a save or cancel.
  function resetForm() {
    setEditingId(null)
    setTitle('')
    setUrl('')
    setHtmlFile(null)
    setImageFiles([])
    setFileInputKey(k => k + 1)
  }

  const crud = useAdminEntityCrud({
    table: 'summaries',
    label: 'Summary',
    editingId,
    buildPayload: () => ({
      title,
      url,
      module_id: context.moduleId,
      subject_id: context.subjectId || null,
      lesson_id: context.lessonId || null,
      stages,
    }),
    resetForm,
    refresh,
    showMessage,
  })
  const del = useConfirmDelete(crud.remove)

  // Validates the form and saves a summary given as a link.
  function saveSummary() {
    if (crud.saving) return
    if (!context.moduleId) return showMessage(PICK_MODULE_MESSAGE)
    if (!title || !url) return showMessage(REQUIRED_FIELDS_MESSAGE)
    crud.save()
  }

  // Uploads the HTML file (and images) and saves the published summary.
  async function publishFromFile() {
    if (publishing) return
    if (!context.moduleId) return showMessage(PICK_MODULE_MESSAGE)
    if (!title || !htmlFile) return showMessage('❌ A title and an HTML file are required')
    setPublishing(true)
    try {
      const result = await publishSummary({
        title,
        htmlFile,
        imageFiles,
        moduleId: context.moduleId,
        moduleName: modules.find(m => m.id === context.moduleId)?.name || context.moduleId,
        subjectId: context.subjectId || null,
        subjectName: subjects.find(s => s.id === context.subjectId)?.name || null,
        lessonId: context.lessonId || null,
        stages,
      })
      syncContentVersions({ force: true })
      showMessage('✅ Summary published! URL: ' + result.url)
      resetForm()
      refresh()
    } catch (e: any) {
      showMessage('❌ ' + (e?.message || 'Could not publish summary'))
    } finally {
      setPublishing(false)
    }
  }

  const isLink = !!editingId || publishMode === 'link'
  const totalUploadBytes = (htmlFile?.size || 0) + imageFiles.reduce((sum, f) => sum + f.size, 0)
  const overSizeLimit = totalUploadBytes > MAX_UPLOAD_BYTES

  const form = (
    <AdminFormCard
      dark={dark}
      noun="Summary"
      editing={!!editingId}
      addLabel={isLink ? 'Add Summary' : 'Publish Summary'}
      saving={crud.saving || publishing}
      savingLabel={publishing ? 'Publishing...' : 'Saving...'}
      disabled={!isLink && overSizeLimit}
      onSave={isLink ? saveSummary : publishFromFile}
      onCancel={editingId ? resetForm : undefined}
    >
      {!editingId && (
        <PillTabs dark={dark} tabs={PUBLISH_MODES} active={publishMode} onSelect={setPublishMode} marginBottom={16} size="compact" fill />
      )}

      <input placeholder="Title (e.g. End Module Exam)" value={title} onChange={e => setTitle(e.target.value)} style={inStyle} />

      {isLink ? (
        <input placeholder="Summary URL" value={url} onChange={e => setUrl(e.target.value)} style={inStyle} />
      ) : (
        <>
          <label style={fieldLabel(pt)}>HTML File</label>
          <input aria-label="Summary HTML file"
            key={`html-${fileInputKey}`}
            type="file"
            accept=".html,.htm"
            onChange={e => setHtmlFile(e.target.files?.[0] || null)}
            style={{ ...inStyle, padding: '10px 12px' }}
          />
          <label style={fieldLabel(pt)}>Images (optional — referenced by the HTML with relative paths)</label>
          <input aria-label="Summary image files"
            key={`images-${fileInputKey}`}
            type="file"
            accept="image/*"
            multiple
            onChange={e => setImageFiles(Array.from(e.target.files || []))}
            style={{ ...inStyle, padding: '10px 12px' }}
          />
          {(htmlFile || imageFiles.length > 0) && (
            <div style={{ color: overSizeLimit ? pt.danger : pt.textMuted, fontSize: 11, marginBottom: 12 }}>
              {imageFiles.length} image{imageFiles.length === 1 ? '' : 's'} · Total: {(totalUploadBytes / (1024 * 1024)).toFixed(1)} MB
              {overSizeLimit ? ' — too large to publish; compress images and keep the total under ~3 MB' : ''}
            </div>
          )}
        </>
      )}

      <StageChips dark={dark} label="Exam stages — pre-ticked from the lesson, change freely" options={stageOptions} value={stages} onChange={setStages} />
    </AdminFormCard>
  )

  const list = (
    <div>
      <BulkStageBar
        dark={dark}
        kind="summary"
        ids={selection.ids}
        stageOptions={stageOptions}
        showMessage={showMessage}
        onDone={() => { selection.clear(); refresh() }}
        onClear={selection.clear}
      />

      <AdminGroupedList
        dark={dark}
        modules={modules}
        items={summaries}
        moduleOf={s => s.module_id}
        loading={loading}
        error={error}
        noun="summaries"
        emptyMessage={<><ConstructionIcon color={pt.sub} size={14} /> No summaries yet — add one on the left</>}
        renderItem={s => (
          <AdminRow
            key={s.id}
            dark={dark}
            noun="summary"
            label={s.title}
            active={editingId === s.id}
            selected={selection.has(s.id)}
            onSelect={() => selection.toggle(s.id)}
            onEdit={() => editSummary(s)}
            onDelete={() => del.requestDelete(s.id)}
          >
            <span style={{ color: pt.text, fontWeight: 600 }}>{s.title}</span>
            {(s.stages || []).map(stage => <Badge key={stage} color={pt.indigo} variant="outline" size="sm">{stageLabel(stage)}</Badge>)}
          </AdminRow>
        )}
      />
    </div>
  )

  return (
    <div>
      <StatusMessage message={message} />
      <AdminSplitLayout form={form} list={list} />
      <AdminDeleteDialog dark={dark} noun="summary" del={del} />
    </div>
  )
}

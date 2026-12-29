import { useState, useEffect } from 'react'
import { getPulseTheme } from '@/shared/theme/premiumTheme'
import StatusMessage from '@/shared/ui/feedback/StatusMessage'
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
import { useLessonStages } from '@/services/content/useLessonStages'
import { ConstructionIcon } from '@/shared/icons/tool-icons'
import { FileTypeIcon } from '@/shared/icons/FileTypeIcon'
import type { AdminModule, AdminContext } from '@/features/admin/common/adminTypes'

interface FileRow {
  id: string
  name: string
  url: string
  type: string
  file_type: 'pdf' | 'video' | 'audio'
  module_id: string
  subject_id?: string | null
  lesson_id?: string | null
  stages?: string[]
}

interface FilesTabProps {
  dark: boolean
  modules: AdminModule[]
  context: AdminContext
}

// Admin tab for adding files and recordings, and for editing or deleting them.
export default function FilesTab({ dark, modules, context }: FilesTabProps) {
  const pt = getPulseTheme(dark)
  const inStyle = adminInStyle(pt, dark)
  const { message, showMessage } = useTimedMessage()
  const stageOptions = useStageOptions(context.moduleId)
  const { map: lessonStageMap } = useLessonStages()
  const selection = useIdSelection()
  const { rows: files, loading, error, refresh } = useAdminList<FileRow>({ table: 'files', moduleId: context.moduleId })

  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [type, setType] = useState('sharah')
  const [fileType, setFileType] = useState<FileRow['file_type']>('pdf')
  const [stages, setStages] = useState<string[]>([])

  // Display name of a stage value.
  const stageLabel = (value: string) => stageOptions.find(s => s.value === value)?.label ?? value

  // Pre-ticks the stages of the chosen lesson for a new file; an edit keeps its own stages.
  useEffect(() => {
    if (editingId) return
    setStages(lessonStageMap[context.lessonId] || [])
  }, [context.lessonId, lessonStageMap, editingId])

  // Loads a file into the form and moves the context bar to it.
  function editFile(file: FileRow) {
    setEditingId(file.id)
    setName(file.name)
    setUrl(file.url)
    setType(file.type)
    setFileType(file.file_type)
    setStages(file.stages || [])
    context.setContext({ moduleId: file.module_id, subjectId: file.subject_id || '', lessonId: file.lesson_id || '' })
  }

  // Clears the form after a save or cancel.
  function resetForm() {
    setEditingId(null)
    setName('')
    setUrl('')
  }

  const crud = useAdminEntityCrud({
    table: 'files',
    label: 'File',
    editingId,
    buildPayload: () => ({
      name,
      url,
      type,
      file_type: fileType,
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

  // Validates the form and saves the file.
  function saveFile() {
    if (crud.saving) return
    if (!context.moduleId) return showMessage(PICK_MODULE_MESSAGE)
    if (!name || !url) return showMessage(REQUIRED_FIELDS_MESSAGE)
    crud.save()
  }

  const form = (
    <AdminFormCard
      dark={dark}
      noun="File / Recording"
      editing={!!editingId}
      addLabel="Add File"
      saving={crud.saving}
      onSave={saveFile}
      onCancel={editingId ? resetForm : undefined}
    >
      <input placeholder="File name" value={name} onChange={e => setName(e.target.value)} style={inStyle} />
      <input placeholder="URL (Drive / YouTube / SoundCloud)" value={url} onChange={e => setUrl(e.target.value)} style={inStyle} />

      <div className="admin-form-row-2">
        <div>
          <label style={fieldLabel(pt)}>Content Type</label>
          <select aria-label="File section" value={type} onChange={e => setType(e.target.value)} style={inStyle}>
            <option value="sharah">Explanation Files</option>
            <option value="questions">Question Files</option>
            <option value="lectures">Lecture Recordings</option>
            <option value="courses">Course Recordings</option>
          </select>
        </div>
        <div>
          <label style={fieldLabel(pt)}>File Type</label>
          <select aria-label="File type" value={fileType} onChange={e => setFileType(e.target.value as FileRow['file_type'])} style={inStyle}>
            <option value="pdf">PDF</option>
            <option value="video">Video</option>
            <option value="audio">Audio</option>
          </select>
        </div>
      </div>

      <StageChips dark={dark} label="Exam stages — pre-ticked from the lesson, change freely" options={stageOptions} value={stages} onChange={setStages} />
    </AdminFormCard>
  )

  const list = (
    <div>
      <BulkStageBar
        dark={dark}
        kind="file"
        ids={selection.ids}
        stageOptions={stageOptions}
        showMessage={showMessage}
        onDone={() => { selection.clear(); refresh() }}
        onClear={selection.clear}
      />

      <AdminGroupedList
        dark={dark}
        modules={modules}
        items={files}
        moduleOf={f => f.module_id}
        loading={loading}
        error={error}
        noun="files"
        emptyMessage={<><ConstructionIcon color={pt.sub} size={14} /> No files yet — add one on the left</>}
        renderItem={f => (
          <AdminRow
            key={f.id}
            dark={dark}
            noun="file"
            label={f.name}
            active={editingId === f.id}
            selected={selection.has(f.id)}
            onSelect={() => selection.toggle(f.id)}
            onEdit={() => editFile(f)}
            onDelete={() => del.requestDelete(f.id)}
          >
            <FileTypeIcon type={f.file_type} color={pt.text} />
            <span style={{ color: pt.text, fontWeight: 600 }}>{f.name}</span>
            <span style={{ color: pt.textMuted, fontSize: 12 }}>· {f.type} · {f.file_type}</span>
            {(f.stages || []).map(stage => <Badge key={stage} color={pt.indigo} variant="outline" size="sm">{stageLabel(stage)}</Badge>)}
          </AdminRow>
        )}
      />
    </div>
  )

  return (
    <div>
      <StatusMessage message={message} />
      <AdminSplitLayout form={form} list={list} />
      <AdminDeleteDialog dark={dark} noun="file" del={del} />
    </div>
  )
}

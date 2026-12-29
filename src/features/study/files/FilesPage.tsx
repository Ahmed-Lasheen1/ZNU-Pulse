import { useState, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getPulseTheme, pulseType, ON_BACKGROUND } from '@/shared/theme/premiumTheme'
import { useModules } from '@/core/contexts'
import { ErrorBanner } from '@/shared/ui/feedback/StatusMessage'
import DialogShell from '@/shared/ui/feedback/DialogShell'
import TabRow from '@/shared/ui/controls/TabRow'
import Button from '@/shared/ui/controls/Button'
import FullscreenViewer from '@/shared/ui/overlay/FullscreenViewer'
import LiquidGlassCard from '@/shared/ui/glass/liquid-glass-card'
import PageShell from '@/shared/ui/layout/PageShell'
import PageIntro from '@/shared/ui/layout/PageIntro'
import SkeletonSwap from '@/shared/ui/motion/SkeletonSwap'
import { FilesSkeleton, TabRowSkeleton } from '@/shared/ui/feedback/Skeletons'
import EmptyState from '@/shared/ui/feedback/EmptyState'
import { FileTypeIcon, FileActionIcon, fileActionLabel } from '@/shared/icons/FileTypeIcon'
import { useHistoryOverlay } from '@/shared/hooks/useHistoryOverlay'
import { fetchSubjectsForModule } from '@/services/content/subjects'
import { fetchModuleFiles } from '@/services/content/moduleContent'
import { selectableModules, findModule, moduleKey, modulePagePath } from '@/services/content/modules'
import { useModuleRoute } from '@/services/content/useModuleRoute'
import { getDriveOrRawUrl, getVideoEmbedUrl, isSafeExternalUrl } from '@/shared/utils/embedUrl'
import { Z, ON_ACCENT } from '@/shared/theme/tokens'
import { BookIcon, QuestionMarkIcon, VideoIcon, GraduationCapIcon, AudioIcon, FolderIcon } from '@/shared/icons/tool-icons'

// Module shown in the module tabs.
interface FilesModule {
  id: string
  slug?: string | null
  name: string
  icon?: string | null
  color: string
  status: 'active' | 'completed'
}

// One file of a module.
interface FileRow {
  id: string
  name: string
  url: string
  type: string
  file_type: 'pdf' | 'video' | 'audio'
  module_id: string
  subject_id?: string | null
}

// Subject used by the subject filter.
interface FilesSubject {
  id: string
  module_id: string
  name: string
}

// Accent color of the Files page.
const FILE_ACCENT = '#38bdf8'

// Display order of the content type tabs.
const TYPE_ORDER = ['sharah', 'questions', 'lectures', 'courses'] as const

// Icon and label of each content type.
const TYPE_META: Record<string, { Icon: (p: { color: string; size?: number }) => JSX.Element; label: string }> = {
  sharah: { Icon: BookIcon, label: 'Explanation Files' },
  questions: { Icon: QuestionMarkIcon, label: 'Question Files' },
  lectures: { Icon: VideoIcon, label: 'Lecture Recordings' },
  courses: { Icon: GraduationCapIcon, label: 'Course Recordings' },
}

// Audio player dialog on the shared DialogShell; the card always uses the dark glass.
function AudioViewer({ url, name, onClose, dark }: { url: string; name: string; onClose: () => void; dark: boolean }) {
  const pt = getPulseTheme(dark)
  const closeRef = useRef<HTMLButtonElement>(null)

  return (
    <DialogShell open onClose={onClose} labelledBy="audio-viewer-title" maxWidth={400} zIndex={Z.viewer} initialFocusRef={closeRef}>
      <LiquidGlassCard dark style={{ padding: 32, textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
          <AudioIcon color={FILE_ACCENT} size={48} />
        </div>
        <h3 id="audio-viewer-title" style={{ ...pulseType.sectionTitle, color: FILE_ACCENT, marginBottom: 20 }}>{name}</h3>
        <audio controls src={url} style={{ width: '100%', marginBottom: 20 }} />
        <Button ref={closeRef} dark={dark} variant="solid" size="md" color={pt.danger} onColor="#fff" onClick={onClose}>✕ Close</Button>
      </LiquidGlassCard>
    </DialogShell>
  )
}

// Files page: module, content type and subject filters, the file list and the PDF/video/audio viewers.
export default function FilesPage({ dark }: { dark: boolean }) {
  const pt = getPulseTheme(dark)
  const [files, setFiles] = useState<FileRow[]>([])
  const { modules, modulesLoaded, modulesError } = useModules() as {
    modules: FilesModule[]; modulesLoaded: boolean; modulesError: boolean
  }
  const [moduleSubjects, setModuleSubjects] = useState<FilesSubject[]>([])
  const [subjectsLoaded, setSubjectsLoaded] = useState(false)
  const [activeModule, setActiveModule] = useState<string | null>(null)
  const [activeSubject, setActiveSubject] = useState('all')
  const [activeType, setActiveType] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [viewer, setViewer] = useState<FileRow | null>(null)
  const [loadError, setLoadError] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  // Module named by the address ("/files/slug"); the older "?module=" form is still read.
  const moduleParam = useModuleRoute().moduleKey
  const params = new URLSearchParams(location.search)
  const typeParam = params.get('type')
  const fileParam = params.get('file')
  const typeMeta = activeType ? TYPE_META[activeType] : null

  // Makes the browser Back button close an open viewer.
  useHistoryOverlay(!!viewer, () => setViewer(null))

  // Modules offered in the tabs, and whether there are none.
  const tabModules = selectableModules(modules)
  const noModules = modulesLoaded && tabModules.length === 0

  // Remember which linked module and file were already applied, so each link acts once.
  const appliedModuleParamRef = useRef<string | null>(null)
  const openedFileRef = useRef<string | null>(null)

  // Picks the module from the address (slug or id), or the first selectable one.
  useEffect(() => {
    if (moduleParam) {
      const linked = findModule(modules, moduleParam)
      if (linked) {
        if (appliedModuleParamRef.current !== moduleParam) {
          appliedModuleParamRef.current = moduleParam
          setActiveModule(linked.id)
        }
        return
      }
      if (!modulesLoaded) return
    }
    if (modulesLoaded && tabModules.length > 0 && !activeModule) {
      setActiveModule(tabModules[0].id)
    } else if (modulesLoaded && tabModules.length === 0) {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modulesLoaded, modules, moduleParam])

  // Loads the selected module's files (saved copy first, then fresh).
  useEffect(() => {
    if (!activeModule) return
    const moduleId = activeModule
    let ignore = false
    // Fetches the files and records whether the load failed.
    async function fetchFiles() {
      setLoading(true)
      setLoadError(false)
      const { data, error } = await fetchModuleFiles(moduleId, ({ data: fresh, error: refreshError }: any) => {
        if (!ignore && !refreshError && fresh) setFiles(fresh)
      })
      if (ignore) return
      if (data) setFiles(data)
      if (error) setLoadError(true)
      setLoading(false)
    }
    fetchFiles()
    return () => { ignore = true }
  }, [activeModule])

  // Content types that have at least one file.
  const availableTypes = TYPE_ORDER.filter(t => files.some(f => f.type === t))

  // Selects the content type from the link, or the first available one.
  useEffect(() => {
    if (loading) return
    if (typeParam && availableTypes.includes(typeParam as typeof availableTypes[number])) {
      setActiveType(typeParam)
      return
    }
    setActiveType(availableTypes[0] || null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, activeModule, files])

  // Loads the selected module's subjects for the subject filter.
  useEffect(() => {
    if (!activeModule) return
    let ignore = false
    fetchSubjectsForModule(activeModule).then(({ subjects, error }) => {
      if (ignore) return
      setModuleSubjects(subjects)
      setSubjectsLoaded(true)
      if (error) setLoadError(true)
    })
    return () => { ignore = true }
  }, [activeModule])

  // Opens the file named in the link once the list has loaded.
  useEffect(() => {
    if (!fileParam || viewer || openedFileRef.current === fileParam) return
    const match = files.find(f => f.id === fileParam)
    if (match) {
      openedFileRef.current = fileParam
      setViewer(match)
      setActiveType(match.type)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileParam, files])

  // Switches module: resets the filters and rewrites the address so it names the chosen module.
  function selectModule(id: string | null) {
    if (!id) return
    setActiveModule(id)
    setActiveSubject('all')
    setActiveType(null)
    const next = modules.find(m => m.id === id)
    if (next) navigate(modulePagePath('files', moduleKey(next)), { replace: true })
  }

  // Files matching the chosen type and subject.
  const filtered = files.filter(f => {
    const typeMatch = f.type === activeType
    const subjectMatch = activeSubject === 'all' || f.subject_id === activeSubject
    return typeMatch && subjectMatch
  })

  return (
    <PageShell dark={dark} backFallback="/">
      {(loadError || modulesError) && <ErrorBanner />}

      {viewer && viewer.file_type === 'pdf' && (
        <FullscreenViewer
          dark={dark}
          onClose={() => setViewer(null)}
          src={getDriveOrRawUrl(viewer.url)}
          title="PDF Viewer"
          fileType="pdf"
        />
      )}
      {viewer && viewer.file_type === 'video' && (
        <FullscreenViewer
          dark={dark}
          onClose={() => setViewer(null)}
          src={getVideoEmbedUrl(viewer.url)}
          title="Video Player"
          fileType="video"
        />
      )}
      {viewer && viewer.file_type === 'audio' && (
        <AudioViewer url={isSafeExternalUrl(viewer.url) ? viewer.url : ''} name={viewer.name} onClose={() => setViewer(null)} dark={dark} />
      )}

      <PageIntro
        dark={dark}
        emoji={typeMeta ? <typeMeta.Icon color={ON_BACKGROUND.primary} size={40} /> : <FolderIcon color={ON_BACKGROUND.primary} size={40} />}
        title={typeMeta ? typeMeta.label : 'Files'}
      />

      {modulesLoaded ? (
        <TabRow
          items={tabModules.map(m => ({ value: m.id, label: m.name, icon: m.icon, color: m.color, completed: m.status === 'completed' }))}
          active={activeModule}
          onSelect={selectModule}
          dark={dark}
        />
      ) : (
        <TabRowSkeleton widths={[110, 96, 120]} />
      )}

      {loading && <TabRowSkeleton widths={[150, 130, 160]} marginBottom={20} />}
      {!loading && availableTypes.length > 0 && (
        <TabRow
          items={availableTypes.map(t => ({ value: t, label: TYPE_META[t].label, Icon: TYPE_META[t].Icon }))}
          active={activeType}
          onSelect={setActiveType}
          dark={dark}
          accentColor={FILE_ACCENT}
          style={{ marginBottom: 20 }}
        />
      )}

      {!subjectsLoaded && !noModules && <TabRowSkeleton widths={[56, 110, 120]} marginBottom={20} />}
      {moduleSubjects.length > 0 && (
        <TabRow
          items={[{ value: 'all', label: 'All' }, ...moduleSubjects.map(sub => ({ value: sub.id, label: sub.name }))]}
          active={activeSubject}
          // The row never deselects here, so a null value is ignored.
          onSelect={value => value && setActiveSubject(value)}
          dark={dark}
          accentColor={FILE_ACCENT}
          style={{ marginBottom: 20 }}
        />
      )}

      <SkeletonSwap loading={loading} skeleton={<FilesSkeleton />}>
        {availableTypes.length === 0 && !loadError && (
          <EmptyState dark={dark} message="No files yet" />
        )}

        {availableTypes.length > 0 && filtered.length === 0 && (
          <EmptyState dark={dark} message="No files yet" />
        )}

        {filtered.map((file, i) => {
          const isLast = i === filtered.length - 1
          return (
            <div key={file.id} style={{ marginBottom: isLast ? 0 : 12 }}>
              <LiquidGlassCard dark={dark} delay={i * 70} style={{
                padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                  <span style={{ flexShrink: 0, display: 'inline-flex' }}>
                    <FileTypeIcon type={file.file_type} color={pt.textPrimary} size={22} />
                  </span>
                  <span style={{ ...pulseType.cardTitle, color: pt.textPrimary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {file.name}
                  </span>
                </div>
                <Button
                  dark={dark} variant="solid" size="sm" color={FILE_ACCENT}
                  onClick={() => setViewer(file)}
                  style={{ fontSize: 13, flexShrink: 0 }}
                >
                  <FileActionIcon type={file.file_type} color={ON_ACCENT} size={13} /> {fileActionLabel(file.file_type)}
                </Button>
              </LiquidGlassCard>
            </div>
          )
        })}
      </SkeletonSwap>
    </PageShell>
  )
}

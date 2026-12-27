import { useLocation } from 'react-router-dom'
import { getPulseTheme, pulseType } from '@/shared/theme/premiumTheme'
import { adaptColor } from '@/shared/theme/adaptColor'
import ErrorBanner from '@/shared/ui/feedback/ErrorBanner'
import EmptyState from '@/shared/ui/feedback/EmptyState'
import InfoNotice from '@/shared/ui/feedback/InfoNotice'
import Button from '@/shared/ui/controls/Button'
import { StageTabRow } from '@/shared/ui/controls/TabRow'
import ActionCard, { CardScope } from '@/shared/ui/layout/ActionCard'
import SubjectDeck, { DeckRow } from '@/shared/ui/layout/SubjectDeck'
import PageShell from '@/shared/ui/layout/PageShell'
import PageIntro, { ModuleNameRow } from '@/shared/ui/layout/PageIntro'
import { CardRowsSkeleton, TabRowSkeleton } from '@/shared/ui/feedback/Skeletons'
import { FlashcardIcon } from '@/shared/icons/FlashcardIcon'
import { EmptyBoxIcon } from '@/shared/icons/tool-icons'
import { FLASHCARD_ACCENT } from '@/shared/theme/accents'
import { modulePath } from '@/services/content/modules'
import { plural } from '@/shared/utils/format'
import { useRememberedChoice, useRememberedFilter } from '@/shared/hooks/useRememberedChoice'

interface BrowseModule { id: string; slug?: string | null; name: string; icon?: string | null; color: string }
interface BrowseSubject { id: string; name: string; icon?: string | null; color?: string | null }
interface BrowseLesson { id: string; title: string }
interface LessonRow { lesson: BrowseLesson; total: number; due: number; toStudy: number }

export interface SubjectGroup {
  subject: BrowseSubject
  rows: LessonRow[]
  total: number
  due: number
  toStudy: number
}

interface FlashcardsBrowseProps {
  dark: boolean
  mod: BrowseModule
  signedIn: boolean
  loading: boolean
  loadError: boolean
  progressLoaded: boolean
  stages: any[]
  activeStage: string
  onSelectStage: (value: string) => void
  groups: SubjectGroup[]
  totalCards: number
  dueTotal: number
  dueLessons: number
  // Null starts the due cards of every subject.
  onStartDue: (subjectId: string | null) => void
  onStartSubject: (subjectId: string) => void
  onStartLesson: (lessonId: string) => void
}

const PAGE_MAX_WIDTH = 900

// Flashcards browse page: page header, module name, stage tabs, subject orbit, due-today card and lessons.
export default function FlashcardsBrowse({
  dark, mod, signedIn, loading, loadError, progressLoaded, stages, activeStage, onSelectStage,
  groups, totalCards, dueTotal, dueLessons, onStartDue, onStartSubject, onStartLesson,
}: FlashcardsBrowseProps) {
  const pt = getPulseTheme(dark)
  const { search } = useLocation()
  const [savedSubjectId, chooseSubject] = useRememberedChoice(`study_subject_${mod.id}`)
  // The remembered subject ('' means none), or the first one.
  const activeGroup = savedSubjectId === '' ? undefined : groups.find(g => g.subject.id === savedSubjectId) ?? groups[0]
  const chooseStage = useRememberedFilter(
    `stage_${mod.id}`, activeStage, loading ? [] : stages.map(s => s.value), onSelectStage, !search,
  )
  const accentText = adaptColor(FLASHCARD_ACCENT, dark)
  const summary = totalCards > 0 ? `${plural(totalCards, 'card')} · ${plural(groups.length, 'subject')}` : undefined

  // The due card follows the chosen subject; with no subject, or none due in it, it covers all subjects.
  const dueGroup = activeGroup && activeGroup.due > 0 ? activeGroup : undefined
  const shownDue = dueGroup ? dueGroup.due : dueTotal
  const shownDueLessons = dueGroup ? dueGroup.rows.filter(r => r.due > 0).length : dueLessons
  const otherDue = dueTotal - shownDue

  // Null when nothing is due anywhere.
  const dueCard = !loading && progressLoaded && dueTotal > 0 ? (
    <ActionCard
      dark={dark}
      accent={FLASHCARD_ACCENT}
      icon={<FlashcardIcon color={accentText} size={28} />}
      title="Due Today"
      subtitle={
        <div style={{ ...pulseType.small, color: pt.textMuted }}>
          <CardScope dark={dark} label={dueGroup ? dueGroup.subject.name : 'All subjects'} />
          {plural(shownDue, 'card')} · {plural(shownDueLessons, 'lesson')}
          {otherDue > 0 && <div>+{otherDue} in other subjects</div>}
        </div>
      }
      action={
        <Button dark={dark} variant="solid" size="md" color={FLASHCARD_ACCENT} onClick={() => onStartDue(dueGroup?.subject.id ?? null)} style={{ flexShrink: 0 }}>
          Start →
        </Button>
      }
    />
  ) : null

  return (
    <PageShell dark={dark} backFallback={modulePath(mod)} maxWidth={PAGE_MAX_WIDTH}>
      <PageIntro
        dark={dark}
        emoji={<FlashcardIcon color={accentText} size={40} />}
        title="Flashcards"
        // A blank line holds the subtitle's height while loading.
        subtitle={loading ? '\u00a0' : summary}
        paddingBottom={16}
      />

      <ModuleNameRow dark={dark} module={mod} />

      {loadError && <ErrorBanner />}

      {loading && <TabRowSkeleton widths={[72, 104, 92]} center large />}
      {!loading && stages.length > 0 && (
        <StageTabRow stages={stages} active={activeStage} onSelect={chooseStage} dark={dark} />
      )}

      <div>
        {!loading && groups.length > 0 && (
          <SubjectDeck
            dark={dark}
            activeId={activeGroup?.subject.id ?? null}
            onSelect={chooseSubject}
            allowDeselect
            middle={dueCard}
            subjects={groups.map(({ subject, total, toStudy }) => ({
              id: subject.id,
              name: subject.name,
              icon: subject.icon,
              color: subject.color || FLASHCARD_ACCENT,
              done: progressLoaded ? total - toStudy : 0,
              total,
            }))}
            action={activeGroup && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                <span style={{ color: pt.textMuted, fontSize: 11.5, textAlign: 'right' }}>
                  {plural(activeGroup.total, 'card')}
                  {activeGroup.due > 0 && <span style={{ color: accentText }}><br />{activeGroup.due} due</span>}
                </span>
                <Button dark={dark} variant="solid" size="sm" color={FLASHCARD_ACCENT} onClick={() => onStartSubject(activeGroup.subject.id)} style={{ flexShrink: 0 }}>
                  Study All
                </Button>
              </div>
            )}
          >
            {activeGroup?.rows.map(({ lesson, total: lessonTotal, toStudy }) => (
              <DeckRow key={lesson.id} dark={dark} onClick={() => onStartLesson(lesson.id)}>
                <span style={{ minWidth: 0 }}>
                  <div style={{ color: pt.textPrimary, fontSize: 13, fontWeight: 600, overflowWrap: 'anywhere' }}>{lesson.title}</div>
                  <div style={{ color: pt.textMuted, fontSize: 11, marginTop: 1 }}>{plural(lessonTotal, 'card')}</div>
                </span>
                <span style={{
                  flexShrink: 0, fontSize: 11, fontWeight: 700, borderRadius: 999, padding: '3px 10px', whiteSpace: 'nowrap',
                  background: toStudy > 0 ? `${FLASHCARD_ACCENT}26` : 'transparent',
                  color: toStudy > 0 ? accentText : pt.textMuted,
                  border: toStudy > 0 ? 'none' : `1px solid ${pt.border}`,
                }}>{toStudy > 0 ? `${toStudy} to study` : 'Review anyway'}</span>
              </DeckRow>
            ))}
          </SubjectDeck>
        )}
        {loading && <CardRowsSkeleton count={3} label="Loading flashcards" />}
        {!loading && groups.length === 0 && !loadError && (
          <EmptyState dark={dark} icon={<EmptyBoxIcon color={pt.sub} size={16} />} message="No flashcards here yet" />
        )}
      </div>
      {!signedIn && (
        <div style={{ marginTop: 16 }}>
          <InfoNotice dark={dark} marginBottom={0}>
            Your progress is saved on this device only. Sign in to keep it across devices.
          </InfoNotice>
        </div>
      )}
    </PageShell>
  )
}

import type { CSSProperties } from 'react'
import { useLocation } from 'react-router-dom'
import PageShell from '@/shared/ui/layout/PageShell'
import { SECTION_GAP } from '@/shared/theme/layout'
import {
  Skeleton, SkeletonDecor, CardRowsSkeleton, ChecklistSkeleton, ScheduleSkeleton, FilesSkeleton, PollCardsSkeleton,
  SummaryListSkeleton, ProfileSkeleton, PageSectionsSkeleton, PageIntroSkeleton, TabRowSkeleton,
  PillTabsSkeleton, ModuleHeaderSkeleton, ModuleNameRowSkeleton, ActionCardSkeleton, SectionLabelSkeleton,
} from '@/shared/ui/feedback/Skeletons'

interface PageSkeletonProps {
  dark: boolean
}

// Glass card look shared by the page-level placeholders (same recipe as the list rows in Skeletons.tsx).
const glassCard: CSSProperties = {
  background: 'rgba(255,255,255,0.14)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.28)', borderRadius: 18,
}

// Body of the summaries page while loading: module header, stage and subject tabs, summary rows.
export function SummariesBodySkeleton() {
  return (
    <>
      <ModuleHeaderSkeleton compact />
      <TabRowSkeleton widths={[56, 96, 110]} />
      <TabRowSkeleton widths={[56, 110, 120]} marginBottom={20} />
      <SummaryListSkeleton />
    </>
  )
}

// Body of the flashcards page while loading: intro, module name, stage tabs, subject rows.
export function FlashcardsBodySkeleton() {
  return (
    <>
      <PageIntroSkeleton paddingBottom={16} />
      <ModuleNameRowSkeleton />
      <TabRowSkeleton widths={[48, 70, 110, 90]} />
      <SectionLabelSkeleton w={140} />
      <CardRowsSkeleton count={3} label="Loading flashcards" />
    </>
  )
}

// Full-screen study session (MCQ quiz or flashcards) while a link-started session waits for its data:
// header buttons and title, divider, progress rail and the large card.
export function StudySessionSkeleton() {
  return (
    <div role="status" aria-label="Starting your session">
      <SkeletonDecor style={{
        maxWidth: 'min(1080px, 92vw)', margin: '0 auto', boxSizing: 'border-box',
        padding: '12px clamp(16px, 3vw, 36px) 16px',
      }}>
        <div style={{
          display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
          alignItems: 'center', columnGap: 8, paddingBottom: 14,
        }}>
          <div style={{ display: 'flex', justifyContent: 'flex-start' }}><Skeleton w={96} h={44} r={999} /></div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Skeleton w={140} h={10} />
            <div style={{ marginTop: 8 }}><Skeleton w={110} h={13} /></div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}><Skeleton w={96} h={44} r={999} /></div>
        </div>

        <div style={{ marginBottom: 16 }}><Skeleton h={1} r={0} /></div>

        <div style={{ display: 'flex', gap: 'clamp(1px, 0.6vw, 4px)', marginBottom: 18 }}>
          {Array.from({ length: 12 }, (_, i) => (
            <div key={i} style={{ flex: 1, minWidth: 0 }}><Skeleton h={6} r={999} /></div>
          ))}
        </div>

        <Skeleton h={0} r={18} style={{ height: 'clamp(320px, 58vh, 760px)' }} />
      </SkeletonDecor>
    </div>
  )
}

// Search results while a search runs: rows shaped like the real result cards (icon tile, title, type line).
export function SearchResultsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div role="status" aria-label="Searching...">
      <SkeletonDecor style={{ display: 'grid', gap: 10 }}>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} style={{ ...glassCard, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <Skeleton w={38} h={38} r={10} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ height: 20.8, display: 'flex', alignItems: 'center' }}><Skeleton w={i % 2 === 0 ? '70%' : '50%'} h={14} /></div>
              <div style={{ height: 17.5, marginTop: 2, display: 'flex', alignItems: 'center' }}><Skeleton w="35%" h={11} /></div>
            </div>
          </div>
        ))}
      </SkeletonDecor>
    </div>
  )
}

// Module page: header and the section placeholders.
export function ModulePageSkeleton({ dark }: PageSkeletonProps) {
  return (
    <PageShell dark={dark} backFallback="/" maxWidth={900}>
      <ModuleHeaderSkeleton />
      <PageSectionsSkeleton />
    </PageShell>
  )
}

// Admin panel: title, the tab bar, the structure segments and the first list.
export function AdminPageSkeleton({ dark }: PageSkeletonProps) {
  return (
    <PageShell dark={dark} backFallback="/" maxWidth={1500} containerStyle={{ paddingTop: 0 }}>
      <SkeletonDecor style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '8px 0 16px' }}>
        <Skeleton w={24} h={24} r={6} />
        <Skeleton w={110} h={18} />
      </SkeletonDecor>
      <PillTabsSkeleton count={8} width={104} height={34} gap={10} align="start" marginBottom={16} />
      <PillTabsSkeleton count={4} width={96} height={34} gap={10} align="start" marginBottom={16} />
      <CardRowsSkeleton count={4} variant="admin" label="Loading admin panel" />
    </PageShell>
  )
}

// Placeholder for the checklist's add-task card (topic field, button and deadline field).
function AddTaskSkeleton() {
  return (
    <SkeletonDecor style={{ marginBottom: SECTION_GAP }}>
      <style>{`
        .add-skeleton-row { display: flex; gap: 8px; margin-bottom: 10px; }
        .add-skeleton-btn { width: 80px; }
        @media (max-width: 420px) {
          .add-skeleton-row { flex-direction: column; }
          .add-skeleton-btn { width: 100%; }
          .add-skeleton-btn > div { height: 46px !important; }
        }
      `}</style>
      <div style={{ ...glassCard, padding: '18px 20px' }}>
        <div className="add-skeleton-row">
          <div style={{ flex: 1, paddingTop: 8 }}><Skeleton h={45} r={999} /></div>
          <div className="add-skeleton-btn"><Skeleton h={53} r={999} /></div>
        </div>
        <div style={{ paddingTop: 8 }}><Skeleton h={45} r={999} /></div>
      </div>
    </SkeletonDecor>
  )
}

// Checklist page: intro, reminder gap, module tabs, add-task card, task rows.
export function ChecklistPageSkeleton({ dark }: PageSkeletonProps) {
  return (
    <PageShell dark={dark} backFallback="/" maxWidth={900}>
      <PageIntroSkeleton />
      <div style={{ marginBottom: SECTION_GAP }} />
      <TabRowSkeleton widths={[110, 96, 120]} center marginBottom={SECTION_GAP} />
      <AddTaskSkeleton />
      <ChecklistSkeleton />
    </PageShell>
  )
}

// Schedule page: intro, module tabs, study/exam tabs, cards shaped like the type named in the link.
export function SchedulePageSkeleton({ dark }: PageSkeletonProps) {
  const { search } = useLocation()
  const type = new URLSearchParams(search).get('type') === 'exam' ? 'exam' : 'study'

  return (
    <PageShell dark={dark} backFallback="/" maxWidth={900}>
      <PageIntroSkeleton />
      <TabRowSkeleton widths={[110, 96, 120]} center marginBottom={SECTION_GAP} />
      <PillTabsSkeleton count={2} width={150} height={40} />
      <ScheduleSkeleton type={type} />
    </PageShell>
  )
}

// Files page: intro (no subtitle), module, type and subject tabs, file rows.
export function FilesPageSkeleton({ dark }: PageSkeletonProps) {
  return (
    <PageShell dark={dark} backFallback="/">
      <PageIntroSkeleton subtitle={false} />
      <TabRowSkeleton widths={[110, 96, 120]} />
      <TabRowSkeleton widths={[150, 130, 160]} marginBottom={20} />
      <TabRowSkeleton widths={[56, 110, 120]} marginBottom={20} />
      <FilesSkeleton />
    </PageShell>
  )
}

// Summaries page.
export function SummariesPageSkeleton({ dark }: PageSkeletonProps) {
  return (
    <PageShell dark={dark} backFallback="/" maxWidth={900}>
      <SummariesBodySkeleton />
    </PageShell>
  )
}

// Flashcards page.
export function FlashcardsPageSkeleton({ dark }: PageSkeletonProps) {
  return (
    <PageShell dark={dark} backFallback="/" maxWidth={900}>
      <FlashcardsBodySkeleton />
    </PageShell>
  )
}

// MCQ page: intro, review button, module name, stage tabs, mock exam card, subject rows.
export function McqPageSkeleton({ dark }: PageSkeletonProps) {
  return (
    <PageShell dark={dark} backFallback="/" maxWidth={900}>
      <PageIntroSkeleton paddingBottom={16} />
      <SkeletonDecor style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
        <Skeleton w={210} h={36} r={999} />
      </SkeletonDecor>
      <ModuleNameRowSkeleton />
      <TabRowSkeleton widths={[48, 70, 110, 90]} />
      <ActionCardSkeleton withTabs />
      <SectionLabelSkeleton w={150} />
      <CardRowsSkeleton count={3} label="Loading subjects" />
    </PageShell>
  )
}

// Review page: intro, history/flagged tabs, history rows.
export function ReviewPageSkeleton({ dark }: PageSkeletonProps) {
  return (
    <PageShell dark={dark} backFallback="/mcq" maxWidth={900}>
      <PageIntroSkeleton paddingBottom={16} />
      <PillTabsSkeleton count={2} width={150} height={42} />
      <CardRowsSkeleton count={4} label="Loading review" />
    </PageShell>
  )
}

// Profile page: profile/leaderboard tabs and the profile card.
export function ProfilePageSkeleton({ dark }: PageSkeletonProps) {
  return (
    <PageShell dark={dark} backFallback="/" maxWidth={820}>
      <PillTabsSkeleton count={2} width={150} height={42} marginBottom={24} />
      <ProfileSkeleton />
    </PageShell>
  )
}

// Pulse Check page: intro, polls/questions tabs, poll cards.
export function PulseCheckPageSkeleton({ dark }: PageSkeletonProps) {
  return (
    <PageShell dark={dark} backFallback="/" maxWidth={900}>
      <PageIntroSkeleton paddingBottom={16} />
      <PillTabsSkeleton count={2} width={110} height={40} gap={10} />
      <PollCardsSkeleton />
    </PageShell>
  )
}

// Search page: intro and the search field.
export function SearchPageSkeleton({ dark }: PageSkeletonProps) {
  return (
    <PageShell dark={dark} backFallback="/" maxWidth={700}>
      <PageIntroSkeleton paddingBottom={20} />
      <SkeletonDecor style={{ marginBottom: 20 }}>
        <Skeleton h={50} r={999} />
      </SkeletonDecor>
    </PageShell>
  )
}

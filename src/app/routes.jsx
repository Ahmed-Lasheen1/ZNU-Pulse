import { Suspense, lazy } from 'react'
import { Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom'
import ErrorBoundary from '@/app/ErrorBoundary'
import RouteTransition from '@/app/RouteTransition'
import Home from '@/features/home/Home'
import { AuthSkeleton, CenteredCardSkeleton } from '@/shared/ui/feedback/Skeletons'
import {
  ModulePageSkeleton, AdminPageSkeleton, ChecklistPageSkeleton, SchedulePageSkeleton, FilesPageSkeleton,
  SummariesPageSkeleton, FlashcardsPageSkeleton, McqPageSkeleton, ReviewPageSkeleton, ProfilePageSkeleton,
  PulseCheckPageSkeleton, SearchPageSkeleton,
} from '@/shared/ui/feedback/PageSkeletons'

const pageLoaders = {
  Checklist: () => import('@/features/tools/checklist/Checklist'),
  Schedule: () => import('@/features/tools/schedule/Schedule'),
  FilesPage: () => import('@/features/study/files/FilesPage'),
  MCQ: () => import('@/features/practice/mcq/MCQ'),
  Flashcards: () => import('@/features/practice/flashcards/Flashcards'),
  Review: () => import('@/features/practice/review/Review'),
  Summaries: () => import('@/features/study/summaries/Summaries'),
  ModulePage: () => import('@/features/study/module/ModulePage'),
  Auth: () => import('@/features/account/Auth'),
  Profile: () => import('@/features/account/Profile'),
  PulseCheck: () => import('@/features/tools/pulse-check/PulseCheck'),
  ResetPassword: () => import('@/features/account/ResetPassword'),
  NotFound: () => import('@/shared/ui/feedback/NotFound'),
  Search: () => import('@/features/tools/search/Search'),
}

const Pages = Object.fromEntries(Object.entries(pageLoaders).map(([name, load]) => [name, lazy(load)]))

const Admin = lazy(() => import('@/features/admin/Admin'))

// Preloads every page in the background so navigation feels instant.
export function prefetchPages() {
  if (navigator.connection?.saveData) return
  Object.values(pageLoaders).forEach(load => load().catch(() => {}))
}

// Shows a lazy page behind the skeleton shaped like it while its chunk downloads.
function Lazy({ fallback, children }) {
  return <Suspense fallback={fallback}>{children}</Suspense>
}

// Redirects an old stage URL to the module page; the module page then switches to the slug address.
function StageRedirect() {
  const { moduleKey, stage } = useParams()
  return <Navigate to={`/module/${moduleKey}?stage=${encodeURIComponent(stage)}`} replace />
}

// Old links and notifications still point at the previous URL.
function PulseCheckRedirect() {
  const { search } = useLocation()
  return <Navigate to={`/pulse-check${search}`} replace />
}

// All routed pages inside the error boundary; each lazy page has its own skeleton fallback.
// Module sub-pages answer "/page" and "/page/:moduleKey/:stage?"; the module page answers "/:moduleKey/:stage?".
// Fixed pages win over the module page because their segments are static, and module slugs can never
// equal a fixed page name (see RESERVED_MODULE_SLUGS).
export function RoutedContent({ dark }) {
  const location = useLocation()
  const modulePage = <Lazy fallback={<ModulePageSkeleton dark={dark} />}><Pages.ModulePage dark={dark} /></Lazy>
  const mcqPage = <Lazy fallback={<McqPageSkeleton dark={dark} />}><Pages.MCQ dark={dark} /></Lazy>
  const flashcardsPage = <Lazy fallback={<FlashcardsPageSkeleton dark={dark} />}><Pages.Flashcards dark={dark} /></Lazy>
  const summariesPage = <Lazy fallback={<SummariesPageSkeleton dark={dark} />}><Pages.Summaries dark={dark} /></Lazy>
  const filesPage = <Lazy fallback={<FilesPageSkeleton dark={dark} />}><Pages.FilesPage dark={dark} /></Lazy>
  const schedulePage = <Lazy fallback={<SchedulePageSkeleton dark={dark} />}><Pages.Schedule dark={dark} /></Lazy>
  return (
    <ErrorBoundary resetKey={location.pathname}>
      <RouteTransition>
        <Routes>
          <Route path="/" element={<Home dark={dark} />} />
          <Route path="/module/:moduleKey" element={modulePage} />
          <Route path="/module/:moduleKey/stage/:stage" element={<StageRedirect />} />
          <Route path="/checklist" element={<Lazy fallback={<ChecklistPageSkeleton dark={dark} />}><Pages.Checklist dark={dark} /></Lazy>} />
          <Route path="/schedule" element={schedulePage} />
          <Route path="/schedule/:moduleKey/:stage?" element={schedulePage} />
          <Route path="/files" element={filesPage} />
          <Route path="/files/:moduleKey/:stage?" element={filesPage} />
          <Route path="/summaries" element={summariesPage} />
          <Route path="/summaries/:moduleKey/:stage?" element={summariesPage} />
          <Route path="/admin" element={<Lazy fallback={<AdminPageSkeleton dark={dark} />}><Admin dark={dark} /></Lazy>} />
          <Route path="/mcq" element={mcqPage} />
          <Route path="/mcq/:moduleKey/:stage?" element={mcqPage} />
          <Route path="/flashcards" element={flashcardsPage} />
          <Route path="/flashcards/:moduleKey/:stage?" element={flashcardsPage} />
          <Route path="/review" element={<Lazy fallback={<ReviewPageSkeleton dark={dark} />}><Pages.Review dark={dark} /></Lazy>} />
          <Route path="/auth" element={<Lazy fallback={<AuthSkeleton />}><Pages.Auth dark={dark} /></Lazy>} />
          <Route path="/reset-password" element={<Lazy fallback={<AuthSkeleton />}><Pages.ResetPassword dark={dark} /></Lazy>} />
          <Route path="/profile" element={<Lazy fallback={<ProfilePageSkeleton dark={dark} />}><Pages.Profile dark={dark} /></Lazy>} />
          <Route path="/pulse-check" element={<Lazy fallback={<PulseCheckPageSkeleton dark={dark} />}><Pages.PulseCheck dark={dark} /></Lazy>} />
          <Route path="/search" element={<Lazy fallback={<SearchPageSkeleton dark={dark} />}><Pages.Search dark={dark} /></Lazy>} />
          <Route path="/:moduleKey/:stage?" element={modulePage} />
          <Route path="*" element={<Lazy fallback={<CenteredCardSkeleton />}><Pages.NotFound dark={dark} /></Lazy>} />
        </Routes>
      </RouteTransition>
    </ErrorBoundary>
  )
}

import { Suspense, lazy } from 'react'
import { Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom'
import { ON_BACKGROUND } from '@/shared/theme/premiumTheme'
import ErrorBoundary from '@/app/ErrorBoundary'
import RouteTransition from '@/app/RouteTransition'
import Home from '@/features/home/Home'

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

const PAGE_LOADER_CSS = `
  .page-loader { animation: page-loader-in 0.2s ease 0.3s backwards; }
  @keyframes page-loader-in { from { opacity: 0; } }
`

// Placeholder while a lazy page loads; it appears after a short delay so quick loads show nothing.
function PageLoader() {
  return (
    <div className="page-loader" role="status" style={{
      minHeight: '60dvh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: ON_BACKGROUND.muted, fontSize: 14, fontWeight: 600,
    }}>
      <style>{PAGE_LOADER_CSS}</style>
      Loading...
    </div>
  )
}

// Redirects an old stage URL to the module page with the stage in the query.
function StageRedirect() {
  const { moduleId, stage } = useParams()
  return <Navigate to={`/module/${moduleId}?stage=${encodeURIComponent(stage)}`} replace />
}

// Old links and notifications still point at the previous URL.
function PulseCheckRedirect() {
  const { search } = useLocation()
  return <Navigate to={`/pulse-check${search}`} replace />
}

// All routed pages inside the error boundary, suspense fallback and page transition.
export function RoutedContent({ dark }) {
  const location = useLocation()
  return (
    <ErrorBoundary resetKey={location.pathname}>
      <Suspense fallback={<PageLoader />}>
        <RouteTransition>
          <Routes>
            <Route path="/" element={<Home dark={dark} />} />
            <Route path="/module/:moduleId" element={<Pages.ModulePage dark={dark} />} />
            <Route path="/module/:moduleId/stage/:stage" element={<StageRedirect />} />
            <Route path="/checklist" element={<Pages.Checklist dark={dark} />} />
            <Route path="/schedule" element={<Pages.Schedule dark={dark} />} />
            <Route path="/files" element={<Pages.FilesPage dark={dark} />} />
            <Route path="/summaries" element={<Pages.Summaries dark={dark} />} />
            <Route path="/admin" element={<Admin dark={dark} />} />
            <Route path="/mcq" element={<Pages.MCQ dark={dark} />} />
            <Route path="/flashcards" element={<Pages.Flashcards dark={dark} />} />
            <Route path="/review" element={<Pages.Review dark={dark} />} />
            <Route path="/auth" element={<Pages.Auth dark={dark} />} />
            <Route path="/reset-password" element={<Pages.ResetPassword dark={dark} />} />
            <Route path="/profile" element={<Pages.Profile dark={dark} />} />
            <Route path="/pulse-check" element={<Pages.PulseCheck dark={dark} />} />
            <Route path="/search" element={<Pages.Search dark={dark} />} />
            <Route path="*" element={<Pages.NotFound dark={dark} />} />
          </Routes>
        </RouteTransition>
      </Suspense>
    </ErrorBoundary>
  )
}

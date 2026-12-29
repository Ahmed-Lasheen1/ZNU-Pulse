import { ErrorBanner } from '@/shared/ui/feedback/StatusMessage'
import { ModulePageSkeleton } from '@/shared/ui/feedback/PageSkeletons'
import NotFound from '@/shared/ui/feedback/NotFound'
import { ON_BACKGROUND } from '@/shared/theme/premiumTheme'

interface ModuleNotFoundStateProps {
  dark: boolean
  hasError: boolean
  loaded: boolean
  errorMessage?: string
}

// Shown while the module page has no module: a skeleton while loading, an error if loading failed,
// otherwise the 404 page, since the module route also catches every mistyped address.
export default function ModuleNotFoundState({
  dark,
  hasError,
  loaded,
  errorMessage = "Couldn't load this — check your connection.",
}: ModuleNotFoundStateProps) {
  if (!hasError && !loaded) return <ModulePageSkeleton dark={dark} />
  if (!hasError) return <NotFound dark={dark} />

  return (
    <div style={{ position: 'relative' }}>
      <div style={{ position: 'relative', zIndex: 1, padding: 24, textAlign: 'center', color: ON_BACKGROUND.secondary }}>
        <ErrorBanner message={errorMessage} />
      </div>
    </div>
  )
}

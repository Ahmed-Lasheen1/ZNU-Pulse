import { ErrorBanner } from '@/shared/ui/feedback/StatusMessage'
import { ModulePageSkeleton } from '@/shared/ui/feedback/PageSkeletons'
import { ON_BACKGROUND } from '@/shared/theme/premiumTheme'

interface ModuleNotFoundStateProps {
  dark: boolean
  hasError: boolean
  loaded: boolean
  errorMessage?: string
}

// Module page placeholder while modules load, or the error / "doesn't exist" message when the module can't be resolved.
export default function ModuleNotFoundState({
  dark,
  hasError,
  loaded,
  errorMessage = "Couldn't load this — check your connection.",
}: ModuleNotFoundStateProps) {
  if (!hasError && !loaded) return <ModulePageSkeleton dark={dark} />

  return (
    <div style={{ position: 'relative' }}>
      <div style={{ position: 'relative', zIndex: 1, padding: 24, textAlign: 'center', color: ON_BACKGROUND.secondary }}>
        {hasError
          ? <ErrorBanner message={errorMessage} />
          : "This module doesn't exist or was removed."}
      </div>
    </div>
  )
}

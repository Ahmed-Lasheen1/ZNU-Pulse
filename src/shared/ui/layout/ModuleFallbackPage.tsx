import type { ReactNode } from 'react'
import PageShell from '@/shared/ui/layout/PageShell'
import { ErrorBanner } from '@/shared/ui/feedback/StatusMessage'
import { CardRowsSkeleton } from '@/shared/ui/feedback/Skeletons'
import { ON_BACKGROUND } from '@/shared/theme/premiumTheme'

interface ModuleFallbackPageProps {
  dark: boolean
  hasError: boolean
  loaded: boolean
  maxWidth?: number
  // Skeleton shaped like the calling page, shown while modules load.
  loadingContent?: ReactNode
}

// Page shown by the Flashcards and Summaries pages while no module can be resolved (still loading, error, or none exist).
export default function ModuleFallbackPage({ dark, hasError, loaded, maxWidth = 900, loadingContent }: ModuleFallbackPageProps) {
  const loading = !hasError && !loaded

  return (
    <PageShell dark={dark} backFallback="/" maxWidth={maxWidth}>
      {loading ? (
        loadingContent ?? <CardRowsSkeleton count={3} label="Loading modules" />
      ) : (
        <div style={{ textAlign: 'center', padding: 40, color: ON_BACKGROUND.secondary }}>
          {hasError
            ? <ErrorBanner message="Couldn't load modules — check your connection." />
            : 'No modules available yet.'}
        </div>
      )}
    </PageShell>
  )
}

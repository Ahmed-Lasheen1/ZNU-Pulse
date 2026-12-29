import type { ComponentProps, ReactNode } from 'react'
import { getPulseTheme } from '@/shared/theme/premiumTheme'
import { ErrorBanner } from '@/shared/ui/feedback/StatusMessage'
import EmptyState from '@/shared/ui/feedback/EmptyState'
import { CardRowsSkeleton } from '@/shared/ui/feedback/Skeletons'
import { ModuleIcon } from '@/shared/icons/medicalIcons'
import BulkStageBar from '@/features/admin/common/BulkStageBar'
import type { useIdSelection } from '@/features/admin/common/useIdSelection'
import { groupHeading, LIST_LIMIT } from '@/features/admin/common/adminStyles'
import type { AdminModule } from '@/features/admin/common/adminTypes'

// What the bulk stage bar needs; the list supplies the rest from the selection.
type BulkActions = Pick<ComponentProps<typeof BulkStageBar>, 'kind' | 'stageOptions' | 'showMessage'> & {
  selection: ReturnType<typeof useIdSelection>
  refresh: () => void
}

interface AdminGroupedListProps<T> {
  dark: boolean
  modules: AdminModule[]
  items: T[]
  moduleOf: (item: T) => string
  renderItem: (item: T) => ReactNode
  loading: boolean
  error: boolean
  noun: string
  emptyMessage: ReactNode
  limitNote?: string
  // Shows the bulk stage bar above the list for the selected rows.
  bulk?: BulkActions
}

// Admin list grouped under headings, with an optional bulk stage bar and loading, error and empty states.
export default function AdminGroupedList<T>({
  dark, modules, items, moduleOf, renderItem, loading, error, noun, emptyMessage, limitNote, bulk
}: AdminGroupedListProps<T>) {
  const pt = getPulseTheme(dark)

  return (
    <div>
      {bulk && (
        <BulkStageBar
          dark={dark}
          kind={bulk.kind}
          ids={bulk.selection.ids}
          stageOptions={bulk.stageOptions}
          showMessage={bulk.showMessage}
          onDone={() => { bulk.selection.clear(); bulk.refresh() }}
          onClear={bulk.selection.clear}
        />
      )}

      {error && <ErrorBanner message={`Couldn't load ${noun} — check your connection.`} />}

      {items.length === LIST_LIMIT && (
        <p style={{ color: pt.textMuted, fontSize: 11, marginBottom: 12 }}>
          {limitNote ?? `Showing the most recent ${LIST_LIMIT} — older ${noun} aren't listed here.`}
        </p>
      )}

      {loading && <CardRowsSkeleton count={3} variant="admin" label={`Loading ${noun}`} />}
      {!loading && items.length === 0 && <EmptyState dark={dark} message={emptyMessage} />}

      {!loading && modules.map(mod => {
        const group = items.filter(item => moduleOf(item) === mod.id)
        if (group.length === 0) return null
        return (
          <div key={mod.id} style={{ marginBottom: 20 }}>
            <h4 style={groupHeading(mod.color)}>
              <ModuleIcon value={mod.icon} size={18} color={mod.color} /> {mod.name}
              <span style={{ color: pt.textMuted, fontSize: 12, fontWeight: 400 }}>({group.length})</span>
            </h4>
            <div className="admin-list-grid">{group.map(renderItem)}</div>
          </div>
        )
      })}
    </div>
  )
}

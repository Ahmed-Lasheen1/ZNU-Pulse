import type { CSSProperties } from 'react'
import { SKELETON_STYLES } from '@/shared/ui/feedback/Skeletons'

const block: CSSProperties = { background: 'rgba(255,255,255,0.28)', borderRadius: 8 }

// Generic three-row skeleton; being replaced page by page with layout-specific skeletons.
export default function LoadingText({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="pulse-skeleton" role="status" aria-label={label} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <style>{SKELETON_STYLES}</style>
      {[0, 1, 2].map(i => (
        <div key={i} style={{
          display: 'flex', alignItems: 'center', gap: 14, padding: '16px 20px', borderRadius: 18,
          background: 'rgba(255,255,255,0.14)', border: '1px solid rgba(255,255,255,0.28)',
        }}>
          <div className="pulse-skeleton-block" style={{ ...block, width: 44, height: 44, borderRadius: 12, flexShrink: 0 }} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="pulse-skeleton-block" style={{ ...block, height: 14, width: '60%' }} />
            <div className="pulse-skeleton-block" style={{ ...block, height: 11, width: '35%' }} />
          </div>
        </div>
      ))}
    </div>
  )
}

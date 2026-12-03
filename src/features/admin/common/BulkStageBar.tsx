import { useState } from 'react'
import { supabase } from '@/core/supabase'
import { getPulseTheme } from '@/shared/theme/premiumTheme'
import LiquidGlassCard from '@/shared/ui/glass/liquid-glass-card'
import Button from '@/shared/ui/controls/Button'
import { inStyle as adminInStyle } from '@/features/admin/common/adminStyles'
import { syncContentVersions } from '@/services/content/contentVersions'
import { plural } from '@/shared/utils/format'
import type { StageOption } from '@/features/admin/common/useStageOptions'

interface BulkStageBarProps {
  dark: boolean
  kind: 'question' | 'flashcard' | 'summary' | 'file'
  ids: string[]
  stageOptions: StageOption[]
  showMessage: (message: string) => void
  onDone: () => void
  onClear: () => void
}

// Bar shown while rows are selected: adds or removes one exam stage on all of them at once.
export default function BulkStageBar({ dark, kind, ids, stageOptions, showMessage, onDone, onClear }: BulkStageBarProps) {
  const pt = getPulseTheme(dark)
  const inStyle = adminInStyle(pt, dark)
  const [stage, setStage] = useState('')
  const [busy, setBusy] = useState(false)

  if (ids.length === 0) return null

  // Adds the chosen stage to the selected rows, or removes it from them.
  async function apply(add: boolean) {
    if (busy) return
    if (!stage) return showMessage('❌ Pick a stage first')
    setBusy(true)
    const { data, error } = await supabase.rpc('admin_bulk_item_stage', { p_kind: kind, p_ids: ids, p_stage: stage, p_add: add })
    setBusy(false)
    if (error) return showMessage('❌ ' + error.message)
    syncContentVersions({ force: true })
    showMessage(`✅ ${plural(data ?? 0, 'item')} updated`)
    onDone()
  }

  return (
    <div style={{ marginBottom: 16 }}>
      <LiquidGlassCard dark={dark} delay={0} style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <span style={{ color: pt.text, fontWeight: 700, fontSize: 13 }}>{ids.length} selected</span>
        <select
          value={stage}
          onChange={e => setStage(e.target.value)}
          aria-label="Stage to change"
          style={{ ...inStyle, marginBottom: 0, marginTop: 0, width: 'auto', flex: '1 1 140px', minWidth: 0 }}
        >
          <option value="">Pick a stage</option>
          {stageOptions.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <Button dark={dark} variant="solid" size="sm" onClick={() => apply(true)} disabled={busy}>Add to stage</Button>
        <Button dark={dark} variant="outline" size="sm" color={pt.danger} onClick={() => apply(false)} disabled={busy}>Remove from stage</Button>
        <Button dark={dark} variant="ghost" size="sm" onClick={onClear} disabled={busy}>Clear</Button>
      </LiquidGlassCard>
    </div>
  )
}

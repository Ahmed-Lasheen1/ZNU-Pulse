import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { getPulseTheme } from '@/shared/theme/premiumTheme'
import { PRESS_TOUCH_DELAY_MS } from '@/shared/theme/tokens'
import LiquidGlassCard from '@/shared/ui/glass/liquid-glass-card'
import PulseGlassRow from '@/shared/ui/glass/PulseGlassRow'
import { useLiquidPress, LiquidPressLens, pressClassName } from '@/shared/ui/glass/liquidPress'
import Collapse from '@/shared/ui/layout/Collapse'

interface SubjectAccordionProps {
  dark: boolean
  // Id of the collapsible panel (referenced by the toggle's aria-controls).
  id: string
  // Accessible name of the panel region.
  label: string
  delay?: number
  icon: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  // Button shown at the right of the header (for example "Practice All").
  action: ReactNode
  // True when the user expanded this subject.
  expanded: boolean
  // Keeps the panel open and the header non-interactive (a page with a single subject).
  forceOpen?: boolean
  onToggle: () => void
  // False when there is nothing to expand, so no panel is rendered at all.
  hasPanel?: boolean
  // True when pressing the header only runs onToggle: no arrow and no panel.
  pressOnly?: boolean
  // Rows shown inside the panel.
  children?: ReactNode
}

// Finds the whole accordion card that a press on its header should stretch.
function findAccordionSurface(handler: HTMLElement) {
  return handler.closest<HTMLElement>('.accordion-press')
}

// Card with a pressable header that expands to rows, or with pressOnly simply opens something.
export default function SubjectAccordion({
  dark, id, label, delay = 0, icon, title, subtitle, action, expanded, forceOpen = false, onToggle, hasPanel = true,
  pressOnly = false, children,
}: SubjectAccordionProps) {
  const pt = getPulseTheme(dark)
  const showPanel = hasPanel && !pressOnly
  const expandable = showPanel && !forceOpen
  const pressable = expandable || pressOnly
  const open = showPanel && (forceOpen || expanded)
  const press = useLiquidPress({ disabled: !pressable, touchDelayMs: PRESS_TOUCH_DELAY_MS, target: findAccordionSurface })

  return (
    <div
      className={`${pressClassName('card')} liquid-press-nohover accordion-press`}
      data-pressed={press.pressed}
      style={{ position: 'relative', borderRadius: 18 }}
    >
      <LiquidGlassCard dark={dark} delay={delay} style={{ padding: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px' }}>
          <button
            type="button"
            {...press.handlers}
            onClick={pressable ? onToggle : undefined}
            aria-expanded={expandable ? open : undefined}
            aria-controls={expandable ? id : undefined}
            disabled={!pressable}
            className="glass-focus-ring"
            style={{
              flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 10,
              background: 'transparent', border: 'none', padding: 0, textAlign: 'left',
              cursor: pressable ? 'pointer' : 'default', font: 'inherit', color: 'inherit',
              borderRadius: 10, userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none',
            }}
          >
            {icon}
            <span style={{ minWidth: 0, flex: 1 }}>
              <div dir="auto" style={{ color: pt.textPrimary, fontWeight: 700, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</div>
              {subtitle && <div style={{ color: pt.textMuted, fontSize: 11.5, marginTop: 1 }}>{subtitle}</div>}
            </span>
            {expandable && (
              <span style={{ display: 'inline-flex', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease', flexShrink: 0 }}>
                <ChevronDown size={16} color={pt.textMuted} />
              </span>
            )}
          </button>
          {action}
        </div>

        {showPanel && (
          <Collapse
            open={open} id={id} label={label}
            panelStyle={{ padding: '0 12px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}
          >
            {children}
          </Collapse>
        )}
      </LiquidGlassCard>
      <LiquidPressLens accent={pt.cobalt} secondary={pt.indigo} strength={0.45} style={{ zIndex: 20 }} />
    </div>
  )
}

// Tappable lesson row inside an accordion panel: a title block on the left and a count or badge on the right.
export function AccordionRow({ dark, onClick, children }: { dark: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <PulseGlassRow dark={dark} radius={12} onClick={onClick}>
      <div style={{ padding: '9px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        {children}
      </div>
    </PulseGlassRow>
  )
}

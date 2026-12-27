import { useEffect, useRef, type ReactNode } from 'react'
import { getPulseTheme, pulseType } from '@/shared/theme/premiumTheme'
import { adaptColor } from '@/shared/theme/adaptColor'
import LiquidGlassCard from '@/shared/ui/glass/liquid-glass-card'
import { ModuleIcon } from '@/shared/icons/medicalIcons'
import { BookIcon } from '@/shared/icons/tool-icons'

export interface DeckSubject {
  id: string
  name: string
  icon?: string | null
  color: string
  // Progress shown by the ring; a total of 0 leaves it empty.
  done: number
  total: number
}

interface SubjectDeckProps {
  dark: boolean
  subjects: DeckSubject[]
  activeId: string
  onSelect: (id: string) => void
  // Button shown at the top of the sheet (for example "Practice All").
  action?: ReactNode
  // Lesson cards of the selected subject.
  children: ReactNode
}

// Circumference of the progress ring (radius 38).
const RING = 2 * Math.PI * 38

// Row of subject spheres with a sheet of the selected subject's lessons underneath.
export default function SubjectDeck({ dark, subjects, activeId, onSelect, action, children }: SubjectDeckProps) {
  const pt = getPulseTheme(dark)
  const trackRef = useRef<HTMLDivElement>(null)
  const active = subjects.find(s => s.id === activeId) ?? subjects[0]

  // Centers the selected sphere by scrolling the row only, never the page.
  useEffect(() => {
    const track = trackRef.current
    const button = track?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!track || !button) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    track.scrollTo({ left: button.offsetLeft - (track.clientWidth - button.offsetWidth) / 2, behavior: reduced ? 'auto' : 'smooth' })
  }, [activeId, subjects.length])

  if (!active) return null

  return (
    <div>
      <style>{`
        .deck-track { position: relative; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; }
        .deck-track::-webkit-scrollbar { display: none; }
        .deck-row { display: flex; align-items: flex-start; gap: 6px; width: max-content; margin: 0 auto; padding: 14px 8px 10px; }
        .deck-item { width: 96px; flex-shrink: 0; background: none; border: none; padding: 0; cursor: pointer; font: inherit; border-radius: 16px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
        .deck-orb { position: relative; width: 72px; height: 72px; transform: translateY(8px) scale(0.9); transition: transform 0.3s cubic-bezier(0.34, 1.4, 0.64, 1); }
        .deck-item[aria-pressed="true"] .deck-orb { transform: scale(1.14); }
        .deck-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; align-items: start; }
        @media (min-width: 720px) { .deck-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        @keyframes deck-in { from { opacity: 0; transform: translateY(8px); } }
        .deck-grid > * { animation: deck-in 0.22s ease-out backwards; }
        ${Array.from({ length: 8 }, (_, i) => `.deck-grid > :nth-child(${i + 2}) { animation-delay: ${(i + 1) * 0.035}s; }`).join('\n')}
        .deck-grid > :nth-child(n + 10) { animation-delay: 0.3s; }
        @media (prefers-reduced-motion: reduce) {
          .deck-orb { transition: none; }
          .deck-grid > * { animation: none; }
        }
      `}</style>

      <div ref={trackRef} className="deck-track" role="group" aria-label="Subjects">
        <div className="deck-row">
          {subjects.map(subject => {
            const selected = subject.id === active.id
            const iconColor = adaptColor(subject.color, dark)
            const share = subject.total > 0 ? subject.done / subject.total : 0
            return (
              <button
                key={subject.id}
                type="button"
                className="deck-item glass-focus-ring"
                aria-pressed={selected}
                aria-label={subject.total > 0 ? `${subject.name}, ${subject.done} of ${subject.total} done` : subject.name}
                onClick={() => onSelect(subject.id)}
              >
                <span className="deck-orb">
                  <span style={{
                    position: 'absolute', inset: 8, borderRadius: '50%',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: `radial-gradient(circle at 32% 28%, ${subject.color}88, ${subject.color}26 55%, ${subject.color}10), ${pt.surface}`,
                    boxShadow: selected ? `0 0 28px ${subject.color}88` : 'none',
                  }}>
                    {subject.icon
                      ? <ModuleIcon value={subject.icon} size={28} color={iconColor} />
                      : <BookIcon size={28} color={iconColor} />}
                  </span>
                  <svg viewBox="0 0 84 84" aria-hidden style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}>
                    <circle cx="42" cy="42" r="38" fill="none" stroke={`${subject.color}33`} strokeWidth="4" />
                    {share > 0 && (
                      <circle
                        cx="42" cy="42" r="38" fill="none" stroke={subject.color} strokeWidth="4"
                        strokeLinecap="round" strokeDasharray={`${RING * share} ${RING}`}
                      />
                    )}
                  </svg>
                </span>
                <span style={{
                  color: selected ? pt.textPrimary : pt.textMuted, fontWeight: 800,
                  fontSize: selected ? 14 : 12, lineHeight: 1.25, overflowWrap: 'anywhere',
                }}>{subject.name}</span>
              </button>
            )
          })}
        </div>
      </div>

      <LiquidGlassCard dark={dark} delay={0} style={{ padding: 12, borderTop: `2px solid ${active.color}` }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '2px 4px 12px' }}>
          <h3 style={{ ...pulseType.cardTitle, fontSize: 17, color: pt.textPrimary, margin: 0, minWidth: 0 }}>{active.name}</h3>
          {action}
        </div>
        {/* Keyed by subject so the entrance replays on every switch. */}
        <div key={active.id} className="deck-grid">{children}</div>
      </LiquidGlassCard>
    </div>
  )
}

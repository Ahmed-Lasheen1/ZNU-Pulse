import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { getPulseTheme, pulseFonts, pulseType } from '@/shared/theme/premiumTheme'
import { usePrefersReducedMotion } from '@/shared/hooks/usePrefersReducedMotion'

// Duration of one flip: the top leaf folds down, then the bottom leaf unfolds (0.3s each).
const FLIP_MS = 600

export interface FlipUnitData {
  key: string
  value: number
  label: string
}

interface FlipClockProps {
  dark: boolean
  units: FlipUnitData[]
  // Color of the labels under the tiles; defaults to the muted text color.
  labelColor?: string
}

// One two-digit tile: shows the new number on top, the old one below, and flips between them when the number changes.
function FlipCard({ text, reduced }: { text: string; reduced: boolean }) {
  const [prev, setPrev] = useState<string | null>(null)
  const lastRef = useRef(text)

  // Starts a flip whenever the number changes (skipped when the user prefers reduced motion).
  useEffect(() => {
    if (lastRef.current === text) return
    const old = lastRef.current
    lastRef.current = text
    if (!reduced) setPrev(old)
  }, [text, reduced])

  // Ends the flip once its animation has finished.
  useEffect(() => {
    if (prev === null) return
    const timer = setTimeout(() => setPrev(null), FLIP_MS)
    return () => clearTimeout(timer)
  }, [prev])

  return (
    <div className="flip-card" aria-hidden>
      <div className="fc-half fc-top"><span>{text}</span></div>
      <div className="fc-half fc-bottom"><span>{prev ?? text}</span></div>
      {prev !== null && (
        <>
          <div key={`top-${prev}`} className="fc-half fc-top fc-leaf-top"><span>{prev}</span></div>
          <div key={`bottom-${text}`} className="fc-half fc-bottom fc-leaf-bottom"><span>{text}</span></div>
        </>
      )}
      <div className="fc-line" />
    </div>
  )
}

// Row of flip tiles with a label under each one (for example days, hours, minutes and seconds).
export default function FlipClock({ dark, units, labelColor }: FlipClockProps) {
  const pt = getPulseTheme(dark)
  const reduced = usePrefersReducedMotion()

  // Colors of the tiles come from the theme, so both color modes match the rest of the app.
  const vars = {
    '--fc-top-bg': pt.surfaceRaised,
    '--fc-bottom-bg': dark ? pt.surfaceFlat : pt.canvasAlt,
    '--fc-ink': pt.textPrimary,
    '--fc-line': dark ? 'rgba(0,0,0,0.5)' : 'rgba(6,43,80,0.28)',
    '--fc-shadow': dark ? '0 6px 16px rgba(0,0,0,0.35)' : '0 6px 16px rgba(37,60,97,0.18)',
    '--fc-count': units.length,
    fontFamily: pulseFonts.display,
  } as CSSProperties

  return (
    <div className="flip-clock" style={vars}>
      <style>{`
        .flip-clock { display: grid; grid-template-columns: repeat(var(--fc-count), minmax(0, 1fr)); gap: clamp(8px, 2vw, 16px); }
        .flip-unit { display: flex; flex-direction: column; align-items: center; gap: 8px; min-width: 0; }
        .flip-card {
          --fc-h: clamp(64px, 15vw, 96px);
          position: relative; width: 100%; height: var(--fc-h); perspective: 700px;
          border-radius: 12px; box-shadow: var(--fc-shadow); font-variant-numeric: tabular-nums;
        }
        .fc-half { position: absolute; left: 0; right: 0; height: 50%; overflow: hidden; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
        .fc-top { top: 0; border-radius: 12px 12px 0 0; background: var(--fc-top-bg); }
        .fc-bottom { bottom: 0; border-radius: 0 0 12px 12px; background: var(--fc-bottom-bg); }
        .fc-half span {
          position: absolute; left: 0; right: 0; height: var(--fc-h); line-height: var(--fc-h);
          text-align: center; font-size: calc(var(--fc-h) * 0.58); font-weight: 800; color: var(--fc-ink);
        }
        .fc-top span { top: 0; }
        .fc-bottom span { top: calc(var(--fc-h) / -2); }
        .fc-leaf-top { z-index: 2; transform-origin: bottom; animation: fcTop 300ms ease-in both; }
        .fc-leaf-bottom { z-index: 2; transform-origin: top; animation: fcBottom 300ms ease-out 300ms both; }
        .fc-line { position: absolute; left: 0; right: 0; top: 50%; height: 2px; margin-top: -1px; background: var(--fc-line); z-index: 3; }
        @keyframes fcTop { from { transform: rotateX(0deg); } to { transform: rotateX(-90deg); } }
        @keyframes fcBottom { from { transform: rotateX(90deg); } to { transform: rotateX(0deg); } }
        @media (prefers-reduced-motion: reduce) {
          .fc-leaf-top, .fc-leaf-bottom { display: none; }
        }
      `}</style>

      {units.map(unit => (
        <div key={unit.key} className="flip-unit">
          <FlipCard text={String(unit.value).padStart(2, '0')} reduced={reduced} />
          <span style={{ ...pulseType.sectionLabel, fontSize: 10.5, color: labelColor ?? pt.textMuted }}>{unit.label}</span>
        </div>
      ))}
    </div>
  )
}

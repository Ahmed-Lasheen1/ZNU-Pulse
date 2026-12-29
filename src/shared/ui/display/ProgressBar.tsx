import type { CSSProperties } from 'react'
import { RADIUS } from '@/shared/theme/tokens'

interface ProgressBarProps {
  // Percentage from 0 to 100.
  value: number
  // Accessible name.
  label: string
  height: number
  track: string
  fill: string
  // Seconds the fill takes to move.
  duration?: number
  style?: CSSProperties
}

// Rounded horizontal progress bar.
export default function ProgressBar({ value, label, height, track, fill, duration = 0.4, style }: ProgressBarProps) {
  return (
    <div
      role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}
      style={{ height, borderRadius: RADIUS.pill, overflow: 'hidden', background: track, ...style }}
    >
      <div style={{ height: '100%', width: `${value}%`, borderRadius: RADIUS.pill, background: fill, transition: `width ${duration}s ease` }} />
    </div>
  )
}

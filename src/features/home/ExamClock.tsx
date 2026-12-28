import { DIGITS } from '@/features/home/examGlyphs'

// Left edge of each of the six digits, and the centers of the two colons.
const DIGIT_X = [568, 614, 690, 736, 812, 858]
const COLON_X = [672, 794]
const UNIT_X = [612, 734, 856]
const DIGIT_SCALE = 0.44

interface ExamClockProps {
  // Time left in milliseconds.
  left: number
  ink: string
  color: string
  animate: boolean
}

// Splits the remaining time into six digits: hours, minutes, seconds.
function clockDigits(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
    .map(n => String(n).padStart(2, '0'))
    .join('')
    .split('')
    .map(Number)
}

// Handwritten live clock: a light runs through the digits, and a changed digit pumps as it is rewritten.
export default function ExamClock({ left, ink, color, animate }: ExamClockProps) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <style>{`
        .clock-pump { animation: clockPump 0.55s ease-out; transform-box: fill-box; transform-origin: center; }
        .clock-write { stroke-dasharray: 1 2; animation: clockWrite 0.45s ease-out; }
        .clock-light { stroke-dasharray: 0.22 0.78; animation: clockLight 1.6s linear infinite; }
        .clock-beat { animation: clockBeat 1s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
        @keyframes clockPump { 0% { transform: scale(0.7) } 30% { transform: scale(1.28) } 50% { transform: scale(0.96) } 70% { transform: scale(1.1) } 100% { transform: scale(1) } }
        @keyframes clockWrite { from { stroke-dashoffset: 1 } to { stroke-dashoffset: 0 } }
        @keyframes clockLight { from { stroke-dashoffset: 1 } to { stroke-dashoffset: 0 } }
        @keyframes clockBeat { 0%,100% { transform: scale(1) } 15% { transform: scale(1.5) } 30% { transform: scale(1) } }
      `}</style>

      {/* Invisible area that makes the whole clock easy to tap. */}
      <rect x="560" y="255" width="360" height="145" fill="transparent" />

      {clockDigits(left).map((digit, i) => (
        <g key={i} transform={`translate(${DIGIT_X[i]} 272) scale(${DIGIT_SCALE})`}>
          {/* Keyed by value, so a new digit pumps and writes itself. */}
          <g key={digit} className={animate ? 'clock-pump' : undefined}>
            <path d={DIGITS[digit]} stroke={ink} strokeWidth="17" pathLength="1" className={animate ? 'clock-write' : undefined} />
          </g>
          {/* The light keeps its place when the digit changes; the delay makes it travel left to right. */}
          {animate && (
            <path d={DIGITS[digit]} stroke={color} strokeWidth="19" pathLength="1" className="clock-light" style={{ animationDelay: `${i * 0.16 - 1.6}s` }} />
          )}
        </g>
      ))}

      {COLON_X.map(x => (
        <g key={x} className={animate ? 'clock-beat' : undefined} fill={color}>
          <circle cx={x} cy="292" r="6" />
          <circle cx={x} cy="322" r="6" />
        </g>
      ))}

      {['hours', 'min', 'sec'].map((unit, i) => (
        <text key={unit} x={UNIT_X[i]} y="385" textAnchor="middle" fontSize="26" fill={ink} opacity="0.75">{unit}</text>
      ))}
    </g>
  )
}

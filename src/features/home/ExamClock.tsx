import { DIGITS } from '@/features/home/examGlyphs'

// Left edge of each of the six digits, and the centers of the two colons.
const DIGIT_X = [568, 614, 690, 736, 812, 858]
const COLON_X = [672, 794]
const UNIT_X = [612, 734, 856]
const DIGIT_SCALE = 0.44

// Heartbeat (lub-dub) of a changed digit. Two identical keyframes: switching between them restarts the beat
// without remounting the digit, so its writing animation keeps running.
const BEAT_CSS = ['A', 'B']
  .map(n => `
    .clock-digit-${n} { animation: clockDigit${n} 0.55s ease-out; transform-box: fill-box; transform-origin: center; }
    @keyframes clockDigit${n} { 0% { transform: scale(1) } 20% { transform: scale(1.25) } 40% { transform: scale(1) } 60% { transform: scale(1.12) } 100% { transform: scale(1) } }`)
  .join('')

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

// Handwritten live clock: the digits are written in the phase color, in step with the ECG light like the day number.
// The writing classes come from ExamCountdown.
export default function ExamClock({ left, ink, color, animate }: ExamClockProps) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <style>{BEAT_CSS + `
        .clock-beat { animation: clockBeat 1s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
        @keyframes clockBeat { 0%,100% { transform: scale(1) } 15% { transform: scale(1.5) } 30% { transform: scale(1) } }
      `}</style>

      {/* Invisible area that makes the whole clock easy to tap. */}
      <rect x="560" y="255" width="360" height="145" fill="transparent" />

      {/* A changed digit takes over mid-animation, so all six keep writing together. */}
      {clockDigits(left).map((digit, i) => (
        <g key={i} stroke={color} transform={`translate(${DIGIT_X[i]} 272) scale(${DIGIT_SCALE})`}>
          {/* Each step of a countdown flips odd and even (including 0 to 9 and 0 to 5), so every change beats. */}
          <g className={animate ? `clock-digit-${digit % 2 ? 'A' : 'B'}` : undefined}>
            {/* Faint copy keeps the time readable between beats. */}
            <path d={DIGITS[digit]} strokeWidth="15" strokeOpacity="0.55" />
            <path d={DIGITS[digit]} strokeWidth="17" pathLength="1" className={animate ? 'exam-anim exam-write' : undefined} />
          </g>
        </g>
      ))}

      {/* Blinking colons. */}
      {COLON_X.map(x => (
        <g key={x} className={animate ? 'clock-beat' : undefined} fill={color}>
          <circle cx={x} cy="292" r="6" />
          <circle cx={x} cy="322" r="6" />
        </g>
      ))}

      {/* Unit names under each pair. */}
      {['hours', 'min', 'sec'].map((unit, i) => (
        <text key={unit} x={UNIT_X[i]} y="385" textAnchor="middle" fontSize="26" fill={ink} opacity="0.75">{unit}</text>
      ))}
    </g>
  )
}

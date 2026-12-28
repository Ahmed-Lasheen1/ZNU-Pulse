import type { KeyboardEvent } from 'react'
import { ON_BACKGROUND, pulseFonts } from '@/shared/theme/premiumTheme'
import { parseLocalDate } from '@/features/tools/schedule'
import { cairoDaysFromToday, cairoToday, formatExamTime } from '@/shared/utils/cairoTime'
import type { UpcomingExam } from '@/features/home/upcomingExam'
import { CLOCK_WINDOW_MS, useSecondClock } from '@/features/home/examUrgency'

// Handwritten strokes in a 100 x 160 box: a heart (exam day), then the digits 1 to 7.
const GLYPHS = [
  'M50 140C-30 80 10 0 50 50C90 0 130 80 50 140',
  'M25 35L55 10V150',
  'M15 40C20 0 90 0 85 45C82 80 30 110 12 150H90',
  'M15 25C40 -5 90 5 85 40C82 68 55 75 40 75C65 75 92 90 88 115C82 158 30 160 12 130',
  'M70 150V10L10 105H92',
  'M82 10H25L18 75C45 55 90 65 88 108C86 155 30 162 12 132',
  'M75 10C30 30 12 70 14 110C18 165 88 160 86 108C84 65 30 65 16 100',
  'M12 10H88L40 150',
]

// Horizontal centers of the hours, minutes and seconds of the clock.
const CLOCK_X = [630, 760, 890]

interface ExamCountdownProps {
  dark: boolean
  exam: UpcomingExam
  color: string
  // Seconds of one light pass, so the writing stays in step with it.
  seconds: number
  animate: boolean
  onOpen: () => void
}

// Splits the remaining time into two-digit hours, minutes and seconds.
function clockParts(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60].map(n => String(n).padStart(2, '0'))
}

// Month, day and weekday of a calendar date.
function dateParts(date: string) {
  const d = parseLocalDate(date)
  return {
    month: d.toLocaleDateString('en-GB', { month: 'short' }).toUpperCase(),
    day: d.getDate(),
    weekday: d.toLocaleDateString('en-GB', { weekday: 'short' }),
  }
}

// Exam countdown drawn inside the ECG artwork: a calendar leaf, the handwritten days or live clock, and the module.
export default function ExamCountdown({ dark, exam, color, seconds, animate, onOpen }: ExamCountdownProps) {
  const now = useSecondClock(exam)
  const left = exam.startsAt === null ? null : exam.startsAt - now
  const started = left !== null && left <= 0
  const showClock = left !== null && !started && left <= CLOCK_WINDOW_MS
  // Counted from the current time, so the number is right after midnight too.
  const days = Math.max(0, cairoDaysFromToday(exam.date, new Date(now)))
  const glyph = started || days === 0 ? GLYPHS[0] : GLYPHS[days]
  const caption = started ? 'good luck' : days === 0 ? 'exam day' : days === 1 ? 'day left' : 'days left'
  const examDay = dateParts(exam.date)
  const today = dateParts(cairoToday(new Date(now)))
  const time = exam.time ? formatExamTime(exam.time) : ''
  const ink = ON_BACKGROUND.primary
  const anim = (name: string) => (animate ? `exam-anim ${name}` : undefined)

  // Opens the schedule with Enter or Space.
  function handleKeyDown(e: KeyboardEvent) {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    onOpen()
  }

  return (
    <g
      role="button" tabIndex={0} onClick={onOpen} onKeyDown={handleKeyDown}
      className="glass-focus-ring"
      aria-label={`${exam.title}, ${exam.moduleName}, ${examDay.weekday} ${examDay.day} ${examDay.month} ${time}. Open schedule`}
      style={{ cursor: 'pointer', fontFamily: pulseFonts.display, ['--exam-t' as string]: `${seconds}s` }}
    >
      <style>{`
        .exam-anim { animation: var(--exam-t) linear infinite; }
        .exam-write { stroke-dasharray: 1 2; animation-name: examWrite; }
        .exam-burst { animation-name: examBurst; transform-box: fill-box; transform-origin: center; }
        .exam-flip { animation-name: examFlip; transform-box: fill-box; transform-origin: 50% 0; }
        .exam-old { animation-name: examOld; }
        .exam-tick { animation: examTick 0.45s ease-out; transform-box: fill-box; transform-origin: center; }
        @keyframes examWrite { 0%,33% { stroke-dashoffset: 1; opacity: 0 } 34% { opacity: 1 } 58%,92% { stroke-dashoffset: 0; opacity: 1 } 100% { stroke-dashoffset: 0; opacity: 0 } }
        @keyframes examBurst { 0%,32% { transform: scale(0.3); opacity: 0 } 34% { opacity: 1 } 50%,100% { transform: scale(2.6); opacity: 0 } }
        @keyframes examFlip { 0%,38% { transform: scaleY(0) } 46% { transform: scaleY(1.08) } 50%,92% { transform: scaleY(1) } 100% { transform: scaleY(0) } }
        @keyframes examOld { 0%,38% { opacity: 1 } 44%,95% { opacity: 0 } 100% { opacity: 1 } }
        @keyframes examTick { from { opacity: 0.25; transform: translateY(-14px) } }
      `}</style>

      {/* Ring sent out from the peak when the light reaches it. */}
      {animate && <circle className="exam-anim exam-burst" cx="527" cy="191" r="34" fill="none" stroke={color} strokeWidth="5" />}

      {/* Calendar leaf that flips from today to the exam date. */}
      <g textAnchor="middle" fontWeight={700}>
        <rect x="170" y="200" width="170" height="180" rx="22" fill={dark ? '#1b3157' : '#ffffff'} stroke={color} strokeOpacity="0.4" strokeWidth="2" />
        {animate && (
          <g className="exam-anim exam-old" fill={ink} opacity="0.7">
            <text x="255" y="260" fontSize="30">Today</text>
            <text x="255" y="345" fontSize="76">{today.day}</text>
          </g>
        )}
        <g className={anim('exam-flip')}>
          <rect x="170" y="200" width="170" height="180" rx="22" fill="#f4f9ff" />
          <path d="M170 254V222Q170 200 192 200H318Q340 200 340 222V254Z" fill={color} />
          <text x="255" y="239" fontSize="30" fill="#ffffff">{examDay.month}</text>
          <text x="255" y="330" fontSize="76" fill="#0f1f3a">{examDay.day}</text>
          <text x="255" y="365" fontSize="21" fill="#4a6387">{time ? `${examDay.weekday} · ${time}` : examDay.weekday}</text>
        </g>
        <circle cx="210" cy="200" r="9" fill="#8fa9cc" />
        <circle cx="300" cy="200" r="9" fill="#8fa9cc" />
      </g>

      {showClock ? (
        <g textAnchor="middle" fill={ink} fontWeight={700} style={{ fontVariantNumeric: 'tabular-nums' }}>
          <rect x="570" y="255" width="370" height="145" fill="transparent" />
          {clockParts(left).map((part, i) => (
            // Keyed by value, so each changed number drops in again.
            <text key={`${i}-${part}`} className={animate ? 'exam-tick' : undefined} x={CLOCK_X[i]} y="335" fontSize="72">{part}</text>
          ))}
          <text x="695" y="328" fontSize="60">:</text>
          <text x="825" y="328" fontSize="60">:</text>
          {['hours', 'min', 'sec'].map((unit, i) => (
            <text key={unit} x={CLOCK_X[i]} y="385" fontSize="26" opacity="0.75">{unit}</text>
          ))}
        </g>
      ) : (
        <g fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round">
          <rect x="620" y="180" width="180" height="260" fill="transparent" stroke="none" />
          <g transform="translate(640 185) scale(1.25)">
            {/* Faint copy keeps the number readable between beats. */}
            <path d={glyph} strokeWidth="11" strokeOpacity="0.25" />
            <path d={glyph} className={anim('exam-write')} pathLength="1" strokeWidth="13" />
          </g>
          <text x="702" y="425" textAnchor="middle" fontSize="30" fill={ink} stroke="none">{caption}</text>
        </g>
      )}

      {/* Exam and module names, wrapping when long. */}
      <foreignObject x="200" y="735" width="654" height="160">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center' }}>
          <span dir="auto" style={{ background: color, color: dark ? '#0f1f3a' : '#ffffff', borderRadius: 999, padding: '4px 26px', fontSize: 27, fontWeight: 800 }}>{exam.title}</span>
          <span dir="auto" style={{ color: ink, fontSize: 32, fontWeight: 700, lineHeight: 1.2 }}>{exam.moduleName}</span>
        </div>
      </foreignObject>
    </g>
  )
}

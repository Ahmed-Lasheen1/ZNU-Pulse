import type { KeyboardEvent } from 'react'
import { ON_BACKGROUND, pulseFonts } from '@/shared/theme/premiumTheme'
import { parseLocalDate } from '@/features/tools/schedule'
import { cairoDaysFromToday, cairoToday, formatExamTime } from '@/shared/utils/cairoTime'
import type { UpcomingExam } from '@/features/home/upcomingExam'
import { CLOCK_WINDOW_MS, useSecondClock } from '@/features/home/examUrgency'
import ExamClock from '@/features/home/ExamClock'
import { DIGITS, HEART } from '@/features/home/examGlyphs'

interface ExamCountdownProps {
  dark: boolean
  exam: UpcomingExam
  color: string
  // Seconds of one light pass, so the writing stays in step with it.
  seconds: number
  animate: boolean
  onOpen: () => void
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
  const glyph = started || days === 0 ? HEART : DIGITS[days]
  const caption = started ? 'good luck' : days === 0 ? 'exam day' : days === 1 ? 'day left' : 'days left'
  const examDay = dateParts(exam.date)
  const today = dateParts(cairoToday(new Date(now)))
  const time = exam.time ? formatExamTime(exam.time) : ''
  const ink = ON_BACKGROUND.primary
  // Glass pane: a light-to-clear fill with a bright rim.
  const glassTop = dark ? 0.24 : 0.85
  const glassBottom = dark ? 0.07 : 0.45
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
        @keyframes examWrite { 0%,33% { stroke-dashoffset: 1; opacity: 0 } 34% { opacity: 1 } 58%,92% { stroke-dashoffset: 0; opacity: 1 } 100% { stroke-dashoffset: 0; opacity: 0 } }
        @keyframes examBurst { 0%,32% { transform: scale(0.3); opacity: 0 } 34% { opacity: 1 } 50%,100% { transform: scale(2.6); opacity: 0 } }
        @keyframes examFlip { 0%,38% { transform: scaleY(0) } 46% { transform: scaleY(1.08) } 50%,92% { transform: scaleY(1) } 100% { transform: scaleY(0) } }
        @keyframes examOld { 0%,30% { opacity: 1 } 38%,95% { opacity: 0 } 100% { opacity: 1 } }
      `}</style>

      {/* Ring sent out from the peak when the light reaches it. */}
      {animate && <circle className="exam-anim exam-burst" cx="527" cy="191" r="34" fill="none" stroke={color} strokeWidth="5" />}

      {/* Glass calendar leaf that flips from today to the exam date. */}
      <defs>
        <linearGradient id="examGlass" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity={glassTop} />
          <stop offset="1" stopColor="#ffffff" stopOpacity={glassBottom} />
        </linearGradient>
        <linearGradient id="examRim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.15" />
          <stop offset="1" stopColor={color} stopOpacity="0.8" />
        </linearGradient>
      </defs>
      <g textAnchor="middle" fontWeight={700}>
        <rect x="170" y="200" width="170" height="180" rx="30" fill="url(#examGlass)" stroke="url(#examRim)" strokeWidth="3" />
        {animate && (
          <g className="exam-anim exam-old" fill={ink} opacity="0.8">
            <text x="255" y="260" fontSize="30">Today</text>
            <text x="255" y="345" fontSize="76">{today.day}</text>
          </g>
        )}
        <g className={anim('exam-flip')}>
          <path d="M170 254V230Q170 200 200 200H310Q340 200 340 230V254Z" fill={color} fillOpacity="0.55" />
          <text x="255" y="239" fontSize="30" fill="#ffffff">{examDay.month}</text>
          <text x="255" y="330" fontSize="76" fill={ink}>{examDay.day}</text>
          <text x="255" y="365" fontSize="21" fill={ink} opacity="0.75">{time ? `${examDay.weekday} · ${time}` : examDay.weekday}</text>
        </g>
        {/* Reflection across the upper half. */}
        <path d="M178 228Q180 208 200 207H310Q330 208 332 228Q260 244 178 282Z" fill="#ffffff" opacity="0.12" pointerEvents="none" />
        <circle cx="210" cy="200" r="9" fill="url(#examGlass)" stroke="url(#examRim)" strokeWidth="3" />
        <circle cx="300" cy="200" r="9" fill="url(#examGlass)" stroke="url(#examRim)" strokeWidth="3" />
      </g>

      {showClock ? (
        <ExamClock left={left} ink={ink} color={color} animate={animate} />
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

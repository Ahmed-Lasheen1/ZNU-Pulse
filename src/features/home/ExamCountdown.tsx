import type { KeyboardEvent } from 'react'
import { ON_BACKGROUND, pulseFonts } from '@/shared/theme/premiumTheme'
import { cairoDaysFromToday, cairoToday, formatExamTime } from '@/shared/utils/cairoTime'
import type { UpcomingExam } from '@/features/home/upcomingExam'
import { CLOCK_WINDOW_MS, useSecondClock } from '@/features/home/examUrgency'
import ExamClock from '@/features/home/ExamClock'
import ExamCalendar, { dateParts } from '@/features/home/ExamCalendar'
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

// Exam countdown drawn inside the ECG artwork: the glass calendar, the handwritten days or live clock, and the module.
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
  const time = exam.time ? formatExamTime(exam.time) : ''
  const ink = ON_BACKGROUND.primary
  // Adds the looping animation class only when motion is allowed.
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
      {/* Looping styles of the burst ring and the handwritten digits (day number and clock). */}
      <style>{`
        .exam-anim { animation: var(--exam-t) linear infinite; }
        .exam-write { stroke-dasharray: 1 2; animation-name: examWrite; }
        .exam-burst { animation-name: examBurst; transform-box: fill-box; transform-origin: center; }
        /* The colored line writes the digits in from the path's start, holds, then runs out through its end. */
        @keyframes examWrite { 0%,33% { stroke-dashoffset: 1; opacity: 0 } 34% { opacity: 1 } 58%,72% { stroke-dashoffset: 0 } 99% { stroke-dashoffset: -1; opacity: 1 } 100% { stroke-dashoffset: -1; opacity: 0 } }
        @keyframes examBurst { 0%,32% { transform: scale(0.3); opacity: 0 } 34% { opacity: 1 } 50%,100% { transform: scale(2.6); opacity: 0 } }
      `}</style>

      {/* Ring sent out from the peak when the light reaches it. */}
      {animate && <circle className="exam-anim exam-burst" cx="527" cy="191" r="34" fill="none" stroke={color} strokeWidth="5" />}

      <ExamCalendar
        dark={dark} color={color} animate={animate}
        examDate={exam.date} todayDate={cairoToday(new Date(now))} time={time}
      />

      {/* Time left: the live clock near the start, otherwise the handwritten day count.
          Shifted right and up so it stays clear of the ECG line. */}
      <g transform="translate(26 -18)">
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
      </g>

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

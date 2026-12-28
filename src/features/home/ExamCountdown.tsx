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

interface CalendarPageProps {
  // Solid paper color, so the page underneath never shows through.
  paper: string
  // Header band color and the text color on it.
  band: string
  bandInk: string
  // Text color on the paper.
  ink: string
  header: string
  day: number
  footer: string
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

// One solid calendar page with a glass sheen: header band, day number and footer line.
function CalendarPage({ paper, band, bandInk, ink, header, day, footer }: CalendarPageProps) {
  return (
    <>
      <rect x="170" y="200" width="170" height="180" rx="30" fill={paper} />
      <rect x="170" y="200" width="170" height="180" rx="30" fill="url(#examGlass)" stroke="url(#examRim)" strokeWidth="3" />
      <path d="M170 254V230Q170 200 200 200H310Q340 200 340 230V254Z" fill={band} />
      <text x="255" y="239" fontSize="30" fill={bandInk}>{header}</text>
      <text x="255" y="330" fontSize="76" fill={ink}>{day}</text>
      <text x="255" y="365" fontSize="21" fill={ink} opacity="0.75">{footer}</text>
      {/* Reflection across the upper half. */}
      <path d="M178 228Q180 208 200 207H310Q330 208 332 228Q260 244 178 282Z" fill="#ffffff" opacity="0.12" pointerEvents="none" />
    </>
  )
}

// Exam countdown drawn inside the ECG artwork: a tear-off calendar, the handwritten days or live clock, and the module.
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
  // Calendar page colors.
  const paper = dark ? '#1e3356' : '#ffffff'
  const pageInk = dark ? '#ffffff' : '#0f1f3a'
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
      {/* The page tears every second light pass, so the exam date stays readable. */}
      <style>{`
        .exam-anim { animation: var(--exam-t) linear infinite; }
        .exam-write { stroke-dasharray: 1 2; animation-name: examWrite; }
        .exam-burst { animation-name: examBurst; transform-box: fill-box; transform-origin: center; }
        .exam-tear { animation-name: examTear; animation-duration: calc(var(--exam-t) * 2); transform-box: fill-box; transform-origin: 15% 0; }
        @keyframes examWrite { 0%,33% { stroke-dashoffset: 1; opacity: 0 } 34% { opacity: 1 } 58%,92% { stroke-dashoffset: 0; opacity: 1 } 100% { stroke-dashoffset: 0; opacity: 0 } }
        @keyframes examBurst { 0%,32% { transform: scale(0.3); opacity: 0 } 34% { opacity: 1 } 50%,100% { transform: scale(2.6); opacity: 0 } }
        @keyframes examTear {
          0%,17% { transform: translate(0,0) rotate(0deg) scale(1,1); animation-timing-function: ease-out }
          21% { transform: translate(0,0) rotate(8deg) scale(1,1); animation-timing-function: ease-in }
          32% { transform: translate(36px,160px) rotate(55deg) scale(0,0) }
          78% { transform: translate(0,0) rotate(0deg) scale(1,0); animation-timing-function: ease-out }
          86% { transform: translate(0,0) rotate(0deg) scale(1,1.05) }
          90%,100% { transform: translate(0,0) rotate(0deg) scale(1,1) }
        }
      `}</style>

      {/* Ring sent out from the peak when the light reaches it. */}
      {animate && <circle className="exam-anim exam-burst" cx="527" cy="191" r="34" fill="none" stroke={color} strokeWidth="5" />}

      {/* Calendar: the exam date underneath, today's page tearing off on top. */}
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
        <CalendarPage
          paper={paper} ink={pageInk} band={color} bandInk={dark ? '#0f1f3a' : '#ffffff'}
          header={examDay.month} day={examDay.day} footer={time ? `${examDay.weekday} · ${time}` : examDay.weekday}
        />
        {animate && (
          <g className="exam-anim exam-tear">
            <CalendarPage
              paper={paper} ink={pageInk} band="#475569" bandInk="#ffffff"
              header="TODAY" day={today.day} footer={today.weekday}
            />
          </g>
        )}
        {/* Solid binder rings, drawn last so the pages pass underneath. */}
        {[210, 300].map(x => (
          <circle key={x} cx={x} cy="200" r="9" fill="#cbd5e1" stroke="#64748b" strokeWidth="3" />
        ))}
      </g>

      {/* Time left: the live clock near the start, otherwise the handwritten day count. */}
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

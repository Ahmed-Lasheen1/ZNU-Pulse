import { parseLocalDate } from '@/features/tools/schedule'

// Top line of the calendar; pages hang, flip and tear from here.
const TOP_Y = 200
// Where a torn page pivots: on the top line, near its left ring.
const TEAR_ORIGIN = `195px ${TOP_Y}px`

// One loop takes two light passes: the exam page rests, tears off to show today, then flips back down over it.
const CALENDAR_CSS = `
  .exam-cal-tear, .exam-cal-today { animation: calc(var(--exam-t) * 2) linear infinite; }
  .exam-cal-tear { animation-name: examCalTear; transform-origin: ${TEAR_ORIGIN}; }
  .exam-cal-today { animation-name: examCalToday; }
  @keyframes examCalTear {
    0%,46% { transform: translate(0,0) rotate(0deg) scale(1,1); animation-timing-function: ease-out }
    50% { transform: translate(0,0) rotate(8deg) scale(1,1); animation-timing-function: ease-in }
    60% { transform: translate(36px,160px) rotate(55deg) scale(0,0) }
    60.1%,82% { transform: translate(0,0) rotate(0deg) scale(1,0); animation-timing-function: ease-out }
    90% { transform: translate(0,0) rotate(0deg) scale(1,1.05) }
    94%,100% { transform: translate(0,0) rotate(0deg) scale(1,1) }
  }
  /* Today is hidden while the exam page covers it, so the two never show through each other. */
  @keyframes examCalToday { 0%,52% { opacity: 0 } 62%,80% { opacity: 1 } 84%,100% { opacity: 0 } }
`

interface CalendarPageProps {
  // Header band color and the text color on it.
  band: string
  bandInk: string
  // Text color on the glass.
  ink: string
  header: string
  day: number
  footer: string
}

interface ExamCalendarProps {
  dark: boolean
  // Urgency color of the exam page header and rim.
  color: string
  // Exam and current dates as YYYY-MM-DD.
  examDate: string
  todayDate: string
  // Formatted start time, or an empty string.
  time: string
  animate: boolean
}

// Month, day and weekday of a calendar date.
export function dateParts(date: string) {
  const d = parseLocalDate(date)
  return {
    month: d.toLocaleDateString('en-GB', { month: 'short' }).toUpperCase(),
    day: d.getDate(),
    weekday: d.toLocaleDateString('en-GB', { weekday: 'short' }),
  }
}

// One clear glass calendar page: header band, day number and footer line.
function CalendarPage({ band, bandInk, ink, header, day, footer }: CalendarPageProps) {
  return (
    <>
      <rect x="170" y={TOP_Y} width="170" height="180" rx="30" fill="url(#examGlass)" stroke="url(#examRim)" strokeWidth="3" />
      <path d="M170 254V230Q170 200 200 200H310Q340 200 340 230V254Z" fill={band} />
      <text x="255" y="239" fontSize="30" fill={bandInk}>{header}</text>
      <text x="255" y="330" fontSize="76" fill={ink}>{day}</text>
      <text x="255" y="365" fontSize="21" fill={ink} opacity="0.75">{footer}</text>
      {/* Reflection across the upper half. */}
      <path d="M178 228Q180 208 200 207H310Q330 208 332 228Q260 244 178 282Z" fill="#ffffff" opacity="0.12" pointerEvents="none" />
    </>
  )
}

// Glass tear-off calendar: the exam page on top, today underneath.
export default function ExamCalendar({ dark, color, examDate, todayDate, time, animate }: ExamCalendarProps) {
  const exam = dateParts(examDate)
  const today = dateParts(todayDate)
  const ink = dark ? '#ffffff' : '#0f1f3a'

  return (
    <g textAnchor="middle" fontWeight={700}>
      <style>{CALENDAR_CSS}</style>
      <defs>
        {/* Light-to-clear fill of the glass pages. */}
        <linearGradient id="examGlass" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity={dark ? 0.14 : 0.55} />
          <stop offset="1" stopColor="#ffffff" stopOpacity={dark ? 0.04 : 0.25} />
        </linearGradient>
        <linearGradient id="examRim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.15" />
          <stop offset="1" stopColor={color} stopOpacity="0.8" />
        </linearGradient>
      </defs>

      {/* Today's page, seen only once the exam page has torn off; skipped when motion is off. */}
      {animate && (
        <g className="exam-cal-today">
          <CalendarPage band="#475569" bandInk="#ffffff" ink={ink} header="TODAY" day={today.day} footer={today.weekday} />
        </g>
      )}

      <g className={animate ? 'exam-cal-tear' : undefined}>
        <CalendarPage
          band={color} bandInk={dark ? '#0f1f3a' : '#ffffff'} ink={ink}
          header={exam.month} day={exam.day} footer={time ? `${exam.weekday} · ${time}` : exam.weekday}
        />
      </g>

      {/* Solid binder rings, drawn last so the pages pass underneath. */}
      {[210, 300].map(x => (
        <circle key={x} cx={x} cy={TOP_Y} r="9" fill="#cbd5e1" stroke="#64748b" strokeWidth="3" />
      ))}
    </g>
  )
}

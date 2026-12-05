import { getAdminClient, sendToSubscriptions, requireCronSecret, fetchAllRows, safeHandler } from '../_lib/webpush.js'
import { cairoDaysFromToday, isExamSlotPast, isValidExamTime, formatExamTime } from '../../src/shared/utils/cairoTime.js'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Returns the earliest exam date within the next two Cairo days (today included) that has not started yet, or null.
function nearestReminderDate(schedule, now) {
  const soon = (schedule.dates || []).filter((date) => {
    const diffDays = cairoDaysFromToday(date, now)
    if (diffDays < 0 || diffDays > 2) return false
    const saved = schedule.exam_times?.[date]
    const time = isValidExamTime(saved) ? saved : null
    return !isExamSlotPast({ date, time }, now.getTime())
  }).sort()
  return soon[0] ?? null
}

// Formats a YYYY-MM-DD exam date as text such as "Sun, Oct 22".
function formatExamDate(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number)
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return `${WEEKDAYS[weekday]}, ${MONTHS[month - 1]} ${day}`
}

// Builds one reminder line: module, exam name, date and (when set) start time.
function examLine(schedule, date) {
  const moduleName = schedule.modules?.name
  const time = formatExamTime(schedule.exam_times?.[date])
  return `${moduleName ? `${moduleName}: ` : ''}${schedule.title} on ${formatExamDate(date)}${time ? ` at ${time}` : ''}`
}

// Daily cron: sends one push listing the exams coming up in the next two days.
async function handler(req, res) {
  if (!requireCronSecret(req, res)) return

  const supabase = getAdminClient('exam-reminders')
  if (!supabase) return res.status(500).json({ error: 'Server misconfiguration (missing SUPABASE_URL)' })

  const { data: schedules, error: schedulesError } = await supabase
    .from('schedules')
    .select('title, dates, exam_times, module_id, modules(name)')
    .eq('type', 'exam')
    .not('dates', 'is', null)
  if (schedulesError) return res.status(500).json({ error: 'schedules query: ' + schedulesError.message })

  const now = new Date()
  const upcoming = (schedules || [])
    .map((schedule) => ({ schedule, date: nearestReminderDate(schedule, now) }))
    .filter((item) => item.date)
    .sort((a, b) => a.date.localeCompare(b.date))

  if (upcoming.length === 0) return res.status(200).json({ sent: 0, reason: 'no upcoming exams' })

  // One line per exam, earliest first.
  const body = upcoming.map(({ schedule, date }) => examLine(schedule, date)).join('\n')
  const title = upcoming.length > 1 ? '📝 Upcoming Exams' : '📝 Upcoming Exam'

  const { data: subs, error: subsError } = await fetchAllRows(() =>
    supabase.from('push_subscriptions').select('*').order('id')
  )
  if (subsError) return res.status(500).json({ error: 'push_subscriptions query: ' + subsError.message })

  const { sent } = await sendToSubscriptions(supabase, subs, { title, body, url: '/schedule' })

  return res.status(200).json({ sent, upcomingCount: upcoming.length })
}

export default safeHandler(handler)

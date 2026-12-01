import { getAdminClient, sendToSubscriptions, requireCronSecret, fetchAllRows, safeHandler } from '../_lib/webpush.js'

const DAY_MS = 24 * 60 * 60 * 1000
const EGYPT_TIMEZONE = 'Africa/Cairo'

const cairoDayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: EGYPT_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

// Formats an HH:mm exam time as 12-hour text such as "9:00 AM"; empty when the value is missing or malformed.
function formatExamTime(time) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time || '')
  if (!match) return ''
  const hours = Number(match[1])
  return `${hours % 12 || 12}:${match[2]} ${hours >= 12 ? 'PM' : 'AM'}`
}

// Returns the earliest exam date that falls today or within the next two days (Cairo), or null.
function nearestReminderDate(dates, todayMs) {
  const soon = (dates || []).filter((d) => {
    const diffDays = Math.round((Date.parse(`${d}T00:00:00Z`) - todayMs) / DAY_MS)
    return diffDays >= 0 && diffDays <= 2
  }).sort()
  return soon[0] ?? null
}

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

  const todayMs = Date.parse(`${cairoDayFormatter.format(new Date())}T00:00:00Z`)
  const upcoming = (schedules || [])
    .map((schedule) => ({ schedule, date: nearestReminderDate(schedule.dates, todayMs) }))
    .filter((item) => item.date)

  if (upcoming.length === 0) return res.status(200).json({ sent: 0, reason: 'no upcoming exams' })

  // One line per exam, with its start time when one was set.
  const body = upcoming.map(({ schedule, date }) => {
    const time = formatExamTime(schedule.exam_times?.[date])
    return `${schedule.modules?.name || ''} — ${schedule.title}${time ? ` · ${time}` : ''}`.trim()
  }).join(', ')

  const { data: subs, error: subsError } = await fetchAllRows(() =>
    supabase.from('push_subscriptions').select('*').order('id')
  )
  if (subsError) return res.status(500).json({ error: 'push_subscriptions query: ' + subsError.message })

  const { sent } = await sendToSubscriptions(supabase, subs, { title: '📝 Upcoming Exam', body, url: '/schedule' })

  return res.status(200).json({ sent, upcomingCount: upcoming.length })
}

export default safeHandler(handler)

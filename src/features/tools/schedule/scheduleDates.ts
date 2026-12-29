import type { ExamTimes } from '@/features/tools/schedule/types'
import {
  cairoDaysFromToday, cairoInstant, isExamSlotPast, isValidExamTime,
} from '@/shared/utils/cairoTime'

// The Cairo time logic lives in one shared file (the API functions use it too); re-exported here for the schedule features.
export {
  EGYPT_TIMEZONE, cairoInstant, cairoToday, cairoDaysFromToday, isExamSlotPast, formatExamTime,
} from '@/shared/utils/cairoTime'

// One exam date with its optional start time (HH:mm, Cairo time).
export interface ExamSlot {
  date: string
  time: string | null
}

const MINUTES_PER_DAY = 24 * 60

// Exams with a start time show an exact days/hours/minutes countdown once they are closer than this many days.
const DETAILED_COUNTDOWN_DAYS = 3

// Parses a YYYY-MM-DD string as a local calendar date (used for display formatting only).
export function parseLocalDate(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// Whole days from today (in Cairo) to the given date; negative when it is in the past.
export function daysFromToday(dateStr: string) {
  return cairoDaysFromToday(dateStr)
}

// Short readable date such as "Oct 22".
export function formatShortDate(dateStr: string) {
  return parseLocalDate(dateStr).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

// Relative label such as "Today", "Tomorrow" or "In 5 days".
export function relativeDayLabel(diff: number) {
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  return diff > 0 ? `In ${diff} days` : `${Math.abs(diff)} days ago`
}

// Heading for a planner day: "Today", "Tomorrow", or weekday plus date.
export function formatDayHeading(dateStr: string) {
  const diff = daysFromToday(dateStr)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  return parseLocalDate(dateStr).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}

// Returns the valid HH:mm time saved for a date, or null when there is none.
function examTimeFor(times: ExamTimes | null | undefined, date: string) {
  const time = times?.[date]
  return time && isValidExamTime(time) ? time : null
}

// All dates of an exam with their times, earliest first.
export function examSlots(dates: string[] | null | undefined, times: ExamTimes | null | undefined): ExamSlot[] {
  return [...(dates || [])].sort().map(date => ({ date, time: examTimeFor(times, date) }))
}

// First slot that has not passed yet, or null when all have.
export function nextExamSlot(slots: ExamSlot[], now: number = Date.now()) {
  return slots.find(slot => !isExamSlotPast(slot, now)) ?? null
}

// Sort key for comparing slots across exams: the start time, or the start of the day when there is none.
export function examSlotSortKey(slot: ExamSlot) {
  return cairoInstant(slot.date, slot.time ?? '00:00').getTime()
}

// Countdown label of an upcoming slot. Exams with a start time count down from the real remaining time
// ("In 1d 5h", "In 3h 20m", "In 40 min"); exams without a time can only use calendar days.
export function examCountdownLabel(slot: ExamSlot, now: number = Date.now()) {
  const days = cairoDaysFromToday(slot.date, new Date(now))

  if (!slot.time) {
    return days > 1 ? relativeDayLabel(days) : days === 1 ? 'Tomorrow' : 'Today'
  }

  const minutes = Math.ceil((cairoInstant(slot.date, slot.time).getTime() - now) / 60000)
  if (minutes >= DETAILED_COUNTDOWN_DAYS * MINUTES_PER_DAY) return relativeDayLabel(days)
  if (minutes <= 1) return 'Starting now'

  const wholeDays = Math.floor(minutes / MINUTES_PER_DAY)
  const hours = Math.floor((minutes % MINUTES_PER_DAY) / 60)
  const rest = minutes % 60

  if (wholeDays > 0) return hours === 0 ? `In ${wholeDays}d` : `In ${wholeDays}d ${hours}h`
  if (hours > 0) return rest === 0 ? `In ${hours}h` : `In ${hours}h ${rest}m`
  return `In ${rest} min`
}

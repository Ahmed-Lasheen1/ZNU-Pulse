import type { ExamTimes } from '@/features/tools/schedule/types'

const DAY_MS = 24 * 60 * 60 * 1000

// Time zone in which every exam time is entered and counted down (it follows Egypt's daylight saving rules).
export const EGYPT_TIMEZONE = 'Africa/Cairo'

// Formatters are created once because building an Intl formatter is comparatively slow.
const cairoPartsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: EGYPT_TIMEZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
})

const cairoDayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: EGYPT_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

// One exam date with its optional start time (HH:mm, Cairo time).
export interface ExamSlot {
  date: string
  time: string | null
}

// Parses a YYYY-MM-DD string as a local calendar date.
export function parseLocalDate(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// Whole days from today to the given date (negative when it is in the past).
export function daysFromToday(dateStr: string) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((parseLocalDate(dateStr).getTime() - today.getTime()) / DAY_MS)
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

// Milliseconds Cairo is ahead of UTC at the given instant (3 hours in summer time, 2 otherwise).
function cairoOffsetMs(instant: Date) {
  const parts = cairoPartsFormatter.formatToParts(instant)
  const read = (type: string) => Number(parts.find(part => part.type === type)?.value)
  const wallAsUtc = Date.UTC(read('year'), read('month') - 1, read('day'), read('hour') % 24, read('minute'), read('second'))
  return wallAsUtc - Math.floor(instant.getTime() / 1000) * 1000
}

// Converts a Cairo wall-clock date and time (HH:mm) into the real instant; '24:00' means the start of the next day.
export function cairoInstant(dateStr: string, time: string) {
  const [year, month, day] = dateStr.split('-').map(Number)
  const [hours, minutes] = time.split(':').map(Number)
  const wallClock = Date.UTC(year, month - 1, day, hours, minutes)
  let timestamp = wallClock
  for (let i = 0; i < 2; i += 1) {
    timestamp = wallClock - cairoOffsetMs(new Date(timestamp))
  }
  return new Date(timestamp)
}

// Today's date in Cairo as YYYY-MM-DD.
export function cairoToday(now: Date = new Date()) {
  return cairoDayFormatter.format(now)
}

// Whole calendar days from today (in Cairo) to the given date; negative when it is in the past.
export function cairoDaysFromToday(dateStr: string, now: Date = new Date()) {
  return Math.round((Date.parse(`${dateStr}T00:00:00Z`) - Date.parse(`${cairoToday(now)}T00:00:00Z`)) / DAY_MS)
}

// Returns the valid HH:mm time saved for a date, or null when there is none.
function examTimeFor(times: ExamTimes | null | undefined, date: string) {
  const time = times?.[date]
  return time && TIME_PATTERN.test(time) ? time : null
}

// All dates of an exam with their times, earliest first.
export function examSlots(dates: string[] | null | undefined, times: ExamTimes | null | undefined): ExamSlot[] {
  return [...(dates || [])].sort().map(date => ({ date, time: examTimeFor(times, date) }))
}

// Moment a slot stops counting as upcoming: its start time, or the end of its day when it has no time.
function slotCutoff(slot: ExamSlot) {
  return cairoInstant(slot.date, slot.time ?? '24:00').getTime()
}

// True once the slot has started (with a time) or its day has ended (without one).
export function isExamSlotPast(slot: ExamSlot, now: number = Date.now()) {
  return now >= slotCutoff(slot)
}

// First slot that has not passed yet, or null when all have.
export function nextExamSlot(slots: ExamSlot[], now: number = Date.now()) {
  return slots.find(slot => !isExamSlotPast(slot, now)) ?? null
}

// Sort key for comparing slots across exams: the start time, or the start of the day when there is none.
export function examSlotSortKey(slot: ExamSlot) {
  return cairoInstant(slot.date, slot.time ?? '00:00').getTime()
}

// Formats an HH:mm time as 12-hour text such as "9:00 AM".
export function formatExamTime(time: string) {
  const [hours, minutes] = time.split(':').map(Number)
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours >= 12 ? 'PM' : 'AM'}`
}

// Countdown label of an upcoming slot: calendar days first, then hours and minutes on the exam day when a time is set.
export function examCountdownLabel(slot: ExamSlot, now: number = Date.now()) {
  const days = cairoDaysFromToday(slot.date, new Date(now))
  if (days > 1) return relativeDayLabel(days)
  if (days === 1) return 'Tomorrow'
  if (!slot.time) return 'Today'

  const minutes = Math.ceil((cairoInstant(slot.date, slot.time).getTime() - now) / 60000)
  if (minutes <= 1) return 'Starting now'
  if (minutes < 60) return `In ${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `In ${hours}h` : `In ${hours}h ${rest}m`
}
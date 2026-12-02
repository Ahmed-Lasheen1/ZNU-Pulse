// Cairo time helpers shared by the app (via '@/shared/utils/cairoTime') and the Vercel API functions (relative import).
// Keep this file free of '@/' imports and browser-only APIs so Node can load it directly.

// Time zone in which every exam time and deadline is entered (it follows Egypt's daylight saving rules).
export const EGYPT_TIMEZONE = 'Africa/Cairo'

const DAY_MS = 24 * 60 * 60 * 1000

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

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

// True for a valid HH:mm time.
export function isValidExamTime(time) {
  return typeof time === 'string' && TIME_PATTERN.test(time)
}

// Milliseconds Cairo is ahead of UTC at the given instant (3 hours in summer time, 2 otherwise).
function cairoOffsetMs(instant) {
  const parts = cairoPartsFormatter.formatToParts(instant)
  const read = (type) => Number(parts.find((part) => part.type === type)?.value)
  const wallAsUtc = Date.UTC(read('year'), read('month') - 1, read('day'), read('hour') % 24, read('minute'), read('second'))
  return wallAsUtc - Math.floor(instant.getTime() / 1000) * 1000
}

// Converts a Cairo wall-clock date (YYYY-MM-DD) and time (HH:mm) into the real instant; '24:00' means the end of that day.
export function cairoInstant(dateStr, time) {
  const [year, month, day] = dateStr.split('-').map(Number)
  const [hours, minutes] = time.split(':').map(Number)
  const wallClock = Date.UTC(year, month - 1, day, hours, minutes)
  let timestamp = wallClock
  // Two passes settle the offset even when the time falls near a daylight saving change.
  for (let i = 0; i < 2; i += 1) {
    timestamp = wallClock - cairoOffsetMs(new Date(timestamp))
  }
  return new Date(timestamp)
}

// Today's date in Cairo as YYYY-MM-DD.
export function cairoToday(now = new Date()) {
  return cairoDayFormatter.format(now)
}

// Whole calendar days from today (in Cairo) to the given date; negative when it is in the past.
export function cairoDaysFromToday(dateStr, now = new Date()) {
  return Math.round((Date.parse(`${dateStr}T00:00:00Z`) - Date.parse(`${cairoToday(now)}T00:00:00Z`)) / DAY_MS)
}

// True once the slot has started (with a time) or its day has ended (without one).
/** @param {{ date: string, time: string | null }} slot */
export function isExamSlotPast(slot, now = Date.now()) {
  return now >= cairoInstant(slot.date, slot.time ?? '24:00').getTime()
}

// Formats an HH:mm time as 12-hour text such as "9:00 AM"; empty when the value is missing or malformed.
export function formatExamTime(time) {
  if (!isValidExamTime(time)) return ''
  const [hours, minutes] = time.split(':').map(Number)
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours >= 12 ? 'PM' : 'AM'}`
}

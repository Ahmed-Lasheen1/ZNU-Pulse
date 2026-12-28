import { examSlotSortKey, examSlots } from '@/features/tools/schedule'
import { cairoDaysFromToday, cairoInstant, isExamSlotPast } from '@/shared/utils/cairoTime'

interface ExamScheduleRow {
  id: string
  title: string
  dates?: string[] | null
  exam_times?: Record<string, string> | null
  module_id: string
}

export interface UpcomingExam {
  id: string
  title: string
  moduleId: string
  moduleName: string
  // Whole calendar days left in Cairo (0 on the exam day).
  days: number
  // Exam date (YYYY-MM-DD).
  date: string
  // Start time (HH:mm, Cairo time) when one was set.
  time: string | null
  // Start moment in ms; null when no time was set.
  startsAt: number | null
}

// How long a timed exam stays on screen after it starts.
const STARTED_GRACE_MS = 60 * 60 * 1000

// Picks the exam that starts soonest among the given modules (an exam still to come today or just started counts); null when none is coming up.
export function nextUpcomingExam(
  rows: ExamScheduleRow[],
  modules: { id: string; name: string }[],
  now: number = Date.now()
): UpcomingExam | null {
  let best: UpcomingExam | null = null
  let bestKey = Infinity

  for (const row of rows) {
    const module = modules.find(m => m.id === row.module_id)
    if (!module) continue
    const slot = examSlots(row.dates, row.exam_times)
      .find(s => !isExamSlotPast(s, s.time ? now - STARTED_GRACE_MS : now))
    if (!slot) continue
    const key = examSlotSortKey(slot)
    if (key < bestKey) {
      bestKey = key
      best = {
        id: row.id,
        title: row.title,
        moduleId: module.id,
        moduleName: module.name,
        days: Math.max(0, cairoDaysFromToday(slot.date, new Date(now))),
        date: slot.date,
        time: slot.time,
        startsAt: slot.time ? cairoInstant(slot.date, slot.time).getTime() : null,
      }
    }
  }

  return best
}

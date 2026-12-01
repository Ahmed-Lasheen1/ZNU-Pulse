import { cairoDaysFromToday, examCountdownLabel, examSlotSortKey, examSlots, nextExamSlot } from '@/features/tools/schedule'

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
  // Start time (HH:mm, Cairo time) when one was set.
  time: string | null
  // Ready-to-show countdown such as "In 3 days" or "In 2h 15m".
  label: string
}

// Picks the exam that starts soonest among the given modules (an exam still to come today counts); null when none is coming up.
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
    const slot = nextExamSlot(examSlots(row.dates, row.exam_times), now)
    if (!slot) continue
    const key = examSlotSortKey(slot)
    if (key < bestKey) {
      bestKey = key
      best = {
        id: row.id,
        title: row.title,
        moduleId: module.id,
        moduleName: module.name,
        days: cairoDaysFromToday(slot.date, new Date(now)),
        time: slot.time,
        label: examCountdownLabel(slot, now),
      }
    }
  }

  return best
}

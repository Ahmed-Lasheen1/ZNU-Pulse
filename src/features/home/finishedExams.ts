import { examSlots } from '@/features/tools/schedule'
import { isExamSlotPast } from '@/shared/utils/cairoTime'
import { stagesOf } from '@/services/content/lessonStages'

interface ExamRow {
  module_id: string
  stage?: string | null
  dates?: string[] | null
  exam_times?: Record<string, string> | null
}

interface StagedCard {
  lesson_id?: string | null
  stages?: string[]
}

// Returns a check telling whether a module's card still needs a due reminder, based on the exams already held.
export function dueReminderFilter(
  rows: ExamRow[], moduleId: string, lessonStages: Record<string, string[]>, now: number = Date.now()
) {
  let anyExamHeld = false
  // Stage -> true only when every date of every exam of that stage has passed.
  const finished = new Map<string, boolean>()

  for (const row of rows) {
    if (row.module_id !== moduleId) continue
    const past = examSlots(row.dates, row.exam_times).map(slot => isExamSlotPast(slot, now))
    if (past.length === 0) continue
    if (past.some(Boolean)) anyExamHeld = true
    if (row.stage) finished.set(row.stage, (finished.get(row.stage) ?? true) && past.every(Boolean))
  }

  // Untagged cards stop at the first exam; tagged cards stop once all their stages are finished.
  return (card: StagedCard) => {
    const stages = stagesOf(card, lessonStages).filter((stage: string) => stage !== 'general')
    if (stages.length === 0) return !anyExamHeld
    return !stages.every((stage: string) => finished.get(stage))
  }
}

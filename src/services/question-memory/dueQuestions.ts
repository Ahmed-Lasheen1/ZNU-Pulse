import { useEffect, useState } from 'react'
import { supabase } from '@/core/supabase'
import { cachedQuery, MINUTE } from '@/core/dataCache'
import { fetchExamSchedules } from '@/services/content/homeData'
import { fetchLessonStageMap } from '@/services/content/lessonStages'
import { dueReminderFilter } from '@/features/home/finishedExams'
import { isDue, memoryLevel, useMemory } from '@/services/question-memory/memory'

const COLUMNS = 'id, question, option_a, option_b, option_c, option_d, module_id, subject_id, lesson_id, stages'
// Ids sent per request, to keep the URL short.
const BATCH = 100

// Loads the due questions, leaving out those whose exams are already held. Weak ones come first.
export function useDueQuestions(userId: string | undefined) {
  const rows = useMemory(userId)
  const [due, setDue] = useState<any[] | null>(null)

  useEffect(() => {
    if (!rows) return
    let active = true
    // Fetches question details in batches, then applies the finished-exam rule per module.
    async function load() {
      const dueRows = rows!.filter(isDue).sort((a, b) => a.question_id.localeCompare(b.question_id))
      const levels = new Map(dueRows.map(row => [row.question_id, memoryLevel(row)]))
      const questions: any[] = []
      for (let i = 0; i < dueRows.length; i += BATCH) {
        const ids = dueRows.slice(i, i + BATCH).map(row => row.question_id)
        const { data } = await cachedQuery(
          `user:${userId}:memory-questions:${ids[0]}:${ids.length}`,
          () => supabase.from('questions').select(COLUMNS).in('id', ids),
          { ttl: MINUTE }
        )
        questions.push(...((data as any[] | null) || []))
      }
      const [{ data: exams }, { map: lessonStages }] = await Promise.all([fetchExamSchedules(), fetchLessonStageMap()])
      const filters = new Map<string, ReturnType<typeof dueReminderFilter>>()
      // True while the question's module still has an exam ahead for it.
      const needed = (q: any) => {
        if (!filters.has(q.module_id)) filters.set(q.module_id, dueReminderFilter(exams || [], q.module_id, lessonStages))
        return filters.get(q.module_id)!(q)
      }
      const order: Record<string, number> = { weak: 0, learning: 1, mastered: 2 }
      const next = questions.filter(needed).sort((a, b) => order[levels.get(a.id)!] - order[levels.get(b.id)!])
      if (active) setDue(next.map(q => ({ ...q, level: levels.get(q.id) })))
    }
    if (userId) load()
    return () => { active = false }
  }, [userId, rows])

  return due
}

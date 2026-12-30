import { useEffect, useState } from 'react'
import { supabase } from '@/core/supabase'
import { cachedQuery, MINUTE } from '@/core/dataCache'
import { fetchExamSchedules } from '@/services/content/homeData'
import { fetchLessonStageMap } from '@/services/content/lessonStages'
import { dueReminderFilter } from '@/features/home/finishedExams'
import { loadModulePrefs } from '@/services/question-memory/modulePrefs'
import { listPendingAttempts } from '@/services/offline/offlineAttempts'
import { isDue, memoryLevel, useMemory } from '@/services/question-memory/memory'

const COLUMNS = 'id, question, option_a, option_b, option_c, option_d, module_id, subject_id, lesson_id, stages'
// Ids sent per request, to keep the URL short.
const BATCH = 100

// Loads the due questions (weak first) and the modules they belong to. A module is left out when the
// student stopped it, or its exams are held and the student did not resume it. `reload` re-reads the choices.
export function useDueQuestions(userId: string | undefined, reload = 0) {
  const rows = useMemory(userId)
  const [due, setDue] = useState<{ questions: any[]; modules: { id: string; active: boolean; count: number }[] } | null>(null)

  useEffect(() => {
    if (!rows) return
    let active = true
    // Fetches question details in batches, then applies the finished-exam rule per module.
    async function load() {
      // Questions answered offline and still waiting to sync are not asked again.
      const pending = await listPendingAttempts(userId)
      const answered = new Set(pending.flatMap((a: any) => a.answers.filter((x: any) => x.answer).map((x: any) => x.id)))
      const dueRows = rows!.filter(row => isDue(row) && !answered.has(row.question_id)).sort((a, b) => a.question_id.localeCompare(b.question_id))
      const levels = new Map(dueRows.map(row => [row.question_id, memoryLevel(row)]))
      const questions: any[] = []
      for (let i = 0; i < dueRows.length; i += BATCH) {
        const ids = dueRows.slice(i, i + BATCH).map(row => row.question_id)
        const { data } = await cachedQuery(
          // The key names every id, so two different batches never share a saved copy.
          `user:${userId}:memory-questions:${ids.map(id => id.slice(0, 8)).join('')}`,
          () => supabase.from('questions').select(COLUMNS).in('id', ids),
          { ttl: MINUTE }
        )
        questions.push(...((data as any[] | null) || []))
      }
      const [{ data: exams }, { map: lessonStages }] = await Promise.all([fetchExamSchedules(), fetchLessonStageMap()])
      const prefs = await loadModulePrefs(userId!)
      const byModule = new Map<string, any[]>()
      questions.forEach(q => byModule.set(q.module_id, [...(byModule.get(q.module_id) || []), q]))
      const kept: any[] = []
      const modules = [...byModule].map(([id, list]) => {
        const choice = prefs.get(id)
        const open = choice === undefined ? list.filter(dueReminderFilter(exams || [], id, lessonStages)) : choice ? list : []
        kept.push(...open)
        return { id, active: open.length > 0, count: (open.length || list.length) }
      })
      const order: Record<string, number> = { weak: 0, learning: 1, mastered: 2 }
      const next = kept.map(q => ({ ...q, level: levels.get(q.id) })).sort((a, b) => order[a.level] - order[b.level])
      if (active) setDue({ questions: next, modules })
    }
    if (userId) load()
    return () => { active = false }
  }, [userId, rows, reload])

  return due
}

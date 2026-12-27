import { useEffect, useState } from 'react'
import { useLessonCompletion } from '@/features/study/module/useLessonCompletion'
import { fetchLessonsForModule } from '@/services/content/lessons'
import { useDoneState } from '@/shared/hooks/useDoneState'

// Builds the storage key of a module's ticked lessons.
export const lessonsDoneKey = (moduleId: string) => `module_lessons_done_${moduleId}`

// Counts a module's done lessons with the same rules as the module page (ticked by hand or completed by study).
export function useModuleProgress(moduleId: string): { done: number; total: number } {
  const [lessonIds, setLessonIds] = useState<string[]>([])

  // Loads the ids of the module's lessons (shared cache).
  useEffect(() => {
    let ignore = false
    fetchLessonsForModule(moduleId).then(({ lessons }) => {
      if (!ignore) setLessonIds(lessons.map((lesson: { id: string }) => lesson.id))
    })
    return () => { ignore = true }
  }, [moduleId])

  const completed = useLessonCompletion(moduleId, lessonIds)
  const { isDone } = useDoneState(lessonsDoneKey(moduleId), completed)

  return { done: lessonIds.filter(isDone).length, total: lessonIds.length }
}

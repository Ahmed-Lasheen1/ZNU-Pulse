import { useEffect, useState } from 'react'
import { fetchLessonStageMap } from '@/services/content/lessonStages'

interface LessonStages {
  map: Record<string, string[]>
  titles: Record<string, string>
}

const EMPTY: LessonStages = { map: {}, titles: {} }

// Loads which stages each lesson belongs to and the per-stage lesson names (same cached query as everywhere else).
export function useLessonStages(): LessonStages {
  const [state, setState] = useState<LessonStages>(EMPTY)

  // Reads the lookup once when the component mounts.
  useEffect(() => {
    let ignore = false
    fetchLessonStageMap().then(({ map, titles }) => { if (!ignore) setState({ map, titles }) })
    return () => { ignore = true }
  }, [])

  return state
}

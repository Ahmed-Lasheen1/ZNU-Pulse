import { supabase } from '@/core/supabase'
import { cachedQuery, invalidateCache, REFERENCE_TTL } from '@/core/dataCache'

const KEY = 'lesson-stages'

// Loads which stages each lesson belongs to (lesson_id -> stage values) and the optional per-stage lesson names.
// Items carry their own stage tags; this lookup serves lessons themselves and older saved copies of items.
// On error both maps are empty, so pages simply fall back to each item's own tags.
export async function fetchLessonStageMap() {
  const { data, error } = await cachedQuery(
    KEY,
    () => supabase.from('lesson_exam_stages').select('lesson_id, stage, title'),
    { ttl: REFERENCE_TTL, versioned: true }
  )
  /** @type {Record<string, string[]>} */
  const map = {}
  /** @type {Record<string, string>} */
  const titles = {}
  ;(data || []).forEach(row => {
    if (!map[row.lesson_id]) map[row.lesson_id] = []
    map[row.lesson_id].push(row.stage)
    if (row.title) titles[`${row.lesson_id}:${row.stage}`] = row.title
  })
  return { map, titles, error }
}

// Called by Admin after any lesson-stage change.
export function invalidateLessonStagesCache() {
  invalidateCache(KEY)
}

// All stages an item belongs to. Items use their own stage tags (none means "general");
// lessons and older saved copies of items without tags use the lesson's stages instead.
/** @param {any} item @param {Record<string, string[]>} map @returns {string[]} */
export function stagesOf(item, map) {
  if (Array.isArray(item.stages)) return item.stages.length > 0 ? item.stages : ['general']
  const viaLesson = item.lesson_id ? map[item.lesson_id] : null
  return viaLesson ? ['general', ...viaLesson] : ['general']
}

// One yes/no per item, so an item matching through several tags is still listed once.
export function inStage(item, stage, map) {
  if (stage === 'all') return true
  return stagesOf(item, map).includes(stage)
}

// The lesson's name for the selected stage; falls back to its normal title (also for "all").
export function stageLessonTitle(lesson, stage, titles) {
  return (stage && stage !== 'all' && titles[`${lesson.id}:${stage}`]) || lesson.title
}

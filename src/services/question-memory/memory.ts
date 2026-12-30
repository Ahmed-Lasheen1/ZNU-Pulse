import { useEffect, useState } from 'react'
import { supabase } from '@/core/supabase'
import { cachedQuery, invalidateCache, MINUTE } from '@/core/dataCache'
import { fetchAllRows } from '@/core/fetchAllRows'

// Review state of one question (the server writes it on submit).
export interface MemoryRow {
  question_id: string
  memory_step: number
  memory_misses: number
  memory_due_on: string
}

export type MemoryMap = Map<string, MemoryRow>

const memoryKey = (userId: string) => `user:${userId}:memory`

// Loads the student's tracked questions, falling back to the saved copy offline.
export async function loadMemory(userId: string): Promise<MemoryRow[]> {
  const { data } = await cachedQuery(
    memoryKey(userId),
    () => fetchAllRows(() => supabase
      .from('answered_questions')
      .select('question_id, memory_step, memory_misses, memory_due_on')
      .eq('user_id', userId)
      .not('memory_due_on', 'is', null)
      .order('question_id')),
    { ttl: MINUTE }
  )
  return (data as MemoryRow[] | null) || []
}

// Forgets the saved copy after a submit, so the next read is fresh.
export function refreshMemory(userId: string) {
  invalidateCache(memoryKey(userId))
}

// Names the level of a tracked question.
export function memoryLevel(row: MemoryRow) {
  if (row.memory_step >= 4) return 'mastered'
  return row.memory_step === 0 && row.memory_misses >= 2 ? 'weak' : 'learning'
}

// Draw priority: weak, learning, never answered, mastered.
export function memoryRank(map: MemoryMap) {
  const ranks = { weak: 0, learning: 1, mastered: 3 }
  return (question: { id: string }) => {
    const row = map.get(question.id)
    return row ? ranks[memoryLevel(row)] : 2
  }
}

// True when the review date (Cairo calendar) has arrived.
export function isDue(row: MemoryRow) {
  return row.memory_due_on <= new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
}

// The student's tracked questions; null while loading, and always for guests.
export function useMemory(userId: string | undefined, reload: unknown = null) {
  const [rows, setRows] = useState<MemoryRow[] | null>(null)

  // Reloads when the student or the reload signal changes.
  useEffect(() => {
    let active = true
    setRows(null)
    if (userId) loadMemory(userId).then(next => { if (active) setRows(next) })
    return () => { active = false }
  }, [userId, reload])

  return rows
}

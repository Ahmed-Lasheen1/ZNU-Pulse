import { supabase } from '@/core/supabase'
import { cachedQuery, invalidateCache, MINUTE } from '@/core/dataCache'

const prefsKey = (userId: string) => `user:${userId}:memory-prefs`

// The student's Stop (false) / Resume (true) choices by module id; modules without one are automatic.
export async function loadModulePrefs(userId: string) {
  const { data } = await cachedQuery(
    prefsKey(userId),
    () => supabase.from('memory_module_prefs').select('module_id, reviewing').eq('user_id', userId),
    { ttl: MINUTE }
  )
  return new Map(((data as { module_id: string; reviewing: boolean }[] | null) || []).map(row => [row.module_id, row.reviewing]))
}

// Saves one module's choice; returns false when it could not be saved.
export async function saveModulePref(userId: string, moduleId: string, reviewing: boolean) {
  const { error } = await supabase
    .from('memory_module_prefs')
    .upsert({ user_id: userId, module_id: moduleId, reviewing })
  if (!error) invalidateCache(prefsKey(userId))
  return !error
}

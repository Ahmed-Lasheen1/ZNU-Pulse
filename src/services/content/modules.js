import { supabase } from '@/core/supabase'
import { cachedQuery, invalidateCache, MINUTE } from '@/core/dataCache'

const KEY = 'modules'

// First-level paths used by the app's own pages; a module slug can never equal one of them.
// Keep in sync with src/app/routes.jsx and supabase/modules_slug_reserved.sql.
export const RESERVED_MODULE_SLUGS = [
  'module', 'admin', 'auth', 'profile', 'reset-password', 'review', 'search',
  'files', 'summaries', 'flashcards', 'mcq', 'schedule', 'checklist', 'pulse-check', 'api', 'assets',
]

// The query itself already orders active-before-completed (alphabetical) and
// created_at descending within each, so no client-side re-sort is needed.
const fetchRows = () => supabase
  .from('modules')
  .select('*')
  .order('status')
  .order('created_at', { ascending: false })

// Loads all modules (active first), cached and revalidated in the background.
export async function fetchModulesSorted({ force = false, onRevalidated } = {}) {
  if (force) invalidateCache(KEY)
  const { data, error } = await cachedQuery(KEY, fetchRows, {
    ttl: 5 * MINUTE,
    versioned: true,
    onUpdate: result => { if (!result.error) onRevalidated?.(result.data) },
  })
  return { modules: data || [], error }
}

/**
 * Text used for a module in links: its slug when it has one, otherwise its id.
 * @param {{ id?: string, slug?: string | null } | null | undefined} module
 * @returns {string}
 */
export function moduleKey(module) {
  return module?.slug || module?.id || ''
}

/**
 * Link text for the module with the given id; falls back to the id itself when the module is not in the list.
 * @param {{ id: string, slug?: string | null }[]} modules
 * @param {string | null | undefined} id
 * @returns {string}
 */
export function moduleKeyById(modules, id) {
  return moduleKey(modules.find(m => m.id === id)) || id || ''
}

/**
 * Link to a module's page, optionally on an exam stage: "/slug" or "/slug/stage".
 * A module without a slug keeps the older "/module/id" form, with the stage as a query.
 * @param {{ id?: string, slug?: string | null } | null | undefined} module
 * @param {string | null} [stage]
 * @returns {string}
 */
export function modulePath(module, stage) {
  if (module?.slug) {
    return stage ? `/${module.slug}/${encodeURIComponent(stage)}` : `/${module.slug}`
  }
  const base = `/module/${module?.id ?? ''}`
  return stage ? `${base}?stage=${encodeURIComponent(stage)}` : base
}

/**
 * Finds a module by slug (any letter case) or by id; null when nothing matches.
 * @template {{ id: string, slug?: string | null }} T
 * @param {T[]} modules
 * @param {string | null | undefined} key
 * @returns {T | null}
 */
export function findModule(modules, key) {
  if (!key) return null
  const lower = String(key).toLowerCase()
  return modules.find(m => m.slug && m.slug.toLowerCase() === lower) ||
    modules.find(m => m.id === key) ||
    null
}

/**
 * Modules offered in page tabs: the active ones, or every module when none is active.
 * @template {{ status?: string }} T
 * @param {T[]} modules
 * @returns {T[]}
 */
export function selectableModules(modules) {
  const active = modules.filter(m => m.status === 'active')
  return active.length > 0 ? active : modules
}

/**
 * Module a page opens: the one named in the link (slug or id), else the first active one, else the first module.
 * @template {{ id: string, slug?: string | null, status?: string }} T
 * @param {T[]} modules
 * @param {string | null | undefined} moduleKeyParam
 * @returns {T | null}
 */
export function resolveModule(modules, moduleKeyParam) {
  return findModule(modules, moduleKeyParam) ||
    modules.find(m => m.status === 'active') ||
    modules[0] ||
    null
}

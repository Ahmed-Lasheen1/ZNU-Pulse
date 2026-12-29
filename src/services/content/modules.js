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
/** @param {{ force?: boolean, onRevalidated?: (modules: any[]) => void }} [options] */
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
 * Address of a module's own page: "/slug", or "/slug/stage" on an exam stage.
 * @param {{ id?: string, slug?: string | null } | null | undefined} module
 * @param {string | null} [stage]
 * @returns {string}
 */
export function modulePath(module, stage) {
  const base = `/${encodeURIComponent(moduleKey(module))}`
  return stage ? `${base}/${encodeURIComponent(stage)}` : base
}

/**
 * Address of a module sub-page: "/page/slug", "/page/slug/stage", plus an optional query ("/mcq/neuro/end_module?lesson=5").
 * Empty query values and the "all" stage are left out.
 * @param {string} page
 * @param {string} key Module slug or id.
 * @param {{ stage?: string | null, params?: Record<string, string | null | undefined> }} [options]
 * @returns {string}
 */
export function modulePagePath(page, key, { stage, params } = {}) {
  const stagePart = stage && stage !== 'all' ? `/${encodeURIComponent(stage)}` : ''
  const query = new URLSearchParams()
  Object.entries(params || {}).forEach(([name, value]) => { if (value) query.set(name, value) })
  const text = query.toString()
  return `/${page}/${encodeURIComponent(key)}${stagePart}${text ? `?${text}` : ''}`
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

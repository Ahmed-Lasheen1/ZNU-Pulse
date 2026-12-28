import { supabase } from '@/core/supabase'

// Public GitHub Pages folder written by api/admin/publish-content.js.
const BASE_URL = 'https://ahmed-lasheen1.github.io/ZNU-Summaries/content'
const FILE_TIMEOUT_MS = 8000
const VERSION_TIMEOUT_MS = 3000
const MEMO_MS = 10000

// Cache keys of the shared reference lists, mapped to their field in index.json.
const REFERENCE_FIELDS = {
  modules: 'modules',
  subjects: 'subjects',
  lessons: 'lessons',
  'lesson-stages': 'lessonStages',
  'module-stages': 'moduleStages',
}
const MODULE_KEY = /^(questions|flashcards|summaries|facets):(.+)$/

const memo = new Map()

// Forgets remembered versions and files, so an invalidated cache is checked again.
export function forgetPublished() {
  memo.clear()
}

// Shares one request between callers for a few seconds.
function remember(key, load) {
  const hit = memo.get(key)
  if (hit && Date.now() - hit.at < MEMO_MS) return hit.promise
  const promise = load().catch(() => null)
  memo.set(key, { at: Date.now(), promise })
  return promise
}

// Reads the database content versions; null when the database does not answer quickly.
function serverVersions() {
  return remember('versions', () => Promise.race([
    supabase.from('content_versions').select('scope, version').then(({ data }) =>
      data ? Object.fromEntries(data.map(row => [row.scope, Number(row.version)])) : null),
    new Promise(resolve => setTimeout(() => resolve(null), VERSION_TIMEOUT_MS)),
  ]))
}

// Downloads one published file; null when it is missing or too slow.
function readFile(name) {
  return remember(name, async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), FILE_TIMEOUT_MS)
    try {
      const response = await fetch(`${BASE_URL}/${name}.json`, { cache: 'no-cache', signal: controller.signal })
      return response.ok ? await response.json() : null
    } finally {
      clearTimeout(timer)
    }
  })
}

// Returns the published copy of a cache key with its freshness, or null when there is no copy.
// 'current' matches the database, 'outdated' is older than it, 'unconfirmed' means the database did not answer.
export async function readPublished(key) {
  const match = MODULE_KEY.exec(key)
  const field = match ? match[1] : REFERENCE_FIELDS[key]
  if (!field) return null
  const scope = match ? match[2] : 'ref'
  const [file, versions] = await Promise.all([readFile(match ? scope : 'index'), serverVersions()])
  if (!file?.[field]) return null
  if (!versions) return { data: file[field], state: 'unconfirmed' }
  // An older file than the database means the admin has edited since publishing.
  return { data: file[field], state: file.version < (versions[scope] ?? 0) ? 'outdated' : 'current' }
}

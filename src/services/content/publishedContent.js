import { readServerVersions, forgetServerVersions } from '@/services/content/serverVersions'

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
// Cache keys of the shared site data, mapped to their field in site.json.
const SITE_FIELDS = {
  'home-announcement': 'announcement',
  'drive-url': 'driveUrl',
  'home-exam-schedules': 'examSchedules',
}
const MODULE_KEY = /^(questions|flashcards|summaries|facets|simulator|answer-keys):(.+)$/
// A module's full schedule list, kept in site.json.
const SCHEDULE_KEY = /^schedules:(.+)$/

const memo = new Map()

// Returns where a cache key lives in the published files, or null when it is not published.
function locate(key) {
  const match = MODULE_KEY.exec(key)
  if (match) {
    const [, kind, id] = match
    // Answers live in their own file, so opening a module downloads them separately.
    return kind === 'answer-keys'
      ? { name: `${id}-answers`, scope: id, field: 'answerKeys' }
      : { name: id, scope: id, field: kind }
  }
  const schedule = SCHEDULE_KEY.exec(key)
  if (schedule) {
    const pick = rows => rows.filter(row => row.module_id === schedule[1])
    return { name: 'site', scope: 'site', field: 'schedules', pick }
  }
  if (SITE_FIELDS[key]) return { name: 'site', scope: 'site', field: SITE_FIELDS[key] }
  const field = REFERENCE_FIELDS[key]
  return field ? { name: 'index', scope: 'ref', field } : null
}

// Forgets remembered versions and files when a published cache key is invalidated.
export function forgetPublished(key) {
  if (!locate(key)) return
  memo.clear()
  forgetServerVersions()
}

// Shares one request between callers for a few seconds.
function remember(key, load) {
  const hit = memo.get(key)
  if (hit && Date.now() - hit.at < MEMO_MS) return hit.promise
  const promise = load().catch(() => null)
  memo.set(key, { at: Date.now(), promise })
  return promise
}

// Reads the shared content versions; null when the database does not answer quickly.
function quickVersions() {
  let timer
  const timeout = new Promise(resolve => { timer = setTimeout(() => resolve(null), VERSION_TIMEOUT_MS) })
  return Promise.race([readServerVersions(), timeout])
    .then(result => result?.versions ?? null)
    .finally(() => clearTimeout(timer))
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
  const location = locate(key)
  if (!location) return null
  const { name, scope, field, pick = value => value } = location
  const [file, versions] = await Promise.all([readFile(name), quickVersions()])
  if (!file?.[field]) return null
  const data = pick(file[field])
  if (!versions) return { data, state: 'unconfirmed' }
  // Without a 'site' version the database cannot report site edits, so the file is not trusted.
  if (scope === 'site' && !(scope in versions)) return null
  // An older file than the database means the admin has edited since publishing.
  return { data, state: file.version < (versions[scope] ?? 0) ? 'outdated' : 'current' }
}

import { supabase } from '@/core/supabase'

// One shared reading of the content_versions table, so the app asks the database once for everyone.
const REUSE_MS = 5 * 60 * 1000
const RETRY_MS = 10 * 1000
const REQUEST_TIMEOUT_MS = 10000

let cached = null

// Forgets the shared reading, so the next caller asks the database again.
export function forgetServerVersions() {
  cached = null
}

// Asks the database for every content version; null when it fails or does not answer in time.
function requestVersions() {
  let timer
  const timeout = new Promise(resolve => { timer = setTimeout(() => resolve(null), REQUEST_TIMEOUT_MS) })
  const request = Promise.resolve(supabase.from('content_versions').select('scope, version'))
    .then(({ data, error }) =>
      error || !data ? null : Object.fromEntries(data.map(row => [row.scope, Number(row.version)])))
    .catch(() => null)
  return Promise.race([request, timeout]).finally(() => clearTimeout(timer))
}

// Resolves { versions, readAt } or null. An answer is reused for five minutes unless `force` is set;
// a failure is remembered for ten seconds only.
export function readServerVersions({ force = false } = {}) {
  if (!force && cached && Date.now() < cached.expiresAt) return cached.promise
  const readAt = Date.now()
  const entry = { expiresAt: readAt + REUSE_MS }
  entry.promise = requestVersions().then(versions => {
    if (versions) return { versions, readAt }
    entry.expiresAt = Date.now() + RETRY_MS
    return null
  })
  cached = entry
  return entry.promise
}

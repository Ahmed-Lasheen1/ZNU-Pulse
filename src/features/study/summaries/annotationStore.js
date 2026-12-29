import { idbGet, idbSet } from '@/core/idb'

const GLOBAL_KEY = 'summary-notes:global'
const MAX_VALUE_LENGTH = 4_000_000
const KEY_PATTERN = /^zp-[a-z-]+:?$/
const EXPORT_TIMEOUT_MS = 6000

// Storage key of one summary's notes.
const pageKey = url => `summary-notes:page:${url}`
// Per-page keys end with ":" (the lesson path is dropped); everything else is shared across lessons.
const isPageKey = key => key.endsWith(':')

/** @type {Promise<unknown>} */
let chain = Promise.resolve()

// Runs store work one task at a time so reads and writes never overlap.
/**
 * @template T
 * @param {() => Promise<T>} task
 * @returns {Promise<T>}
 */
function queue(task) {
  const run = chain.then(task)
  chain = run.catch(() => {})
  return run
}

// Accepts only app note keys with string values within the size limit.
const validEntry = (key, value) => KEY_PATTERN.test(key) && typeof value === 'string' && value.length <= MAX_VALUE_LENGTH

// Loads the stored keys for one summary: shared settings plus that lesson's notes.
export function loadNotes(url) {
  return queue(async () => {
    const [shared, page] = await Promise.all([idbGet(GLOBAL_KEY), idbGet(pageKey(url))])
    return { ...(shared?.keys || {}), ...(page?.keys || {}) }
  })
}

// Stores one key reported by the summary page (null removes it).
export function saveNote(url, key, value) {
  if (value !== null && !validEntry(key, value)) return Promise.resolve()
  if (!KEY_PATTERN.test(key)) return Promise.resolve()
  return queue(async () => {
    const storeKey = isPageKey(key) ? pageKey(url) : GLOBAL_KEY
    const record = (await idbGet(storeKey)) || { keys: {}, migrated: false }
    if (value === null) delete record.keys[key]
    else record.keys[key] = value
    await idbSet(storeKey, record)
  })
}

// Escapes a value for safe use inside an inline script.
function scriptJson(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

// Adds the stored keys and the lesson's real web address to the page as a script that runs before the lesson's own scripts.
// The address lets a saved copy (which has no real location) open its PDF pages.
export function withNotes(html, notes, lessonUrl = '') {
  const address = /^https:\/\//.test(lessonUrl) ? lessonUrl.split('#')[0] : ''
  const tag = `<script>window.__ZP_SEED__=${scriptJson(notes)};window.__ZP_URL__=${scriptJson(address)}</script>`
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, match => match + tag) : tag + html
}

// Loads the live page in a hidden frame and returns the keys it reports (null when it does not answer in time).
function exportLegacyNotes(url) {
  return new Promise(resolve => {
    const frame = document.createElement('iframe')
    frame.setAttribute('aria-hidden', 'true')
    frame.tabIndex = -1
    frame.sandbox = 'allow-scripts allow-same-origin'
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden;pointer-events:none'

    let finished = false
    // Removes the hidden frame and resolves the export once.
    function finish(entries) {
      if (finished) return
      finished = true
      clearTimeout(timer)
      window.removeEventListener('message', onMessage)
      frame.remove()
      resolve(entries)
    }
    // Receives the exported keys from the hidden frame.
    function onMessage(event) {
      const data = event.data
      if (event.source !== frame.contentWindow || !data || data.zp !== 1 || data.type !== 'export') return
      finish(data.entries && typeof data.entries === 'object' ? data.entries : {})
    }
    const timer = setTimeout(() => finish(null), EXPORT_TIMEOUT_MS)

    window.addEventListener('message', onMessage)
    try {
      const target = new URL(url)
      target.hash = 'zp-export'
      frame.src = target.href
      document.body.appendChild(frame)
    } catch {
      finish(null)
    }
  })
}

// Merges exported keys without overwriting anything already stored; returns how many lesson keys were added.
function importLegacyNotes(url, entries) {
  return queue(async () => {
    const [shared, page] = await Promise.all([idbGet(GLOBAL_KEY), idbGet(pageKey(url))])
    const sharedRecord = shared || { keys: {}, migrated: false }
    const pageRecord = page || { keys: {}, migrated: false }
    let addedShared = 0
    let addedPage = 0

    Object.entries(entries || {}).forEach(([key, value]) => {
      if (!validEntry(key, value)) return
      const record = isPageKey(key) ? pageRecord : sharedRecord
      if (key in record.keys) return
      record.keys[key] = value
      if (isPageKey(key)) addedPage++
      else addedShared++
    })

    pageRecord.migrated = true
    if (addedShared > 0) await idbSet(GLOBAL_KEY, sharedRecord)
    await idbSet(pageKey(url), pageRecord)
    return addedPage
  })
}

// One-time import of notes made on the live page before notes moved into the app.
export async function migrateLegacyNotes(url) {
  if (!navigator.onLine) return 0
  const page = await queue(() => idbGet(pageKey(url)))
  if (page?.migrated) return 0
  const entries = await exportLegacyNotes(url)
  if (!entries) return 0
  return importLegacyNotes(url, entries)
}

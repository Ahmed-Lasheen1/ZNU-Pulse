import { idbGet, idbSet, idbDelete } from '@/core/idb'

const KEY_PREFIX = 'summary:'
const ASSET_PREFIX = 'summary-asset:'
const INDEX_KEY = 'summary-index'
const FORMAT = 5
// Budget for saved pages, counted in characters of saved HTML (shared files are stored once and not counted).
const MAX_SAVED_CHARS = 40_000_000
const PREFETCH_LIMIT = 12
const PREFETCH_FILL = 0.8
const PREFETCH_GAP_MS = 400
const CHECK_INTERVAL_MS = 10 * 60 * 1000
const VERSION_MEMO_MS = 60 * 1000

const CSS_IMPORT = /@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?\s*;/g
const SCRIPT_LIST = /ZNU_PULSE_FILES\s*=\s*\[([^\]]*)\]/
const MAX_CSS_DEPTH = 3
const ASSET_TAG = /<(style|script) data-zp-asset="([^"]+)"><\/\1>/g

const lastChecked = new Map()
const savingNow = new Map()
const versionMemo = new Map()
const prefetched = new Set()
let indexChain = Promise.resolve()

function canSaveOffline(url) {
  try {
    const { protocol, hostname } = new URL(url)
    return protocol === 'https:' && hostname.endsWith('.github.io')
  } catch {
    return false
  }
}

// False on Data Saver and 2G connections (the Network Information API exists in Chromium browsers only).
function wantsPrefetch() {
  const connection = navigator.connection
  return !(connection && (connection.saveData || /2g$/.test(connection.effectiveType || '')))
}

function readAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

async function hashText(text) {
  try {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
    return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
  } catch {
    return null
  }
}

async function inlineImages(doc, baseUrl) {
  await Promise.all([...doc.querySelectorAll('img[src]')].map(async img => {
    const src = img.getAttribute('src')
    if (src.startsWith('data:')) return
    const imageUrl = new URL(src, baseUrl)
    if (imageUrl.origin !== baseUrl.origin) return
    const response = await fetch(imageUrl)
    if (!response.ok) throw new Error(`Image failed to load: ${src}`)
    img.setAttribute('src', await readAsDataUrl(await response.blob()))
    img.removeAttribute('srcset')
  }))
}

// no-cache: GitHub Pages sends a 10-minute max-age, so a plain fetch could
// save old files under a newer version number.
async function fetchText(url) {
  const response = await fetch(url, { cache: 'no-cache' })
  if (!response.ok) throw new Error(`Shared file failed to load: ${url}`)
  return response.text()
}

// The shared folder sits next to the summaries folder in the lesson repo.
function sharedVersionUrl(lessonUrl) {
  const { origin, pathname } = new URL(lessonUrl)
  const cut = pathname.indexOf('/summaries/')
  return cut === -1 ? null : `${origin}${pathname.slice(0, cut)}/shared/version.txt`
}

// Reads the shared version, reusing an answer from the last minute so a burst of saves asks once.
async function fetchSharedVersion(lessonUrl) {
  const versionUrl = sharedVersionUrl(lessonUrl)
  if (!versionUrl) throw new Error('Shared folder not found for this lesson')
  const memo = versionMemo.get(versionUrl)
  if (memo && Date.now() - memo.at < VERSION_MEMO_MS) return memo.value
  const response = await fetch(versionUrl, { cache: 'no-store' })
  if (!response.ok) throw new Error(`Shared version failed to load (${response.status})`)
  const value = (await response.text()).trim()
  if (!value) throw new Error('Shared version is empty')
  versionMemo.set(versionUrl, { at: Date.now(), value })
  return value
}

// Returns the stylesheet text with every @import line replaced by that file's text.
async function expandCss(cssUrl, depth = 0) {
  if (depth > MAX_CSS_DEPTH) throw new Error('Shared CSS is nested too deeply')
  const css = await fetchText(cssUrl)
  const parts = []
  let last = 0
  for (const match of css.matchAll(CSS_IMPORT)) {
    parts.push(css.slice(last, match.index))
    parts.push(await expandCss(new URL(match[1], cssUrl).href, depth + 1))
    last = match.index + match[0].length
  }
  parts.push(css.slice(last))
  return parts.join('')
}

// Returns the script text. If it is the shared entry file, returns the listed files joined instead.
async function expandScript(scriptUrl) {
  const code = await fetchText(scriptUrl)
  const match = code.match(SCRIPT_LIST)
  if (!match) return code
  const names = [...match[1].matchAll(/["']([^"']+)["']/g)].map(item => item[1])
  if (!names.length) throw new Error('Shared script list is empty')
  const codes = await Promise.all(names.map(name => fetchText(new URL(name, scriptUrl).href)))
  return codes.join('\n;\n')
}

function isSameOrigin(href, baseUrl) {
  try {
    return new URL(href, baseUrl).origin === baseUrl.origin
  } catch {
    return false
  }
}

// Downloads each shared file once per shared version; files already saved at that version are skipped.
async function ensureAssets(assets, version) {
  await Promise.all(assets.map(async ({ u, k }) => {
    const existing = await idbGet(ASSET_PREFIX + u)
    if (existing && existing.version === version) return
    const text = k === 'style' ? await expandCss(u) : await expandScript(u)
    await idbSet(ASSET_PREFIX + u, { text, version })
  }))
}

// Swaps each shared stylesheet and script link for an empty marker and saves the file itself once.
async function externalizeShared(doc, baseUrl, lessonUrl) {
  const links = [...doc.querySelectorAll('link[rel~="stylesheet"][href]')]
    .filter(link => isSameOrigin(link.getAttribute('href'), baseUrl))
  const scripts = [...doc.querySelectorAll('script[src]')]
    .filter(script => isSameOrigin(script.getAttribute('src'), baseUrl))
  if (!links.length && !scripts.length) return { version: null, assets: [] }

  const version = await fetchSharedVersion(lessonUrl)
  const assets = []

  function replaceWithMarker(element, attribute, tag, kind) {
    const href = new URL(element.getAttribute(attribute), baseUrl).href
    const marker = doc.createElement(tag)
    marker.setAttribute('data-zp-asset', encodeURIComponent(href))
    element.replaceWith(marker)
    assets.push({ u: href, k: kind })
  }
  links.forEach(link => replaceWithMarker(link, 'href', 'style', 'style'))
  scripts.forEach(script => replaceWithMarker(script, 'src', 'script', 'script'))

  await ensureAssets(assets, version)
  return { version, assets }
}

// Puts the saved shared files back into a saved page; null when one of them is missing.
async function assemble(saved) {
  if (!saved.assets || saved.assets.length === 0) return saved.html
  const texts = new Map()
  for (const { u } of saved.assets) {
    const asset = await idbGet(ASSET_PREFIX + u)
    if (!asset) return null
    texts.set(encodeURIComponent(u), asset.text)
  }
  return saved.html.replace(ASSET_TAG, (match, tag, id) => {
    const text = texts.get(id)
    if (text === undefined) return match
    return `<${tag}>${tag === 'script' ? text.replace(/<\/script/gi, '<\\/script') : text}</${tag}>`
  })
}

// Runs one change on the list of saved summaries at a time. Old string entries are converted to { u, s }.
function withIndex(change) {
  const run = indexChain.then(async () => {
    const raw = (await idbGet(INDEX_KEY)) ?? []
    const entries = []
    let converted = false
    for (const item of raw) {
      if (typeof item === 'string') {
        converted = true
        const record = await idbGet(KEY_PREFIX + item)
        if (record) entries.push({ u: item, s: record.html?.length ?? 0 })
      } else if (item && item.u) {
        entries.push(item)
      }
    }
    const next = await change(entries)
    const write = next ?? (converted ? entries : null)
    if (write) await idbSet(INDEX_KEY, write)
    return write
  })
  indexChain = run.catch(() => {})
  return run
}

// Records a saved page (prefetched ones go first in line for removal) and removes the oldest ones over budget.
function addToIndex(url, size, prefetch) {
  return withIndex(async entries => {
    const rest = entries.filter(e => e.u !== url)
    const entry = { u: url, s: size }
    const next = prefetch ? [entry, ...rest] : [...rest, entry]
    let total = next.reduce((sum, e) => sum + e.s, 0)
    while (total > MAX_SAVED_CHARS) {
      const at = next.findIndex(e => e.u !== url)
      if (at === -1) break
      const [gone] = next.splice(at, 1)
      total -= gone.s
      await idbDelete(KEY_PREFIX + gone.u)
    }
    return next
  })
}

// Marks a summary as just opened so it is removed last.
function touchInIndex(url) {
  return withIndex(async entries => {
    const at = entries.findIndex(e => e.u === url)
    if (at === -1 || at === entries.length - 1) return null
    const [entry] = entries.splice(at, 1)
    return [...entries, entry]
  })
}

async function usedChars() {
  let total = 0
  await withIndex(async entries => {
    total = entries.reduce((sum, e) => sum + e.s, 0)
    return null
  })
  return total
}

// Downloads the lesson page text (revalidated with the server); null when it cannot be loaded.
async function fetchLessonText(url) {
  try {
    const response = await fetch(url, { cache: 'no-cache' })
    if (!response.ok) return null
    return await response.text()
  } catch {
    return null
  }
}

// Saves a lesson for offline use. When the caller already downloaded the page text, it is reused.
async function saveSummary(url, knownSource = null, prefetch = false) {
  const baseUrl = new URL(url)
  let source = knownSource
  if (source === null) {
    const response = await fetch(url, { cache: 'no-cache' })
    if (!response.ok) throw new Error(`Summary failed to load (${response.status})`)
    source = await response.text()
  }
  const htmlHash = await hashText(source)
  const doc = new DOMParser().parseFromString(source, 'text/html')
  const { version, assets } = await externalizeShared(doc, baseUrl, url)
  await inlineImages(doc, baseUrl)
  const html = `<!DOCTYPE html>${doc.documentElement.outerHTML}`
  const stored = await idbSet(KEY_PREFIX + url, { html, assets, savedAt: Date.now(), sharedVersion: version, htmlHash, format: FORMAT })
  if (stored == null) return
  await addToIndex(url, html.length, prefetch)
}

// Saves a copy without blocking anyone; requests for the same summary share one download.
function saveInBackground(url, prefetch = false) {
  const running = savingNow.get(url)
  if (running) return running
  const run = saveSummary(url, null, prefetch).catch(() => null).finally(() => savingNow.delete(url))
  savingNow.set(url, run)
  return run
}

// Returns the saved page right away, never waiting on the network. Null means "show the live page":
// online with no current copy (one is then saved in the background), or nothing saved at all.
export async function openSummary(url) {
  if (!canSaveOffline(url)) return null
  const online = navigator.onLine
  const saved = await idbGet(KEY_PREFIX + url)
  if (saved && (saved.format === FORMAT || !online)) {
    const html = await assemble(saved)
    if (html !== null) {
      touchInIndex(url).catch(() => {})
      return html
    }
  }
  if (online) saveInBackground(url)
  return null
}

// Refreshes the saved copy in the background when the lesson changed; the new copy is used on the next open.
export async function refreshSavedSummary(url) {
  if (!canSaveOffline(url) || !navigator.onLine) return
  if (Date.now() - (lastChecked.get(url) ?? 0) < CHECK_INTERVAL_MS) return
  lastChecked.set(url, Date.now())
  try {
    const saved = await idbGet(KEY_PREFIX + url)
    if (!saved) return
    if (saved.format !== FORMAT) {
      await saveSummary(url)
      return
    }
    if (saved.htmlHash) {
      const source = await fetchLessonText(url)
      const current = source === null ? null : await hashText(source)
      if (current && current !== saved.htmlHash) {
        await saveSummary(url, source)
        return
      }
    }
    if (!saved.assets?.length) return
    const version = await fetchSharedVersion(url)
    if (version !== saved.sharedVersion) {
      await ensureAssets(saved.assets, version)
      await idbSet(KEY_PREFIX + url, { ...saved, sharedVersion: version })
    }
  } catch {
    // Keep the saved copy.
  }
}

// Saves a few summaries ahead of time, one at a time, while there is room in the budget.
export async function prefetchSummaries(urls) {
  if (!wantsPrefetch()) return
  const wanted = [...new Set(urls)].filter(url => canSaveOffline(url) && !prefetched.has(url)).slice(0, PREFETCH_LIMIT)
  for (const url of wanted) {
    if (!navigator.onLine || !wantsPrefetch()) return
    if ((await usedChars()) > MAX_SAVED_CHARS * PREFETCH_FILL) return
    prefetched.add(url)
    const saved = await idbGet(KEY_PREFIX + url)
    if (saved && saved.format === FORMAT) continue
    await saveInBackground(url, true)
    await new Promise(resolve => setTimeout(resolve, PREFETCH_GAP_MS))
  }
}

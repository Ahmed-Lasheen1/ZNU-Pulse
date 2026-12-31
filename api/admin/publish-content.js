import { createHash } from 'node:crypto'
import { requireAdmin } from '../_lib/auth.js'
import { getAdminClient, fetchAllRows, requireCronSecret, safeHandler } from '../_lib/webpush.js'

export const config = { maxDuration: 60 }

const { SUMMARIES_GITHUB_TOKEN: TOKEN, SUMMARIES_GITHUB_OWNER: OWNER, SUMMARIES_GITHUB_REPO: REPO } = process.env
const BRANCH = process.env.SUMMARIES_GITHUB_BRANCH || 'main'

// Returns the rows of a query, throwing on failure so nothing partial is published.
async function rows(makeQuery) {
  const { data, error } = await fetchAllRows(makeQuery)
  if (error) throw new Error(error.message)
  return data
}

// Calls the GitHub contents API for one JSON file in the content folder of the GitHub Pages repo.
/** @param {string} name @param {{ accept?: string, query?: string, method?: string, body?: string }} [options] */
function github(name, { accept = 'application/vnd.github+json', query = '', ...options } = {}) {
  return fetch(`https://api.github.com/repos/${OWNER}/${REPO}/contents/content/${name}.json${query}`, {
    ...options,
    headers: { Authorization: `Bearer ${TOKEN}`, Accept: accept },
  })
}

// Reads one file in the given format; null when it does not exist yet.
async function getFile(name, accept) {
  const res = await github(name, { accept, query: `?ref=${BRANCH}` })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`GitHub read failed: ${res.status}`)
  return res.json()
}

// The id git gives a file with this content.
const gitSha = content => createHash('sha1').update(`blob ${content.length}\0`).update(content).digest('hex')

// Creates or replaces one JSON file; returns false when the published one is already identical.
async function putFile(name, body) {
  // The object and raw formats also work for files over 1 MB.
  const sha = (await getFile(name, 'application/vnd.github.object+json'))?.sha
  const content = Buffer.from(JSON.stringify(body))
  if (sha === gitSha(content)) return false
  const saved = await github(name, {
    method: 'PUT',
    body: JSON.stringify({
      message: `Publish content: ${name}`,
      content: content.toString('base64'),
      branch: BRANCH,
      sha,
    }),
  })
  if (!saved.ok) throw new Error(`GitHub write failed for ${name}: ${saved.status}`)
  return true
}

// Publishes the shared study content, answers included, as public JSON files. Only changed files are written.
// The scheduled job also skips reading data for files that are already at the database version.
async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const supabase = getAdminClient('publish-content')
  if (!supabase || !TOKEN || !OWNER || !REPO) return res.status(500).json({ error: 'Missing environment variables' })
  const scheduled = Boolean(req.headers['x-cron-secret'])
  if (scheduled) {
    if (!requireCronSecret(req, res)) return
  } else if (!(await requireAdmin(req, res, supabase))) return

  // Versions are read first, so an edit made during publishing leaves the file marked as old.
  const versionRows = await rows(() => supabase.from('content_versions').select('scope, version').order('scope'))
  const versions = Object.fromEntries(versionRows.map(row => [row.scope, Number(row.version)]))
  // Starts a select on one table.
  const table = (name, columns = '*') => supabase.from(name).select(columns)

  const modules = await rows(() => table('modules').order('status').order('created_at', { ascending: false }))

  let files = 0
  // True when a scheduled run finds the published file already at this version.
  const isCurrent = async (name, version) =>
    scheduled && (await getFile(name, 'application/vnd.github.raw+json'))?.version === version

  // Writes one file and counts it when it changed.
  const publish = async (name, body) => { if (await putFile(name, body)) files++ }

  for (const { id } of modules) {
    const version = versions[id] ?? 0
    if (await isCurrent(id, version) && await isCurrent(`${id}-answers`, version)) continue
    // Loads all of this module's rows from one table, oldest first.
    const inModule = (name, columns) => rows(() => table(name, columns).eq('module_id', id).order('created_at').order('id'))
    const facets = await supabase.rpc('get_module_content_facets', { p_module_id: id })
    if (facets.error) throw new Error(facets.error.message)
    const answers = await rows(() => table('questions', 'id, correct, explanation').eq('module_id', id).order('id'))
    await publish(`${id}-answers`, {
      version,
      answerKeys: answers.map(({ id: question_id, correct, explanation }) => ({ question_id, correct, explanation })),
    })
    await publish(id, {
      version,
      questions: await inModule('questions', 'id, question, option_a, option_b, option_c, option_d, exam_type, module_id, subject_id, lesson_id, source, created_at, stages'),
      flashcards: await inModule('flashcards', 'id, lesson_id, front, back, created_at, stages'),
      summaries: await inModule('summaries'),
      facets: facets.data,
      simulator: await rows(() => table('stage_simulator_config', 'stage, subject_id, question_count').eq('module_id', id).order('id')),
    })
  }

  const refVersion = versions.ref ?? 0
  if (!(await isCurrent('index', refVersion))) {
    await publish('index', {
      version: refVersion,
      modules,
      subjects: await rows(() => table('subjects').order('created_at').order('id')),
      lessons: await rows(() => table('lessons').order('created_at').order('id')),
      lessonStages: await rows(() => table('lesson_exam_stages', 'lesson_id, stage, title').order('lesson_id').order('stage')),
      moduleStages: await rows(() => table('module_exam_stages', 'module_id, value, title, emoji, color, position').order('position').order('module_id').order('value')),
    })
  }

  const siteVersion = versions.site ?? 0
  if (!(await isCurrent('site', siteVersion))) {
    const settings = await rows(() => table('site_settings', 'key, value').in('key', ['home_announcement', 'drive_url']).order('key'))
    // The same shape the app gets from a single-row read.
    const setting = key => ({ value: settings.find(row => row.key === key)?.value ?? '' })
    await publish('site', {
      version: siteVersion,
      announcement: setting('home_announcement'),
      driveUrl: setting('drive_url'),
      examSchedules: await rows(() => table('schedules', 'id, title, dates, exam_times, module_id, stage')
        .eq('type', 'exam').not('dates', 'is', null).order('id')),
      schedules: await rows(() => table('schedules').order('created_at').order('id')),
    })
  }

  return res.status(200).json({ modules: modules.length, files })
}

export default safeHandler(handler)

import { requireAdmin } from '../_lib/auth.js'
import { getAdminClient, fetchAllRows, safeHandler } from '../_lib/webpush.js'

export const config = { maxDuration: 60 }

const { SUMMARIES_GITHUB_TOKEN: TOKEN, SUMMARIES_GITHUB_OWNER: OWNER, SUMMARIES_GITHUB_REPO: REPO } = process.env
const BRANCH = process.env.SUMMARIES_GITHUB_BRANCH || 'main'

// Returns the rows of a query, throwing on failure so nothing partial is published.
async function rows(makeQuery) {
  const { data, error } = await fetchAllRows(makeQuery)
  if (error) throw new Error(error.message)
  return data
}

// Creates or replaces one JSON file in the content folder of the GitHub Pages repo.
async function putFile(name, body) {
  const url = `https://api.github.com/repos/${OWNER}/${REPO}/contents/content/${name}.json`
  const headers = { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json' }
  const current = await fetch(`${url}?ref=${BRANCH}`, { headers })
  if (!current.ok && current.status !== 404) throw new Error(`GitHub read failed: ${current.status}`)
  const sha = current.ok ? (await current.json()).sha : undefined
  const saved = await fetch(url, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      message: `Publish content: ${name}`,
      content: Buffer.from(JSON.stringify(body)).toString('base64'),
      branch: BRANCH,
      sha,
    }),
  })
  if (!saved.ok) throw new Error(`GitHub write failed for ${name}: ${saved.status}`)
}

// Admin-only: publishes the public study content (never answers or explanations) as JSON files.
async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const supabase = getAdminClient('publish-content')
  if (!supabase || !TOKEN || !OWNER || !REPO) return res.status(500).json({ error: 'Missing environment variables' })
  if (!(await requireAdmin(req, res, supabase))) return

  // Versions are read first, so an edit made during publishing leaves the file marked as old.
  const versionRows = await rows(() => supabase.from('content_versions').select('scope, version').order('scope'))
  const versions = Object.fromEntries(versionRows.map(row => [row.scope, Number(row.version)]))
  const table = (name, columns = '*') => supabase.from(name).select(columns)

  const modules = await rows(() => table('modules').order('status').order('created_at', { ascending: false }))

  for (const { id } of modules) {
    const inModule = (name, columns) => rows(() => table(name, columns).eq('module_id', id).order('created_at').order('id'))
    const facets = await supabase.rpc('get_module_content_facets', { p_module_id: id })
    if (facets.error) throw new Error(facets.error.message)
    await putFile(id, {
      version: versions[id] ?? 0,
      questions: await inModule('questions', 'id, question, option_a, option_b, option_c, option_d, exam_type, module_id, subject_id, lesson_id, source, created_at, stages'),
      flashcards: await inModule('flashcards', 'id, lesson_id, front, back, created_at, stages'),
      summaries: await inModule('summaries'),
      facets: facets.data,
    })
  }

  await putFile('index', {
    version: versions.ref ?? 0,
    modules,
    subjects: await rows(() => table('subjects').order('created_at').order('id')),
    lessons: await rows(() => table('lessons').order('created_at').order('id')),
    lessonStages: await rows(() => table('lesson_exam_stages', 'lesson_id, stage, title').order('lesson_id').order('stage')),
    moduleStages: await rows(() => table('module_exam_stages', 'module_id, value, title, emoji, color, position').order('position').order('module_id').order('value')),
  })

  return res.status(200).json({ modules: modules.length })
}

export default safeHandler(handler)

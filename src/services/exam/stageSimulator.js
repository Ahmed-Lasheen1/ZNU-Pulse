import { supabase } from '@/core/supabase'
import { inStage } from '@/services/content/lessonStages'
import { cachedQuery, invalidateCache, MINUTE } from '@/core/dataCache'
import { SIMULATOR_KEY } from '@/services/content/moduleContent'

// Most questions a mock or practice quiz will contain.
export const QUIZ_MAX_QUESTIONS = 100

// Loads how many questions each subject contributes to a stage's simulator.
export async function fetchSimulatorConfig(moduleId) {
  const { data, error } = await cachedQuery(
    `${SIMULATOR_KEY}${moduleId}`,
    () => supabase
      .from('stage_simulator_config')
      .select('stage, subject_id, question_count')
      .eq('module_id', moduleId),
    { ttl: 30 * MINUTE, versioned: true }
  )
  return { rows: data || [], error }
}

// Clears the cached simulator config of a module.
export function invalidateSimulatorConfig(moduleId) {
  invalidateCache(`${SIMULATOR_KEY}${moduleId}`)
}

// Fisher-Yates (unbiased), returns a new array.
export function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Treats every question alike (guests, or no review history yet).
const noRank = () => 0

// Target share of each review group in a quiz, by the ranks memoryRank returns.
const MIX = [
  { ranks: [0, 1], share: 0.4 }, // weak, then learning
  { ranks: [2], share: 0.4 }, // never answered
  { ranks: [3], share: 0.2 }, // mastered
]

// Returns a picker that keeps the whole quiz near the mix, even across many small draws.
// A group that runs out is covered by the others, so the requested count is still filled.
// Recently served questions are used only when the unseen ones run out, oldest first.
function createMixedPicker(rank, recent) {
  const age = new Map(recent.map((id, i) => [id, i]))
  const taken = MIX.map(() => 0)

  // Picks up to `count` questions from one list, always from the group furthest below its share.
  return (list, count) => {
    const random = shuffle(list.filter(q => !age.has(q.id)))
    const groups = MIX.map(({ ranks }) => random.filter(q => ranks.includes(rank(q))).sort((a, b) => rank(a) - rank(b)))
    const picked = []
    while (picked.length < count) {
      let best = -1
      groups.forEach((group, i) => {
        if (group.length && (best < 0 || (taken[i] + 1) / MIX[i].share < (taken[best] + 1) / MIX[best].share)) best = i
      })
      if (best < 0) break
      picked.push(groups[best].shift())
      taken[best]++
    }
    if (picked.length < count) {
      const seen = list.filter(q => age.has(q.id)).sort((a, b) => age.get(a.id) - age.get(b.id))
      picked.push(...seen.slice(0, count - picked.length))
    }
    return picked
  }
}

// Questions eligible for one subject in a stage's simulator.
export function simulatorPool(questions, subjectId, stage, lessonStageMap, source = null) {
  return questions.filter(q =>
    q.subject_id === subjectId &&
    (q.exam_type === 'mock' || q.exam_type === 'both') &&
    inStage(q, stage, lessonStageMap) &&
    (!source || q.source === source)
  )
}

// Total questions a stage's simulator will draw, capped by each subject's pool.
/** @param {any[]} questions @param {any[]} rows @param {string} stage @param {any} lessonStageMap @param {string | null} [source] */
export function simulatorTotal(questions, rows, stage, lessonStageMap, source = null) {
  return rows.reduce(
    (sum, r) => sum + Math.min(r.question_count, simulatorPool(questions, r.subject_id, stage, lessonStageMap, source).length),
    0
  )
}

// Decides whether the "All questions / University Doctors only" dialog is offered for a
// simulator run. It is offered only when a doctors-only draw still fills every subject's
// quota (min(quota, doctorPool) === min(quota, allPool)) and the choice is real: some
// subject has non-doctor questions in its pool and at least one doctor question exists.
// Returns { allCount, doctorCount } for the dialog, or null to skip it.
export function simulatorSourceChoice(questions, rows, stage, lessonStageMap) {
  let allCount = 0
  let doctorCount = 0
  let hasDoctor = false
  let hasOther = false

  for (const row of rows) {
    if (!(row.question_count > 0)) continue
    const allPool = simulatorPool(questions, row.subject_id, stage, lessonStageMap, null).length
    const doctorPool = simulatorPool(questions, row.subject_id, stage, lessonStageMap, 'university').length
    const allUsed = Math.min(row.question_count, allPool)
    const doctorUsed = Math.min(row.question_count, doctorPool)

    if (doctorUsed < allUsed) return null

    allCount += allUsed
    doctorCount += doctorUsed
    if (doctorPool > 0) hasDoctor = true
    if (allPool > doctorPool) hasOther = true
  }

  if (!hasDoctor || !hasOther) return null
  return { allCount, doctorCount }
}

// Draws each subject's quota mixing review groups, and shuffles the whole set.
/** @param {any[]} questions @param {any[]} rows @param {string} stage @param {any} lessonStageMap @param {string | null} [source] @param {(question: any) => number} [rank] @param {string[]} [recent] */
export function drawSimulator(questions, rows, stage, lessonStageMap, source = null, rank = noRank, recent = []) {
  const pick = createMixedPicker(rank, recent)
  return shuffle(
    rows.flatMap(r => pick(simulatorPool(questions, r.subject_id, stage, lessonStageMap, source), r.question_count))
  )
}

// Groups items by a key into an array of arrays.
function groupBy(list, keyOf) {
  const groups = new Map()
  list.forEach(item => {
    const key = keyOf(item) ?? 'none'
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(item)
  })
  return [...groups.values()]
}

// Splits `cap` across groups in proportion to their sizes (largest remainder).
function allocate(sizes, cap) {
  const total = sizes.reduce((a, b) => a + b, 0)
  if (total <= cap) return [...sizes]
  const exact = sizes.map(size => (size * cap) / total)
  const quotas = exact.map(Math.floor)
  const left = cap - quotas.reduce((a, b) => a + b, 0)
  exact
    .map((value, i) => ({ i, remainder: value - quotas[i] }))
    .sort((a, b) => b.remainder - a.remainder)
    .slice(0, left)
    .forEach(({ i }) => { quotas[i]++ })
  return quotas
}

// Picks at most `cap` questions, spread across subjects and lessons by size; the review mix applies across the whole quiz.
/** @param {any[]} questions @param {number} [cap] @param {(question: any) => number} [rank] @param {string[]} [recent] */
export function drawProportional(questions, cap = QUIZ_MAX_QUESTIONS, rank = noRank, recent = []) {
  if (questions.length <= cap) return shuffle(questions)
  const subjects = groupBy(questions, q => q.subject_id)
  const subjectQuotas = allocate(subjects.map(group => group.length), cap)
  const pick = createMixedPicker(rank, recent)
  const picked = subjects.flatMap((group, i) => {
    const lessons = groupBy(group, q => q.lesson_id)
    const lessonQuotas = allocate(lessons.map(lesson => lesson.length), subjectQuotas[i])
    return lessons.flatMap((lesson, j) => pick(lesson, lessonQuotas[j]))
  })
  return shuffle(picked)
}

// api/push/weekly-report.js
import { getAdminClient, sendToSubscriptions, requireCronSecret, fetchAllRows, safeHandler } from '../_lib/webpush.js'

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

// Weeks with fewer questions than this count as light, and with at least HEAVY_WEEK_QUESTIONS as big.
const LIGHT_WEEK_QUESTIONS = 20
const HEAVY_WEEK_QUESTIONS = 100

// Encouragement lines per accuracy tier (the tier limits match accuracyTier() in src/shared/utils/accuracy.ts).
const ENCOURAGEMENT = {
  excellent: [
    'Outstanding work! 🌟',
    'Hard to do much better than that.',
    'Your revision is clearly paying off.',
    'That is exam-level accuracy, keep it going.',
    'Top marks for this week. 🏆',
    'Brilliant week, keep that rhythm.',
  ],
  great: [
    'Great work! 👏',
    'Solid week, you are on the right track.',
    'Strong results, a little more and you are at the top.',
    'Really good progress, keep it steady.',
    'Nice work, your effort is showing.',
    'You are building real momentum.',
  ],
  good: [
    'Keep it up! 💪',
    'Good and steady, a few more reviews will push it higher.',
    'You are getting there, check the questions you missed.',
    'Decent week, one more round on weak spots will help.',
    'Steady progress, keep showing up.',
    'Not bad at all, there is room to climb.',
  ],
  keepPracticing: [
    "Keep practicing, you'll get there! 📚",
    'Half the battle is showing up, keep going.',
    'Review the ones you missed, that is where the gains are.',
    'Try a lesson practice on your weak spots this week.',
    'It is a start, next week can be better.',
    'Slow and steady works, keep at it.',
  ],
  needsWork: [
    "Don't give up, every question helps you learn! 🔄",
    'Tough week, but every mistake teaches something.',
    'Go back through the explanations, they help a lot.',
    'A fresh start next week, try one lesson at a time.',
    'Wrong answers are how you learn here, keep going.',
    'Small steps count, try a few questions every day.',
  ],
}

// Returns the encouragement pool for an accuracy percentage.
function poolFor(accuracy) {
  if (accuracy >= 90) return ENCOURAGEMENT.excellent
  if (accuracy >= 75) return ENCOURAGEMENT.great
  if (accuracy >= 65) return ENCOURAGEMENT.good
  if (accuracy >= 50) return ENCOURAGEMENT.keepPracticing
  return ENCOURAGEMENT.needsWork
}

// Turns a user id into a small stable number, so each student rotates through the lines in a different order.
function hashId(id) {
  let hash = 0
  for (const char of String(id)) hash = (hash * 31 + char.charCodeAt(0)) % 100000
  return hash
}

// Picks a line that changes every week for the same student and differs between students.
function pickLine(pool, userId, weekIndex) {
  return pool[(weekIndex + hashId(userId)) % pool.length]
}

// Builds the first sentence of the report, worded by how much the student practiced.
function opener(totalAttempted, accuracy) {
  const questions = `${totalAttempted} question${totalAttempted === 1 ? '' : 's'}`
  if (totalAttempted < LIGHT_WEEK_QUESTIONS) return `A lighter week: ${questions} at ${accuracy}% accuracy.`
  if (totalAttempted >= HEAVY_WEEK_QUESTIONS) return `Big week: ${questions} at ${accuracy}% accuracy.`
  return `You answered ${questions} this week at ${accuracy}% accuracy.`
}

// Weekly cron. Only signed-in users get a report (guest stats live in their browser).
async function handler(req, res) {
  if (!requireCronSecret(req, res)) return

  const supabase = getAdminClient('weekly-report')
  if (!supabase) return res.status(500).json({ error: 'Server misconfiguration (missing SUPABASE_URL)' })

  const { data: subs, error: subsError } = await fetchAllRows(() =>
    supabase.from('push_subscriptions').select('*').not('user_id', 'is', null).order('id')
  )
  if (subsError) return res.status(500).json({ error: subsError.message })
  if (!subs || subs.length === 0) return res.status(200).json({ sent: 0 })

  const weekAgo = new Date(Date.now() - WEEK_MS).toISOString()
  const weekIndex = Math.floor(Date.now() / WEEK_MS)

  const byUser = {}
  subs.forEach((s) => { (byUser[s.user_id] ||= []).push(s) })
  const userIds = Object.keys(byUser)

  // Filtered per user in memory: a huge .in() list would overflow the URL length.
  const { data: allHistory, error: historyError } = await fetchAllRows(() =>
    supabase.from('exam_history').select('id, user_id, total, correct').gte('completed_at', weekAgo).order('id')
  )
  if (historyError) return res.status(500).json({ error: historyError.message })

  const historyByUser = {}
  ;(allHistory || []).forEach(h => {
    if (byUser[h.user_id]) (historyByUser[h.user_id] ||= []).push(h)
  })

  let sent = 0

  await Promise.all(userIds.map(async (userId) => {
    const history = historyByUser[userId]
    if (!history || history.length === 0) return

    const totalAttempted = history.reduce((a, h) => a + h.total, 0)
    const totalCorrect = history.reduce((a, h) => a + h.correct, 0)
    const accuracy = totalAttempted > 0 ? Math.round((100 * totalCorrect) / totalAttempted) : 0

    const body = `${opener(totalAttempted, accuracy)} ${pickLine(poolFor(accuracy), userId, weekIndex)}`
    const { sent: userSent } = await sendToSubscriptions(supabase, byUser[userId], { title: '📈 Your Weekly Report', body, url: '/' })
    sent += userSent
  }))

  return res.status(200).json({ sent })
}

export default safeHandler(handler)

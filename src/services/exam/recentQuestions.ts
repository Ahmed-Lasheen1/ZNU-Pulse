// Question ids already served on this device, oldest first, so new quizzes can avoid them.
const KEY = 'recent_questions'
const LIMIT = 500

// Reads the saved ids; empty when storage is blocked or damaged.
export function loadRecentQuestions(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

// Moves the served ids to the newest end and drops the oldest past the limit.
export function rememberServedQuestions(questions: { id: string }[]) {
  const served = new Set(questions.map(q => q.id))
  const next = [...loadRecentQuestions().filter(id => !served.has(id)), ...served].slice(-LIMIT)
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Storage is full or blocked: quizzes still work, they may just repeat.
  }
}

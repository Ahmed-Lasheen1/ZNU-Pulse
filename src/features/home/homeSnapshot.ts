// Remembers what Home last showed so it can render instantly when the page is revisited.

// Summary of the paused exam shown as a Home notice.
export interface PausedExamInfo {
  moduleId: string | null
  quizMode: string
  stage: string | null
  answered: number
  total: number
  title: string
}

// Numbers of the Weekly Report card.
export interface WeeklySummary {
  totalAttempted: number
  accuracy: number
  topSubjectName: string | null
}

// Data that is the same for every visitor. A missing field means "not loaded yet".
interface SharedSnapshot {
  announcement?: string
  examSchedules?: any[]
}

// Data that belongs to one visitor. A missing field means "not loaded yet".
export interface UserSnapshot {
  pausedExam?: PausedExamInfo | null
  dueByModule?: Record<string, number>
  report?: { weeklySummary: WeeklySummary | null; streak: number }
}

let shared: SharedSnapshot = {}
let userOwner: string | null | undefined
let userData: UserSnapshot = {}

// Returns the shared data last shown on Home.
export function getSharedSnapshot(): SharedSnapshot {
  return shared
}

// Merges newly loaded shared data into the snapshot.
export function saveSharedSnapshot(patch: SharedSnapshot) {
  shared = { ...shared, ...patch }
}

// Returns the visitor's data last shown on Home; empty when it belongs to someone else (null = guest).
export function getUserSnapshot(userId: string | null): UserSnapshot {
  return userOwner === userId ? userData : {}
}

// Merges newly loaded visitor data into the snapshot, starting fresh when the visitor changed.
export function saveUserSnapshot(userId: string | null, patch: UserSnapshot) {
  if (userOwner !== userId) {
    userOwner = userId
    userData = {}
  }
  userData = { ...userData, ...patch }
}

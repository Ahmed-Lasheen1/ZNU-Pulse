import { useEffect, useState } from 'react'
import type { UpcomingExam } from '@/features/home/upcomingExam'

const HOUR_MS = 60 * 60 * 1000
// The live clock replaces the day number this close to the start time.
export const CLOCK_WINDOW_MS = 24 * HOUR_MS
const RED_WINDOW_MS = 6 * HOUR_MS

export type ExamUrgency = 'blue' | 'violet' | 'amber' | 'red'

// Light colors per urgency in each color mode.
export const URGENCY_COLORS: Record<ExamUrgency, { dark: string; light: string }> = {
  blue: { dark: '#38bdf8', light: '#1d4ed8' },
  violet: { dark: '#a78bfa', light: '#6d28d9' },
  amber: { dark: '#f59e0b', light: '#b45309' },
  red: { dark: '#ef4444', light: '#dc2626' },
}

// How urgent an exam is at a given moment.
function urgencyAt(exam: UpcomingExam, now: number): ExamUrgency {
  const left = exam.startsAt === null ? null : exam.startsAt - now
  if (left !== null && left <= CLOCK_WINDOW_MS) return left < RED_WINDOW_MS ? 'red' : 'amber'
  if (exam.days === 0) return 'red'
  return exam.days <= 2 ? 'amber' : exam.days <= 4 ? 'violet' : 'blue'
}

// Seconds one pass of the light takes: shorter as the exam gets closer.
export function beamSeconds(exam: UpcomingExam, now: number = Date.now()) {
  const soon = exam.days === 0 || (exam.startsAt !== null && exam.startsAt - now <= CLOCK_WINDOW_MS)
  return soon ? 2.2 : Math.round((2.6 + exam.days * 0.35) * 100) / 100
}

// The current time, refreshed every second while an exam with a start time is near.
export function useSecondClock(exam: UpcomingExam | null) {
  const startsAt = exam?.startsAt ?? null
  const [now, setNow] = useState(Date.now)

  // Ticks only when a live countdown can be needed.
  useEffect(() => {
    setNow(Date.now())
    if (startsAt === null || startsAt - Date.now() > 2 * CLOCK_WINDOW_MS) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [startsAt])

  return now
}

// The exam's urgency and light duration; null when there is no exam.
export function useExamLight(exam: UpcomingExam | null) {
  const now = useSecondClock(exam)
  return exam ? { urgency: urgencyAt(exam, now), seconds: beamSeconds(exam, now) } : null
}

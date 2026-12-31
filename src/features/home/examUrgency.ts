import { useEffect, useState } from 'react'
import type { UpcomingExam } from '@/features/home/upcomingExam'

// The live clock replaces the day number this close to the start time.
export const CLOCK_WINDOW_MS = 24 * 60 * 60 * 1000

export type ExamUrgency = 'blue' | 'violet' | 'amber' | 'red'

// Light colors per urgency in each color mode.
export const URGENCY_COLORS: Record<ExamUrgency, { dark: string; light: string }> = {
  blue: { dark: '#38bdf8', light: '#1d4ed8' },
  violet: { dark: '#a78bfa', light: '#6d28d9' },
  amber: { dark: '#f59e0b', light: '#b45309' },
  red: { dark: '#ef4444', light: '#dc2626' },
}

// Color phase by calendar days left: 6+ blue, 4–5 violet, 2–3 amber, 1 or less red.
function urgencyFor(days: number): ExamUrgency {
  if (days <= 1) return 'red'
  if (days <= 3) return 'amber'
  return days <= 5 ? 'violet' : 'blue'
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
  return exam ? { urgency: urgencyFor(exam.days), seconds: beamSeconds(exam, now) } : null
}

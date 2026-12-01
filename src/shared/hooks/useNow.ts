import { useState, useEffect } from 'react'

// Returns the current time in milliseconds, refreshed on an interval and whenever the tab becomes visible again.
export function useNow(intervalMs: number = 60_000) {
  const [now, setNow] = useState(() => Date.now())

  // Refreshes the clock while the page is open; hidden tabs skip ticks and catch up on return.
  useEffect(() => {
    const tick = () => { if (document.visibilityState === 'visible') setNow(Date.now()) }
    const timer = setInterval(tick, intervalMs)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [intervalMs])

  return now
}

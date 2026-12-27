import { useEffect, useRef, useState } from 'react'

// Reads a saved choice; null means nothing was ever chosen.
function readChoice(key: string): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}

// Remembers a choice on this device; an empty string means "deliberately nothing".
export function useRememberedChoice(key: string) {
  const [state, setState] = useState(() => ({ key, value: readChoice(key) }))
  // Reads again at once when the key changes (another module).
  const value = state.key === key ? state.value : readChoice(key)

  // Saves the new choice; storage failures only lose the memory, not the selection.
  function choose(next: string | null) {
    const stored = next ?? ''
    try { localStorage.setItem(key, stored) } catch { /* storage unavailable */ }
    setState({ key, value: stored })
  }

  return [value, choose] as const
}

// Remembers a filter tab and restores it once its options have loaded; 'all' means no filter.
// Pass an empty options list while loading, and restore=false when the address already decided the view.
export function useRememberedFilter(
  key: string, active: string, options: string[], select: (value: string) => void, restore = true,
) {
  const [saved, save] = useRememberedChoice(key)
  // Key whose restore is finished, so it never overrides a later choice.
  const settledKey = useRef<string | null>(null)

  // Applies the saved filter once; waits while the saved option is not listed yet.
  useEffect(() => {
    if (settledKey.current === key || options.length === 0) return
    if (restore && active === 'all' && saved) {
      if (!options.includes(saved)) return
      select(saved)
    }
    settledKey.current = key
  })

  // Saves and applies the user's choice (null clears the filter).
  return (next: string | null) => {
    settledKey.current = key
    save(next)
    select(next ?? 'all')
  }
}

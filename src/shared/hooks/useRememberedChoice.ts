import { useState } from 'react'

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

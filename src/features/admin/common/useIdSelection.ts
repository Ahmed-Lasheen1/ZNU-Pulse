import { useState } from 'react'

// Keeps the ids of the rows picked for a bulk action.
export function useIdSelection() {
  const [selected, setSelected] = useState<Set<string>>(new Set())

  // Adds the id to the selection, or removes it when it is already there.
  function toggle(id: string) {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  // Empties the selection.
  function clear() {
    setSelected(new Set())
  }

  return { ids: [...selected], count: selected.size, has: (id: string) => selected.has(id), toggle, clear }
}

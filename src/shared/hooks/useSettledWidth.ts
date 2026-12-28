import { useEffect, useState } from 'react'

// How long the width must stay unchanged before a resize counts as finished.
const SETTLE_MS = 300

// The window width once resizing has stopped. Height-only changes (mobile browser toolbars) leave it unchanged.
export function useSettledWidth() {
  const [width, setWidth] = useState(() => window.innerWidth)

  // Waits for the resize events to pause before publishing the new width.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    // Restarts the wait on every resize event.
    function handleResize() {
      clearTimeout(timer)
      timer = setTimeout(() => setWidth(window.innerWidth), SETTLE_MS)
    }
    window.addEventListener('resize', handleResize)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('resize', handleResize)
    }
  }, [])

  return width
}

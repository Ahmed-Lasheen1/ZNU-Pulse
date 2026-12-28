import { useLayoutEffect, useState, type RefObject } from 'react'

// 'centred': the dock sits in the middle of the page. 'between': it only fits between brand and controls. 'none': use the menu.
export type TopBarFit = 'centred' | 'between' | 'none'

// Smallest space kept between the brand, the dock and the controls.
const GAP = 12

// Width of the dock with its longest tab name open, so choosing another page never changes the answer.
function widestDock(dock: HTMLElement) {
  const track = dock.querySelector<HTMLElement>('.tab-row-track')
  if (!track) return dock.offsetWidth
  const names = Array.from(dock.querySelectorAll<HTMLElement>('.tab-row-name'))
  // A closed name has a negative margin, which is part of what it takes up.
  const open = names.reduce((sum, name) => sum + name.offsetWidth + (parseFloat(getComputedStyle(name).marginLeft) || 0), 0)
  const longest = Math.max(0, ...names.map(name => (name.firstElementChild as HTMLElement).offsetWidth))
  // The dock's own edges come on top of the track's content.
  return dock.offsetWidth - track.clientWidth + track.scrollWidth - open + longest - 6 * Math.max(0, names.length - 1)
}

// Measures the brand, dock and controls, and says how the top bar fits in the header row.
export function useTopBarFit(
  rowRef: RefObject<HTMLElement>, brandRef: RefObject<HTMLElement>, barRef: RefObject<HTMLElement>,
  // Changes when the header re-mounts its brand and bar.
  remountKey: unknown,
) {
  // null until the first measurement, so a first paint is never mistaken for a resize.
  const [fit, setFit] = useState<TopBarFit | null>(null)

  // Re-measures whenever any of the parts changes size (window, fonts, sign-in, points).
  useLayoutEffect(() => {
    const row = rowRef.current
    const brand = brandRef.current
    const dock = barRef.current?.querySelector<HTMLElement>('[data-bar-dock]')
    const side = barRef.current?.querySelector<HTMLElement>('[data-bar-side]')
    if (!row || !brand || !dock || !side) return

    // Compares the room needed with the width of the row.
    function measure() {
      const width = row!.clientWidth
      const dockWidth = widestDock(dock!)
      const brandWidth = brand!.offsetWidth
      const sideWidth = side!.offsetWidth
      if (width >= dockWidth + 2 * (Math.max(brandWidth, sideWidth) + GAP)) setFit('centred')
      else if (width >= brandWidth + dockWidth + sideWidth + 2 * GAP) setFit('between')
      else setFit('none')
    }

    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    ;[row, brand, dock, side].forEach(el => observer.observe(el))
    return () => observer.disconnect()
  }, [rowRef, brandRef, barRef, remountKey])

  return fit
}

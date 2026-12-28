import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { usePrefersReducedMotion } from '@/shared/hooks/usePrefersReducedMotion'

interface ClampedTextProps {
  expanded: boolean
  // Height shown while collapsed, in pixels.
  height: number
  // Reports whether the content is taller than the collapsed height.
  onLongChange: (long: boolean) => void
  children: ReactNode
}

// Fades the last line of cut text.
const FADE = 'linear-gradient(180deg, #000 55%, transparent)'

// Shows the start of long content with a fade, and unrolls the rest when expanded.
export default function ClampedText({ expanded, height, onLongChange, children }: ClampedTextProps) {
  const reduced = usePrefersReducedMotion()
  const contentRef = useRef<HTMLDivElement>(null)
  // Full content height; null until measured.
  const [full, setFull] = useState<number | null>(null)
  const long = full !== null && full > height + 1

  // Measures the content, again whenever its size changes (rotation, fonts, new text).
  useLayoutEffect(() => {
    const el = contentRef.current
    if (!el) return
    // Stores the current content height.
    const measure = () => setFull(el.offsetHeight)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Tells the parent whether there is more to show.
  useLayoutEffect(() => { onLongChange(long) }, [long, onLongChange])

  const mask = long && !expanded ? FADE : 'none'

  return (
    <motion.div
      initial={false}
      animate={{ height: full === null ? 'auto' : expanded ? full : Math.min(full, height) }}
      transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 220, damping: 28 }}
      style={{
        overflow: 'hidden', maxHeight: full === null ? height : undefined,
        maskImage: mask, WebkitMaskImage: mask,
      }}
    >
      <div ref={contentRef}>{children}</div>
    </motion.div>
  )
}

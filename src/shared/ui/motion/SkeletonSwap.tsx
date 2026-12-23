import { useRef, type ReactNode } from 'react'
import { isSkeletonOnScreen } from '@/shared/ui/feedback/Skeletons'

const STYLE_ID = 'skeleton-swap-style'
const STYLE = `
  @keyframes skeleton-swap-in { from { opacity: 0; } }
  .skeleton-swap-in { animation: skeleton-swap-in 280ms cubic-bezier(0.33, 1, 0.68, 1) backwards; }
  @media (prefers-reduced-motion: reduce) { .skeleton-swap-in { animation-duration: 150ms; } }
`

// Adds the fade keyframes to the page once.
if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
  const tag = document.createElement('style')
  tag.id = STYLE_ID
  tag.textContent = STYLE
  document.head.appendChild(tag)
}

interface SkeletonSwapProps {
  loading: boolean
  skeleton: ReactNode
  children: ReactNode
}

// Shows the skeleton while loading, then fades the content in if any skeleton was visible before it.
export default function SkeletonSwap({ loading, skeleton, children }: SkeletonSwapProps) {
  const sawSkeletonRef = useRef(loading || isSkeletonOnScreen())

  if (loading) {
    sawSkeletonRef.current = true
    return <>{skeleton}</>
  }
  return <div className={sawSkeletonRef.current ? 'skeleton-swap-in' : undefined}>{children}</div>
}

// Fades in a single element that appears after the page has loaded.
export function Reveal({ children }: { children: ReactNode }) {
  return <div className="skeleton-swap-in">{children}</div>
}

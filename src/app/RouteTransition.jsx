import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { useHomeEntrance } from '@/core/contexts'

// Enter-only page motion: shared axis for forward/back, fade through for everything else.
// Keyframes use fill-mode "backwards" so no transform is left behind; a leftover transform
// would become the containing block of every position: fixed descendant.
const ROUTE_CSS = `
  .route-page { overflow-x: clip; }
  .route-enter-forward { animation: route-from-right 260ms cubic-bezier(0.22, 1, 0.36, 1) backwards; }
  .route-enter-back { animation: route-from-left 260ms cubic-bezier(0.22, 1, 0.36, 1) backwards; }
  .route-enter-through {
    transform-origin: 50% 0;
    animation: route-fade-through 260ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
  }
  @keyframes route-from-right { from { opacity: 0; transform: translate3d(24px, 0, 0); } }
  @keyframes route-from-left { from { opacity: 0; transform: translate3d(-24px, 0, 0); } }
  @keyframes route-fade-through { from { opacity: 0; transform: scale(0.97); } }
  @keyframes route-fade-only { from { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) {
    .route-enter-forward, .route-enter-back, .route-enter-through {
      animation: route-fade-only 150ms ease-out backwards;
    }
  }
`

// One page's wrapper; the variant is frozen at mount so same-page query changes never replay it.
function RoutePage({ variant, children }) {
  const [frozenVariant] = useState(variant)
  const className = frozenVariant ? `route-page route-enter-${frozenVariant}` : 'route-page'
  return <div className={className}>{children}</div>
}

// Animates each new page by navigation direction; Home's first-load entrance keeps its own motion.
export default function RouteTransition({ children }) {
  const { pathname } = useLocation()
  const navigationType = useNavigationType()
  const { playEntrance } = useHomeEntrance()
  const firstRenderRef = useRef(true)

  useEffect(() => { firstRenderRef.current = false }, [])

  let variant = 'through'
  if (pathname === '/' && playEntrance) variant = null
  else if (!firstRenderRef.current && navigationType === 'PUSH') variant = 'forward'
  else if (!firstRenderRef.current && navigationType === 'POP') variant = 'back'

  return (
    <>
      <style>{ROUTE_CSS}</style>
      <RoutePage key={pathname} variant={variant}>{children}</RoutePage>
    </>
  )
}

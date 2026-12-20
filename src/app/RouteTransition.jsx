import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { useHomeEntrance } from '@/core/contexts'

// Tuning values for the page motion.
const ROUTE_MS = 320
const ROUTE_SLIDE_PX = 40
const ROUTE_SCALE_FROM = 0.94
const ROUTE_EASE = 'cubic-bezier(0.33, 1, 0.68, 1)'

// Enter-only page motion: shared axis for forward/back, fade through for everything else.
// Keyframes use fill-mode "backwards" so no transform is left behind; a leftover transform
// would become the containing block of every position: fixed descendant.
// The horizontal clip sits on the static viewport wrapper, because a moving element cannot clip its own overflow.
const ROUTE_CSS = `
  .route-viewport { overflow-x: clip; }
  .route-enter-forward { animation: route-from-right ${ROUTE_MS}ms ${ROUTE_EASE} backwards; }
  .route-enter-back { animation: route-from-left ${ROUTE_MS}ms ${ROUTE_EASE} backwards; }
  .route-enter-through {
    transform-origin: 50% 0;
    animation: route-fade-through ${ROUTE_MS}ms ${ROUTE_EASE} backwards;
  }
  @keyframes route-from-right { from { opacity: 0; transform: translate3d(${ROUTE_SLIDE_PX}px, 0, 0); } }
  @keyframes route-from-left { from { opacity: 0; transform: translate3d(-${ROUTE_SLIDE_PX}px, 0, 0); } }
  @keyframes route-fade-through { from { opacity: 0; transform: scale(${ROUTE_SCALE_FROM}); } }
  @keyframes route-fade-only { from { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) {
    .route-enter-forward, .route-enter-back, .route-enter-through {
      animation: route-fade-only 150ms ease-out backwards;
    }
  }
`

// Page group of a path: its first segment. Paths such as "/slug" and "/slug/stage" share a group,
// so switching a module's stage neither replays the page motion nor scrolls to the top.
export function routeGroupKey(pathname) {
  return `/${pathname.split('/')[1] || ''}`
}

// One page's wrapper; the variant is frozen at mount so same-page changes never replay it.
function RoutePage({ variant, children }) {
  const [frozenVariant] = useState(variant)
  return <div className={frozenVariant ? `route-enter-${frozenVariant}` : undefined}>{children}</div>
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
    <div className="route-viewport">
      <style>{ROUTE_CSS}</style>
      <RoutePage key={routeGroupKey(pathname)} variant={variant}>{children}</RoutePage>
    </div>
  )
}

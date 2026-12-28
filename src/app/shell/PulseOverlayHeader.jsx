import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import NavMenu from '@/app/shell/NavMenu'
import TopBar from '@/app/shell/TopBar'
import { useTopBarFit } from '@/app/shell/useTopBarFit'
import PulseBrand from '@/shared/ui/display/PulseBrand'
import { useAuth, useHomeEntrance } from '@/core/contexts'
import { useBrandLocked } from '@/shared/hooks/useBrandLock'
import { LOGO_DELAY, BRAND_WORDS_START, BRAND_WORD_STAGGER, BRAND_TAGLINE_DELAY } from '@/shared/theme/pulseMotion'
import { Z } from '@/shared/theme/tokens'

const BRAND_ANIMATION = {
  logoDelay: LOGO_DELAY,
  wordsStart: BRAND_WORDS_START,
  wordStagger: BRAND_WORD_STAGGER,
  taglineDelay: BRAND_TAGLINE_DELAY,
}

// Fade used when resizing swaps the top bar and the menu button.
const SWAP_SECONDS = 0.5

// The one site header, mounted once in App.jsx on every page (Home included).
// The brand and menu animate in only when `entranceRun` flips to 1 (first Home
// visit per page load); it is used as a key so they re-mount exactly then.
// The header strip itself is click-through: only the brand and the menu take pointer events,
// so the empty space between them never blocks the page underneath.
// During exam and flashcard sessions the brand is locked so a stray tap cannot leave the session.
// Renders the brand with the top bar when it fits the screen, else with the menu button.
export default function PulseOverlayHeader({ dark, toggleTheme }) {
  const { entranceRun } = useHomeEntrance()
  const brandLocked = useBrandLocked()
  const playEntrance = entranceRun > 0
  const { user } = useAuth()
  const rowRef = useRef(null)
  const brandRef = useRef(null)
  const barRef = useRef(null)
  const fit = useTopBarFit(rowRef, brandRef, barRef, `${entranceRun}-${user?.id ?? ''}`)
  const showBar = fit === 'centred' || fit === 'between'

  // True once the first measurement is on screen; later swaps come from resizing and animate.
  const measuredRef = useRef(false)
  useEffect(() => { if (fit) measuredRef.current = true }, [fit])
  const resized = measuredRef.current

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0,
      zIndex: Z.header, pointerEvents: 'none'
    }}>
      <div className="pulse-wide" style={{
        // Clears the notch (viewport-fit=cover); 0px where there is none.
        paddingTop: 'calc(16px + env(safe-area-inset-top, 0px))',
        paddingBottom: 16,
        pointerEvents: 'none'
      }}>
        <div ref={rowRef} style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div ref={brandRef} style={{ pointerEvents: brandLocked ? 'none' : 'auto' }}>
            <PulseBrand
              key={`brand-${entranceRun}`}
              dark={dark}
              instant={!playEntrance}
              animation={BRAND_ANIMATION}
              locked={brandLocked}
            />
          </div>

          {/* The top bar stays mounted so it can be measured; while it does not fit it is hidden and out of the layout. */}
          <motion.div
            key={`bar-${entranceRun}`}
            ref={barRef}
            // The top bar only fades: a sliding transform would move its centred dock.
            initial={playEntrance ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7, delay: LOGO_DELAY }}
            // The top bar fills the row and stays click-through between its controls.
            style={showBar ? { flex: 1, minWidth: 0 } : { position: 'absolute', left: 0, right: 0, top: 0, visibility: 'hidden' }}
          >
            <TopBar
              dark={dark} toggleTheme={toggleTheme} centred={fit !== 'between'}
              shown={showBar} swapSeconds={resized ? SWAP_SECONDS : 0}
            />
          </motion.div>

          {fit === 'none' && (
            <motion.div
              key={`nav-${entranceRun}`}
              initial={resized || playEntrance ? { opacity: 0, x: 20 } : false}
              animate={{ opacity: 1, x: 0 }}
              // A resize swaps at once; the first Home visit waits for the logo.
              transition={resized ? { duration: SWAP_SECONDS } : { duration: 0.7, delay: LOGO_DELAY }}
              style={{ pointerEvents: 'auto' }}
            >
              <NavMenu dark={dark} toggleTheme={toggleTheme} align="right" />
            </motion.div>
          )}
        </div>
      </div>
    </div>
  )
}

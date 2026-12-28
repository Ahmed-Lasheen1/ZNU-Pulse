import { motion } from 'framer-motion'
import NavMenu from '@/app/shell/NavMenu'
import TopBar from '@/app/shell/TopBar'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import PulseBrand from '@/shared/ui/display/PulseBrand'
import { useHomeEntrance } from '@/core/contexts'
import { useBrandLocked } from '@/shared/hooks/useBrandLock'
import { LOGO_DELAY, BRAND_WORDS_START, BRAND_WORD_STAGGER, BRAND_TAGLINE_DELAY } from '@/shared/theme/pulseMotion'
import { Z } from '@/shared/theme/tokens'

const BRAND_ANIMATION = {
  logoDelay: LOGO_DELAY,
  wordsStart: BRAND_WORDS_START,
  wordStagger: BRAND_WORD_STAGGER,
  taglineDelay: BRAND_TAGLINE_DELAY,
}

// Width from which the menu button gives way to the full top bar.
const TOP_BAR_QUERY = '(min-width: 1200px)'

// The one site header, mounted once in App.jsx on every page (Home included).
// The brand and menu animate in only when `entranceRun` flips to 1 (first Home
// visit per page load); it is used as a key so they re-mount exactly then.
// The header strip itself is click-through: only the brand and the menu take pointer events,
// so the empty space between them never blocks the page underneath.
// During exam and flashcard sessions the brand is locked so a stray tap cannot leave the session.
export default function PulseOverlayHeader({ dark, toggleTheme }) {
  const { entranceRun } = useHomeEntrance()
  const brandLocked = useBrandLocked()
  const playEntrance = entranceRun > 0
  const wideScreen = useMediaQuery(TOP_BAR_QUERY)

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
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ pointerEvents: brandLocked ? 'none' : 'auto' }}>
            <PulseBrand
              key={`brand-${entranceRun}`}
              dark={dark}
              instant={!playEntrance}
              animation={BRAND_ANIMATION}
              locked={brandLocked}
            />
          </div>

          <motion.div
            key={`nav-${entranceRun}`}
            // The top bar only fades: a sliding transform would move its centred dock.
            initial={playEntrance ? { opacity: 0, x: wideScreen ? 0 : 20 } : false}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, delay: LOGO_DELAY }}
            // The top bar fills the row and stays click-through between its controls.
            style={wideScreen ? { flex: 1, minWidth: 0 } : { pointerEvents: 'auto' }}
          >
            {wideScreen
              ? <TopBar dark={dark} toggleTheme={toggleTheme} />
              : <NavMenu dark={dark} toggleTheme={toggleTheme} align="right" />}
          </motion.div>
        </div>
      </div>
    </div>
  )
}

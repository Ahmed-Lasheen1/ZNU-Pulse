import { RADIUS } from '@/shared/theme/tokens'
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { MotionConfig, motion } from 'framer-motion'
import TabRow from '@/shared/ui/controls/TabRow'
import { Search as SearchIcon } from 'lucide-react'
import { useAuth } from '@/core/contexts'
import { confirmLeave } from '@/shared/hooks/useLeaveGuard'
import { navItems, activeNavHref } from '@/app/shell/navItems'
import ThemeSwitch from '@/shared/ui/controls/theme-switch'
import { UserIcon, StarFilledIcon } from '@/shared/icons/tool-icons'
import { getPulseTheme, pulseFonts } from '@/shared/theme/premiumTheme'
import { liquidGlassShadow, liquidGlassLift, liquidGlassTint, liquidGlassBackdrop, NAV_BLUR } from '@/shared/theme/liquidGlass'
import { useLiquidPress, LiquidPressLens, pressClassName } from '@/shared/ui/glass/liquidPress'

// Height shared by every control of the bar, and the switch scale that matches it (the switch is 64px tall unscaled).
const HEIGHT = 46
const SWITCH_SCALE = HEIGHT / 64
// Widens the theme switch a little beyond its natural shape.
const SWITCH_STRETCH = 1.18

// Jelly of the search: a visible overshoot when opening, less when closing; the minimum width keeps the circle from clipping.
const SEARCH_OPEN_SPRING = { type: 'spring', stiffness: 340, damping: 23 } as const
const SEARCH_CLOSE_SPRING = { type: 'spring', stiffness: 340, damping: 29 } as const
const SEARCH_WOBBLE = { duration: 0.5, ease: 'easeOut' } as const

// The shared glass with the navigation blur.
function barGlass(dark: boolean): CSSProperties {
  return {
    height: HEIGHT, borderRadius: RADIUS.pill, boxSizing: 'border-box',
    background: liquidGlassTint(dark),
    boxShadow: `${liquidGlassShadow(dark)}, ${liquidGlassLift(dark)}`,
    ...liquidGlassBackdrop(NAV_BLUR),
  }
}

interface BarButtonProps {
  label: string
  accent: string
  secondary: string
  onClick: () => void
  style?: CSSProperties
  expanded?: boolean
  // Set on a standalone control, so the whole glass shape presses and stretches, with nothing left behind it.
  dark?: boolean
  children: ReactNode
}

// Round button of the bar with the shared liquid press.
function BarButton({ label, accent, secondary, onClick, style, expanded, dark, children }: BarButtonProps) {
  const press = useLiquidPress()
  return (
    <button
      type="button"
      {...press.handlers}
      data-pressed={press.pressed}
      className={`glass-focus-ring ${pressClassName('pill')}`}
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-expanded={expanded}
      style={{
        position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
        flexShrink: 0, minWidth: 36, height: 36, padding: '0 9px', border: 'none', borderRadius: RADIUS.pill,
        background: 'transparent', fontFamily: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer',
        ...(dark === undefined ? {} : barGlass(dark)),
        ...style,
      }}
    >
      {children}
      <LiquidPressLens accent={accent} secondary={secondary} />
    </button>
  )
}

// Desktop navigation: an icon dock that names the current page, a jelly search, the theme switch and a profile button.
export default function TopBar({ dark, toggleTheme, centred, shown, swapSeconds }: {
  dark: boolean
  toggleTheme: () => void
  centred: boolean
  // False while the bar is hidden because it does not fit.
  shown: boolean
  // Length of the entrance when the bar becomes shown; 0 appears at once.
  swapSeconds: number
}) {
  const pt = getPulseTheme(dark)
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const { user, profile } = useAuth() as {
    user: { id: string } | null
    profile: { name?: string | null; points?: number | null; semester_points?: number | null } | null
  }
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  const groupRef = useRef<HTMLDivElement>(null)
  // The closed search presses as one glass circle; the open field stays still.
  const searchPress = useLiquidPress({ stretch: !searching, target: el => el.closest('form') })
  const colors = { accent: pt.cobalt, secondary: pt.indigo }
  const points = (profile?.semester_points ?? profile?.points) || 0

  // The listed page that is open, if any.
  const current = activeNavHref(pathname, search)
  // The bar's entrance, matching the menu button's: the tabs drop in and the controls slide from the right.
  const entrance = { duration: shown ? swapSeconds : 0 }

  // Fades the controls that the open search covers.
  const behindSearch = { initial: false, animate: { opacity: searching ? 0 : 1 }, transition: { duration: 0.18, delay: searching ? 0 : 0.14 } } as const

  // Closes the search after moving to another page.
  useEffect(() => {
    setSearching(false)
    setQuery('')
  }, [pathname, search])

  // Opens the Search page with the typed query.
  function submitSearch(e: FormEvent) {
    e.preventDefault()
    const q = query.trim()
    setSearching(false)
    setQuery('')
    confirmLeave(() => navigate('/search', q ? { state: { initialQuery: q } } : undefined))
  }

  return (
    <MotionConfig reducedMotion="user">
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 12, fontFamily: pulseFonts.body }}>
        {/* Centred on the page when there is room (its containing block is the header row), else between brand and controls. */}
        <div
          data-bar-dock
          style={centred
            ? { position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', width: 'max-content', pointerEvents: 'none' }
            : { margin: '0 auto', flexShrink: 0, pointerEvents: 'none' }}
        >
          <motion.nav
            aria-label="Main"
            initial={false}
            animate={shown ? { opacity: 1, y: 0 } : { opacity: 0, y: -12 }}
            transition={entrance}
            style={{ pointerEvents: 'auto' }}
          >
            <TabRow
              compact
              dark={dark}
              items={navItems.map(({ label, href, Icon, accent }) => ({ value: href, label, Icon, color: pt[accent] }))}
              active={current}
              // Navigates only when a different destination is picked.
              onSelect={href => { if (href && href !== current) confirmLeave(() => navigate(href)) }}
              style={{ marginBottom: 0 }}
              blur={NAV_BLUR}
            />
          </motion.nav>
        </div>

        {/* Search stretches over the switch and the profile chip, never over the dock. */}
        <motion.div
          ref={groupRef}
          data-bar-side
          initial={false}
          animate={shown ? { opacity: 1, x: 0 } : { opacity: 0, x: 20 }}
          transition={entrance}
          style={{ position: 'relative', marginLeft: 'auto', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 12 }}
        >
          {/* Holds the closed search's place while the search itself floats above. */}
          <div aria-hidden style={{ width: HEIGHT, height: HEIGHT }} />
        {/* The wrapper stretches like jelly as the search opens or closes. */}
        <motion.div
          initial={false}
          // Two different keyframe lists, so each direction replays its own wobble.
          animate={{ width: searching ? groupRef.current?.offsetWidth ?? HEIGHT : HEIGHT, scaleY: searching ? [1, 0.85, 1.1, 0.96, 1] : [1, 1.14, 0.9, 1.04, 1] }}
          transition={{ width: searching ? SEARCH_OPEN_SPRING : SEARCH_CLOSE_SPRING, scaleY: SEARCH_WOBBLE }}
          style={{ position: 'absolute', left: 0, top: 0, zIndex: 1, pointerEvents: 'auto', minWidth: HEIGHT }}
        >
        <form
          role="search"
          onSubmit={submitSearch}
          className={searching ? undefined : pressClassName('pill')}
          data-pressed={!searching && searchPress.pressed}
          style={{ ...barGlass(dark), width: '100%', display: 'flex', alignItems: 'center', padding: '0 3px', overflow: 'hidden' }}
        >
          <button
            type="button"
            {...searchPress.handlers}
            className="glass-focus-ring"
            aria-label="Search"
            aria-expanded={searching}
            // Keeps focus in the field, so its blur cannot close the search just before this click reopens it.
            onMouseDown={e => e.preventDefault()}
            // Opens or closes the field with an empty query.
            onClick={() => { setSearching(s => !s); setQuery('') }}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: 40, height: 40, padding: 0, border: 'none', borderRadius: RADIUS.pill, background: 'transparent', color: pt.text, cursor: 'pointer' }}
          >
            <motion.span animate={{ rotate: searching ? 90 : 0 }} style={{ display: 'flex' }}><SearchIcon size={17} /></motion.span>
          </button>
          {!searching && <LiquidPressLens {...colors} />}
          {/* Removed at once on close, so it never squeezes the shrinking circle. */}
            {searching && (
              <motion.input
                autoFocus
                type="search"
                aria-label="Search"
                placeholder="Search..."
                value={query}
                // Keeps the typed query.
                onChange={e => setQuery(e.target.value)}
                // Closes on Escape.
                onKeyDown={e => { if (e.key === 'Escape') setSearching(false) }}
                // Closes an empty field once focus leaves it.
                onBlur={() => { if (!query) setSearching(false) }}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                style={{ flex: 1, minWidth: 0, margin: 0, padding: '0 10px 0 6px', border: 'none', background: 'transparent', color: pt.text, font: 'inherit', fontSize: 16 }}
              />
            )}
        </form>
        </motion.div>

        <motion.div {...behindSearch} style={{ pointerEvents: searching ? 'none' : 'auto', display: 'flex' }}>
          <ThemeSwitch dark={dark} onToggle={toggleTheme} scale={SWITCH_SCALE} stretchX={SWITCH_STRETCH} />
        </motion.div>

        <motion.div {...behindSearch} style={{ pointerEvents: searching ? 'none' : 'auto' }}>
            {user ? (
              // Opens the signed-in student's profile.
              <BarButton {...colors} dark={dark} label="Profile" onClick={() => confirmLeave(() => navigate('/profile'))} style={{ color: pt.text, height: HEIGHT, padding: '0 16px' }}>
                <UserIcon color={pt.text} size={14} />
                <span style={{ maxWidth: 90, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Dr. {profile?.name || '...'}</span>
                <StarFilledIcon color={pt.amber} size={12} />
                <span style={{ color: pt.amber }}>{points.toLocaleString()}</span>
              </BarButton>
            ) : (
              // Opens the sign-in page.
              <BarButton {...colors} dark={dark} label="Sign In" onClick={() => confirmLeave(() => navigate('/auth'))} style={{ color: pt.text, height: HEIGHT, padding: '0 18px' }}>Sign In →</BarButton>
            )}
          </motion.div>
        </motion.div>

      </div>
    </MotionConfig>
  )
}

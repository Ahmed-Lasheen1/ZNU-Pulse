import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import TabRow from '@/shared/ui/controls/TabRow'
import { Search as SearchIcon } from 'lucide-react'
import { useAuth } from '@/core/contexts'
import { navItems } from '@/app/shell/navItems'
import ThemeSwitch from '@/shared/ui/controls/theme-switch'
import ConfirmDialog from '@/shared/ui/feedback/ConfirmDialog'
import { SignOutIcon, UserIcon, StarFilledIcon } from '@/shared/icons/tool-icons'
import { getPulseTheme, pulseFonts } from '@/shared/theme/premiumTheme'
import { liquidGlassShadow, liquidGlassLift, liquidGlassTint } from '@/shared/theme/liquidGlass'
import { useLiquidPress, LiquidPressLens, pressClassName } from '@/shared/ui/glass/liquidPress'

// Height shared by every control of the bar, and the switch scale that matches it (the switch is 64px tall unscaled).
const HEIGHT = 46
const SWITCH_SCALE = HEIGHT / 64
const BAR_BLUR = 'blur(14px)'
const SPRING = { type: 'spring', stiffness: 420, damping: 34 } as const

// The shared glass with a stronger blur, because page text scrolls underneath the fixed bar.
function barGlass(dark: boolean): Record<string, string | number> {
  return {
    height: HEIGHT, borderRadius: 999, boxSizing: 'border-box',
    background: liquidGlassTint(dark),
    boxShadow: `${liquidGlassShadow(dark)}, ${liquidGlassLift(dark)}`,
    backdropFilter: BAR_BLUR, WebkitBackdropFilter: BAR_BLUR,
  }
}

interface BarButtonProps {
  label: string
  accent: string
  secondary: string
  onClick: () => void
  style?: CSSProperties
  expanded?: boolean
  children: ReactNode
}

// Round button of the bar with the shared liquid press.
function BarButton({ label, accent, secondary, onClick, style, expanded, children }: BarButtonProps) {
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
        flexShrink: 0, minWidth: 36, height: 36, padding: '0 9px', border: 'none', borderRadius: 999,
        background: 'transparent', fontFamily: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer',
        ...style,
      }}
    >
      {children}
      <LiquidPressLens accent={accent} secondary={secondary} />
    </button>
  )
}

// Desktop navigation: an icon dock that names the current page, an expanding search, the theme switch and a profile chip.
export default function TopBar({ dark, toggleTheme }: { dark: boolean; toggleTheme: () => void }) {
  const pt = getPulseTheme(dark)
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const { user, profile, signOut } = useAuth() as {
    user: { id: string } | null
    profile: { name?: string | null; points?: number | null; semester_points?: number | null } | null
    signOut: () => Promise<void>
  }
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const profileRef = useRef<HTMLDivElement>(null)
  const colors = { accent: pt.cobalt, secondary: pt.indigo }
  const points = (profile?.semester_points ?? profile?.points) || 0

  // The listed page that is open, if any.
  const current = navItems.find(({ href }) => href === pathname + search || (href === pathname && !search))?.href ?? null
  // Fades the controls that the open search covers.
  const behindSearch = { initial: false, animate: { opacity: searching ? 0 : 1 } } as const

  // Closes the search and the profile menu after moving to another page.
  useEffect(() => {
    setSearching(false)
    setQuery('')
    setMenuOpen(false)
  }, [pathname, search])

  // Closes the profile menu on an outside press or Escape.
  useEffect(() => {
    if (!menuOpen) return
    // Closes on a press outside the chip and its menu.
    function onPointerDown(e: PointerEvent) {
      if (!profileRef.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    // Closes on the Escape key.
    function onKeyDown(e: KeyboardEvent) { if (e.key === 'Escape') setMenuOpen(false) }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  // Opens the Search page with the typed query.
  function submitSearch(e: FormEvent) {
    e.preventDefault()
    const q = query.trim()
    setSearching(false)
    setQuery('')
    navigate('/search', q ? { state: { initialQuery: q } } : undefined)
  }

  // Signs out after confirmation and returns Home.
  async function handleSignOut() {
    setConfirming(false)
    await signOut()
    navigate('/')
  }

  return (
    <MotionConfig reducedMotion="user">
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 12, fontFamily: pulseFonts.body }}>
        {/* Centred on the page: its containing block is the header row. */}
        <div style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', pointerEvents: 'none' }}>
          <nav aria-label="Main" style={{ pointerEvents: 'auto' }}>
            <TabRow
              compact
              dark={dark}
              items={navItems.map(({ label, href, Icon, accent }) => ({ value: href, label, Icon, color: pt[accent] }))}
              active={current}
              onSelect={href => { if (href && href !== current) navigate(href) }}
              style={{ marginBottom: 0 }}
              surfaceStyle={{ backdropFilter: BAR_BLUR, WebkitBackdropFilter: BAR_BLUR, boxShadow: liquidGlassLift(dark) }}
            />
          </nav>
        </div>

        {/* Search stretches over the switch and the profile chip, never over the dock. */}
        <div style={{ position: 'relative', marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 12 }}>
          <div aria-hidden style={{ width: HEIGHT, height: HEIGHT }} />
        <motion.form
          role="search"
          onSubmit={submitSearch}
          initial={false}
          animate={{ width: searching ? '100%' : HEIGHT }}
          transition={SPRING}
          style={{ ...barGlass(dark), position: 'absolute', left: 0, top: 0, zIndex: 1, display: 'flex', alignItems: 'center', padding: '0 3px', overflow: 'hidden', pointerEvents: 'auto' }}
        >
          <BarButton {...colors} label="Search" expanded={searching} onClick={() => setSearching(s => !s)} style={{ color: pt.text, padding: 0, width: 36 }}>
            <motion.span animate={{ rotate: searching ? 90 : 0 }} style={{ display: 'flex' }}><SearchIcon size={17} /></motion.span>
          </BarButton>
          <AnimatePresence>
            {searching && (
              <motion.input
                autoFocus
                type="search"
                aria-label="Search"
                placeholder="Search..."
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={e => { if (e.key === 'Escape') setSearching(false) }}
                onBlur={() => { if (!query) setSearching(false) }}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                style={{ flex: 1, minWidth: 0, margin: 0, padding: '0 10px 0 6px', border: 'none', outline: 'none', background: 'transparent', color: pt.text, font: 'inherit', fontSize: 14 }}
              />
            )}
          </AnimatePresence>
        </motion.form>

        <motion.div {...behindSearch} style={{ pointerEvents: searching ? 'none' : 'auto', display: 'flex' }}>
          <ThemeSwitch dark={dark} onToggle={toggleTheme} scale={SWITCH_SCALE} />
        </motion.div>

        <motion.div ref={profileRef} {...behindSearch} style={{ position: 'relative', pointerEvents: searching ? 'none' : 'auto' }}>
          <div style={{ ...barGlass(dark), display: 'flex', alignItems: 'center', padding: '0 4px' }}>
            {user ? (
              <BarButton {...colors} label="Account" expanded={menuOpen} onClick={() => setMenuOpen(o => !o)} style={{ color: pt.text }}>
                <UserIcon color={pt.text} size={14} />
                <span style={{ maxWidth: 90, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Dr. {profile?.name || '...'}</span>
                <StarFilledIcon color={pt.amber} size={12} />
                <span style={{ color: pt.amber }}>{points.toLocaleString()}</span>
              </BarButton>
            ) : (
              <BarButton {...colors} label="Sign In" onClick={() => navigate('/auth')} style={{ color: pt.text, padding: '0 14px' }}>Sign In →</BarButton>
            )}
          </div>
          <AnimatePresence>
            {user && menuOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.95 }}
                transition={SPRING}
                style={{ ...barGlass(dark), position: 'absolute', top: HEIGHT + 8, right: 0, width: 180, height: 'auto', borderRadius: 18, padding: 6, display: 'flex', flexDirection: 'column', transformOrigin: 'top right' }}
              >
                <BarButton {...colors} label="Profile" onClick={() => { setMenuOpen(false); navigate('/profile') }} style={{ color: pt.text }}>
                  <UserIcon color={pt.text} size={15} />Profile
                </BarButton>
                <BarButton {...colors} label="Sign Out" onClick={() => { setMenuOpen(false); setConfirming(true) }} style={{ color: pt.danger }}>
                  <SignOutIcon color={pt.danger} size={15} />Sign Out
                </BarButton>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        </div>

        <ConfirmDialog
          dark={dark}
          open={confirming}
          title="Sign out?"
          message="You'll need to sign in again to see your progress and points."
          confirmLabel="Sign Out"
          confirmColor={pt.danger}
          onCancel={() => setConfirming(false)}
          onConfirm={handleSignOut}
        />
      </div>
    </MotionConfig>
  )
}

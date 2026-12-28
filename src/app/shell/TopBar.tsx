import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { Search as SearchIcon } from 'lucide-react'
import { useAuth } from '@/core/contexts'
import { navItems } from '@/app/shell/navItems'
import ThemeSwitch from '@/shared/ui/controls/theme-switch'
import ConfirmDialog from '@/shared/ui/feedback/ConfirmDialog'
import { SignOutIcon, UserIcon, StarFilledIcon } from '@/shared/icons/tool-icons'
import { getPulseTheme, pulseFonts } from '@/shared/theme/premiumTheme'
import { liquidGlassShadow, liquidGlassLift, liquidGlassTint } from '@/shared/theme/liquidGlass'
import { useLiquidPress, LiquidPressLens, pressClassName } from '@/shared/ui/glass/liquidPress'

const HEIGHT = 44
const SEARCH_W = 220
const SPRING = { type: 'spring', stiffness: 420, damping: 34 } as const

// The shared glass with a stronger blur, because page text scrolls underneath the fixed bar.
function barGlass(dark: boolean): Record<string, string | number> {
  return {
    height: HEIGHT, borderRadius: 999, boxSizing: 'border-box',
    background: liquidGlassTint(dark),
    boxShadow: `${liquidGlassShadow(dark)}, ${liquidGlassLift(dark)}`,
    backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)',
  }
}

interface BarButtonProps {
  label: string
  accent: string
  secondary: string
  onClick: () => void
  style?: CSSProperties
  current?: boolean
  expanded?: boolean
  children: ReactNode
}

// Round button of the bar with the shared liquid press.
function BarButton({ label, accent, secondary, onClick, style, current, expanded, children }: BarButtonProps) {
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
      aria-current={current ? 'page' : undefined}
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
        <motion.nav layout transition={SPRING} aria-label="Main" style={{ ...barGlass(dark), display: 'flex', alignItems: 'center', gap: 4, padding: '0 4px', margin: '0 auto', pointerEvents: 'auto' }}>
          {navItems.map(({ label, href, Icon, accent }) => {
            const active = href === pathname + search || (href === pathname && !search)
            return (
              <motion.div layout transition={SPRING} key={href} style={{ position: 'relative' }}>
                {active && (
                  <motion.span layoutId="topbar-active" transition={SPRING} style={{ position: 'absolute', inset: 0, borderRadius: 999, background: `${pt[accent]}2e`, boxShadow: `inset 0 0 0 1px ${pt[accent]}55` }} />
                )}
                <BarButton {...colors} label={label} current={active} onClick={() => navigate(href)} style={{ color: pt.text }}>
                  <Icon color={pt[accent]} size={17} />
                  {active && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ position: 'relative', whiteSpace: 'nowrap' }}>{label}</motion.span>}
                </BarButton>
              </motion.div>
            )
          })}
        </motion.nav>

        <motion.form
          role="search"
          onSubmit={submitSearch}
          initial={false}
          animate={{ width: searching ? SEARCH_W : HEIGHT }}
          transition={SPRING}
          style={{ ...barGlass(dark), display: 'flex', alignItems: 'center', padding: '0 3px', overflow: 'hidden', flexShrink: 0, pointerEvents: 'auto' }}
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

        <motion.div layout transition={SPRING} style={{ pointerEvents: 'auto', display: 'flex' }}>
          <ThemeSwitch dark={dark} onToggle={toggleTheme} scale={0.55} />
        </motion.div>

        <div ref={profileRef} style={{ position: 'relative', pointerEvents: 'auto' }}>
          <div style={{ ...barGlass(dark), display: 'flex', alignItems: 'center', padding: '0 4px' }}>
            {user ? (
              <BarButton {...colors} label="Account" expanded={menuOpen} onClick={() => setMenuOpen(o => !o)} style={{ color: pt.text }}>
                <UserIcon color={pt.text} size={14} />
                <span style={{ maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Dr. {profile?.name || '...'}</span>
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

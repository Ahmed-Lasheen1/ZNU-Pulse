import { useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { getPulseTheme, pulseType } from '@/shared/theme/premiumTheme'
import PulseGlassRow from '@/shared/ui/glass/PulseGlassRow'
import { usePrefersReducedMotion } from '@/shared/hooks/usePrefersReducedMotion'

// Settings handed to a card when the deck draws it.
export interface DeckCardState {
  expanded: boolean
  // Set on the top card of a closed deck: tapping it opens the deck instead of its own action.
  onStackTap?: () => void
  // Lets a card report that it has more text than it shows while closed.
  onLongChange: (long: boolean) => void
  instant: boolean
  delay: number
}

export interface DeckItem {
  key: string
  render: (state: DeckCardState) => ReactNode
}

interface NoticeDeckProps {
  dark: boolean
  items: DeckItem[]
  // Entrance of the top card when Home first plays.
  entrance: { instant: boolean; delay: number }
}

// Space between cards of an open deck, in pixels.
const GAP = 14
// Visible strip of each card hiding under the top one.
const PEEK = 9
// Most strips drawn under the top card.
const MAX_PEEKS = 2
// Seconds between two cards being dealt out.
const DEAL_STAGGER = 0.07

// Home notices piled into one card; opening the pile deals the rest out underneath.
export default function NoticeDeck({ dark, items, entrance }: NoticeDeckProps) {
  const pt = getPulseTheme(dark)
  const reduced = usePrefersReducedMotion()
  const [open, setOpen] = useState(false)
  const [topIsLong, setTopIsLong] = useState(false)

  if (items.length === 0) return null

  const [top, ...rest] = items
  const canOpen = rest.length > 0 || topIsLong
  const expanded = open && canOpen
  const peeks = expanded ? 0 : Math.min(rest.length, MAX_PEEKS)
  const label = expanded ? 'Show less' : rest.length > 0 ? `Show all · ${rest.length} more` : 'Read more'

  return (
    <div>
      <div style={{ position: 'relative', zIndex: MAX_PEEKS + 1 }}>
        {top.render({
          expanded,
          onStackTap: canOpen && !expanded ? () => setOpen(true) : undefined,
          onLongChange: setTopIsLong,
          ...entrance,
        })}
      </div>

      {/* Edges of the hidden cards, each a little narrower than the one above. */}
      <motion.div
        aria-hidden
        initial={false}
        animate={{ height: peeks * PEEK }}
        transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 26 }}
        style={{ position: 'relative' }}
      >
        {Array.from({ length: peeks }, (_, i) => (
          <div key={i} style={{
            position: 'absolute', left: (i + 1) * 12, right: (i + 1) * 12, top: i * PEEK - 10, height: PEEK + 10,
            zIndex: MAX_PEEKS - i, borderRadius: '0 0 16px 16px', opacity: 1 - i * 0.35,
            border: `1px solid ${pt.border}`, borderTop: 'none',
            background: dark ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.7)',
          }} />
        ))}
      </motion.div>

      <AnimatePresence initial={false}>
        {expanded && rest.map((item, i) => (
          <motion.div
            key={item.key}
            initial={reduced ? false : { height: 0, opacity: 0, y: -28, scale: 0.92, rotateX: -35, overflow: 'hidden' }}
            animate={{ height: 'auto', opacity: 1, y: 0, scale: 1, rotateX: 0, transitionEnd: { overflow: 'visible' } }}
            exit={reduced
              ? { opacity: 0, transition: { duration: 0 } }
              : { height: 0, opacity: 0, y: -20, scale: 0.94, rotateX: -25, overflow: 'hidden', transition: { duration: 0.22, delay: (rest.length - 1 - i) * 0.03 } }}
            transition={{ type: 'spring', stiffness: 260, damping: 24, delay: i * DEAL_STAGGER }}
            style={{ transformOrigin: 'top center', transformPerspective: 800 }}
          >
            <div style={{ paddingTop: GAP }}>
              {item.render({ expanded: true, onLongChange: () => {}, instant: true, delay: 0 })}
            </div>
          </motion.div>
        ))}
      </AnimatePresence>

      {canOpen && (
        <motion.div
          initial={entrance.instant ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: entrance.instant ? 0 : 1 }}
          style={{ display: 'flex', justifyContent: 'center', marginTop: 10 }}
        >
          <PulseGlassRow dark={dark} radius={999} onClick={() => setOpen(!expanded)}>
            <div style={{ ...pulseType.small, fontWeight: 700, color: pt.textSecondary, padding: '7px 16px', display: 'flex', alignItems: 'center', gap: 6 }}>
              {label}
              <motion.span
                aria-hidden
                initial={false}
                animate={{ rotate: expanded ? 180 : 0 }}
                transition={{ duration: reduced ? 0 : 0.25 }}
                style={{ display: 'inline-flex' }}
              >
                <ChevronDown size={14} />
              </motion.span>
            </div>
          </PulseGlassRow>
        </motion.div>
      )}
    </div>
  )
}

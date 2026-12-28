"use client"

import { useContext } from "react"
import type { CSSProperties, ReactNode, KeyboardEvent } from "react"
import { motion } from "framer-motion"
import { ENTRANCE_PAUSE } from "@/shared/theme/pulseMotion"
import { PRESS_TOUCH_DELAY_MS } from "@/shared/theme/tokens"
import { getPulseTheme } from "@/shared/theme/premiumTheme"
import { liquidGlassShadow, liquidGlassBackdrop, liquidGlassTint, glassLift, glassLight, glassRim, SUPPORTS_GLASS_RIM } from "@/shared/theme/liquidGlass"
import { useLiquidPress, LiquidPressLens, pressClassName } from "@/shared/ui/glass/liquidPress"
import { GlassDepthContext } from '@/shared/ui/glass/GlassDepth'

// Visual weight of a card: 'hero' is the one main card of a page, 'quiet' is for repeated or secondary rows.
export type GlassTone = "standard" | "hero" | "quiet"

// Lens tint strength on cards: kept light so the card's own text stays readable while pressed.
const CARD_LENS_STRENGTH = 0.45

interface LiquidGlassCardProps {
  children: ReactNode
  dark?: boolean
  onClick?: () => void
  delay?: number
  className?: string
  style?: CSSProperties
  // Only Home opts out of this (instant={!playEntrance}) to play its
  // staggered reveal once per tab session. Every other page renders
  // straight into its final state by default — no reason to pay the
  // Home-only entrance pause on ordinary navigations.
  instant?: boolean
  // Defaults to 'standard', which looks exactly like cards did before tones existed.
  tone?: GlassTone
  // Marks the main card of a page, which also gets the accent glow.
  lit?: boolean
  // Color of the module or subject the card stands for; tints its glow and rim.
  accent?: string
  // Accessible name and expanded state, for a clickable card that acts as a labelled toggle.
  'aria-label'?: string
  'aria-expanded'?: boolean
}

// Glass card with an optional entrance animation, a visual weight (tone), and, when clickable,
// keyboard activation plus the shared liquid press (hover hint, scale and clear lens).
export default function LiquidGlassCard({
  children,
  dark,
  onClick,
  delay = 0,
  className,
  style = {},
  instant = true,
  tone = "standard",
  lit = false,
  accent,
  ...aria
}: LiquidGlassCardProps) {
  const interactive = !!onClick
  const pt = getPulseTheme(!!dark)
  // Only outer cards catch the light; a card inside a card stays plain.
  const nested = useContext(GlassDepthContext)
  const glow = accent ?? (lit ? pt.cobalt : null)
  const press = useLiquidPress({ disabled: !interactive, touchDelayMs: PRESS_TOUCH_DELAY_MS })

  // Activates a clickable card from the keyboard (Enter or Space) and shows the press.
  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!interactive) return
    press.handlers.onKeyDown(e)
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      onClick?.()
    }
  }

  const { borderRadius = 18, ...contentStyle } = style as CSSProperties & { borderRadius?: number | string }
  const entranceDelay = ENTRANCE_PAUSE + (delay / 1000) * 1.5

  const rootClassName = interactive
    ? [className, 'glass-focus-ring'].filter(Boolean).join(' ')
    : className

  return (
    <motion.div
      {...aria}
      {...(interactive ? press.handlers : {})}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      className={rootClassName}
      style={{ position: 'relative', cursor: interactive ? 'pointer' : 'default', borderRadius, boxShadow: glassLift(!!dark, tone) }}
      initial={instant ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={instant ? { duration: 0 } : { duration: 0.75, delay: entranceDelay, ease: [0.34, 1.56, 0.64, 1] }}
    >
      <div
        className={interactive ? pressClassName('card') : undefined}
        data-pressed={interactive ? press.pressed : undefined}
        style={{
          position: 'relative',
          isolation: 'isolate',
          overflow: 'hidden',
          borderRadius,
          height: '100%',
          ...liquidGlassBackdrop(),
        }}
      >
        <div
          aria-hidden
          style={{
            position: 'absolute', inset: 0, zIndex: 0, borderRadius: 'inherit',
            pointerEvents: 'none',
            boxShadow: liquidGlassShadow(!!dark),
          }}
        />
        <div
          aria-hidden
          style={{
            position: 'absolute', inset: 0, zIndex: 0, borderRadius: 'inherit',
            pointerEvents: 'none',
            background: liquidGlassTint(!!dark, tone),
          }}
        />

        {/* Light layers sit under the content and never take taps. */}
        {!nested && (
          <div aria-hidden style={{ position: 'absolute', inset: 0, zIndex: 0, borderRadius: 'inherit', pointerEvents: 'none', background: glassLight(!!dark, glow) }} />
        )}
        {!nested && SUPPORTS_GLASS_RIM && (
          <div aria-hidden style={{ position: 'absolute', inset: 0, zIndex: 0, borderRadius: 'inherit', pointerEvents: 'none', opacity: glow ? 1 : 0.8, ...glassRim(!!dark, glow ?? pt.cobalt) }} />
        )}

        <div style={{ position: 'relative', zIndex: 10, ...contentStyle }}>
          <GlassDepthContext.Provider value>{children}</GlassDepthContext.Provider>
        </div>

        {interactive && <LiquidPressLens accent={pt.cobalt} secondary={pt.indigo} strength={CARD_LENS_STRENGTH} style={{ zIndex: 20 }} />}
      </div>
    </motion.div>
  )
}

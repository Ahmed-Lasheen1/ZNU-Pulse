'use client'

import { Sun, Moon } from 'lucide-react'
import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { getPulseTheme } from '@/shared/theme/premiumTheme'
import { LiquidPressLens, pressClassName } from '@/shared/ui/glass/liquidPress'
import { useSwitchThumb } from '@/shared/ui/controls/useSwitchThumb'

interface Particle {
  id: number
  delay: number
  duration: number
}

interface ThemeSwitchProps {
  dark: boolean
  onToggle: () => void
  scale?: number
  stretchX?: number
}

// Dark/light switch that moves like the tab row highlight: the sun/moon thumb lifts into clear glass while pressed,
// dragged or travelling, stretches like jelly, can be dragged, and lands solid; the track itself never scales on press,
// it only stretches like a pressed button when the thumb is pulled past an end or the switch is pulled up or down.
export default function ThemeSwitch({ dark, onToggle, scale = 1, stretchX = 1 }: ThemeSwitchProps) {
  const [particles, setParticles] = useState<Particle[]>([])
  const [isAnimating, setIsAnimating] = useState(false)
  const isDark = dark
  const pt = getPulseTheme(dark)
  const particleTimeoutRef = useRef<ReturnType<typeof setTimeout>>()

  useEffect(() => {
    return () => { if (particleTimeoutRef.current) clearTimeout(particleTimeoutRef.current) }
  }, [])

  const BASE_W = 104
  const BASE_H = 64
  const TRACK_PADDING = 6
  const BORDER_WIDTH = 2
  const THUMB_SIZE = BASE_H - TRACK_PADDING * 2

  const trackW = BASE_W * stretchX
  const thumbTravel = trackW - THUMB_SIZE - TRACK_PADDING * 2 - BORDER_WIDTH * 2

  // Starts the short burst of particles around the thumb.
  function generateParticles() {
    const newParticles: Particle[] = []
    const particleCount = 3
    for (let i = 0; i < particleCount; i++) {
      newParticles.push({ id: i, delay: i * 0.1, duration: 0.6 + i * 0.1 })
    }
    setParticles(newParticles)
    setIsAnimating(true)
    if (particleTimeoutRef.current) clearTimeout(particleTimeoutRef.current)
    particleTimeoutRef.current = setTimeout(() => { setIsAnimating(false); setParticles([]) }, 1000)
  }

  // Plays the particles and switches the theme (used by taps, keys and drags alike).
  function handleToggle() {
    generateParticles()
    onToggle()
  }

  const thumb = useSwitchThumb({
    on: isDark, travel: thumbTravel, onToggle: handleToggle, spring: { stiffness: 300, damping: 20 },
  })

  return (
    <div style={{
      width: trackW * scale, height: BASE_H * scale,
      position: 'relative', display: 'inline-block'
    }}>
      <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>
        <motion.button
          ref={thumb.trackRef}
          {...thumb.trackHandlers}
          onClick={thumb.onClick}
          className={`${pressClassName('pill')} liquid-press-switch`}
          data-pressed={thumb.glass}
          style={{
            position: 'relative',
            display: 'flex', height: BASE_H, width: trackW, alignItems: 'center',
            borderRadius: 999, padding: TRACK_PADDING,
            // Sideways drags belong to the thumb; vertical scrolling still works.
            touchAction: 'pan-y pinch-zoom',
            background: isDark
              ? `radial-gradient(ellipse at top left, ${pt.surfaceRaised} 0%, ${pt.surfaceFlat} 50%, ${pt.canvas} 100%)`
              : `radial-gradient(ellipse at top left, #ffffff 0%, #ffffff 45%, ${pt.surfaceFlat} 100%)`,
            boxShadow: isDark
              ? `inset 3px 3px 8px rgba(0,0,0,0.5), inset -3px -3px 8px rgba(90,120,165,0.35), inset 0 2px 4px rgba(0,0,0,0.5), inset 0 -2px 4px rgba(90,120,165,0.3), 0 2px 4px rgba(0,0,0,0.3), 0 8px 16px rgba(0,0,0,0.25), 0 16px 32px rgba(0,0,0,0.18)`
              : `inset 3px 3px 8px rgba(175,192,214,0.35), inset -3px -3px 8px rgba(255,255,255,1), inset 0 2px 4px rgba(175,192,214,0.3), inset 0 -2px 4px rgba(255,255,255,1), 0 2px 4px rgba(0,0,0,0.06), 0 8px 16px rgba(0,0,0,0.05), 0 16px 32px rgba(0,0,0,0.04)`,
            border: `${BORDER_WIDTH}px solid ${pt.border}`,
            outline: 'none', cursor: 'pointer',
            // Stretch while the switch is pulled (motion values from useSwitchThumb).
            ...thumb.trackStretch,
          }}
          aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
          role="switch"
          aria-checked={isDark}
        >
          <div style={{
            position: 'absolute', inset: 3, borderRadius: 999, pointerEvents: 'none',
            boxShadow: isDark
              ? 'inset 0 2px 5px rgba(0,0,0,0.5), inset 0 -1px 2px rgba(90,120,165,0.25)'
              : 'inset 0 2px 5px rgba(175,192,214,0.3), inset 0 -1px 2px rgba(255,255,255,0.8)',
          }} />

          <div style={{
            position: 'absolute', inset: 0, borderRadius: 999, pointerEvents: 'none',
            background: isDark
              ? `radial-gradient(ellipse at top, rgba(90,120,165,0.12) 0%, transparent 50%), linear-gradient(to bottom, rgba(90,120,165,0.15) 0%, transparent 30%, transparent 70%, rgba(0,0,0,0.15) 100%)`
              : `radial-gradient(ellipse at top, rgba(255,255,255,0.8) 0%, transparent 50%), linear-gradient(to bottom, rgba(255,255,255,0.7) 0%, transparent 30%, transparent 70%, rgba(175,192,214,0.12) 100%)`,
            mixBlendMode: 'overlay',
          }} />

          <div style={{
            position: 'absolute', inset: 0, borderRadius: 999, pointerEvents: 'none',
            boxShadow: isDark ? 'inset 0 0 12px rgba(0,0,0,0.3)' : 'inset 0 0 12px rgba(175,192,214,0.15)',
          }} />

          <div style={{
            position: 'absolute', inset: 0, display: 'flex', alignItems: 'center',
            justifyContent: 'space-between', padding: '0 16px'
          }}>
            <Sun size={20} color={isDark ? pt.faint : pt.amber} />
            <Moon size={20} color={isDark ? pt.faint : pt.sub} />
          </div>

          <motion.div
            style={{
              position: 'relative', zIndex: 1,
              display: 'flex', height: THUMB_SIZE, width: THUMB_SIZE, alignItems: 'center', justifyContent: 'center',
              borderRadius: 999,
              x: thumb.x, scaleX: thumb.scaleX, scaleY: thumb.scaleY,
            }}
          >
            <div
              className="liquid-press-solid-fade"
              style={{
                position: 'absolute', inset: 0, borderRadius: 999, overflow: 'hidden',
                background: isDark
                  ? `linear-gradient(145deg, #7fb0ff 0%, ${pt.cobalt} 55%, #2a5cd8 100%)`
                  : `linear-gradient(145deg, #ffffff 0%, #fefefe 50%, ${pt.surfaceFlat} 100%)`,
                boxShadow: isDark
                  ? `inset 2px 2px 4px rgba(255,255,255,0.35), inset -2px -2px 4px rgba(0,0,0,0.25), 0 1px 2px rgba(255,255,255,0.15), 0 6px 20px rgba(76,134,255,0.35), 0 3px 8px rgba(0,0,0,0.3)`
                  : `inset 2px 2px 4px rgba(199,211,227,0.3), inset -2px -2px 4px rgba(255,255,255,1), inset 0 1px 2px rgba(255,255,255,1), 0 1px 2px rgba(255,255,255,1), 0 8px 32px rgba(0,0,0,0.18), 0 4px 12px rgba(0,0,0,0.12), 0 2px 4px rgba(0,0,0,0.08)`,
                border: isDark ? '2px solid rgba(255,255,255,0.4)' : '2px solid rgba(255,255,255,0.9)',
              }}
            >
              <div style={{
                position: 'absolute', inset: 0, borderRadius: 999, pointerEvents: 'none',
                background: 'linear-gradient(to bottom, rgba(255,255,255,0.45) 0%, transparent 40%, rgba(0,0,0,0.06) 100%)',
                mixBlendMode: 'overlay',
              }} />
            </div>

            <div style={{ position: 'absolute', inset: 0, borderRadius: 999, overflow: 'hidden', pointerEvents: 'none' }}>
              {isAnimating && particles.map((particle) => (
                <div key={particle.id} style={{
                  position: 'absolute', inset: 0, display: 'flex',
                  alignItems: 'center', justifyContent: 'center', pointerEvents: 'none'
                }}>
                  <motion.div
                    style={{
                      position: 'absolute', borderRadius: 999,
                      width: 10, height: 10,
                      background: isDark
                        ? `radial-gradient(circle, #7fb0ff80 0%, #7fb0ff00 70%)`
                        : `radial-gradient(circle, ${pt.amber}b3 0%, ${pt.amber}00 70%)`,
                      mixBlendMode: 'normal',
                    }}
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: isDark ? 6 : 8, opacity: [0, 1, 0] }}
                    transition={{ duration: isDark ? 0.5 : particle.duration, delay: particle.delay, ease: 'easeOut' }}
                  >
                    <div style={{
                      position: 'absolute', inset: 0, borderRadius: 999, opacity: 0.4,
                      backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
                      mixBlendMode: 'overlay',
                    }} />
                  </motion.div>
                </div>
              ))}
            </div>

            <div style={{ position: 'relative', zIndex: 1 }}>
              {isDark ? <Moon size={20} color="#fff" /> : <Sun size={20} color={pt.amber} />}
            </div>

            <LiquidPressLens
              deep
              accent={pt.cobalt}
              secondary={pt.indigo}
              strength={0.9}
              style={{
                boxShadow: `0 6px 16px ${pt.cobalt}66, inset 0 1.5px 1px rgba(255,255,255,0.9), inset 0 -1.5px 1px rgba(255,255,255,0.5), inset 0 0 10px ${pt.cobalt}80`,
              }}
            />
          </motion.div>
        </motion.button>
      </div>
    </div>
  )
}

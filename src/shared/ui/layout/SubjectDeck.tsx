import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { animate, motion, useMotionValue, useTransform, type MotionValue } from 'framer-motion'
import { getPulseTheme, pulseType } from '@/shared/theme/premiumTheme'
import { adaptColor } from '@/shared/theme/adaptColor'
import { PRESS_TOUCH_DELAY_MS } from '@/shared/theme/tokens'
import LiquidGlassCard from '@/shared/ui/glass/liquid-glass-card'
import PulseGlassRow from '@/shared/ui/glass/PulseGlassRow'
import { useLiquidPress, LiquidPressLens, pressClassName } from '@/shared/ui/glass/liquidPress'
import { ModuleIcon, NotesIcon } from '@/shared/icons/medicalIcons'
import { BookIcon } from '@/shared/icons/tool-icons'
import { usePrefersReducedMotion } from '@/shared/hooks/usePrefersReducedMotion'

export interface DeckSubject {
  id: string
  name: string
  icon?: string | null
  color: string
  // Progress shown by the ring; a total of 0 leaves it empty.
  done: number
  total: number
}

interface SubjectDeckProps {
  dark: boolean
  subjects: DeckSubject[]
  // Null when no subject is chosen.
  activeId: string | null
  onSelect: (id: string | null) => void
  // Lets a tap on the chosen sphere unchoose it.
  allowDeselect?: boolean
  // Card shown between the orbit and the sheet; stays when no subject is chosen.
  middle?: ReactNode
  // Button shown at the top of the sheet (for example "Practice All").
  action?: ReactNode
  // Lesson cards of the chosen subject.
  children: ReactNode
}

// Angle between neighbouring spheres on the orbit, in radians.
const STEP = 0.72
// How far the sides of the orbit rise above the front.
const DEPTH = 46
// Circumference of the progress ring (radius 38).
const RING = 2 * Math.PI * 38
// Fewest subjects for which the orbit turns endlessly.
const LOOP_FROM = 5

// Shortest signed distance on a looping orbit; unchanged on a straight one.
function wrap(distance: number, count: number) {
  return count >= LOOP_FROM ? distance - count * Math.round(distance / count) : distance
}

// Finds the glass ball that a press on a sphere button should stretch.
function findSphereSurface(handler: HTMLElement) {
  return handler.querySelector<HTMLElement>('.deck-glass')
}

interface OrbProps {
  dark: boolean
  subject: DeckSubject
  index: number
  count: number
  selected: boolean
  // True while the orbit is being dragged.
  dragging: boolean
  position: MotionValue<number>
  radius: MotionValue<number>
  onPick: () => void
}

// One glass sphere placed on the orbit according to its distance from the center.
function Orb({ dark, subject, index, count, selected, dragging, position, radius, onPick }: OrbProps) {
  const pt = getPulseTheme(dark)
  const color = subject.color
  const share = subject.total > 0 ? subject.done / subject.total : 0
  const press = useLiquidPress({ touchDelayMs: PRESS_TOUCH_DELAY_MS, target: findSphereSurface })

  // Angle of this sphere; 0 is the front.
  const angle = useTransform(position, p => Math.max(-Math.PI, Math.min(Math.PI, wrap(index - p, count) * STEP)))
  const x = useTransform([angle, radius], ([a, r]: number[]) => Math.sin(a) * r)
  const y = useTransform(angle, a => -(1 - Math.cos(a)) * DEPTH)
  const scale = useTransform(angle, a => Math.max(0.35, 0.35 + 0.65 * Math.cos(a)))
  const opacity = useTransform(angle, a => Math.max(0, Math.min(1, Math.cos(a) * 1.1 + 0.25)))
  const zIndex = useTransform(angle, a => Math.round(Math.cos(a) * 100) + 100)
  const pointerEvents = useTransform(opacity, o => (o < 0.2 ? 'none' : 'auto'))

  // Lets go of the press as soon as it turns into a drag.
  useEffect(() => {
    if (dragging) press.handlers.onPointerCancel()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragging])

  return (
    <motion.button
      type="button"
      className="deck-item glass-focus-ring"
      aria-pressed={selected}
      aria-label={subject.total > 0 ? `${subject.name}, ${subject.done} of ${subject.total} done` : subject.name}
      {...(press.handlers as object)}
      onClick={onPick}
      style={{ x, y, scale, opacity, zIndex, pointerEvents }}
    >
      <span className="deck-orb">
        {/* Glowing base under the sphere. */}
        <span aria-hidden style={{
          position: 'absolute', left: 12, right: 12, bottom: -4, height: 12, borderRadius: '50%',
          background: `radial-gradient(ellipse, ${color}${selected ? 'cc' : '55'}, transparent 70%)`,
        }} />
        {selected && <span aria-hidden className="deck-pulse" style={{ border: `2px solid ${color}` }} />}

        <span
          className={`deck-glass ${pressClassName('bar')} liquid-press-nohover`}
          data-pressed={press.pressed}
          style={{
            position: 'absolute', inset: 9, borderRadius: '50%', overflow: 'hidden',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: `radial-gradient(circle at 50% 110%, ${color}cc, transparent 60%), radial-gradient(circle at 35% 30%, ${color}55, ${color}1f 55%, ${color}55), ${pt.surface}`,
            border: '1px solid rgba(255,255,255,0.35)',
            boxShadow: `inset 0 -8px 16px ${color}88, inset 0 5px 12px rgba(255,255,255,0.35)${selected ? `, 0 0 22px ${color}aa` : ''}`,
          }}
        >
          {subject.icon
            ? <ModuleIcon value={subject.icon} size={32} color={adaptColor(color, dark)} />
            : <BookIcon size={32} color={adaptColor(color, dark)} />}
          {/* Top reflection that makes the sphere read as glass. */}
          <span aria-hidden style={{
            position: 'absolute', top: 3, left: '16%', right: '16%', height: '38%', borderRadius: '50%',
            background: 'linear-gradient(180deg, rgba(255,255,255,0.75), rgba(255,255,255,0.04))', opacity: 0.6,
          }} />
          <LiquidPressLens accent={color} secondary={pt.indigo} />
        </span>

        <svg viewBox="0 0 84 84" aria-hidden style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)', pointerEvents: 'none' }}>
          <circle cx="42" cy="42" r="38" fill="none" stroke={`${color}33`} strokeWidth="3" />
          {share > 0 && (
            <circle cx="42" cy="42" r="38" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${RING * share} ${RING}`} />
          )}
        </svg>
      </span>
      {/* One line only; the chosen name may be wider than its sphere. */}
      <span dir="auto" style={{
        color: selected ? pt.textPrimary : pt.textMuted, fontWeight: 800,
        fontSize: selected ? 15 : 12.5, lineHeight: 1.2,
        width: 'max-content', maxWidth: selected ? 240 : 100,
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
      }}>{subject.name}</span>
    </motion.button>
  )
}

// Subjects on a draggable orbit, an optional card, then a sheet of the chosen subject's lessons underneath.
export default function SubjectDeck({ dark, subjects, activeId, onSelect, allowDeselect = false, middle, action, children }: SubjectDeckProps) {
  const pt = getPulseTheme(dark)
  const reduced = usePrefersReducedMotion()
  const count = subjects.length
  const activeIndex = subjects.findIndex(s => s.id === activeId)
  const active = activeIndex >= 0 ? subjects[activeIndex] : null

  const [dragging, setDragging] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const controls = useRef<ReturnType<typeof animate> | null>(null)
  const drag = useRef<{ id: number; startX: number; startY: number; from: number; moved: boolean; lastX: number; lastTime: number; speed: number } | null>(null)
  const suppressClick = useRef(false)
  const opened = useRef(false)
  // Which sphere is at the front; fractions are positions between two spheres.
  const position = useMotionValue(Math.max(0, activeIndex))
  const radius = useMotionValue(160)

  // Glides the orbit to a position.
  function settle(target: number) {
    controls.current?.stop()
    if (reduced) { position.set(target); return }
    controls.current = animate(position, target, { type: 'spring', stiffness: 170, damping: 21 })
  }

  // Turns the orbit the shortest way to a sphere.
  function turnTo(index: number) {
    settle(position.get() + wrap(index - position.get(), count))
  }

  // Fits the orbit to the available width.
  useLayoutEffect(() => {
    const el = stageRef.current
    if (!el) return
    // Sets the orbit's radius from the current width.
    const fit = () => radius.set(Math.max(110, Math.min(330, el.clientWidth / 2 - 36)))
    fit()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    return () => observer.disconnect()
  }, [radius, count])

  // Keeps the chosen subject centered, with a short spin the first time.
  useEffect(() => {
    if (activeIndex < 0) return
    if (!opened.current && !reduced) position.set(activeIndex - 1.2)
    opened.current = true
    turnTo(activeIndex)
    return () => controls.current?.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, count, reduced])

  // Starts a possible drag.
  function handlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return
    controls.current?.stop()
    drag.current = {
      id: e.pointerId, startX: e.clientX, startY: e.clientY, from: position.get(),
      moved: false, lastX: e.clientX, lastTime: e.timeStamp, speed: 0,
    }
  }

  // Turns the orbit with the pointer.
  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    // Ends a mouse drag that was released outside the orbit.
    if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) { finishDrag(e); return }
    const dx = e.clientX - d.startX
    if (!d.moved) {
      if (Math.abs(dx) < 6) return
      // A mostly vertical finger movement is a page scroll.
      if (e.pointerType === 'touch' && Math.abs(e.clientY - d.startY) > Math.abs(dx)) { drag.current = null; return }
      d.moved = true
      setDragging(true)
      if (e.pointerType !== 'touch') e.currentTarget.setPointerCapture(e.pointerId)
    }
    let next = d.from - dx / (radius.get() * Math.sin(STEP))
    // A short orbit resists being pulled past its ends.
    if (count < LOOP_FROM) {
      if (next < 0) next *= 0.3
      if (next > count - 1) next = count - 1 + (next - count + 1) * 0.3
    }
    position.set(next)
    d.speed = (e.clientX - d.lastX) / Math.max(1, e.timeStamp - d.lastTime)
    d.lastX = e.clientX
    d.lastTime = e.timeStamp
  }

  // Snaps to the nearest sphere (a flick carries further) and chooses it.
  function finishDrag(e: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    setDragging(false)
    if (!d.moved) {
      if (activeIndex >= 0) turnTo(activeIndex)
      else settle(Math.round(position.get()))
      return
    }
    const flick = Math.max(-2, Math.min(2, (d.speed * 160) / (radius.get() * Math.sin(STEP))))
    let target = Math.round(position.get() - flick)
    if (count < LOOP_FROM) target = Math.max(0, Math.min(count - 1, target))
    settle(target)
    suppressClick.current = true
    setTimeout(() => { suppressClick.current = false }, 0)
    const id = subjects[((target % count) + count) % count].id
    if (id !== activeId) onSelect(id)
  }

  // Chooses a tapped sphere, or unchooses the chosen one.
  function pick(index: number) {
    if (suppressClick.current) return
    if (index === activeIndex) {
      if (allowDeselect) onSelect(null)
      return
    }
    turnTo(index)
    onSelect(subjects[index].id)
  }

  // Arrow keys step around the orbit.
  function handleKeyDown(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const from = activeIndex >= 0 ? activeIndex : Math.round(position.get())
    let next = from + (e.key === 'ArrowRight' ? 1 : -1)
    next = count >= LOOP_FROM ? (next + count) % count : Math.max(0, Math.min(count - 1, next))
    turnTo(next)
    onSelect(subjects[next].id)
  }

  if (count === 0) return null

  return (
    <div>
      <style>{`
        .deck-stage { position: relative; height: 146px; overflow: hidden; touch-action: pan-y pinch-zoom; cursor: grab; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
        .deck-stage:active { cursor: grabbing; }
        .deck-item { position: absolute; top: 16px; left: calc(50% - 50px); width: 100px; padding: 0; border: none; background: none; cursor: pointer; font: inherit; border-radius: 16px; display: flex; flex-direction: column; align-items: center; gap: 8px; -webkit-tap-highlight-color: transparent; }
        .deck-orb { position: relative; display: block; width: 90px; height: 90px; }
        .deck-item[aria-pressed="true"] .deck-orb { animation: deck-float 1.8s ease-in-out 2; }
        .deck-pulse { position: absolute; inset: 6px; border-radius: 50%; opacity: 0; animation: deck-pulse 0.9s ease-out; }
        .deck-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 360px), 1fr)); gap: 8px; align-items: start; }
        .deck-grid > .deck-wide { grid-column: 1 / -1; }
        @keyframes deck-float { 50% { transform: translateY(-6px); } }
        @keyframes deck-pulse { from { opacity: 0.8; } to { opacity: 0; transform: scale(1.3); } }
        @keyframes deck-in { from { opacity: 0; transform: translateY(10px); } }
        .deck-grid > * { animation: deck-in 0.22s ease-out backwards; }
        ${Array.from({ length: 8 }, (_, i) => `.deck-grid > :nth-child(${i + 2}) { animation-delay: ${(i + 1) * 0.035}s; }`).join('\n')}
        .deck-grid > :nth-child(n + 10) { animation-delay: 0.3s; }
        @media (prefers-reduced-motion: reduce) {
          .deck-item[aria-pressed="true"] .deck-orb, .deck-pulse, .deck-grid > * { animation: none; }
        }
      `}</style>

      <div
        ref={stageRef}
        className="deck-stage"
        role="group"
        aria-label="Subjects"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onKeyDown={handleKeyDown}
      >
        {subjects.map((subject, i) => (
          <Orb
            key={`${subject.id}-${count}`}
            dark={dark}
            subject={subject}
            index={i}
            count={count}
            selected={i === activeIndex}
            dragging={dragging}
            position={position}
            radius={radius}
            onPick={() => pick(i)}
          />
        ))}
      </div>

      {middle && <div style={{ marginBottom: 16 }}>{middle}</div>}

      {active && (
        <LiquidGlassCard dark={dark} delay={0} style={{ padding: 12, borderTop: `2px solid ${active.color}` }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '2px 4px 12px' }}>
            <h3 dir="auto" title={active.name} style={{
              ...pulseType.cardTitle, fontSize: 'clamp(15px, 4.2vw, 17px)', color: pt.textPrimary, margin: 0,
              minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>{active.name}</h3>
            {action}
          </div>
          {/* Keyed by subject so the entrance replays on every switch. */}
          <div key={active.id} className="deck-grid">{children}</div>
        </LiquidGlassCard>
      )}
    </div>
  )
}

// Tappable lesson row inside the sheet: a title block on the left and a count or badge on the right.
export function DeckRow({ dark, onClick, children }: { dark: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <PulseGlassRow dark={dark} radius={12} onClick={onClick}>
      <div style={{ padding: '9px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        {children}
      </div>
    </PulseGlassRow>
  )
}

// Full-width summary row in its subject's or module's color, used above and inside the sheet.
export function SummaryRow({ dark, title, color, onOpen }: { dark: boolean; title: string; color: string; onOpen: () => void }) {
  const pt = getPulseTheme(dark)
  const textColor = adaptColor(color, dark)
  return (
    <div className="deck-wide">
      <PulseGlassRow dark={dark} radius={12} onClick={onOpen}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px', borderRadius: 12,
          background: `linear-gradient(90deg, ${color}30, ${color}08)`, borderLeft: `4px solid ${color}`,
        }}>
          <NotesIcon color={textColor} size={20} />
          <span dir="auto" style={{ flex: 1, minWidth: 0, color: pt.textPrimary, fontSize: 14, fontWeight: 800, overflowWrap: 'anywhere' }}>{title}</span>
          <span style={{ color: textColor, fontSize: 12, fontWeight: 800, whiteSpace: 'nowrap' }}>Open →</span>
        </div>
      </PulseGlassRow>
    </div>
  )
}

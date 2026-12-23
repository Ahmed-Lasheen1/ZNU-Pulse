import { useLayoutEffect, useState, type CSSProperties, type ReactNode } from 'react'

// Delay before a skeleton becomes visible, so fast loads show nothing.
const FADE_DELAY_MS = 150
// Length of one pulse cycle.
const PULSE_MS = 1400
// Longest gap between two skeletons that still counts as one continuous loading state.
const HANDOFF_WINDOW_MS = 100

// Shared skeleton animation: a delayed fade-in, then a soft pulse (off for reduced motion).
export const SKELETON_STYLES = `
  @keyframes skeletonFadeIn { from { opacity: 0 } to { opacity: 1 } }
  @keyframes skeletonPulse { 0%, 100% { opacity: 0.55 } 50% { opacity: 1 } }
  .pulse-skeleton { animation: skeletonFadeIn 0.25s ease ${FADE_DELAY_MS}ms both; }
  .pulse-skeleton-block { animation: skeletonPulse ${PULSE_MS}ms ease-in-out infinite; animation-delay: var(--skeleton-phase, 0ms); }
  @media (prefers-reduced-motion: reduce) { .pulse-skeleton-block { animation: none; } }
`

// Module-level record of the current loading chain, shared by every skeleton.
let liveCount = 0
let chainStartedAt = 0
let lastGoneAt = -Infinity

// True when a skeleton is on screen and past its invisible delay.
export function isSkeletonOnScreen() {
  return liveCount > 0 && performance.now() - chainStartedAt >= FADE_DELAY_MS
}

// Continues the previous skeleton's fade and pulse clock so a swap between skeletons is invisible.
function useSkeletonHandoff(): CSSProperties {
  const [timing] = useState(() => {
    const now = performance.now()
    const continuing = liveCount > 0 || now - lastGoneAt < HANDOFF_WINDOW_MS
    const start = continuing ? chainStartedAt : now
    const style = {
      animationDelay: `${FADE_DELAY_MS - (now - start)}ms`,
      '--skeleton-phase': `${-(now % PULSE_MS)}ms`,
    } as CSSProperties
    return { start, style }
  })

  // Registers this skeleton while it is mounted.
  useLayoutEffect(() => {
    if (liveCount === 0) chainStartedAt = timing.start
    liveCount++
    return () => {
      liveCount--
      lastGoneAt = performance.now()
    }
  }, [timing])

  return timing.style
}

const BLOCK_BG = 'rgba(140,165,200,0.35)'
const glass: CSSProperties = { background: 'rgba(255,255,255,0.14)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.28)' }
const card: CSSProperties = { ...glass, borderRadius: 18 }

// One pulsing placeholder block.
export function Skeleton({ w = '100%', h = 14, r = 8, style }: { w?: number | string; h?: number; r?: number | string; style?: CSSProperties }) {
  return <div className="pulse-skeleton-block" style={{ width: w, height: h, borderRadius: r, background: BLOCK_BG, flexShrink: 0, ...style }} />
}

// Fixed-height line box that centers a block, so skeleton rows match the height of the real text lines.
function Line({ lh, mt = 0, children }: { lh: number; mt?: number; children: ReactNode }) {
  return <div style={{ height: lh, marginTop: mt, display: 'flex', alignItems: 'center' }}>{children}</div>
}

// Announced skeleton group: carries the status role and the fade-in animation.
function Group({ label, className, style, children }: { label: string; className?: string; style?: CSSProperties; children: ReactNode }) {
  const timing = useSkeletonHandoff()
  return (
    <div className={`pulse-skeleton${className ? ` ${className}` : ''}`} role="status" aria-label={label} style={{ ...style, ...timing }}>
      <style>{SKELETON_STYLES}</style>
      {children}
    </div>
  )
}

// Wrapper for decorative skeleton pieces (intro, tabs): same fade-in as Group, hidden from assistive technology.
export function SkeletonDecor({ style, children }: { style?: CSSProperties; children: ReactNode }) {
  const timing = useSkeletonHandoff()
  return (
    <div className="pulse-skeleton" aria-hidden="true" style={{ ...style, ...timing }}>
      <style>{SKELETON_STYLES}</style>
      {children}
    </div>
  )
}

type RowsVariant = 'subject' | 'admin' | 'tree'

// Stack of placeholder rows in one of the app's list shapes (pill, admin, tree or subject card).
function Rows({ count, pill, variant }: { count: number; pill?: boolean; variant: RowsVariant }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: pill ? 12 : 10 }}>
      {Array.from({ length: count }, (_, i) => {
        if (pill) {
          return (
            <div key={i} style={{ ...glass, borderRadius: 999, padding: '10px 18px 10px 10px', display: 'flex', alignItems: 'center', gap: 14 }}>
              <Skeleton w={46} h={46} r="50%" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <Line lh={20.8}><Skeleton w="45%" h={15} /></Line>
                <Line lh={17.5} mt={2}><Skeleton w="80%" h={11} /></Line>
              </div>
              <Skeleton w={8} h={8} r="50%" />
            </div>
          )
        }
        if (variant === 'admin') {
          return (
            <div key={i} style={{ ...card, padding: '12px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                <Skeleton w={14} h={14} r={4} />
                <Skeleton w="40%" h={14} />
                <Skeleton w="22%" h={11} />
              </div>
              <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                <Skeleton w={38} h={26} r={10} />
                <Skeleton w={38} h={26} r={10} />
              </div>
            </div>
          )
        }
        if (variant === 'tree') {
          return (
            <div key={i} style={{ ...card, padding: '8px 10px' }}>
              <div style={{ padding: '5px 7px', display: 'flex', alignItems: 'center', gap: 6, height: 42 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0, padding: '0 2px' }}>
                  <Skeleton w={16} h={16} r={4} />
                  <Skeleton w={20} h={20} r={6} />
                  <Skeleton w="40%" h={14} />
                  <div style={{ flex: 1 }} />
                  <Skeleton w={90} h={11} />
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  {[0, 1, 2, 3].map(b => <Skeleton key={b} w={28} h={26} r={10} />)}
                </div>
              </div>
            </div>
          )
        }
        return (
          <div key={i} style={{ ...card, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
            <Skeleton w={18} h={18} r={5} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <Line lh={17.6}><Skeleton w="50%" h={13} /></Line>
              <Line lh={14.5} mt={1}><Skeleton w="22%" h={10} /></Line>
            </div>
            <Skeleton w={96} h={31} r={999} />
          </div>
        )
      })}
    </div>
  )
}

// Generic list of placeholder rows (subject cards by default, or admin, tree and pill rows).
export function CardRowsSkeleton({ count = 3, pill, variant = 'subject', label = 'Loading' }: { count?: number; pill?: boolean; variant?: RowsVariant; label?: string }) {
  return <Group label={label}><Rows count={count} pill={pill} variant={variant} /></Group>
}

// Placeholder for the checklist task rows.
export function ChecklistSkeleton({ count = 3 }: { count?: number }) {
  return (
    <Group label="Loading checklist" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} style={{ ...card, display: 'flex', alignItems: 'center', gap: 12, padding: '16px 20px' }}>
          <Skeleton w={26} h={26} r="50%" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <Line lh={18}><Skeleton w={i % 2 === 0 ? '62%' : '48%'} h={13} /></Line>
            <Line lh={14} mt={2}><Skeleton w="28%" h={10} /></Line>
          </div>
          <Skeleton w={8} h={8} r="50%" />
          <div style={{ width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Skeleton w={15} h={15} r={4} />
          </div>
        </div>
      ))}
    </Group>
  )
}

// Placeholder for the schedule cards, shaped like a collapsed study plan or an exam card.
export function ScheduleSkeleton({ count = 3, type = 'study' }: { count?: number; type?: 'study' | 'exam' }) {
  const exam = type === 'exam'
  return (
    <Group label="Loading schedules" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} style={card}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: exam ? '12px 16px' : '14px 18px' }}>
            {exam ? <Skeleton w={52} h={56} r={14} /> : <Skeleton w={42} h={42} r="50%" />}
            <div style={{ flex: 1, minWidth: 0 }}>
              <Line lh={20.8}><Skeleton w="50%" h={15} /></Line>
              <Line lh={17.5} mt={2}><Skeleton w="30%" h={11} /></Line>
            </div>
            {exam ? <Skeleton w={74} h={22} r={999} /> : <Skeleton w={16} h={16} r={4} />}
          </div>
          {!exam && <Skeleton w="auto" h={4} r={999} style={{ margin: '0 18px 16px' }} />}
        </div>
      ))}
    </Group>
  )
}

// Placeholder for the poll cards: badges, question, options and footer.
export function PollCardsSkeleton({ count = 2 }: { count?: number }) {
  return (
    <Group label="Loading polls" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} style={{ ...card, padding: '20px 22px' }}>
          <Skeleton w={150} h={22} r={999} style={{ marginBottom: 10 }} />
          <Line lh={20.8}><Skeleton w="70%" h={15} /></Line>
          <div style={{ marginTop: 14 }}>
            {[0, 1, 2].map(o => <Skeleton key={o} h={43} r={12} style={{ marginBottom: 8 }} />)}
          </div>
          <Line lh={17.5} mt={4}><Skeleton w="45%" h={11} /></Line>
        </div>
      ))}
    </Group>
  )
}

// Placeholder for the file rows.
export function FilesSkeleton({ count = 4 }: { count?: number }) {
  return (
    <Group label="Loading files" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} style={{ ...card, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '16px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }}>
            <Skeleton w={22} h={22} r={6} />
            <Line lh={20.8}><Skeleton w={i % 2 === 0 ? '55%' : '40%'} h={15} /></Line>
          </div>
          <Skeleton w={84} h={32} r={999} />
        </div>
      ))}
    </Group>
  )
}

// Placeholder for the summary list.
export function SummaryListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <Group label="Loading summaries" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} style={{ ...card, display: 'flex', alignItems: 'center', gap: 12, padding: 'clamp(14px, 3vw, 18px) clamp(14px, 3vw, 22px)' }}>
          <Skeleton w={40} h={40} r={12} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <Line lh={19.5}><Skeleton w={i % 2 === 0 ? '68%' : '52%'} h={14} /></Line>
            <Line lh={17.5} mt={2}><Skeleton w="28%" h={11} /></Line>
          </div>
          <Skeleton w={74} h={27} r={999} />
        </div>
      ))}
    </Group>
  )
}

// Placeholder for the Pulse Check question cards.
export function QuestionCardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <Group label="Loading questions" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} style={{ ...card, padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 12 }}>
            <div style={{ height: 20, display: 'flex', alignItems: 'center' }}><Skeleton w={15} h={15} r={4} /></div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <Line lh={20}><Skeleton w="88%" h={14} /></Line>
              <Line lh={20}><Skeleton w="55%" h={14} /></Line>
            </div>
          </div>
          <div style={{ borderRadius: 10, padding: '12px 16px', background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.18)' }}>
            <Line lh={15}><Skeleton w={64} h={11} /></Line>
            <Line lh={17.6} mt={4}><Skeleton w="92%" h={12} /></Line>
            <Line lh={17.6}><Skeleton w="70%" h={12} /></Line>
          </div>
        </div>
      ))}
    </Group>
  )
}

// Placeholder for the Home weekly-report grid.
export function ReportGridSkeleton() {
  return (
    <Group label="Loading weekly report" className="pulse-report-grid">
      <div>
        <Line lh={30.8}><Skeleton w={72} h={24} /></Line>
        <Line lh={17.5} mt={4}><Skeleton w="85%" h={11} /></Line>
        <div style={{ marginTop: 6 }}><Skeleton w={118} h={22} r={999} /></div>
      </div>
      <div>
        <Line lh={30.8}><Skeleton w={44} h={24} /></Line>
        <Line lh={17.5} mt={4}><Skeleton w="80%" h={11} /></Line>
      </div>
      <div>
        <Line lh={19.5}><Skeleton w="70%" h={14} /></Line>
        <Line lh={15.4} mt={4}><Skeleton w="55%" h={10} /></Line>
      </div>
      <div>
        <div style={{ height: 22, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Skeleton w={16} h={21} r={4} />
          <Skeleton w={24} h={18} />
        </div>
        <Line lh={15.4} mt={4}><Skeleton w="55%" h={10} /></Line>
      </div>
    </Group>
  )
}

// Placeholder for the module page sections (stage tabs, lesson rows, practice cards).
export function PageSectionsSkeleton() {
  return (
    <Group label="Loading content" style={{ marginBottom: 32 }}>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
        <Line lh={15}><Skeleton w={96} h={11} /></Line>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 32 }}>
        <div style={{ ...glass, borderRadius: 999, padding: 8, display: 'flex', gap: 6, maxWidth: '100%' }}>
          {[72, 104, 92].map((w, i) => <Skeleton key={i} w={w} h={50} r={999} />)}
        </div>
      </div>

      <div style={{ marginBottom: 16 }}>
        <Line lh={15}><Skeleton w={120} h={11} /></Line>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 32 }}>
        {[0, 1, 2].map(i => (
          <div key={i} style={{ ...card, display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px' }}>
            <Skeleton w={20} h={20} r={6} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <Line lh={17.6}><Skeleton w="50%" h={13} /></Line>
              <Line lh={14.4} mt={1}><Skeleton w="22%" h={10} /></Line>
            </div>
            <Skeleton w={16} h={16} r={4} />
            <Skeleton w={96} h={31} r={999} />
          </div>
        ))}
      </div>

      <div style={{ marginBottom: 16 }}>
        <Line lh={15}><Skeleton w={130} h={11} /></Line>
      </div>
      <div className="summary-practice-row">
        {[0, 1].map(i => (
          <div key={i} style={{ ...card, display: 'flex', alignItems: 'center', gap: 14, padding: '16px 20px' }}>
            <Skeleton w={44} h={44} r={12} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <Line lh={20.8}><Skeleton w="45%" h={15} /></Line>
              <Line lh={17.5} mt={2}><Skeleton w="70%" h={11} /></Line>
            </div>
          </div>
        ))}
      </div>
    </Group>
  )
}

// Placeholder for the profile tab.
export function ProfileSkeleton() {
  return (
    <Group label="Loading profile" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ ...card, padding: '28px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Line lh={39}><Skeleton w={200} h={30} style={{ maxWidth: '100%' }} /></Line>
        <Line lh={21.4} mt={8}><Skeleton w={150} h={16} /></Line>
        <div style={{ marginTop: 16 }}><Skeleton w={130} h={42} r={999} /></div>
      </div>

      <div style={{ ...card, padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Line lh={20.8}><Skeleton w="55%" h={14} /></Line>
          <Line lh={17.5} mt={2}><Skeleton w="80%" h={11} /></Line>
        </div>
        <Skeleton w={69} h={39} r={999} />
      </div>

      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <Skeleton w={240} h={34} r={999} style={{ maxWidth: '100%' }} />
      </div>

      <div style={{ ...card, padding: '20px 22px' }}>
        <div style={{ height: 25, display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <Skeleton w={130} h={14} />
          <Skeleton w={58} h={25} r={8} />
        </div>
        {[0, 1, 2].map(i => (
          <div key={i} style={{
            padding: '10px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16,
            borderBottom: i < 2 ? '1px solid rgba(255,255,255,0.18)' : 'none',
          }}>
            <Skeleton w={90} h={12} />
            <Skeleton w={150} h={12} />
          </div>
        ))}
      </div>

      <Skeleton w="100%" h={46} r={999} />
    </Group>
  )
}

// Placeholder for the leaderboard rows.
export function LeaderboardSkeleton({ count = 10 }: { count?: number }) {
  return (
    <Group label="Loading leaderboard" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} style={{ ...card, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 16 }}>
          <Skeleton w={36} h={36} r="50%" />
          <Line lh={22.1}><Skeleton w="45%" h={16} /></Line>
          <div style={{ flex: 1 }} />
          <Skeleton w={72} h={24} r={999} />
        </div>
      ))}
    </Group>
  )
}

// Placeholder shown while an exam is being graded.
export function GradingSkeleton() {
  return (
    <Group label="Grading" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '19px 0 20px' }}>
      <Line lh={14}><Skeleton w={150} h={10} /></Line>
      <div style={{ marginTop: 2 }}>
        <Skeleton w="clamp(90px, 18vw, 170px)" h={0} r={16} style={{ height: 'clamp(52px, 11vw, 104px)' }} />
      </div>
      <Line lh={15} mt={4}><Skeleton w={120} h={11} /></Line>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 24, marginTop: 16 }}>
        {[0, 1, 2].map(i => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Line lh={27.7}><Skeleton w={40} h={22} /></Line>
            <Line lh={12.6} mt={2}><Skeleton w={56} h={9} /></Line>
          </div>
        ))}
      </div>
    </Group>
  )
}

// Placeholder for the admin analytics cards.
export function CardGridSkeleton({ count = 2 }: { count?: number }) {
  return (
    <Group label="Loading" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} style={{ ...card, padding: '20px 22px' }}>
          <Line lh={24}><Skeleton w="40%" h={16} /></Line>
          <div style={{ marginTop: 8, marginBottom: 16 }}>
            <Line lh={16.4}><Skeleton w="92%" h={11} /></Line>
            <Line lh={16.4}><Skeleton w="60%" h={11} /></Line>
          </div>
          {[0, 1, 2].map(r => (
            <div key={r} style={{ marginBottom: 12 }}>
              <div style={{ height: 15, marginBottom: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <Skeleton w="35%" h={11} />
                <Skeleton w={56} h={11} />
              </div>
              <Skeleton h={6} r={999} />
            </div>
          ))}
        </div>
      ))}
    </Group>
  )
}

// Glass track holding skeleton tabs, shaped like TabRow's pill (medium or the taller "lg" size).
function TabTrack({ widths, large = false }: { widths: number[]; large?: boolean }) {
  return (
    <div style={{ ...glass, borderRadius: 999, padding: large ? 8 : 5, display: 'flex', gap: large ? 6 : 4, maxWidth: '100%', overflow: 'hidden' }}>
      {widths.map((w, i) => <Skeleton key={i} w={w} h={large ? 50 : 36} r={999} />)}
    </div>
  )
}

// Matches PageIntro: centered icon, title and optional subtitle.
export function PageIntroSkeleton({ subtitle = true, paddingBottom = 24 }: { subtitle?: boolean; paddingBottom?: number }) {
  return (
    <SkeletonDecor style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: `10px 0 ${paddingBottom}px` }}>
      <div style={{ height: 48, marginBottom: 8, display: 'flex', alignItems: 'center' }}><Skeleton w={40} h={40} r={12} /></div>
      <Line lh={28.8}><Skeleton w={150} h={22} /></Line>
      {subtitle && <Line lh={17} mt={4}><Skeleton w={230} h={11} style={{ maxWidth: '100%' }} /></Line>}
    </SkeletonDecor>
  )
}

// Matches the module header (icon and name) of the module and summaries pages.
export function ModuleHeaderSkeleton({ compact = false }: { compact?: boolean }) {
  const icon = compact ? 44 : 52
  return (
    <SkeletonDecor style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: compact ? '10px 0 30px' : '20px 0 30px' }}>
      <div style={{ marginBottom: compact ? 8 : 10 }}><Skeleton w={icon} h={icon} r={14} /></div>
      <Line lh={compact ? 27.6 : 29.9}><Skeleton w={compact ? 170 : 190} h={compact ? 20 : 22} /></Line>
    </SkeletonDecor>
  )
}

// Matches the "icon and module name" row above the MCQ and flashcards tabs.
export function ModuleNameRowSkeleton() {
  return (
    <SkeletonDecor style={{ display: 'flex', alignItems: 'center', gap: 8, height: 20, marginBottom: 16 }}>
      <Skeleton w={18} h={18} r={5} />
      <Skeleton w={120} h={13} />
    </SkeletonDecor>
  )
}

// Matches TabRow: one glass pill of tabs (left-aligned unless centered).
export function TabRowSkeleton({ widths = [88, 110, 96], center = false, large = false, marginBottom = 16 }: {
  widths?: number[]; center?: boolean; large?: boolean; marginBottom?: number
}) {
  return (
    <SkeletonDecor style={{ display: 'flex', justifyContent: center ? 'center' : 'flex-start', maxWidth: '100%', marginBottom }}>
      <TabTrack widths={widths} large={large} />
    </SkeletonDecor>
  )
}

// Matches PillTabs: separate pill buttons in a row.
export function PillTabsSkeleton({ count = 2, width = 150, height = 42, gap = 14, align = 'center', marginBottom = 22 }: {
  count?: number; width?: number; height?: number; gap?: number; align?: 'center' | 'start'; marginBottom?: number
}) {
  return (
    <SkeletonDecor style={{ display: 'flex', justifyContent: align === 'center' ? 'center' : 'flex-start', gap, marginBottom, overflow: 'hidden' }}>
      {Array.from({ length: count }, (_, i) => <Skeleton key={i} w={width} h={height} r={999} />)}
    </SkeletonDecor>
  )
}

// Matches SectionHeader: a small uppercase label.
export function SectionLabelSkeleton({ w = 130, marginBottom = 16 }: { w?: number; marginBottom?: number }) {
  return (
    <SkeletonDecor style={{ marginBottom }}>
      <Line lh={15}><Skeleton w={w} h={11} /></Line>
    </SkeletonDecor>
  )
}

// Matches ActionCard (Mock Exam, Due Today): icon tile, two text lines and a button, optionally with a tab row inside.
export function ActionCardSkeleton({ withTabs = false, marginBottom = 32 }: { withTabs?: boolean; marginBottom?: number }) {
  return (
    <SkeletonDecor style={{ marginBottom }}>
      <div style={{ ...card, padding: '22px 24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: withTabs ? 16 : 0 }}>
          <Skeleton w={60} h={60} r={18} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <Line lh={19.5}><Skeleton w="40%" h={14} /></Line>
            <Line lh={17.5} mt={6}><Skeleton w="30%" h={11} /></Line>
          </div>
          <Skeleton w={96} h={46} r={999} />
        </div>
        {withTabs && <div style={{ display: 'flex' }}><TabTrack widths={[48, 100, 90]} /></div>}
      </div>
    </SkeletonDecor>
  )
}

// Matches the sign-in and reset-password pages: centered brand, then the form fields and buttons.
export function AuthSkeleton() {
  return (
    <SkeletonDecor style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, boxSizing: 'border-box' }}>
      <div style={{ width: '100%', maxWidth: 400, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, marginBottom: 10 }}>
          <Skeleton w={56} h={56} r={12} />
          <div>
            <Skeleton w={130} h={20} />
            <div style={{ marginTop: 8 }}><Skeleton w={100} h={9} /></div>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'center' }}><Skeleton w={180} h={22} /></div>
        <Skeleton h={46} r={999} />
        <Skeleton h={50} r={999} />
        <Skeleton h={50} r={999} />
        <Skeleton h={52} r={999} />
        <Skeleton h={42} r={999} />
      </div>
    </SkeletonDecor>
  )
}

// Matches the centered glass card of the not-found page.
export function CenteredCardSkeleton() {
  return (
    <SkeletonDecor style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, boxSizing: 'border-box' }}>
      <div style={{ ...card, width: '100%', maxWidth: 420, padding: '40px 32px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        <Skeleton w={56} h={56} r={16} />
        <Skeleton w={160} h={22} />
        <Skeleton w="70%" h={12} />
        <Skeleton w="55%" h={12} />
        <Skeleton w={150} h={44} r={999} style={{ marginTop: 8 }} />
      </div>
    </SkeletonDecor>
  )
}

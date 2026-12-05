import { getPulseTheme, pulseType } from '@/shared/theme/premiumTheme'
import { adaptColor } from '@/shared/theme/adaptColor'
import LiquidGlassCard from '@/shared/ui/glass/liquid-glass-card'
import FlipClock from '@/shared/ui/display/FlipClock'
import { ExamIcon } from '@/shared/icons/medicalIcons'
import { useNow } from '@/shared/hooks/useNow'
import {
  cairoInstant, examSlots, examSlotSortKey, formatExamTime, formatShortDate, nextExamSlot,
  type ExamSlot,
} from '@/features/tools/schedule/scheduleDates'
import type { ScheduleRow } from '@/features/tools/schedule/types'

interface NextExamCountdownProps {
  dark: boolean
  exams: ScheduleRow[]
  accent: string
}

// Longest countdown shown: the days tile holds two digits.
const MAX_DAYS = 99

const SECONDS_PER_DAY = 24 * 60 * 60

// Finds the exam whose next date starts soonest, together with that date.
function soonestExam(exams: ScheduleRow[], now: number) {
  let best: { exam: ScheduleRow; slot: ExamSlot } | null = null
  let bestKey = Infinity
  for (const exam of exams) {
    const slot = nextExamSlot(examSlots(exam.dates, exam.exam_times), now)
    if (!slot) continue
    const key = examSlotSortKey(slot)
    if (key < bestKey) {
      bestKey = key
      best = { exam, slot }
    }
  }
  return best
}

// Flip-clock countdown to the next exam; renders nothing when that exam has no start time, has started, or is too far away.
export default function NextExamCountdown({ dark, exams, accent }: NextExamCountdownProps) {
  const pt = getPulseTheme(dark)
  const accentText = adaptColor(accent, dark)
  // Ticks every second; the remaining time is always computed from the exam's real start instant.
  const now = useNow(1000)

  const next = soonestExam(exams, now)
  if (!next || !next.slot.time) return null

  const seconds = Math.ceil((cairoInstant(next.slot.date, next.slot.time).getTime() - now) / 1000)
  if (seconds <= 0) return null

  const days = Math.floor(seconds / SECONDS_PER_DAY)
  if (days > MAX_DAYS) return null
  const hours = Math.floor((seconds % SECONDS_PER_DAY) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const rest = seconds % 60

  const title = next.exam.title
  const when = `${formatShortDate(next.slot.date)}, ${formatExamTime(next.slot.time)}`

  return (
    <div style={{ marginBottom: 16 }}>
      <LiquidGlassCard dark={dark} delay={0} tone="hero" style={{ padding: '18px 20px' }}>
        <div
          role="group"
          aria-label={`Time until ${title}: ${days} days, ${hours} hours, ${minutes} minutes, ${rest} seconds`}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
            <div style={{
              width: 40, height: 40, borderRadius: '50%', flexShrink: 0,
              background: `${accent}22`, border: `1px solid ${accent}55`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <ExamIcon color={accentText} size={20} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ ...pulseType.sectionLabel, fontSize: 11, color: accentText }}>Next exam</div>
              <div dir="auto" style={{ ...pulseType.cardTitle, color: pt.textPrimary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {title}
              </div>
              <div style={{ ...pulseType.small, color: pt.textMuted, marginTop: 1 }}>{when}</div>
            </div>
          </div>

          <FlipClock
            dark={dark}
            labelColor={accentText}
            units={[
              { key: 'days', value: days, label: 'Days' },
              { key: 'hours', value: hours, label: 'Hours' },
              { key: 'minutes', value: minutes, label: 'Minutes' },
              { key: 'seconds', value: rest, label: 'Seconds' },
            ]}
          />
        </div>
      </LiquidGlassCard>
    </div>
  )
}
import { getPulseTheme, pulseType } from '@/shared/theme/premiumTheme'
import { adaptColor } from '@/shared/theme/adaptColor'
import LiquidGlassCard from '@/shared/ui/glass/liquid-glass-card'
import Badge from '@/shared/ui/display/Badge'
import { ExamIcon } from '@/shared/icons/medicalIcons'
import { useNow } from '@/shared/hooks/useNow'
import {
  cairoDaysFromToday, examCountdownLabel, examSlots, formatExamTime, formatShortDate, nextExamSlot, parseLocalDate,
  type ExamSlot,
} from '@/features/tools/schedule/scheduleDates'
import type { ScheduleRow } from '@/features/tools/schedule/types'

interface ExamScheduleCardProps {
  dark: boolean
  schedule: ScheduleRow
  accent: string
  delay: number
  onViewImage: () => void
}

// Short text of one exam date, with its start time when it has one.
function slotText(slot: ExamSlot) {
  return slot.time ? `${formatShortDate(slot.date)}, ${formatExamTime(slot.time)}` : formatShortDate(slot.date)
}

// Exam card: date block, title with its dates and times, and a countdown; opens the image only when one is attached.
export default function ExamScheduleCard({ dark, schedule, accent, delay, onViewImage }: ExamScheduleCardProps) {
  const pt = getPulseTheme(dark)
  // The accent as text/icon color, adjusted to stay readable in the current mode (tints keep the original).
  const accentText = adaptColor(accent, dark)
  // Keeps the same-day hours and minutes countdown current.
  const now = useNow()
  const slots = examSlots(schedule.dates, schedule.exam_times)
  const next = nextExamSlot(slots, now)
  const finished = slots.length > 0 && !next
  const shown = next ?? (finished ? slots[slots.length - 1] : null)
  const countdown = next ? examCountdownLabel(next, now) : null
  const urgent = next ? cairoDaysFromToday(next.date, new Date(now)) <= 2 : false
  const countdownColor = urgent ? pt.amber : accentText

  const subtitle = [schedule.week, slots.length > 0 ? slots.map(slotText).join(' · ') : null].filter(Boolean).join(' · ')

  return (
    <LiquidGlassCard
      dark={dark}
      delay={delay}
      onClick={schedule.url ? onViewImage : undefined}
      style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 14, opacity: finished ? 0.75 : 1 }}
    >
      <div style={{
        width: 52, height: 56, borderRadius: 14, flexShrink: 0,
        background: `${accent}1f`, border: `1px solid ${accent}55`,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1.1,
      }}>
        {shown ? (
          <>
            <span style={{ ...pulseType.sectionLabel, fontSize: 10, letterSpacing: '0.1em', color: accentText }}>
              {parseLocalDate(shown.date).toLocaleDateString(undefined, { month: 'short' })}
            </span>
            <span style={{ fontWeight: 800, fontSize: 21, color: pt.textPrimary }}>{parseLocalDate(shown.date).getDate()}</span>
          </>
        ) : (
          <ExamIcon color={accentText} size={22} />
        )}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div dir="auto" style={{ ...pulseType.cardTitle, color: pt.textPrimary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {schedule.title}
        </div>
        {subtitle && (
          <div style={{ ...pulseType.small, color: pt.textMuted, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {subtitle}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flexShrink: 0 }}>
        {countdown && <Badge color={countdownColor}>{countdown}</Badge>}
        {finished && <span style={{ ...pulseType.small, color: pt.textMuted, fontWeight: 700 }}>Finished</span>}
        {schedule.url && <span style={{ ...pulseType.small, color: pt.sub, fontWeight: 700 }}>View →</span>}
      </div>
    </LiquidGlassCard>
  )
}

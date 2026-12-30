import { getPulseTheme, pulseFonts } from '@/shared/theme/premiumTheme'
import { adaptColor } from '@/shared/theme/adaptColor'
import ActionCard, { CardScope } from '@/shared/ui/layout/ActionCard'
import Button from '@/shared/ui/controls/Button'
import { TargetIcon } from '@/shared/icons/tool-icons'
import { MCQ_ACCENT } from '@/shared/theme/accents'
import { countLabel, plural } from '@/shared/utils/format'

interface SimulatorCardProps {
  dark: boolean
  // Stage title shown before "Simulator".
  title: string
  total: number
  subjectCount: number
  onStart: () => void
}

// Stage simulator card shown on the module page and in the MCQ bank (a thin wrapper over ActionCard).
// Its two subtitle lines and padding match the Mock Exam card, so switching stage tabs does not shift the page.
export default function SimulatorCard({ dark, title, total, subjectCount, onStart }: SimulatorCardProps) {
  const pt = getPulseTheme(dark)

  return (
    <ActionCard
      dark={dark}
      accent={MCQ_ACCENT}
      padding="22px 24px 20px"
      icon={<TargetIcon color={adaptColor(MCQ_ACCENT, dark)} size={28} />}
      title={`${title} Simulator`}
      subtitle={
        <>
          <CardScope dark={dark} label={`${plural(subjectCount, 'subject')} · smart mix`} />
          <span style={{
            display: 'inline-block', color: pt.textSecondary, fontSize: 12, fontWeight: 600,
            fontFamily: pulseFonts.body, whiteSpace: 'nowrap',
          }}>{countLabel(total)}</span>
        </>
      }
      action={
        <Button dark={dark} variant="solid" size="md" color={MCQ_ACCENT} onClick={onStart} style={{ flexShrink: 0 }}>
          Start →
        </Button>
      }
    />
  )
}

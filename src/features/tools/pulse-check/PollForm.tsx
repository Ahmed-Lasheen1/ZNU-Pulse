import { useState } from 'react'
import { getPulseTheme, pulseType } from '@/shared/theme/premiumTheme'
import { adaptColor } from '@/shared/theme/adaptColor'
import { glassInput } from '@/shared/ui/glass/PulseUI'
import LiquidGlassCard from '@/shared/ui/glass/liquid-glass-card'
import PulseSwitch from '@/shared/ui/controls/pulse-switch'
import Button from '@/shared/ui/controls/Button'
import { useToast } from '@/shared/ui/feedback/ToastProvider'
import { isArabicText, ARABIC_FONT } from '@/shared/utils/bidi'
import { PlusIcon, TrashIcon } from '@/shared/icons/tool-icons'

const MIN_OPTIONS = 2
const MAX_OPTIONS = 6
const INPUT_FONT_SIZE = 16

export interface PollFormValues {
  title: string
  // A null id marks a new option.
  options: { id: string | null; label: string }[]
  closesAt: string | null
  allowMultiple: boolean
}

interface OptionDraft {
  key: string
  id: string | null
  value: string
}

interface PollFormProps {
  dark: boolean
  accent: string
  // The poll being edited; omit it to create a new one.
  initial?: PollFormValues
  busy: boolean
  onSubmit: (values: PollFormValues) => void
  onCancel: () => void
}

// Creates an option field, keeping the id of an existing option.
const newOption = (id: string | null = null, value = ''): OptionDraft => ({ key: crypto.randomUUID(), id, value })

// Converts a stored time to the local format of a datetime-local field.
function toLocalInput(iso: string | null | undefined) {
  if (!iso) return ''
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

// Admin form used both to create and to edit a poll.
export default function PollForm({ dark, accent, initial, busy, onSubmit, onCancel }: PollFormProps) {
  const pt = getPulseTheme(dark)
  const accentText = adaptColor(accent, dark)
  const showToast = useToast() as (message: string, type?: 'success' | 'error' | 'info') => void
  const initialClosesAt = toLocalInput(initial?.closesAt)

  const [title, setTitle] = useState(initial?.title ?? '')
  const [options, setOptions] = useState<OptionDraft[]>(() =>
    initial ? initial.options.map(o => newOption(o.id, o.label)) : [newOption(), newOption()])
  const [closesAt, setClosesAt] = useState(initialClosesAt)
  const [allowMultiple, setAllowMultiple] = useState(initial?.allowMultiple ?? false)

  // Checks the fields and hands the values to the parent.
  function submit() {
    if (busy) return
    const filled = options.map(o => ({ id: o.id, label: o.value.trim() })).filter(o => o.label)
    if (!title.trim()) return showToast('❌ Add a question for the poll', 'error')
    if (filled.length < MIN_OPTIONS) return showToast(`❌ Add at least ${MIN_OPTIONS} options`, 'error')
    // An untouched closing time is kept exactly, even when it has already passed.
    const timeChanged = closesAt !== initialClosesAt
    if (timeChanged && closesAt && new Date(closesAt).getTime() <= Date.now()) {
      return showToast('❌ The closing time must be in the future', 'error')
    }
    onSubmit({
      title: title.trim(),
      options: filled,
      closesAt: !timeChanged ? initial?.closesAt ?? null : closesAt ? new Date(closesAt).toISOString() : null,
      allowMultiple,
    })
  }

  const inStyle = { ...glassInput(pt, dark), padding: '12px 18px', marginBottom: 0, fontSize: INPUT_FONT_SIZE }
  // Switches to the Arabic font when the text is Arabic.
  const arabicFont = (text: string) => (isArabicText(text) ? { fontFamily: ARABIC_FONT } : {})
  // Padding of the small buttons (a little tighter than the default small size).
  const compactPad = { padding: '6px 14px' }

  return (
    <LiquidGlassCard dark={dark} delay={0} style={{ padding: '20px 22px' }}>
      <h3 style={{ ...pulseType.sectionLabel, color: accentText, marginBottom: 14 }}>{initial ? 'Edit poll' : 'New poll'}</h3>
      <input
        dir="auto" placeholder="What do you want to ask?" value={title} maxLength={200}
        onChange={e => setTitle(e.target.value)} style={{ ...inStyle, ...arabicFont(title), marginBottom: 10 }}
      />
      {options.map((o, i) => (
        <div key={o.key} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <input
            dir="auto" placeholder={`Option ${i + 1}`} value={o.value} maxLength={120}
            onChange={e => setOptions(prev => prev.map(x => x.key === o.key ? { ...x, value: e.target.value } : x))}
            style={{ ...inStyle, ...arabicFont(o.value), flex: 1, minWidth: 0 }}
          />
          {options.length > MIN_OPTIONS && (
            <Button
              dark={dark} variant="outline" size="sm" color={pt.danger}
              onClick={() => setOptions(prev => prev.filter(x => x.key !== o.key))}
              aria-label={`Remove option ${i + 1}`} style={compactPad}
            ><TrashIcon color={pt.danger} size={13} /></Button>
          )}
        </div>
      ))}
      {options.length < MAX_OPTIONS && (
        <Button
          dark={dark} variant="ghost" size="sm"
          onClick={() => setOptions(prev => [...prev, newOption()])}
          style={{ ...compactPad, marginBottom: 14 }}
        >
          <PlusIcon color={pt.sub} size={11} /> Add option
        </Button>
      )}

      {initial && (
        <div style={{ ...pulseType.small, color: pt.textMuted, marginBottom: 14 }}>
          Renaming an option keeps its votes. Removing an option also removes its votes.
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ ...pulseType.cardTitle, fontSize: 13, color: pt.textPrimary }}>Allow multiple choices</div>
          <div style={{ ...pulseType.small, color: pt.textMuted, marginTop: 2 }}>Students can pick more than one option</div>
        </div>
        <PulseSwitch
          on={allowMultiple} onClick={() => setAllowMultiple(v => !v)} dark={dark}
          ariaLabel={allowMultiple ? 'Turn off multiple choices' : 'Turn on multiple choices'}
        />
      </div>

      <label style={{ ...pulseType.small, color: pt.textMuted, display: 'block', marginBottom: 6 }}>Closes at (optional)</label>
      <input aria-label="Poll closing time" type="datetime-local" value={closesAt} onChange={e => setClosesAt(e.target.value)} style={{ ...inStyle, marginBottom: 16 }} />
      <div style={{ display: 'flex', gap: 8 }}>
        <Button
          dark={dark} variant="ghost" size="sm" onClick={onCancel} disabled={busy}
          style={{ flex: 1, padding: '11px' }}
        >Cancel</Button>
        <Button
          dark={dark} variant="solid" size="md" color={accent} onClick={submit} disabled={busy}
          style={{ flex: 2, padding: '11px', fontWeight: 700 }}
        >{initial ? (busy ? 'Saving...' : 'Save changes') : (busy ? 'Creating...' : 'Create poll')}</Button>
      </div>
    </LiquidGlassCard>
  )
}

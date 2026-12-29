import { useState, type CSSProperties } from 'react'
import Button from '@/shared/ui/controls/Button'
import { isArabicText, ARABIC_FONT } from '@/shared/utils/bidi'

interface InlineTextEditorProps {
  dark: boolean
  accent: string
  initialText: string
  label: string
  inputStyle: CSSProperties
  maxLength?: number
  onSave: (text: string) => Promise<void>
  onCancel: () => void
}

// Edits an existing message or answer in place.
export default function InlineTextEditor({ dark, accent, initialText, label, inputStyle, maxLength, onSave, onCancel }: InlineTextEditorProps) {
  const [text, setText] = useState(initialText)
  const [saving, setSaving] = useState(false)

  // Saves the trimmed text; an unchanged text just closes the editor.
  async function save() {
    const next = text.trim()
    if (!next || saving) return
    if (next === initialText.trim()) return onCancel()
    setSaving(true)
    await onSave(next)
    setSaving(false)
  }

  return (
    <div style={{ marginTop: 10 }}>
      <textarea
        dir="auto" autoFocus aria-label={label} value={text} maxLength={maxLength}
        onChange={e => setText(e.target.value)}
        style={{ ...inputStyle, ...(isArabicText(text) ? { fontFamily: ARABIC_FONT } : {}), minHeight: 80, resize: 'vertical' }} />
      <div style={{ display: 'flex', gap: 8 }}>
        <Button dark={dark} variant="ghost" size="sm" onClick={onCancel} disabled={saving} style={{ flex: 1 }}>Cancel</Button>
        <Button
          dark={dark} variant="solid" size="sm" color={accent} onClick={save} disabled={saving || !text.trim()}
          style={{ flex: 2, fontWeight: 700 }}
        >{saving ? 'Saving...' : 'Save'}</Button>
      </div>
    </div>
  )
}

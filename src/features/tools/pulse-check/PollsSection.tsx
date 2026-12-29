import { useState, useEffect } from 'react'
import { supabase } from '@/core/supabase'
import { useAuth } from '@/core/contexts'
import { getPulseTheme, pulseFonts, pulseType } from '@/shared/theme/premiumTheme'
import { adaptColor } from '@/shared/theme/adaptColor'
import LiquidGlassCard from '@/shared/ui/glass/liquid-glass-card'
import Button from '@/shared/ui/controls/Button'
import EmptyState from '@/shared/ui/feedback/EmptyState'
import OfflineNote from '@/shared/ui/feedback/OfflineNote'
import { PollCardsSkeleton } from '@/shared/ui/feedback/Skeletons'
import { ErrorBanner } from '@/shared/ui/feedback/StatusMessage'
import ConfirmDialog from '@/shared/ui/feedback/ConfirmDialog'
import AutoDirText from '@/shared/ui/display/AutoDirText'
import Badge from '@/shared/ui/display/Badge'
import DateStamp from '@/shared/ui/display/DateStamp'
import { useToast } from '@/shared/ui/feedback/ToastProvider'
import { networkFirst, cachedSnapshot } from '@/core/dataCache'
import { getGuestToken } from '@/features/tools/pulse-check/pollIdentity'
import PollForm, { type PollFormValues } from '@/features/tools/pulse-check/PollForm'
import { wrapText } from '@/shared/utils/textStyles'
import { isArabicText, textDir, ARABIC_FONT } from '@/shared/utils/bidi'
import { PlusIcon, TrashIcon, CheckCircleIcon, ClockIcon, EmptyBoxIcon } from '@/shared/icons/tool-icons'
import { glassRowTint } from '@/shared/theme/liquidGlass'
import { Pencil } from 'lucide-react'

interface PollOption {
  id: string
  label: string
  votes: number | null
}

interface Poll {
  id: string
  title: string
  created_at: string
  closes_at: string | null
  closed: boolean
  allow_multiple: boolean
  my_votes: string[]
  show_results: boolean
  total: number | null
  options: PollOption[]
}

interface PollsSectionProps {
  dark: boolean
  accent: string
  isAdmin: boolean
}

const REFRESH_MS = 15000

// Short readable closing time such as "Oct 22, 02:30 PM".
const closesLabel = (iso: string) =>
  new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })

// Loads the polls with this device's votes.
const fetchPollsRpc = () => supabase.rpc('get_polls', { p_guest_token: getGuestToken() })

// Polls list: students vote anonymously, admins create, edit, close and delete polls.
export default function PollsSection({ dark, accent, isAdmin }: PollsSectionProps) {
  const { user } = useAuth() as { user: { id: string } | null }
  const pt = getPulseTheme(dark)
  // The accent as text and outline color, adjusted to stay readable in the current mode (fills keep the original).
  const accentText = adaptColor(accent, dark)
  const showToast = useToast() as (message: string, type?: 'success' | 'error' | 'info') => void
  const cacheKey = user ? `user:${user.id}:polls` : 'polls'

  const [polls, setPolls] = useState<Poll[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [savedCopy, setSavedCopy] = useState(false)
  const [votingId, setVotingId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Loads the polls (saved copy first, then fresh).
  async function openPolls(isIgnored: () => boolean = () => false) {
    setLoading(true)
    const { data, error, fromCache } = await cachedSnapshot(cacheKey, fetchPollsRpc, {
      onUpdate: fresh => {
        if (isIgnored() || !fresh) return
        setPolls(fresh as Poll[])
        setSavedCopy(false)
      },
    })
    if (isIgnored()) return
    if (data) setPolls(data as Poll[])
    setSavedCopy(fromCache)
    setLoadError(!!error && !data)
    setLoading(false)
  }

  // Reloads the polls from the server (saved copy only when offline).
  async function refreshPolls(isIgnored: () => boolean = () => false) {
    const { data, fromCache } = await networkFirst(cacheKey, fetchPollsRpc)
    if (isIgnored()) return
    if (data) {
      setPolls(data as Poll[])
      setLoadError(false)
    }
    setSavedCopy(fromCache)
  }

  // Loads the polls and refreshes them every few seconds while the page is visible.
  useEffect(() => {
    let ignore = false
    openPolls(() => ignore)
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) refreshPolls(() => ignore)
    }, REFRESH_MS)
    return () => { ignore = true; clearInterval(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  // Returns true when online; otherwise shows a toast and returns false.
  function requireOnline() {
    if (navigator.onLine) return true
    showToast("You're offline — try again when you're connected", 'info')
    return false
  }

  // Saves the chosen options for a poll and refreshes the results.
  async function saveVotes(poll: Poll, optionIds: string[], successMessage: string) {
    if (votingId || poll.closed || !requireOnline()) return
    setVotingId(poll.id)
    const { error } = await supabase.rpc('set_poll_votes', {
      p_poll_id: poll.id,
      p_option_ids: optionIds,
      p_guest_token: getGuestToken(),
    })
    if (error) {
      showToast(/closed/i.test(error.message) ? 'This poll just closed' : '❌ Could not save your vote — try again', 'error')
    } else {
      showToast(successMessage)
    }
    await refreshPolls()
    setVotingId(null)
  }

  // Single choice: tapping your own option again removes the vote. Multiple: each tap toggles that option.
  function chooseOption(poll: Poll, optionId: string) {
    const mine = poll.my_votes || []
    const has = mine.includes(optionId)
    if (!poll.allow_multiple) {
      if (has) saveVotes(poll, [], 'Vote removed')
      else saveVotes(poll, [optionId], mine.length > 0 ? 'Vote changed' : '✅ Vote saved')
      return
    }
    const next = has ? mine.filter(id => id !== optionId) : [...mine, optionId]
    saveVotes(poll, next, next.length === 0 ? 'Vote removed' : has ? 'Choice removed' : '✅ Vote saved')
  }

  // Creates a poll from the form (admin).
  async function createPoll(values: PollFormValues) {
    if (saving || !requireOnline()) return
    setSaving(true)
    const { error } = await supabase.rpc('admin_create_poll', {
      p_title: values.title,
      p_options: values.options.map(o => o.label),
      p_closes_at: values.closesAt,
      p_allow_multiple: values.allowMultiple,
    })
    setSaving(false)
    if (error) return showToast('❌ ' + error.message, 'error')
    showToast('✅ Poll created')
    setFormOpen(false)
    refreshPolls()
  }

  // Saves the changes to an existing poll (admin).
  async function updatePoll(id: string, values: PollFormValues) {
    if (saving || !requireOnline()) return
    setSaving(true)
    const { error } = await supabase.rpc('admin_update_poll', {
      p_poll_id: id,
      p_title: values.title,
      p_options: values.options,
      p_closes_at: values.closesAt,
      p_allow_multiple: values.allowMultiple,
    })
    setSaving(false)
    if (error) return showToast('❌ ' + error.message, 'error')
    showToast('✅ Poll updated')
    setEditingId(null)
    refreshPolls()
  }

  // Closes or reopens a poll (admin).
  async function toggleClosed(poll: Poll) {
    if (!requireOnline()) return
    const { error } = await supabase.rpc('admin_set_poll_closed', { p_poll_id: poll.id, p_closed: !poll.closed })
    if (error) return showToast('❌ Could not update the poll — try again', 'error')
    showToast(poll.closed ? 'Poll reopened' : 'Poll closed')
    refreshPolls()
  }

  // Deletes a poll and its votes (admin).
  async function deletePoll(id: string) {
    if (!requireOnline()) return
    const { error } = await supabase.rpc('admin_delete_poll', { p_poll_id: id })
    if (error) return showToast('❌ Could not delete — try again', 'error')
    showToast('Poll deleted')
    refreshPolls()
  }

  // Padding of the small admin action buttons (a little tighter than the default small size).
  const compactPad = { padding: '6px 14px' }

  return (
    <div>
      {loadError && <div style={{ marginBottom: 16 }}><ErrorBanner message="Couldn't load polls — check your connection." /></div>}
      {savedCopy && <OfflineNote dark={dark} message="You're offline — showing the last saved polls." />}

      {isAdmin && (
        <div style={{ marginBottom: 20 }}>
          {!formOpen ? (
            <Button
              dark={dark} variant="outline" size="sm" color={accentText} fullWidth
              onClick={() => setFormOpen(true)}
              style={{ padding: '12px', borderStyle: 'dashed' }}
            >
              <PlusIcon color={accentText} size={12} /> New poll
            </Button>
          ) : (
            <PollForm dark={dark} accent={accent} busy={saving} onSubmit={createPoll} onCancel={() => setFormOpen(false)} />
          )}
        </div>
      )}

      {loading && polls.length === 0 && <PollCardsSkeleton />}

      {!loading && polls.length === 0 && !loadError && (
        <EmptyState dark={dark} icon={<EmptyBoxIcon color={pt.sub} size={16} />} message="No polls yet" />
      )}

      {polls.map((poll, i) => {
        const isVoting = votingId === poll.id
        const total = poll.total ?? 0
        const mine = poll.my_votes || []
        const footerParts = [
          poll.show_results
            ? `${total} ${poll.allow_multiple ? 'voter' : 'vote'}${total === 1 ? '' : 's'}`
            : 'Vote to see the results',
          !poll.closed && poll.allow_multiple ? 'you can pick more than one, tap a choice again to remove it' : null,
          !poll.closed && !poll.allow_multiple && mine.length > 0 ? 'tap another option to change your vote, or tap yours again to remove it' : null,
        ].filter(Boolean)

        // The poll being edited shows the form in place of its card.
        if (isAdmin && editingId === poll.id) {
          return (
            <div key={poll.id} style={{ marginBottom: i === polls.length - 1 ? 0 : 14 }}>
              <PollForm
                dark={dark} accent={accent} busy={saving}
                initial={{
                  title: poll.title,
                  options: poll.options.map(o => ({ id: o.id, label: o.label })),
                  closesAt: poll.closes_at,
                  allowMultiple: poll.allow_multiple,
                }}
                onSubmit={values => updatePoll(poll.id, values)}
                onCancel={() => setEditingId(null)}
              />
            </div>
          )
        }

        return (
          <div key={poll.id} style={{ marginBottom: i === polls.length - 1 ? 0 : 14 }}>
            <LiquidGlassCard dark={dark} delay={i * 60} style={{ padding: '20px 22px' }}>
              <div dir={textDir(poll.title)}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                  {poll.closed ? (
                    <Badge variant="neutral" dark={dark} color={pt.textMuted} icon={<CheckCircleIcon color={pt.textMuted} size={12} />}>
                      Closed
                    </Badge>
                  ) : (
                    <Badge color={accentText} icon={<ClockIcon color={accentText} size={12} />}>
                      {poll.closes_at ? `Closes ${closesLabel(poll.closes_at)}` : 'Open'}
                    </Badge>
                  )}
                  {poll.allow_multiple && (
                    <Badge variant="neutral" dark={dark} color={pt.textSecondary}>Multiple choice</Badge>
                  )}
                  <DateStamp value={poll.created_at} color={pt.textMuted} />
                </div>

                <AutoDirText text={poll.title} style={{ ...pulseType.cardTitle, color: pt.textPrimary, marginBottom: 14, ...wrapText }} />

                {poll.options.map(option => {
                  const selected = mine.includes(option.id)
                  const votes = option.votes ?? 0
                  const percent = total > 0 ? Math.round((votes / total) * 100) : 0
                  const rtl = isArabicText(option.label)
                  return (
                    <button
                      key={option.id} type="button" aria-pressed={selected} dir={rtl ? 'rtl' : 'ltr'}
                      disabled={poll.closed || isVoting} onClick={() => chooseOption(poll, option.id)}
                      style={{
                        position: 'relative', overflow: 'hidden', width: '100%', textAlign: 'start',
                        display: 'flex', alignItems: 'center', gap: 10, padding: '11px 14px', marginBottom: 8,
                        borderRadius: 12, fontFamily: rtl ? ARABIC_FONT : pulseFonts.body, color: pt.textPrimary,
                        cursor: poll.closed ? 'default' : 'pointer', opacity: isVoting ? 0.7 : 1,
                        background: glassRowTint(dark),
                        border: `1.5px solid ${selected ? accentText : pt.border}`,
                      }}
                    >
                      {poll.show_results && (
                        <span aria-hidden style={{
                          position: 'absolute', top: 0, bottom: 0, ...(rtl ? { right: 0 } : { left: 0 }), width: `${percent}%`,
                          background: `${accent}${selected ? '40' : '26'}`, transition: 'width 0.4s ease',
                        }} />
                      )}
                      <span aria-hidden style={{
                        position: 'relative', flexShrink: 0, width: 16, height: 16,
                        borderRadius: poll.allow_multiple ? 4 : '50%',
                        border: `1.5px solid ${selected ? accentText : pt.faint}`,
                        background: selected ? accentText : 'transparent',
                      }} />
                      <span dir="auto" style={{
                        position: 'relative', flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600,
                        lineHeight: rtl ? 1.7 : undefined, ...wrapText,
                      }}>{option.label}</span>
                      {poll.show_results && (
                        <span dir="ltr" style={{ position: 'relative', fontSize: 12, fontWeight: 700, color: pt.textSecondary, whiteSpace: 'nowrap' }}>
                          {percent}% · {votes}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>

              <div style={{ ...pulseType.small, color: pt.textMuted, marginTop: 4 }}>{footerParts.join(' · ')}</div>

              {isAdmin && (
                <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
                  <Button dark={dark} variant="ghost" size="sm" onClick={() => setEditingId(poll.id)} style={compactPad}>
                    <Pencil size={12} /> Edit
                  </Button>
                  <Button dark={dark} variant="ghost" size="sm" onClick={() => toggleClosed(poll)} style={compactPad}>
                    {poll.closed ? 'Reopen' : 'Close poll'}
                  </Button>
                  <Button
                    dark={dark} variant="outline" size="sm" color={pt.danger}
                    onClick={() => setConfirmDeleteId(poll.id)} style={compactPad}
                  >
                    <TrashIcon color={pt.danger} size={12} /> Delete
                  </Button>
                </div>
              )}
            </LiquidGlassCard>
          </div>
        )
      })}

      <ConfirmDialog
        dark={dark}
        open={!!confirmDeleteId}
        title="Delete this poll?"
        message="Its votes will be deleted too. This cannot be undone."
        confirmLabel="Delete"
        confirmColor={pt.danger}
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={() => { const id = confirmDeleteId; setConfirmDeleteId(null); if (id) deletePoll(id) }}
      />
    </div>
  )
}

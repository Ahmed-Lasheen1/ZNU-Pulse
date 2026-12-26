import { useState } from 'react'
import { supabase } from '@/core/supabase'
import InlineMessage from '@/shared/ui/feedback/InlineMessage'
import AdminFormCard from '@/features/admin/common/AdminFormCard'
import { useAdminMessage } from '@/features/admin/common/useAdminMessage'
import { UploadIcon } from '@/shared/icons/tool-icons'

// Admin card that publishes study content as files students can download without loading the database.
export default function PublishContentCard({ dark }: { dark: boolean }) {
  const { message, showMessage } = useAdminMessage(6000)
  const [publishing, setPublishing] = useState(false)

  // Calls the publish API with the admin's session and reports the result.
  async function publish() {
    if (publishing) return
    setPublishing(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/admin/publish-content', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session?.access_token}` },
      })
      const result = await res.json()
      showMessage(res.ok ? `✅ Published ${result.modules} module(s). Live in a few minutes.` : `❌ ${result.error || 'Publish failed'}`)
    } catch {
      showMessage('❌ Publish failed — please try again')
    } finally {
      setPublishing(false)
    }
  }

  return (
    <div style={{ marginBottom: 16 }}>
      <InlineMessage message={message} />
      <AdminFormCard
        dark={dark}
        title="Publish Content"
        Icon={UploadIcon}
        description="Press after you finish editing modules, lessons, questions, flashcards, summaries or files."
        addLabel="Publish now"
        savingLabel="Publishing..."
        saving={publishing}
        onSave={publish}
      />
    </div>
  )
}

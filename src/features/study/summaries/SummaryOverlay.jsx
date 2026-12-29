import { useState, useEffect, useRef } from 'react'
import FullscreenViewer from '@/shared/ui/overlay/FullscreenViewer'
import { openSummary, refreshSavedSummary } from '@/features/study/summaries/summaryStore'
import { loadNotes, saveNote, migrateLegacyNotes, withNotes } from '@/features/study/summaries/annotationStore'

const OFFLINE_NOTICE = "This summary isn't saved for offline use. Open it once while online and it will be available here."
const LOADING_NOTICE = 'Preparing this summary…'
const LOADING_NOTICE_DELAY_MS = 400

// Full-screen summary viewer. A saved copy opens instantly with the student's notes injected, and
// every change the page reports is stored in the app; the live page is used only when no copy exists.
/**
 * @param {{
 *   dark: boolean,
 *   onBack: () => void,
 *   url: string,
 *   title: string,
 *   fileType?: string,
 * }} props
 */
export default function SummaryOverlay({ dark, onBack, url, title, fileType }) {
  const frameRef = useRef(null)
  const [page, setPage] = useState(/** @type {{ status: string, doc?: string }} */ ({ status: 'loading' }))
  const [showLoading, setShowLoading] = useState(false)

  useEffect(() => {
    setShowLoading(false)
    const timer = setTimeout(() => setShowLoading(true), LOADING_NOTICE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [url])

  useEffect(() => {
    let ignore = false
    setPage({ status: 'loading' })

    // Shows the saved copy with its notes, falling back to the live page.
    async function open() {
      const html = await openSummary(url)
      if (ignore) return
      if (html === null) {
        setPage({ status: navigator.onLine ? 'live' : 'none' })
        return
      }

      const notes = await loadNotes(url)
      if (ignore) return
      // The url gives the saved copy its real address, which Save as PDF needs.
      setPage({ status: 'saved', doc: withNotes(html, notes, url) })

      refreshSavedSummary(url)
      migrateLegacyNotes(url).then(async imported => {
        if (ignore || imported === 0) return
        const fresh = await loadNotes(url)
        if (!ignore) setPage({ status: 'saved', doc: withNotes(html, fresh, url) })
      })
    }

    open()
    return () => { ignore = true }
  }, [url])

  const saved = page.status === 'saved'

  // Stores the notes and settings the summary page reports from its sandboxed frame.
  useEffect(() => {
    if (!saved) return
    // Saves or removes the note the summary frame reports.
    function onMessage(event) {
      const frame = frameRef.current
      const data = event.data
      if (!frame || event.source !== frame.contentWindow || !data || data.zp !== 1 || typeof data.key !== 'string') return
      if (data.type === 'set' && typeof data.value === 'string') saveNote(url, data.key, data.value)
      else if (data.type === 'remove') saveNote(url, data.key, null)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [saved, url])

  if (page.status === 'loading' && !showLoading) return null

  return (
    <FullscreenViewer
      dark={dark} onClose={onBack} src={url} title={title} fileType={fileType}
      frameRef={frameRef}
      srcDoc={saved ? page.doc : undefined}
      notice={page.status === 'loading' ? LOADING_NOTICE : page.status === 'none' ? OFFLINE_NOTICE : undefined}
    />
  )
}

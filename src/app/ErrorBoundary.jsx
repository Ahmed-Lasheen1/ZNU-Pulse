import { Component } from 'react'
import { WarningIcon, RefreshIcon } from '@/shared/icons/tool-icons'
import { RADIUS } from '@/shared/theme/tokens'

// Catches any render-time crash anywhere below it in the tree and shows
// a friendly recoverable screen instead of leaving the page blank
// white (React unmounts the whole tree above the nearest boundary when
// an error isn't caught — without this, one bad component can blank
// the entire app). Wrapped once around the routed pages in App.jsx.
//
// `hasError` is cleared when `resetKey` (the route path) changes, so one
// crash on a page does not block every route visited afterward.
// Colors come from the CSS variables in src/styles/index.css, so the screen
// stays readable in both color modes.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary] Caught a render error:', error, info)
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false })
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '60vh', display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center'
        }}>
          <div style={{ marginBottom: 16 }}><WarningIcon color="var(--danger-text)" size={48} /></div>
          <h2 style={{ color: 'var(--danger-text)', marginBottom: 8, fontSize: 20 }}>Something went wrong</h2>
          <p style={{ color: 'var(--on-bg-muted)', marginBottom: 20, fontSize: 14, maxWidth: 400 }}>
            This page hit an unexpected error. Reloading usually fixes it — if it keeps happening,
            open the browser console (F12) and share what's shown there.
          </p>
          <button onClick={() => window.location.reload()} className="glass-focus-ring" style={{
            background: '#38bdf8', color: '#0f172a', border: 'none',
            padding: '12px 24px', borderRadius: RADIUS.pill, cursor: 'pointer',
            fontWeight: 700, fontFamily: 'inherit', fontSize: 14,
            display: 'inline-flex', alignItems: 'center', gap: 8
          }}><RefreshIcon color="#0f172a" size={15} /> Reload Page</button>
        </div>
      )
    }
    return this.props.children
  }
}

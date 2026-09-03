import React from 'react'

interface ErrorBoundaryState {
  error: Error | null
}

// The canvas has no boundary of its own today, so an uncaught render error
// anywhere under it (a node, the chart, a hook) unmounts the whole tree and
// leaves a silent blank viewport with no way to tell what happened short of
// already having DevTools open. This at least surfaces the stack trace.
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ErrorBoundary] Canvas crashed:', error, info.componentStack)
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            width: '100vw',
            height: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
            background: '#0b1121',
            color: '#e2e8f0',
            fontFamily: 'system-ui, -apple-system, sans-serif',
            padding: 24,
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: 16, fontWeight: 700 }}>The canvas hit an error and had to stop.</div>
          <div style={{ fontSize: 12, color: '#94a3b8', maxWidth: 600 }}>
            The full error and stack trace were logged to the browser console (F12) — please share those if
            reporting this.
          </div>
          <pre
            style={{
              fontSize: 11,
              color: '#f87171',
              background: '#1e293b',
              border: '1px solid #334155',
              borderRadius: 6,
              padding: 12,
              maxWidth: 700,
              overflow: 'auto',
              textAlign: 'left',
            }}
          >
            {this.state.error.message}
          </pre>
          <button
            onClick={() => window.location.reload()}
            style={{
              background: '#38bdf8',
              border: 'none',
              borderRadius: 6,
              color: '#0b1121',
              fontWeight: 600,
              padding: '8px 16px',
              cursor: 'pointer',
            }}
          >
            Reload
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

import { Component } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import { SessionGate } from './SessionGate.jsx'
import './base.css'
import './dashboard.css'
import './forms.css'
import './auth.css'

class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="loading-home">
        <div className="panel settings-card">
          <h1>Something went wrong</h1>
          <button type="button" className="button button-primary" onClick={() => location.reload()}>Reload app</button>
        </div>
      </main>
    )
  }
}

createRoot(document.getElementById('root')).render(<ErrorBoundary><SessionGate /></ErrorBoundary>)

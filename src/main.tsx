import { Component, StrictMode } from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

class AppBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed) {
      return <main className="page-shell py-16">
        <h1 className="mb-4 text-3xl font-bold">Travel Advisor couldn’t load</h1>
        <button type="button" className="primary-button" onClick={() => window.location.reload()}>Reload page</button>
      </main>
    }
    return this.props.children
  }
}

const root = document.getElementById('root')
if (root) createRoot(root).render(<StrictMode><AppBoundary><App /></AppBoundary></StrictMode>)

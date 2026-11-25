import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { AlertIcon, EmptyState } from '../ui'

/**
 * Fängt Fehler beim Rendern und beim Laden von Seiten (z. B. Chunk offline nicht verfügbar)
 * und zeigt eine deutsche Fehleransicht mit „Neu laden“.
 */
export class ErrorBoundary extends Component<{ children: ReactNode; onReload?: () => void }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Seitenfehler:', error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <EmptyState
        tone="error"
        icon={<AlertIcon width={56} height={56} />}
        title="Etwas ist schiefgelaufen"
        text="Die Seite konnte nicht geladen werden. Prüfe die Verbindung und lade neu – bereits geöffnete Seiten funktionieren auch offline."
        actionLabel="Neu laden"
        onAction={this.props.onReload ?? (() => window.location.reload())}
      />
    )
  }
}

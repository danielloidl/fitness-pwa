import { Button, Notice } from '../../ui'

/** Fehlermeldung beim Laden mit Button zum erneuten Laden. */
export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="space-y-3">
      <Notice tone="error">Die Daten konnten nicht geladen werden. Bitte versuche es noch einmal.</Notice>
      <div className="mx-4">
        <Button variant="secondary" fullWidth onClick={onRetry}>
          Erneut laden
        </Button>
      </div>
    </div>
  )
}

/**
 * Download einer Datei über einen Anker mit Blob-URL.
 * Die URL wird NICHT nach wenigen Sekunden widerrufen: Bei großen Dateien oder langsamen Geräten liest der Browser den
 * Blob womöglich erst später. Sie wird widerrufen, wenn (a) die Seite verlassen wird (revokePendingDownloads),
 * (b) ein neuer Download startet oder (c) nach REVOKE_AFTER_MS als letzte Absicherung.
 */
export const REVOKE_AFTER_MS = 5 * 60_000

const pending = new Map<string, ReturnType<typeof setTimeout> | undefined>()

function revoke(url: string): void {
  if (!pending.has(url)) return
  clearTimeout(pending.get(url))
  pending.delete(url)
  URL.revokeObjectURL(url)
}

/** Widerruft alle noch offenen Blob-URLs (beim Verlassen der Seite). */
export function revokePendingDownloads(): void {
  for (const url of [...pending.keys()]) revoke(url)
}

/** Löst den Download aus. Wirft bei technischen Fehlern. */
export function triggerDownload(file: File): void {
  revokePendingDownloads()
  const url = URL.createObjectURL(file)
  pending.set(url, undefined)
  try {
    const a = document.createElement('a')
    a.href = url
    a.download = file.name
    document.body.appendChild(a)
    a.click()
    a.remove()
  } catch (e) {
    revoke(url)
    throw e
  }
  pending.set(url, setTimeout(() => revoke(url), REVOKE_AFTER_MS))
}

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  TABLE_NAMES,
  getAllTableData,
  getSetting,
  getStorageStatus,
  replaceAllTableData,
  requestPersistentStorage,
  setSetting,
  validateTableData,
  InvalidTableDataError,
  type StorageStatus,
  type TableData,
  type TableName,
} from '../../db'
import { Button, ConfirmDialog, ListGroup, ListRow, Notice, Page, SectionHeader, formatValue } from '../../ui'
import {
  ImportFileError,
  LAST_EXPORT_KEY,
  MAX_IMPORT_BYTES,
  TABLE_LABELS,
  buildExport,
  countRecords,
  describeLastExport,
  exportFileName,
  parseImport,
  recordCountText,
  serializeExport,
  tableCountText,
  totalRecords,
} from './exportImport'
import { revokePendingDownloads, triggerDownload } from './download'
import { DatenquellenAbschnitt } from './DatenquellenAbschnitt'
import { DarstellungAbschnitt } from './DarstellungAbschnitt'

type Counts = Record<TableName, number>
interface Preview {
  fileName: string
  exportedAt: string
  data: TableData
  counts: Counts
}
type Message = { tone: 'success' | 'error' | 'info'; text: string } | null

function countLines(counts: Counts): string {
  return TABLE_NAMES.filter((n) => counts[n] > 0)
    .map((n) => tableCountText(n, counts[n]))
    .join(', ')
}

function readFileText(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsText(file)
  })
}

function formatExportedAt(iso: string): string {
  return new Date(iso).toLocaleString('de-AT', { dateStyle: 'long', timeStyle: 'short' })
}

interface ReadyExport {
  file: File
  counts: Counts
  now: Date
}

function canShareFile(file: File): boolean {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  try {
    return typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: [file] })
  } catch {
    return false
  }
}

export default function EinstellungenPage() {
  const [current, setCurrent] = useState<Counts | null>(null)
  const [lastExportAt, setLastExportAt] = useState<unknown>(undefined)
  const [storage, setStorage] = useState<StorageStatus | null>(null)
  const [message, setMessage] = useState<Message>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [ready, setReady] = useState<ReadyExport | null>(null)
  const [needsDownload, setNeedsDownload] = useState(false)
  // Download wurde ausgelöst, die Ankunft der Datei ist aber noch nicht bestätigt
  const [downloaded, setDownloaded] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const exportLock = useRef(false)
  const saveLock = useRef(false)
  // spiegelt saveLock für die Anzeige (Export/Import während Teilen sperren)
  const [saving, setSaving] = useState(false)
  // aktuelle Sicherung synchron (späte Share-Antworten dürfen eine neuere Sicherung nicht berühren)
  const readyRef = useRef<ReadyExport | null>(null)
  const updateReady = (r: ReadyExport | null) => {
    readyRef.current = r
    setReady(r)
  }
  const lockSave = (v: boolean) => {
    saveLock.current = v
    setSaving(v)
  }
  const importRun = useRef(0)

  // Blob-URLs erst beim Verlassen der Seite freigeben (nicht nach wenigen Sekunden, siehe download.ts)
  useEffect(() => revokePendingDownloads, [])

  // Nach dem Erzeugen der Sicherung in der Importvorschau: Block in den sichtbaren Bereich holen. Gescrollt wird
  // [data-scroll-container] (nicht das Fenster); sonst liegt der Button unterhalb des sichtbaren Inhalts.
  const readyEl = useRef<HTMLDivElement>(null)
  const prevReady = useRef<ReadyExport | null>(null)
  useEffect(() => {
    const was = prevReady.current
    prevReady.current = ready
    if (!ready || ready === was || !preview) return
    const el = readyEl.current
    if (!el || typeof el.scrollIntoView !== 'function') return
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
  }, [ready, preview])

  const [tick, setTick] = useState(0)
  const reload = useCallback(() => setTick((t) => t + 1), [])

  useEffect(() => {
    let cancelled = false
    Promise.all([getAllTableData(), getSetting(LAST_EXPORT_KEY), getStorageStatus()]).then(
      ([data, last, status]) => {
        if (cancelled) return
        setCurrent(countRecords(data))
        setLastExportAt(last)
        setStorage(status)
        setLoadError(false)
      },
      () => {
        if (cancelled) return
        // Bestand unbekannt: nichts anzeigen, was nach altem Stand aussieht (Import bleibt gesperrt)
        setCurrent(null)
        setLoadError(true)
      },
    )
    return () => {
      cancelled = true
    }
  }, [tick])

  /** Schritt 1: Datei erstellen (noch nichts geteilt, noch kein Zeitpunkt gespeichert). */
  async function doExport() {
    if (exportLock.current || saveLock.current) return
    exportLock.current = true
    setBusy(true)
    setMessage(null)
    setNeedsDownload(false)
    setDownloaded(false)
    try {
      const now = new Date()
      const data = await getAllTableData()
      const text = serializeExport(buildExport(data, now))
      updateReady({ file: new File([text], exportFileName(now), { type: 'application/json' }), counts: countRecords(data), now })
    } catch {
      updateReady(null)
      setMessage({ tone: 'error', text: 'Die Sicherung konnte nicht erstellt werden. Bitte versuche es noch einmal.' })
    } finally {
      exportLock.current = false
      setBusy(false)
    }
  }

  async function markDelivered(r: ReadyExport) {
    // nur für die aktuell bereitgestellte Sicherung (sonst z. B. nach Import/neuer Datei veraltet)
    if (readyRef.current !== r) return
    try {
      await setSetting(LAST_EXPORT_KEY, Date.now())
      setMessage({ tone: 'success', text: `Sicherung erstellt: ${countLines(r.counts) || 'keine Daten'}.` })
    } catch {
      setMessage({
        tone: 'info',
        text: 'Die Sicherung wurde ausgeliefert, aber der Zeitpunkt der letzten Sicherung konnte nicht gespeichert werden.',
      })
    }
    updateReady(null)
    setNeedsDownload(false)
    setDownloaded(false)
    reload()
  }

  /**
   * Schritt 2: teilen bzw. herunterladen. navigator.share wird OHNE vorheriges await im Tap aufgerufen (iOS verlangt die
   * Nutzergeste). Teilen = Auslieferung bestätigt (Zeitpunkt wird gesetzt). Download = nur ausgelöst: Der Zeitpunkt wird
   * erst nach Bestätigung des Nutzers gesetzt („Datei ist angekommen“), weil iOS-Standalone Downloads oft nur anzeigt.
   */
  function saveReady() {
    const r = ready
    if (!r || saveLock.current) return
    lockSave(true)
    setMessage(null)
    const finish = () => {
      lockSave(false)
    }
    if (!needsDownload && canShareFile(r.file)) {
      const shareFailed = (e: unknown) => {
        finish()
        if (e instanceof DOMException && e.name === 'AbortError') return
        setNeedsDownload(true)
        setMessage({
          tone: 'info',
          text: 'Das System hat das Teilen nicht erlaubt. Tippe auf „Datei herunterladen“ und prüfe danach in deinen Downloads, ob die Datei angekommen ist.',
        })
      }
      try {
        const shared = (navigator as Navigator).share({ files: [r.file], title: r.file.name })
        shared.then(() => markDelivered(r).finally(finish), shareFailed)
      } catch (e) {
        // share darf auch synchron werfen; die Sperre bleibt nie hängen
        shareFailed(e)
      }
      return
    }
    try {
      triggerDownload(r.file)
    } catch {
      finish()
      setMessage({ tone: 'error', text: 'Die Datei konnte nicht gespeichert werden. Bitte versuche es noch einmal.' })
      return
    }
    finish()
    setDownloaded(true)
  }

  function confirmArrived() {
    const r = ready
    if (!r || saveLock.current) return
    lockSave(true)
    void markDelivered(r).finally(() => {
      lockSave(false)
    })
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    const run = ++importRun.current
    setMessage(null)
    setPreview(null)
    if (file.size > MAX_IMPORT_BYTES) {
      setMessage({ tone: 'error', text: 'Die Datei ist zu groß (mehr als 20 MB). Es wurde nichts geändert.' })
      return
    }
    try {
      const parsed = parseImport(await readFileText(file))
      const data = validateTableData(parsed.data)
      if (run !== importRun.current) return
      setPreview({ fileName: file.name, exportedAt: parsed.exportedAt, data, counts: countRecords(data) })
    } catch (e) {
      if (run !== importRun.current) return
      const text =
        e instanceof ImportFileError || e instanceof InvalidTableDataError
          ? e.message
          : 'Die Datei konnte nicht gelesen werden.'
      setMessage({ tone: 'error', text: `${text} Es wurde nichts geändert.` })
    }
  }

  async function doImport() {
    // Ohne lesbaren Bestand wird nie ersetzt (sonst würde ein unbekannter Bestand als „0 Datensätze“ überschrieben)
    setConfirming(false)
    if (!preview || !current) return
    setBusy(true)
    try {
      await replaceAllTableData(preview.data)
      setMessage({ tone: 'success', text: `Daten wiederhergestellt: ${countLines(preview.counts) || 'keine Daten'}.` })
      setPreview(null)
      updateReady(null)
      setDownloaded(false)
    } catch (e) {
      const text = e instanceof InvalidTableDataError ? e.message : 'Der Import ist fehlgeschlagen.'
      setMessage({ tone: 'error', text: `${text} Deine bisherigen Daten sind unverändert.` })
    } finally {
      setBusy(false)
      reload()
    }
  }

  async function askPersistence() {
    const granted = await requestPersistentStorage()
    setMessage(
      granted
        ? { tone: 'success', text: 'Der Speicher ist jetzt als dauerhaft markiert.' }
        : { tone: 'info', text: 'Das System hat die Anfrage nicht bestätigt. Exportiere deine Daten regelmäßig.' },
    )
    reload()
  }

  // In der Vorschau steht der Block in der mx-4-Spalte: -mx-4 gleicht die Breite an die übrigen Notices an, den Abstand liefert space-y-3
  const readyBlock = ready ? (
      <div ref={readyEl} className={preview ? '-mx-4 space-y-2' : 'mt-4 space-y-2'} data-testid="export-ready">
        <Notice tone="info">
          Sicherung bereit: {countLines(ready.counts) || 'keine Daten'}. Speichere oder teile die Datei, damit sie wirklich gesichert ist.
        </Notice>
        {ready.file.size > MAX_IMPORT_BYTES ? (
          <Notice tone="error">
            Achtung: Die Datei ist größer als 20 MB und lässt sich in dieser App nicht wieder importieren.
          </Notice>
        ) : null}
        {downloaded ? (
          <Notice tone="info">
            Download gestartet. Prüfe in der Dateien-App/Downloads, ob die Datei angekommen ist.
          </Notice>
        ) : null}
        <div className="mx-4 space-y-2">
          <Button fullWidth size="large" variant={downloaded ? 'soft' : 'primary'} onClick={saveReady}>
            {needsDownload || downloaded ? 'Datei herunterladen' : 'Sicherung speichern/teilen'}
          </Button>
          {downloaded ? (
            <Button fullWidth size="large" onClick={confirmArrived}>
              Datei ist angekommen
            </Button>
          ) : null}
        </div>
      </div>
  ) : null

  const currentTotal = current ? totalRecords(current) : 0
  const importTotal = preview ? totalRecords(preview.counts) : 0

  return (
    <Page title="Einstellungen">
      <div className="mb-4">
        <DarstellungAbschnitt />
      </div>

      {loadError ? (
        <div className="mb-4 space-y-2">
          <Notice tone="error">Die Daten konnten nicht gelesen werden. Bitte versuche es noch einmal.</Notice>
          <div className="mx-4">
            <Button variant="soft" onClick={reload}>
              Erneut laden
            </Button>
          </div>
        </div>
      ) : null}

      {storage && !storage.persisted ? (
        <div className="mb-4 space-y-2">
          <Notice tone="info">Daten können vom System gelöscht werden – regelmäßig exportieren.</Notice>
          <div className="mx-4">
            <Button variant="soft" onClick={() => void askPersistence()}>
              Dauerhaften Speicher anfordern
            </Button>
          </div>
        </div>
      ) : null}

      <SectionHeader>Sicherung</SectionHeader>
      <ListGroup footer="Die Sicherung ist eine Datei auf deinem Gerät. Es wird nichts hochgeladen.">
        <ListRow title="Letzte Sicherung" value={describeLastExport(lastExportAt, new Date())} />
        <ListRow title="Gespeichert" value={current ? recordCountText(currentTotal) : loadError ? 'Nicht lesbar' : 'Lädt …'} />
      </ListGroup>
      <div className="mx-4 mt-4">
        <Button fullWidth size="large" disabled={busy || saving || !current} onClick={() => void doExport()}>
          Daten exportieren
        </Button>
        {loadError && !current ? (
          <p className="mx-4 mt-1.5 text-footnote text-label-2">
            Der Export ist nicht möglich, solange die Daten nicht gelesen werden können.
          </p>
        ) : null}
      </div>

      {preview ? null : readyBlock}

      <SectionHeader>Wiederherstellen</SectionHeader>
      <div className="mx-4">
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          data-testid="import-file"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            void onFile(file)
          }}
        />
        <Button variant="soft" fullWidth size="large" disabled={busy || !current} onClick={() => fileInput.current?.click()}>
          Sicherung importieren
        </Button>
        {loadError && !current ? (
          <p className="mx-4 mt-1.5 text-footnote text-label-2">
            Der Import ist nicht möglich, solange die aktuellen Daten nicht gelesen werden können. Tippe oben auf „Erneut laden“.
          </p>
        ) : null}
        <p className="mx-4 mt-1.5 text-footnote text-label-2">Wähle eine Datei „fitness-sicherung-….json“. Maximal 20{'\u00A0'}MB.</p>
      </div>

      {preview ? (
        <div className="mt-4" data-testid="import-preview">
          <SectionHeader>Vorschau</SectionHeader>
          <ListGroup footer={`Datei: ${preview.fileName}`}>
            <ListRow title="Erstellt" value={formatExportedAt(preview.exportedAt)} />
            {TABLE_NAMES.map((n) => (
              <ListRow key={n} title={TABLE_LABELS[n]} value={formatValue(preview.counts[n])} />
            ))}
          </ListGroup>
          <div className="mt-3 space-y-2">
            {importTotal === 0 ? (
              <Notice tone="error">Diese Sicherung ist leer. Beim Import würden alle deine Daten gelöscht.</Notice>
            ) : current && currentTotal > 0 ? (
              <Notice tone="info">
                Aktuell gespeichert: {countLines(current)}. Das wird durch die Sicherung ersetzt.
              </Notice>
            ) : null}
          </div>
          <div className="mx-4 mt-4 space-y-3">
            <Button variant="soft" fullWidth size="large" disabled={busy || saving || !current} onClick={() => void doExport()}>
              Zuerst aktuelle Daten sichern
            </Button>
            <p className="mx-4 -mt-1 text-footnote text-label-2">
              Erstellt eine Sicherung der aktuellen Daten. Danach kannst du den Import fortsetzen.
            </p>
            {readyBlock}
            <Button variant="destructive" fullWidth size="large" disabled={busy || saving || !current} onClick={() => setConfirming(true)}>
              Aktuelle Daten ersetzen …
            </Button>
            <Button variant="gray" fullWidth disabled={busy} onClick={() => setPreview(null)}>
              Abbrechen
            </Button>
          </div>
        </div>
      ) : null}

      {message ? (
        <div className="mt-4">
          <Notice tone={message.tone}>{message.text}</Notice>
        </div>
      ) : null}

      <DatenquellenAbschnitt />

      <ConfirmDialog
        open={confirming && preview !== null}
        title="Aktuelle Daten werden ersetzt"
        message={`${currentTotal === 1 ? 'Dein 1 gespeicherter Datensatz wird' : `Deine ${formatValue(currentTotal)} gespeicherten Datensätze werden`} durch ${formatValue(importTotal)} aus der Sicherung ersetzt. Das kann nicht rückgängig gemacht werden.${ready ? ' Du hast die Sicherung noch nicht gespeichert. Sie geht beim Ersetzen verloren.' : ''}`}
        confirmLabel="Ersetzen"
        destructive
        onConfirm={() => void doImport()}
        onCancel={() => setConfirming(false)}
      />
    </Page>
  )
}

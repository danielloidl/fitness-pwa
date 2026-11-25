import { db, requestPersistentStorage, TABLE_NAMES } from '../db'

/** Tabellen mit Nutzdaten (ohne die Einstellungen: ein gespeicherter Schalter ist noch kein Bestand). */
const DATA_TABLES = TABLE_NAMES.filter((name) => name !== 'settings')

let requested = false

function requestOnce(): void {
  if (requested) return
  requested = true
  // Still: keine Meldung, egal ob der Browser zusagt oder ablehnt (requestPersistentStorage wirft nie).
  void requestPersistentStorage()
}

/**
 * Bittet still um dauerhaften Speicher (Schutz vor Räumung durch iOS/Safari), sobald Nutzdaten existieren:
 * beim Start, wenn schon Daten da sind, sonst beim ersten Anlegen eines Datensatzes (Dexie-Hook `creating`, auch beim Import).
 * Höchstens einmal pro Sitzung. Gibt eine Funktion zurück, die die Hooks wieder entfernt (und den Zähler zurücksetzt, für Tests).
 */
export function startPersistentStorageRequest(): () => void {
  const hook = () => {
    requestOnce()
  }
  for (const name of DATA_TABLES) db.table(name).hook('creating', hook)

  void (async () => {
    try {
      for (const name of DATA_TABLES) {
        if ((await db.table(name).limit(1).count()) > 0) {
          requestOnce()
          return
        }
      }
    } catch {
      /* Datenbank nicht lesbar: der Hook beim ersten Schreiben greift trotzdem */
    }
  })()

  return () => {
    for (const name of DATA_TABLES) db.table(name).hook('creating').unsubscribe(hook)
    requested = false
  }
}

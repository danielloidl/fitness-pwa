export interface StorageStatus {
  /** true, wenn der Browser den Speicher als dauerhaft zugesichert hat. */
  persisted: boolean
  /** Belegter Speicher in Bytes, falls vom Browser geliefert. */
  usage?: number
  /** Verfügbare Obergrenze in Bytes, falls vom Browser geliefert. */
  quota?: number
}

function getStorageManager(): StorageManager | undefined {
  try {
    return typeof navigator !== 'undefined' ? navigator.storage : undefined
  } catch {
    return undefined
  }
}

/** Bittet um dauerhaften Speicher (schützt vor Räumung durch iOS/Safari). false, wenn nicht verfügbar oder abgelehnt; wirft nie. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    const storage = getStorageManager()
    if (!storage || typeof storage.persist !== 'function') return false
    return (await storage.persist()) === true
  } catch {
    return false
  }
}

/** Status des Speichers; Felder, die der Browser nicht liefert, fehlen. Wirft nie. */
export async function getStorageStatus(): Promise<StorageStatus> {
  const status: StorageStatus = { persisted: false }
  const storage = getStorageManager()
  if (!storage) return status
  try {
    if (typeof storage.persisted === 'function') status.persisted = (await storage.persisted()) === true
  } catch {
    /* nicht verfügbar */
  }
  try {
    if (typeof storage.estimate === 'function') {
      const { usage, quota } = await storage.estimate()
      if (typeof usage === 'number') status.usage = usage
      if (typeof quota === 'number') status.quota = quota
    }
  } catch {
    /* nicht verfügbar */
  }
  return status
}

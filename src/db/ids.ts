import type { EntityTable } from 'dexie'
import { db } from './db'
import { ValidationError } from './errors'
import { MAX_ID } from './rules'

/**
 * Legt einen Datensatz an und stellt sicher, dass die automatisch vergebene id ≤ MAX_ID bleibt.
 * Wäre die neue id größer, wird die Transaktion zurückgerollt und ValidationError geworfen
 * (so bleibt jeder Bestand wieder importierbar).
 */
export async function addWithIdLimit<T extends { id: number }>(
  table: EntityTable<T, 'id'>,
  record: Record<string, unknown>,
): Promise<number> {
  return db.transaction('rw', table, async () => {
    const id = (await table.add(record as never)) as number
    if (id > MAX_ID) {
      throw new ValidationError('id', `die nächste freie id (${id}) überschreitet das Maximum ${MAX_ID}; es können keine Datensätze mehr angelegt werden.`)
    }
    return id
  })
}

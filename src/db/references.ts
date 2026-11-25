import { db } from './db'
import { ReferenceNotFoundError } from './errors'

/** Wirft ReferenceNotFoundError, wenn der Datensatz fehlt. Innerhalb einer Transaktion aufrufen, die die Tabelle enthält. */
export async function assertReference(table: 'workouts' | 'exercises' | 'foods', id: number): Promise<void> {
  const row = await db.table(table).get(id)
  if (!row) throw new ReferenceNotFoundError(table, id)
}

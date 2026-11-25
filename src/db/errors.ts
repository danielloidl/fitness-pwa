export class ExerciseInUseError extends Error {
  readonly exerciseId: number
  readonly usageCount: number
  constructor(exerciseId: number, usageCount: number) {
    super(`Übung ${exerciseId} wird noch ${usageCount}-mal verwendet und kann nicht gelöscht werden.`)
    this.name = 'ExerciseInUseError'
    this.exerciseId = exerciseId
    this.usageCount = usageCount
  }
}

export class FoodInUseError extends Error {
  readonly foodId: number
  readonly usageCount: number
  constructor(foodId: number, usageCount: number) {
    super(`Lebensmittel ${foodId} wird noch in ${usageCount} Einträgen verwendet und kann nicht gelöscht werden.`)
    this.name = 'FoodInUseError'
    this.foodId = foodId
    this.usageCount = usageCount
  }
}

export class InvalidTableDataError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidTableDataError'
  }
}

/** Verweis auf einen nicht vorhandenen Datensatz (z. B. Satz für ein gelöschtes Training). */
export class ReferenceNotFoundError extends Error {
  readonly table: string
  readonly id: number
  constructor(table: string, id: number) {
    super(`Verwiesener Datensatz nicht gefunden: ${table} mit id ${id}.`)
    this.name = 'ReferenceNotFoundError'
    this.table = table
    this.id = id
  }
}

/** Ein Feldwert verletzt die gemeinsamen Wertebereiche (rules.ts); `field` nennt das Feld. */
export class ValidationError extends Error {
  readonly field: string
  constructor(field: string, detail: string) {
    super(`Feld "${field}": ${detail}`)
    this.name = 'ValidationError'
    this.field = field
  }
}

export class InvalidDateError extends Error {
  readonly value: unknown
  constructor(value: unknown) {
    super(`Ungültiges Datum: ${JSON.stringify(value)} (erwartet: echter Kalendertag im Format YYYY-MM-DD).`)
    this.name = 'InvalidDateError'
    this.value = value
  }
}

/**
 * Gemeinsame Datentypen der lokalen Datenbank.
 * Einheiten: Gewicht kg, Mengen g, Energie kcal, Makros g.
 * Kalendertage sind lokale Datumsstrings "YYYY-MM-DD", Zeitstempel sind Millisekunden.
 */

export const MUSCLE_GROUPS = [
  'Brust',
  'Rücken',
  'Schultern',
  'Bizeps',
  'Trizeps',
  'Beine',
  'Gesäß',
  'Bauch',
  'Waden',
  'Unterarme',
  'Ganzkörper',
] as const

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]

/** Lokaler Kalendertag im Format "YYYY-MM-DD". */
export type DateString = string

export interface Exercise {
  id: number
  name: string
  muscleGroup: MuscleGroup
  createdAt: number
}

export interface Workout {
  id: number
  date: DateString
  startedAt: number
  endedAt?: number
  name?: string
  templateId?: number
  note?: string
}

export interface WorkoutSet {
  id: number
  workoutId: number
  exerciseId: number
  /** Reihenfolge innerhalb des Trainings. */
  order: number
  weightKg: number
  reps: number
  createdAt: number
}

export interface TemplateItem {
  exerciseId: number
  sets: number
}

export interface WorkoutTemplate {
  id: number
  name: string
  items: TemplateItem[]
  createdAt: number
}

/** Eine Portionsgröße, z. B. { label: 'Scheibe', grams: 50 }. */
export type Portion = { label: string; grams: number }

/**
 * Wie die Menge eines Eintrags eingegeben wurde: `count` × Portion (z. B. 2 × „Stück“ zu 60 g). Nur für Anzeige und
 * Wiederherstellung der Eingabe; gerechnet wird immer mit FoodEntry.amountG. Eine Kopie, kein Verweis auf Food.portions:
 * Der Eintrag bleibt richtig, auch wenn die Portion später geändert oder gelöscht wird.
 */
export type EntryPortion = Portion & { count: number }

/** Alle Nährwerte pro 100 g. */
export interface Food {
  id: number
  name: string
  kcal: number
  protein: number
  carbs: number
  fat: number
  /** Eigene Portionen des Nutzers; fehlt, wenn es keine gibt (nie eine leere Liste). */
  portions?: Portion[]
}

export interface FoodEntry {
  id: number
  date: DateString
  foodId: number
  /** Maßgebliche Menge in g. Alle Summen rechnen damit. */
  amountG: number
  createdAt: number
  /** Fehlt bei Einträgen, die in g eingegeben wurden. Wenn vorhanden: amountG ≈ count × grams. */
  portion?: EntryPortion
}

export interface BodyWeight {
  id: number
  /** Eindeutig: pro Tag höchstens ein Eintrag. */
  date: DateString
  kg: number
}

export interface Setting {
  key: string
  value: unknown
}

export interface DailyGoal {
  kcal: number
  protein: number
  carbs: number
  fat: number
}

/** Typ für neue Datensätze: wie der Datensatz, aber ohne die automatisch vergebene id. */
export type NewRecord<T extends { id: number }> = Omit<T, 'id'>

/** Satz zusammen mit dem Datum seines Trainings (für Verlauf und Rekorde). */
export interface SetWithDate {
  set: WorkoutSet
  workoutId: number
  date: DateString
  workoutStartedAt: number
}

/** Essenseintrag zusammen mit seinem Lebensmittel. `food` fehlt nur bei inkonsistenten (z. B. importierten) Daten. */
export interface FoodEntryWithFood {
  entry: FoodEntry
  food: Food | undefined
}

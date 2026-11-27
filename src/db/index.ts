/**
 * Datenschicht (Dexie / IndexedDB, nur lokal, kein Netzwerk).
 *
 * Konventionen:
 * - Funktionen sind async und enthalten keine Fachlogik (keine Rekorde, keine Tagessummen).
 * - Namen englisch (Präfixe add, update, delete, get); add liefert die neue id, update die Anzahl geänderter Datensätze (0/1).
 * - Neue Datensätze ohne id übergeben (Typ NewRecord<T>); Kalendertage als "YYYY-MM-DD" (lokal), Zeitstempel in ms.
 * - Löschschutz: deleteExercise / deleteFood werfen ExerciseInUseError / FoodInUseError (mit usageCount),
 *   wenn die Übung (Sätze, Vorlagen) bzw. das Lebensmittel (Essenseinträge) noch verwendet wird; countExerciseUsage / countFoodUsage
 *   liefern die Anzahl. deleteWorkout löscht die Sätze des Trainings mit.
 * - Verweise: addSet/updateSet, addFoodEntry/updateFoodEntry, addTemplate/updateTemplate prüfen Verweise (Training, Übung,
 *   Lebensmittel) und werfen ReferenceNotFoundError (table, id). workouts.templateId darf bewusst ins Leere zeigen.
 * - Datumsfelder: ungültige Tage (Format oder z. B. 2026-02-30) werfen InvalidDateError; isValidDateString prüft ohne Wurf.
 * - getLastSetsForExercise(exerciseId, excludeWorkoutId?): ohne Ausschluss die letzte Einheit der Übung; mit Ausschluss nur
 *   Einheiten strikt VOR diesem Training (Datum, startedAt, id); existiert es nicht, wird es nur ausgeschlossen.
 * - Export/Import: TABLE_NAMES / ALL_TABLES, getAllTableData(), validateTableData(data) (reine Prüfung, wirft
 *   InvalidTableDataError mit deutscher Meldung) und replaceAllTableData(data) (prüft zuerst, dann eine Transaktion,
 *   Rollback bei Fehler). Ein leerer Bestand (alle Tabellen leer) ist gültig; die Warnung davor ist Sache der Oberfläche.
 * - Speicher: requestPersistentStorage() (wirft nie, false wenn nicht verfügbar) und getStorageStatus() gegen die Räumung durch iOS/Safari.
 * - KONVENTION: Die Repository-Funktionen sind der EINZIGE Schreibweg. Direkte Aufrufe von db.table(...).add/put/update (auch Keypath-Updates
 *   wie "items.0.sets") sind in Feature-Code verboten, weil sie Wertebereiche, Verweise und die id-Grenze umgehen. Die add-Funktionen nehmen nur
 *   bekannte Felder und KEINE id (sonst ValidationError, Feld = Schlüsselname); die update-Funktionen lehnen unbekannte Schlüssel, `id`,
 *   Keypath-Schlüssel mit Punkt und Werte `undefined` ab (ValidationError) und geben an Dexie nur eine bereinigte Kopie weiter.
 *   Beim Anlegen zählt `undefined` bei optionalen Feldern als "nicht gesetzt".
 * - Portionen (K30): Food.portions (eigene Portionen) und FoodEntry.portion ({ label, grams, count }) sind optional und nicht
 *   indiziert, deshalb ohne neue Schema-Version; bestehende Datensätze bleiben unverändert. amountG ist maßgeblich, portion dient
 *   nur der Anzeige; es muss |amountG − count × grams| ≤ PORTION_TOLERANCE_G gelten. Passt sie nicht: add und update mit
 *   portion lehnen ab; ändert update nur amountG, wird die alte portion entfernt; Export und Import lassen sie weg
 *   (portionMatchesAmount). Entfernen von Hand beim Ändern über `null`
 *   (portions auch `[]`); eine leere Liste wird nie gespeichert. Labels werden getrimmt gespeichert.
 * - id-Grenze: ids sind ganze Zahlen 1…2^30 (MAX_ID, eine Konstante für Import und Schreib-API). Wäre die automatisch vergebene id größer,
 *   scheitert das Anlegen mit ValidationError (Feld "id") und wird zurückgerollt; so bleibt jeder Bestand exportier- und importierbar.
 * - Wertebereiche (rules.ts, EINE Regeltabelle für Schreib-API und Import): Namen nicht leer, weightKg/Nährwerte ≥ 0, reps/order ganze Zahlen ≥ 0,
 *   items[].sets ganze Zahl ≥ 1, amountG und Körpergewicht > 0, Zeitstempel ≥ 0, endedAt ≥ startedAt, ids 1…2^30 (MAX_ID). Verstöße in add/update/upsert/setSetting
 *   werfen ValidationError (Feld in der Meldung), bei Datumsfeldern InvalidDateError; im Import InvalidTableDataError. Alles, was die App
 *   speichert, lässt sich daher wieder importieren. Einstellungen: dailyGoal mit vier Zahlen ≥ 0 (getDailyGoal gibt bei kaputtem Wert undefined),
 *   andere Schlüssel nur JSON-taugliche Werte.
 * - Verhaltensänderungen für Aufrufer: Lese-Funktionen mit Datumsargument (getWorkoutsByDate, getFoodEntriesByDate, getBodyWeightByDate) werfen bei
 *   ungültigem Datum InvalidDateError. die add- und update-Funktionen der Repositories öffnen eigene Transaktionen; ruft man sie innerhalb einer äußeren db.transaction auf,
 *   müssen deren Tabellen im Scope sein (addSet: workoutSets, workouts, exercises; addFoodEntry/updateFoodEntry: foodEntries, foods;
 *   addTemplate/updateTemplate: templates, exercises).
 * - Test-Helfer (resetDb, makeExercise, ...) liegen in './testing' und sind bewusst nicht hier re-exportiert.
 */
export { db, FitnessDb, DB_NAME } from './db'
export { toDateString, todayDateString, isValidDateString } from './dates'
export {
  ExerciseInUseError,
  FoodInUseError,
  InvalidTableDataError,
  ReferenceNotFoundError,
  InvalidDateError,
  ValidationError,
} from './errors'
export { requestPersistentStorage, getStorageStatus, type StorageStatus } from './storage'
export {
  addExercise,
  updateExercise,
  deleteExercise,
  getAllExercises,
  getExerciseById,
  countExerciseUsage,
} from './exercises'
export {
  addWorkout,
  updateWorkout,
  deleteWorkout,
  getWorkoutById,
  getWorkoutsByDate,
  getAllWorkouts,
  addSet,
  updateSet,
  deleteSet,
  getSetsByWorkout,
  getSetsForExercise,
  getLastSetsForExercise,
} from './workouts'
export {
  addTemplate,
  updateTemplate,
  deleteTemplate,
  getAllTemplates,
  getTemplateById,
} from './templates'
export { addFood, updateFood, deleteFood, getAllFoods, getFoodById, countFoodUsage, type FoodChanges } from './foods'
export {
  addFoodEntry,
  updateFoodEntry,
  deleteFoodEntry,
  getFoodEntriesByDate,
  getAllFoodEntries,
  type FoodEntryChanges,
} from './foodEntries'
export {
  MAX_FOOD_PORTIONS,
  MAX_PORTION_COUNT,
  MAX_PORTION_GRAMS,
  MAX_PORTION_LABEL,
  PORTION_TOLERANCE_G,
  portionMatchesAmount,
} from './rules'
export {
  upsertBodyWeightByDate,
  deleteBodyWeight,
  getAllBodyWeights,
  getBodyWeightByDate,
} from './bodyWeights'
export { getSetting, setSetting, getDailyGoal, setDailyGoal } from './settings'
export {
  TABLE_NAMES,
  ALL_TABLES,
  getAllTableData,
  replaceAllTableData,
  validateTableData,
  type TableName,
  type TableData,
} from './tables'

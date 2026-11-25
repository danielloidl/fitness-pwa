import {
  ExerciseInUseError,
  InvalidDateError,
  ReferenceNotFoundError,
  ValidationError,
} from '../../db'
import { FUTURE_DATE_MESSAGE } from './dates'
import { FutureDateError, RunningWorkoutError } from './errors'

/** Verständliche deutsche Meldung für Fehler der Datenschicht. */
export function errorMessage(error: unknown): string {
  if (error instanceof ExerciseInUseError) {
    const n = error.usageCount
    return `Diese Übung wird noch in ${n} ${n === 1 ? 'Eintrag oder Vorlage' : 'Einträgen oder Vorlagen'} verwendet und kann nicht gelöscht werden.`
  }
  if (error instanceof RunningWorkoutError) return 'Es läuft bereits ein Training. Beende es zuerst oder setze es fort.'
  if (error instanceof FutureDateError) return FUTURE_DATE_MESSAGE
  if (error instanceof InvalidDateError) return 'Bitte ein gültiges Datum eingeben.'
  if (error instanceof ReferenceNotFoundError) return 'Der zugehörige Eintrag existiert nicht mehr. Bitte lade die Seite neu.'
  if (error instanceof ValidationError) {
    if (error.field === 'name') return 'Bitte einen Namen eingeben.'
    if (error.field === 'weightKg') return 'Bitte ein gültiges Gewicht in kg eingeben.'
    if (error.field === 'reps') return 'Bitte eine ganze Zahl bei den Wiederholungen eingeben.'
    return 'Die Eingabe ist ungültig. Bitte prüfe deine Angaben.'
  }
  return 'Das hat nicht geklappt. Bitte versuche es noch einmal.'
}

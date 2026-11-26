import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { addExercise, addSet, addTemplate, addWorkout, getAllWorkouts, todayDateString } from '../../db'
import { makeExercise, makeSet, makeTemplate, makeWorkout } from '../../db/testing'
import { daysAgoText, shortNames } from './overview'
import { renderPage, setupPageTests } from './testUtils'

setupPageTests()

const finished = (date: string, templateId?: number) =>
  makeWorkout({ date, startedAt: 1_000, endedAt: 2_000, ...(templateId === undefined ? {} : { templateId }) })

/** YYYY-MM-DD, `days` Kalendertage vor heute. */
function daysBeforeToday(days: number): string {
  const [y, m, d] = todayDateString().split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(y, m - 1, d - days)).toISOString().slice(0, 10)
}

const exercise = (name: string) => addExercise(makeExercise({ name }))

/** Sichtbarer Text einer Tabellenzeile, Zelle für Zelle. */
const cells = (row: HTMLElement) => [...row.firstElementChild!.children].map((c) => c.textContent)

describe('Verlaufskarte', () => {
  it('ist gültiges HTML: im Button stehen keine Block-Elemente', async () => {
    const bank = await exercise('Bankdrücken')
    await addSet(makeSet(await addWorkout(finished('2026-01-05')), bank, { weightKg: 60 }))
    await addSet(makeSet(await addWorkout(finished('2026-01-12')), bank, { weightKg: 65 }))
    await renderPage()
    const card = await screen.findByRole('button', { name: /12.01.2026/ })
    expect(card.querySelector('div, p, ul, ol, li, h1, h2, h3, h4, section, article')).toBeNull()
  })

  it('zeigt „Rekord“ nur auf der Karte der Einheit, die einen Rekord enthält', async () => {
    const bank = await exercise('Bankdrücken')
    await addSet(makeSet(await addWorkout(finished('2026-01-05')), bank, { weightKg: 60 }))
    await addSet(makeSet(await addWorkout(finished('2026-01-12')), bank, { weightKg: 65 }))
    await addSet(makeSet(await addWorkout(finished('2026-01-19')), bank, { weightKg: 65 }))
    await renderPage()

    const record = await screen.findByRole('button', { name: /12\.01\.2026/ })
    expect(within(record).getByText('Rekord')).toBeInTheDocument()
    // erste Einheit und gleiches Gewicht: kein Rekord
    for (const date of [/05\.01\.2026/, /19\.01\.2026/]) {
      expect(within(screen.getByRole('button', { name: date })).queryByText('Rekord')).not.toBeInTheDocument()
    }
  })

  it('kürzt die Übungen nach zwei Namen mit „+N“; bei zwei Übungen ohne Zusatz', async () => {
    const ids = []
    for (const name of ['Bankdrücken', 'Rudern', 'Kniebeuge', 'Klimmzug']) ids.push(await exercise(name))
    const vier = await addWorkout(finished('2026-01-12'))
    for (const [i, id] of ids.entries()) await addSet(makeSet(vier, id, { order: i }))
    const zwei = await addWorkout(finished('2026-01-05'))
    await addSet(makeSet(zwei, ids[0]!, { order: 0 }))
    await addSet(makeSet(zwei, ids[1]!, { order: 1 }))
    await renderPage()

    expect((await screen.findByRole('button', { name: /12\.01\.2026/ })).textContent).toBe(
      'Mo., 12.01.2026' + 'Bankdrücken · Rudern' + '· +2' + '4 Sätze',
    )
    expect(screen.getByRole('button', { name: /05\.01\.2026/ }).textContent).toBe(
      'Mo., 05.01.2026' + 'Bankdrücken · Rudern' + '2 Sätze',
    )
  })
})

describe('Satztabelle', () => {
  it('zeigt je Zeile den Satz an derselben Stelle der letzten Einheit, sonst „–“', async () => {
    const bank = await exercise('Bankdrücken')
    const vorher = await addWorkout(finished('2026-01-05'))
    await addSet(makeSet(vorher, bank, { order: 0, weightKg: 60, reps: 8 }))
    await addSet(makeSet(vorher, bank, { order: 1, weightKg: 62.5, reps: 6 }))
    const aktuell = await addWorkout(makeWorkout({ date: todayDateString(), startedAt: 5_000 }))
    await addSet(makeSet(aktuell, bank, { order: 0, weightKg: 55, reps: 10 }))
    await addSet(makeSet(aktuell, bank, { order: 1, weightKg: 57.5, reps: 9 }))
    await addSet(makeSet(aktuell, bank, { order: 2, weightKg: 50, reps: 12 }))
    await renderPage()

    const rows = await screen.findAllByRole('button', { name: /^Satz \d/ })
    // letzte Spalte: Haken-Icon ohne Text
    expect(rows.map(cells)).toEqual([
      ['1', '60 × 8', '55', '10', ''],
      ['2', '62,5 × 6', '57,5', '9', ''],
      ['3', '–', '50', '12', ''],
    ])
    for (const row of rows) {
      expect(row.firstElementChild!.lastElementChild!.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
      expect(within(row).queryByRole('checkbox')).not.toBeInTheDocument()
    }
    expect(rows[1]!.getAttribute('aria-label')).toMatch(/^Satz 2 57,5\skg × 9, letztes Mal 62,5\skg × 6$/)
    expect(rows[2]!.getAttribute('aria-label')).toMatch(/^Satz 3 50\skg × 12$/)
  })

  it('nennt den Rekord im Namen der Zeile', async () => {
    const bank = await exercise('Bankdrücken')
    await addSet(makeSet(await addWorkout(finished('2026-01-05')), bank, { weightKg: 60, reps: 8 }))
    const aktuell = await addWorkout(makeWorkout({ date: todayDateString(), startedAt: 5_000 }))
    await addSet(makeSet(aktuell, bank, { weightKg: 65, reps: 5 }))
    await renderPage()
    expect(await screen.findByRole('button', { name: /^Satz 1 65\skg × 5, letztes Mal 60\skg × 8, Neuer Rekord$/ })).toBeInTheDocument()
  })
})

describe('Übersicht', () => {
  it('nennt ohne Training kein letztes Training und zeigt ohne Vorlagen keinen Vorlagen-Abschnitt', async () => {
    await renderPage()
    expect(await screen.findByRole('heading', { name: 'Bereit fürs Training?' })).toBeInTheDocument()
    expect(screen.queryByText(/Letztes Training/)).not.toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Vorlagen' })).not.toBeInTheDocument()
  })

  it('nennt das letzte Training mit Vorlagenname und Abstand in Tagen', async () => {
    const push = await addTemplate(makeTemplate({ name: 'Push', items: [] }))
    await addWorkout(finished(daysBeforeToday(9)))
    await addWorkout(finished(daysBeforeToday(2), push))
    await renderPage()
    expect(await screen.findByText('Letztes Training: Push, vor 2 Tagen')).toBeInTheDocument()
  })

  it('lässt den Namen weg, wenn die Vorlage nicht mehr existiert', async () => {
    await addWorkout(finished(daysBeforeToday(1), 999))
    await renderPage()
    expect(await screen.findByText('Letztes Training: gestern')).toBeInTheDocument()
  })

  it('startet über die Vorlagenkarte ein Training aus dieser Vorlage', async () => {
    const bank = await exercise('Bankdrücken')
    await addTemplate(makeTemplate({ name: 'Beine', items: [] }))
    const push = await addTemplate(makeTemplate({ name: 'Push', items: [{ exerciseId: bank, sets: 3 }] }))
    const { user } = await renderPage()

    await user.click(await screen.findByRole('button', { name: 'Vorlage Push starten, 1 Übung' }))
    expect(await screen.findByRole('region', { name: 'Bankdrücken' })).toBeInTheDocument()
    expect(screen.getByText('Ziel: 3 Sätze')).toBeInTheDocument()
    const workouts = await getAllWorkouts()
    expect(workouts).toHaveLength(1)
    expect(workouts[0]).toMatchObject({ templateId: push, date: todayDateString() })
  })

  it('„Alle“ wechselt zur Vorlagenverwaltung', async () => {
    await addTemplate(makeTemplate({ name: 'Push', items: [] }))
    const { user } = await renderPage()
    await user.click(await screen.findByRole('button', { name: 'Alle Vorlagen anzeigen' }))
    expect(screen.getByRole('radio', { name: 'Vorlagen' })).toHaveAttribute('aria-checked', 'true')
    expect(await screen.findByRole('button', { name: 'Training aus Push starten' })).toBeInTheDocument()
  })
})

describe('overview', () => {
  it('rechnet den Abstand in Kalendertagen, auch über Monats-, Jahres- und Zeitumstellung', () => {
    expect(daysAgoText('2026-03-10', '2026-03-10')).toBe('heute')
    expect(daysAgoText('2025-12-31', '2026-01-01')).toBe('gestern')
    expect(daysAgoText('2026-03-28', '2026-03-30')).toBe('vor 2 Tagen')
    expect(daysAgoText('2026-02-27', '2026-03-02')).toBe('vor 3 Tagen')
    expect(daysAgoText('2026-03-12', '2026-03-10')).toBe('Do., 12.03.2026')
  })

  it('zählt die Übungen jenseits der ersten zwei', () => {
    expect(shortNames([])).toEqual({ shown: '', more: 0 })
    expect(shortNames(['a'])).toEqual({ shown: 'a', more: 0 })
    expect(shortNames(['a', 'b', 'c'])).toEqual({ shown: 'a · b', more: 1 })
  })
})

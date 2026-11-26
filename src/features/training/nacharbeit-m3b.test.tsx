import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { addExercise, addSet, addWorkout, todayDateString } from '../../db'
import { makeExercise, makeSet, makeWorkout } from '../../db/testing'
import { setCountText } from './overview'
import { renderPage, setupPageTests } from './testUtils'

vi.mock('../../ui/LineChartInner', () => ({ default: () => <div data-testid="chart" /> }))

setupPageTests()

const NBSP = String.fromCharCode(0xa0)
const finished = (date: string) => makeWorkout({ date, startedAt: 1_000, endedAt: 2_000 })
const exact = { normalizer: (s: string) => s }
const exercise = (name: string) => addExercise(makeExercise({ name }))

describe('Trainingsgewichte mit bis zu zwei Nachkommastellen', () => {
  it('zeigt 61,25 in Satztabelle, „Letztes Mal“, Zeilenname und Rekordhinweis', async () => {
    const bank = await exercise('Bankdrücken')
    await addSet(makeSet(await addWorkout(finished('2026-01-05')), bank, { weightKg: 61.25, reps: 8 }))
    await addWorkout(makeWorkout({ date: todayDateString(), startedAt: 5_000 }))
    const { user } = await renderPage()

    await user.click(await screen.findByRole('button', { name: 'Übung hinzufügen' }))
    await user.click(await screen.findByRole('button', { name: /Bankdrücken/ }))
    const weight = await screen.findByLabelText('Gewicht')
    expect(weight).toHaveValue('61,25')
    await user.clear(weight)
    await user.type(weight, '62,75')
    await user.click(screen.getByRole('button', { name: 'Satz speichern' }))

    const row = await screen.findByRole('button', { name: /^Satz 1/ })
    expect(row.getAttribute('aria-label')).toBe(
      `Satz 1 62,75${NBSP}kg × 8, letztes Mal 61,25${NBSP}kg × 8, Neuer Rekord`,
    )
    expect(within(row).getByText('61,25 × 8')).toBeInTheDocument()
    expect(within(row).getByText('62,75')).toBeInTheDocument()
    expect(screen.getByText(`Letztes Mal: 61,25${NBSP}kg × 8`, exact)).toBeInTheDocument()
    expect(screen.getByText(`Neuer Rekord bei Bankdrücken: 62,75${NBSP}kg`, exact)).toBeInTheDocument()
  })

  it('zeigt 61,25 in der Übungsansicht bei der Bestleistung', async () => {
    const bank = await exercise('Bankdrücken')
    await addSet(makeSet(await addWorkout(finished('2026-01-05')), bank, { weightKg: 61.25, reps: 8 }))
    const { user } = await renderPage()
    await user.click(screen.getByRole('radio', { name: 'Übungen' }))
    await user.click(await screen.findByRole('button', { name: /Bankdrücken/ }))
    expect(await screen.findByText(`61,25${NBSP}kg`, exact)).toBeInTheDocument()
    expect(screen.getByText(/^Zuletzt: 61,25\skg × 8/)).toBeInTheDocument()
  })
})

describe('Einheit ohne Sätze', () => {
  it('wird als „Noch keine Sätze“ gezählt, auch in der Verlaufskarte', async () => {
    expect(setCountText(0)).toBe('Noch keine Sätze')
    await addWorkout(finished('2026-01-05'))
    await renderPage()
    const card = await screen.findByRole('button', { name: /05\.01\.2026/ })
    expect(card.textContent).toBe('Mo., 05.01.2026' + 'Noch keine Sätze')
  })
})

describe('Rekord bei zwei Übungen in einer Einheit', () => {
  /** Frühere Einheit: Bankdrücken 60 kg, Kniebeuge 100 kg. Danach eine Einheit mit den angegebenen Gewichten. */
  async function seed(bankKg: number, squatKg: number) {
    const bank = await exercise('Bankdrücken')
    const squat = await exercise('Kniebeuge')
    const first = await addWorkout(finished('2026-01-05'))
    await addSet(makeSet(first, bank, { order: 0, weightKg: 60 }))
    await addSet(makeSet(first, squat, { order: 1, weightKg: 100 }))
    const second = await addWorkout(finished('2026-01-12'))
    await addSet(makeSet(second, bank, { order: 0, weightKg: bankKg }))
    await addSet(makeSet(second, squat, { order: 1, weightKg: squatKg }))
    const view = await renderPage()
    return { ...view, card: await screen.findByRole('button', { name: /12\.01\.2026/ }) }
  }

  async function badges(user: Awaited<ReturnType<typeof renderPage>>['user'], card: HTMLElement) {
    await user.click(card)
    const inBlock = async (name: string) => within(await screen.findByRole('region', { name })).queryAllByText('Neuer Rekord').length
    return [await inBlock('Bankdrücken'), await inBlock('Kniebeuge')]
  }

  it('nur die zweite Übung hat einen Rekord: Badge auf der Karte und nur in ihrem Block', async () => {
    const { user, card } = await seed(60, 105)
    expect(within(card).getAllByText('Rekord')).toHaveLength(1)
    expect(await badges(user, card)).toEqual([0, 1])
  })

  it('beide Übungen haben einen Rekord: ein Badge auf der Karte, je eines pro Block', async () => {
    const { user, card } = await seed(65, 105)
    expect(within(card).getAllByText('Rekord')).toHaveLength(1)
    expect(await badges(user, card)).toEqual([1, 1])
  })

  it('ein Rekord der leichteren Übung zählt, auch wenn die schwerere keinen hat', async () => {
    const { user, card } = await seed(65, 90)
    expect(within(card).getAllByText('Rekord')).toHaveLength(1)
    expect(await badges(user, card)).toEqual([1, 0])
  })

  it('verglichen wird je Übung: 90 kg Kniebeuge sind trotz 60 kg Bankdrücken kein Rekord', async () => {
    const { user, card } = await seed(60, 90)
    expect(within(card).queryByText('Rekord')).not.toBeInTheDocument()
    expect(await badges(user, card)).toEqual([0, 0])
  })
})

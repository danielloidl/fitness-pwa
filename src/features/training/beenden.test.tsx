import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addWorkout, db, getAllWorkouts, todayDateString } from '../../db'
import { makeWorkout } from '../../db/testing'
import { renderPage, setupPageTests } from './testUtils'

setupPageTests()
afterEach(() => {
  vi.restoreAllMocks()
})

async function openRunning() {
  await addWorkout(makeWorkout({ date: todayDateString() }))
  await renderPage()
  return screen.findByRole('button', { name: 'Training beenden' })
}

const ended = async () => (await getAllWorkouts())[0]!.endedAt

describe('„Beenden“ gegen doppeltes Antippen', () => {
  it('zwei schnelle Klicks beenden genau einmal', async () => {
    const button = await openRunning()
    const update = vi.spyOn(db.workouts, 'update')
    fireEvent.click(button)
    fireEvent.click(button)
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Training beenden' })).not.toBeInTheDocument())
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('ein Tipp nach dem Speichern, aber vor dem Neuladen, ändert die Endzeit nicht mehr', async () => {
    const button = await openRunning()
    const update = vi.spyOn(db.workouts, 'update')
    // Neuladen anhalten: die Ansicht zeigt weiter „läuft“. Der erste Lesezugriff gehört noch zum Speichern
    // (updateWorkout liest vor dem Schreiben), erst der zweite zum Neuladen.
    const read = db.workouts.get.bind(db.workouts) as (id: number) => unknown
    let reads = 0
    const stuck = vi
      .spyOn(db.workouts, 'get')
      .mockImplementation(((id: number) => (++reads === 1 ? read(id) : new Promise(() => {}))) as never)

    fireEvent.click(button)
    await waitFor(() => expect(stuck).toHaveBeenCalledTimes(2))
    stuck.mockRestore()
    const first = await ended()
    expect(first).toBeTypeOf('number')

    expect(button).toBeInTheDocument()
    expect(button).toBeDisabled()
    fireEvent.click(button)
    await new Promise((r) => setTimeout(r, 20))
    expect(update).toHaveBeenCalledTimes(1)
    expect(await ended()).toBe(first)
  })

  it('nach einem Fehler beim Speichern lässt sich erneut beenden', async () => {
    const button = await openRunning()
    vi.spyOn(db.workouts, 'update').mockImplementationOnce((() => Promise.reject(new Error('Testfehler'))) as never)
    fireEvent.click(button)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(await ended()).toBeUndefined()

    await waitFor(() => expect(button).toBeEnabled())
    fireEvent.click(button)
    await waitFor(async () => expect(await ended()).toBeTypeOf('number'))
  })
})

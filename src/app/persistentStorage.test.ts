import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addExercise, addFood, setSetting } from '../db'
import { makeExercise, makeFood, resetDb } from '../db/testing'
import { startPersistentStorageRequest } from './persistentStorage'

let persist: ReturnType<typeof vi.fn>
let stop: (() => void) | undefined

beforeEach(async () => {
  await resetDb()
  persist = vi.fn().mockResolvedValue(true)
  Object.defineProperty(navigator, 'storage', { value: { persist }, configurable: true })
})
afterEach(async () => {
  stop?.()
  stop = undefined
  Reflect.deleteProperty(navigator, 'storage')
  await resetDb()
})

describe('stille Anforderung von dauerhaftem Speicher', () => {
  it('ruft ohne Daten nichts auf; der erste Datensatz löst genau einen Aufruf aus, weitere keinen (auch nicht in anderen Tabellen)', async () => {
    stop = startPersistentStorageRequest()
    await new Promise((r) => setTimeout(r, 20))
    expect(persist).not.toHaveBeenCalled()

    await setSetting('irgendwas', 1) // Einstellungen zählen nicht als Nutzdaten
    expect(persist).not.toHaveBeenCalled()

    await addExercise(makeExercise({ name: 'Bankdrücken' }))
    await vi.waitFor(() => expect(persist).toHaveBeenCalledTimes(1))
    await addExercise(makeExercise({ name: 'Kniebeuge' }))
    await addFood(makeFood({ name: 'Apfel' }))
    await new Promise((r) => setTimeout(r, 20))
    expect(persist).toHaveBeenCalledTimes(1)
  })

  it('fragt beim Start sofort an, wenn schon Daten vorhanden sind (genau einmal)', async () => {
    await addExercise(makeExercise())
    stop = startPersistentStorageRequest()
    await vi.waitFor(() => expect(persist).toHaveBeenCalledTimes(1))
    await addExercise(makeExercise({ name: 'Noch eine' }))
    await new Promise((r) => setTimeout(r, 20))
    expect(persist).toHaveBeenCalledTimes(1)
  })

  it('bleibt still, wenn der Browser die Anfrage ablehnt (Speichern klappt trotzdem, keine Ausnahme)', async () => {
    persist.mockRejectedValue(new Error('abgelehnt'))
    stop = startPersistentStorageRequest()
    await expect(addExercise(makeExercise())).resolves.toBeGreaterThan(0)
    await vi.waitFor(() => expect(persist).toHaveBeenCalledTimes(1))
  })
})

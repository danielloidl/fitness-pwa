import { beforeEach, describe, expect, it } from 'vitest'
import { getDailyGoal, getSetting, setDailyGoal, setSetting } from './settings'
import { resetDb } from './testing'

beforeEach(resetDb)

describe('Einstellungen', () => {
  it('get liefert undefined für unbekannte Schlüssel, set überschreibt', async () => {
    expect(await getSetting('theme')).toBeUndefined()
    await setSetting('theme', 'dark')
    expect(await getSetting('theme')).toBe('dark')
    await setSetting('theme', 'light')
    expect(await getSetting('theme')).toBe('light')
  })

  it('dailyGoal: undefined bis gesetzt, dann Round-Trip und Überschreiben', async () => {
    expect(await getDailyGoal()).toBeUndefined()
    await setDailyGoal({ kcal: 2500, protein: 150, carbs: 280, fat: 70 })
    expect(await getDailyGoal()).toEqual({ kcal: 2500, protein: 150, carbs: 280, fat: 70 })
    await setDailyGoal({ kcal: 2000, protein: 140, carbs: 200, fat: 60 })
    expect((await getDailyGoal())?.kcal).toBe(2000)
  })
})

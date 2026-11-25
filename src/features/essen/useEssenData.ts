import { useCallback, useEffect, useState } from 'react'
import { getAllFoodEntries, getAllFoods, getDailyGoal, getFoodEntriesByDate } from '../../db'
import type { DailyGoal, DateString, Food, FoodEntry, FoodEntryWithFood } from '../../types'

export interface EssenData {
  date: DateString
  foods: Food[]
  /** Einträge des gewählten Tages mit Lebensmittel (food kann bei inkonsistenten Daten fehlen). */
  items: FoodEntryWithFood[]
  /** Alle Einträge (für „zuletzt benutzt“ und vorbelegte Mengen). */
  allEntries: FoodEntry[]
  goal: DailyGoal | undefined
}

/** Bei `error` bleiben bereits geladene Daten in `data` erhalten (offene Fenster dürfen nicht verschwinden). */
export type EssenState = { status: 'loading' } | { status: 'error'; data?: EssenData } | { status: 'ready'; data: EssenData }

async function load(date: DateString): Promise<EssenData> {
  const [foods, items, allEntries, goal] = await Promise.all([
    getAllFoods(),
    getFoodEntriesByDate(date),
    getAllFoodEntries(),
    getDailyGoal(),
  ])
  return { date, foods, items, allEntries, goal }
}

/** Lädt alle Daten der Essen-Seite für einen Tag; `reload()` nach jeder Änderung aufrufen. */
export function useEssenData(date: DateString): { state: EssenState; reload: () => void } {
  const [tick, setTick] = useState(0)
  const [state, setState] = useState<EssenState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    load(date).then(
      (data) => {
        if (!cancelled) setState({ status: 'ready', data })
      },
      () => {
        if (!cancelled) setState((prev) => ({ status: 'error', data: prev.status === 'loading' ? undefined : prev.data }))
      },
    )
    return () => {
      cancelled = true
    }
  }, [date, tick])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  return { state, reload }
}

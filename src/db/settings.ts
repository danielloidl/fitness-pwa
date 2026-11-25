import type { DailyGoal } from '../types'
import { db } from './db'
import { DAILY_GOAL_KEY, normalizeDailyGoal, normalizeSetting } from './rules'

export async function getSetting<T = unknown>(key: string): Promise<T | undefined> {
  const row = await db.settings.get(key)
  return row?.value as T | undefined
}

/** Speichert einen JSON-tauglichen Wert; `dailyGoal` wird streng geprüft. Wirft ValidationError. */
export async function setSetting(key: string, value: unknown): Promise<void> {
  await db.settings.put(normalizeSetting(key, value))
}

/** Tagesziel oder undefined, wenn nicht gesetzt oder der gespeicherte Wert ungültig ist. */
export async function getDailyGoal(): Promise<DailyGoal | undefined> {
  const raw = await getSetting(DAILY_GOAL_KEY)
  if (raw === undefined) return undefined
  try {
    return normalizeDailyGoal(raw)
  } catch {
    return undefined
  }
}

/** Alle vier Zahlen müssen endlich und ≥ 0 sein (ValidationError sonst). */
export async function setDailyGoal(goal: DailyGoal): Promise<void> {
  await setSetting(DAILY_GOAL_KEY, goal)
}

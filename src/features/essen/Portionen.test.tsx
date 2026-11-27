import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as dbModule from '../../db'
import { addFood, addFoodEntry, db, getAllFoodEntries, getAllFoods } from '../../db'
import { makeFood, makeFoodEntry, resetDb } from '../../db/testing'
import EssenPage from './EssenPage'
import { loadCatalog } from './catalog'

const importCatalog = vi.hoisted(() => vi.fn<() => Promise<unknown>>())
vi.mock('./catalog/source', () => ({ importCatalogData: importCatalog }))
// durchreichende Hülle, damit sich die Aufrufargumente von updateFoodEntry prüfen lassen
vi.mock('../../db', async (original) => {
  const real = await original<typeof dbModule>()
  return { ...real, updateFoodEntry: vi.fn(real.updateFoodEntry) }
})

const TODAY = '2026-11-12'
const YESTERDAY = '2026-11-11'
const EI = { name: 'Ei', kcal: 155, protein: 13, carbs: 1.1, fat: 11 }
const STUECK = { label: 'Stück', grams: 52 }

beforeEach(async () => {
  loadCatalog.reset()
  importCatalog.mockReset()
  importCatalog.mockImplementation(() => Promise.resolve([{ i: 'F1', n: 'Banane roh', k: 95, p: 1.1, c: 20, f: 0.2 }]))
  vi.mocked(dbModule.updateFoodEntry).mockClear()
  await resetDb()
  vi.setSystemTime(new Date(2026, 10, 12, 12, 0, 0))
})

afterEach(async () => {
  vi.useRealTimers()
  if (!db.isOpen()) await db.open()
})

async function renderDay() {
  const user = userEvent.setup()
  render(<EssenPage />)
  await screen.findByTestId('summary')
  return user
}

type User = ReturnType<typeof userEvent.setup>
const dialog = (name: string) => screen.getByRole('dialog', { name })
const noDialog = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
const text = (el: HTMLElement) => el.textContent?.replaceAll(String.fromCharCode(0xa0), ' ')
const amount = (box: HTMLElement) => within(box).getByLabelText('Menge')
const unit = (box: HTMLElement, name: RegExp | string) => within(box).getByRole('radio', { name })
const checked = (box: HTMLElement) => text(within(box).getByRole('radio', { checked: true }))
const ring = () => within(screen.getByTestId('summary')).getByRole('img').getAttribute('aria-label')

async function openAdd(user: User, food: RegExp) {
  await user.click(screen.getByRole('button', { name: 'Essen hinzufügen' }))
  const sheet = dialog('Essen hinzufügen')
  await user.click(await within(sheet).findByRole('button', { name: food }))
  return sheet
}
const submit = async (user: User, box: HTMLElement, button: 'Hinzufügen' | 'Speichern') => {
  await user.click(within(box).getByRole('button', { name: button }))
  await noDialog()
}
async function openEntry(user: User, row: RegExp) {
  await user.click(await screen.findByRole('button', { name: row }))
  return dialog('Eintrag bearbeiten')
}

describe('K27 Hinzufügen mit Menge + Einheit', () => {
  it('erste Portion ist vorausgewählt mit Menge 1; gespeichert werden count × grams und die Portion', async () => {
    await addFood(makeFood(EI))
    const user = await renderDay()
    const sheet = await openAdd(user, /^Ei(?!g)/)
    expect(checked(sheet)).toBe('Stück (ca. 52 g)')
    expect(amount(sheet)).toHaveValue('1')
    await user.clear(amount(sheet))
    await user.type(amount(sheet), '2')
    expect(text(within(sheet).getByTestId('entry-preview'))).toBe('161 kcalEiweiß 13,5 g · Kohlenhydrate 1,1 g · Fett 11,4 gfür 2 Stück = ca. 104 g')
    await submit(user, sheet, 'Hinzufügen')
    const [saved] = await getAllFoodEntries()
    expect(saved).toMatchObject({ amountG: 104, portion: { label: 'Stück', grams: 52, count: 2 } })
    expect(text(await screen.findByRole('button', { name: /^Ei(?!g)/ }))).toContain('2 Stück (104 g)')
    expect(ring()).toBe('161 kcal gegessen, kein Ziel festgelegt')
  })

  it('Wechsel auf g: gleichwertige Menge, bei leerer Eingabe die letzte; gespeichert ohne portion', async () => {
    const id = await addFood(makeFood(EI))
    await addFoodEntry(makeFoodEntry(id, { date: YESTERDAY, amountG: 104, portion: { ...STUECK, count: 2 } }))
    const user = await renderDay()
    const sheet = await openAdd(user, /^Ei(?!g)/)
    // letzte Einheit war die Portion, Menge trotzdem 1
    expect(checked(sheet)).toBe('Stück (ca. 52 g)')
    expect(amount(sheet)).toHaveValue('1')
    await user.click(unit(sheet, 'g'))
    expect(amount(sheet)).toHaveValue('52') // 1 × Stück
    await user.click(unit(sheet, /^Stück \(ca/))
    expect(amount(sheet)).toHaveValue('1')
    await user.clear(amount(sheet))
    await user.click(unit(sheet, 'g'))
    expect(amount(sheet)).toHaveValue('104') // nichts Gültiges eingestellt: zuletzt erfasste Menge
    await user.clear(amount(sheet))
    await user.type(amount(sheet), '80')
    await submit(user, sheet, 'Hinzufügen')
    const saved = (await getAllFoodEntries()).find((e) => e.date === TODAY)!
    expect(saved.amountG).toBe(80)
    expect(saved).not.toHaveProperty('portion')
  })

  it('zuletzt in g erfasst: g ist vorausgewählt; Tippen auf die gewählte Einheit lässt die Eingabe stehen', async () => {
    const id = await addFood(makeFood(EI))
    await addFoodEntry(makeFoodEntry(id, { date: YESTERDAY, amountG: 60 }))
    const user = await renderDay()
    const sheet = await openAdd(user, /^Ei(?!g)/)
    expect(checked(sheet)).toBe('g')
    expect(amount(sheet)).toHaveValue('60')
    await user.clear(amount(sheet))
    await user.type(amount(sheet), '75')
    await user.click(unit(sheet, 'g'))
    expect(amount(sheet)).toHaveValue('75')
  })

  it('Pfeile, Pos1 und Ende wählen und fokussieren; nur die gewählte Einheit ist per Tab erreichbar', async () => {
    await addFood(makeFood(EI))
    const user = await renderDay()
    const sheet = await openAdd(user, /^Ei(?!g)/)
    await user.clear(amount(sheet))
    await user.type(amount(sheet), '3')
    const first = unit(sheet, /^Stück \(ca/)
    const small = unit(sheet, /^Stück S /)
    const large = unit(sheet, /^Stück L /)
    const grams = unit(sheet, 'g')
    first.focus()
    for (const [key, target, value] of [
      ['{ArrowRight}', small, '3'],
      ['{ArrowDown}', large, '3'],
      ['{ArrowLeft}', small, '3'],
      ['{ArrowUp}', first, '3'],
      ['{End}', grams, '156'], // 3 × 52 g
      ['{Home}', first, '1'], // von g auf eine Portion
      ['{ArrowLeft}', grams, '52'],
      ['{ArrowRight}', first, '1'],
    ] as const) {
      await user.keyboard(key)
      expect(target, key).toHaveFocus()
      expect(target, key).toHaveAttribute('aria-checked', 'true')
      expect(within(sheet).getAllByRole('radio').filter((r) => r.getAttribute('tabindex') === '0'), key).toEqual([target])
      expect(amount(sheet), key).toHaveValue(value)
    }
  })

  it('Antippen einer anderen Portion behält die Anzahl', async () => {
    await addFood(makeFood(EI))
    const user = await renderDay()
    const sheet = await openAdd(user, /^Ei(?!g)/)
    await user.clear(amount(sheet))
    await user.type(amount(sheet), '3')
    await user.click(unit(sheet, /^Stück L /))
    expect(amount(sheet)).toHaveValue('3')
    await submit(user, sheet, 'Hinzufügen')
    expect((await getAllFoodEntries())[0]).toMatchObject({ amountG: 180, portion: { label: 'Stück (L)', grams: 60, count: 3 } })
  })

  it('Fehler bei 0, leer und zu groß auch im Portionsmodus; der Einheitenwechsel räumt ihn weg', async () => {
    await addFood(makeFood(EI))
    const user = await renderDay()
    const sheet = await openAdd(user, /^Ei(?!g)/)
    for (const [value, message] of [
      ['0', 'Bitte eine Menge größer 0 eingeben.'],
      ['', 'Bitte eine Menge größer 0 eingeben.'],
      ['2000', 'Die Menge darf höchstens 100.000 g betragen.'], // 104.000 g
    ] as const) {
      await user.clear(amount(sheet))
      if (value) await user.type(amount(sheet), value)
      await user.click(within(sheet).getByRole('button', { name: 'Hinzufügen' }))
      expect(within(sheet).getByRole('alert'), value).toHaveTextContent(message)
    }
    await user.click(unit(sheet, /^Stück L /))
    expect(within(sheet).queryByRole('alert')).not.toBeInTheDocument()
    expect(await getAllFoodEntries()).toEqual([])
  })

  it('Katalogeintrag: Portion aus der Tabelle, Eintrag mit Portion', async () => {
    const user = await renderDay()
    await user.click(screen.getByRole('button', { name: 'Essen hinzufügen' }))
    const sheet = dialog('Essen hinzufügen')
    await user.type(within(sheet).getByLabelText('Lebensmittel suchen'), 'banane')
    const row = await within(sheet).findByRole('button', { name: /^Banane roh/ })
    expect(text(row)).toContain('1 Stück (ca. 118 g) · 112 kcal')
    await user.click(row)
    await submit(user, sheet, 'Hinzufügen')
    expect((await getAllFoodEntries())[0]).toMatchObject({ amountG: 118, portion: { label: 'Stück', grams: 118, count: 1 } })
  })

  it('Zuletzt-Liste zeigt die zuletzt benutzte Portion, passend zur Vorauswahl', async () => {
    const id = await addFood(makeFood(EI))
    await addFoodEntry(makeFoodEntry(id, { date: YESTERDAY, amountG: 60, portion: { label: 'Stück (L)', grams: 60, count: 1 } }))
    const user = await renderDay()
    await user.click(screen.getByRole('button', { name: 'Essen hinzufügen' }))
    const sheet = dialog('Essen hinzufügen')
    const row = within(sheet).getByRole('button', { name: /^Ei(?!g)/ })
    expect(text(row)).toContain('1 Stück L (ca. 60 g) · 93 kcal')
    await user.click(row)
    expect(checked(sheet)).toBe('Stück L (ca. 60 g)')
  })

  it('K28 Zuletzt-Liste: „1 Stück (ca. 52 g) · 81 kcal“; ohne Portion wie bisher pro 100 g', async () => {
    const ei = await addFood(makeFood(EI))
    await addFood(makeFood({ name: 'Ganz unbekannt', kcal: 200 }))
    await addFoodEntry(makeFoodEntry(ei, { date: YESTERDAY }))
    const user = await renderDay()
    await user.click(screen.getByRole('button', { name: 'Essen hinzufügen' }))
    const sheet = dialog('Essen hinzufügen')
    expect(text(within(sheet).getByRole('button', { name: /^Ei(?!g)/ }))).toContain('1 Stück (ca. 52 g) · 81 kcal')
    expect(text(within(sheet).getByRole('button', { name: /^Ganz unbekannt/ }))).toContain('pro 100 g: 200 kcal')
  })
})

describe('K31 Eintrag bearbeiten', () => {
  async function seed(data: Parameters<typeof makeFoodEntry>[1]) {
    const id = await addFood(makeFood(EI))
    await addFoodEntry(makeFoodEntry(id, { date: TODAY, ...data }))
  }

  it('stellt Einheit und Anzahl aus der Portion wieder her und speichert die neue Anzahl', async () => {
    await seed({ amountG: 104, portion: { ...STUECK, count: 2 } })
    const user = await renderDay()
    const sheet = await openEntry(user, /^Ei(?!g)/)
    expect(checked(sheet)).toBe('Stück (ca. 52 g)')
    expect(amount(sheet)).toHaveValue('2')
    await user.clear(amount(sheet))
    await user.type(amount(sheet), '1,5')
    await submit(user, sheet, 'Speichern')
    expect((await getAllFoodEntries())[0]).toMatchObject({ amountG: 78, portion: { ...STUECK, count: 1.5 } })
    // die Zeile steht schon da; erst nach dem Neuladen zeigt sie die neue Menge
    await waitFor(() => expect(text(screen.getByRole('button', { name: /^Ei(?!g)/ }))).toContain('1,5 Stück (78 g)'))
  })

  it('Wechsel auf g übernimmt die eingestellte Menge und gibt `portion: null` ausdrücklich mit', async () => {
    await seed({ amountG: 104, portion: { ...STUECK, count: 2 } })
    const user = await renderDay()
    const sheet = await openEntry(user, /^Ei(?!g)/)
    await user.clear(amount(sheet))
    await user.type(amount(sheet), '3')
    await user.click(unit(sheet, 'g'))
    expect(amount(sheet)).toHaveValue('156')
    await submit(user, sheet, 'Speichern')
    expect(dbModule.updateFoodEntry).toHaveBeenCalledWith(expect.any(Number), { amountG: 156, portion: null })
    expect((await getAllFoodEntries())[0]).not.toHaveProperty('portion')
  })

  it('gleiche Regel wie beim Hinzufügen: Portion behält die Anzahl, auf g gleichwertig, von g auf Portion 1', async () => {
    await seed({ amountG: 104, portion: { ...STUECK, count: 2 } })
    const user = await renderDay()
    const sheet = await openEntry(user, /^Ei(?!g)/)
    await user.click(unit(sheet, /^Stück L /))
    expect(amount(sheet)).toHaveValue('2')
    await user.click(unit(sheet, 'g'))
    expect(amount(sheet)).toHaveValue('120')
    await user.click(unit(sheet, /^Stück \(ca/))
    expect(amount(sheet)).toHaveValue('1')
    await user.clear(amount(sheet))
    await user.click(unit(sheet, 'g'))
    expect(amount(sheet)).toHaveValue('104') // nichts Gültiges eingestellt: gespeicherte Menge
  })

  it('andere Portion mit gleicher Anzahl wird gespeichert; zurück zur alten bleibt alles wie gespeichert', async () => {
    await seed({ amountG: 105, portion: { label: 'Stück', grams: 52.4, count: 2 } })
    const user = await renderDay()
    let sheet = await openEntry(user, /^Ei(?!g)/)
    await user.click(unit(sheet, /^Stück L /))
    await user.click(unit(sheet, /^Stück \(/))
    await submit(user, sheet, 'Speichern')
    expect((await getAllFoodEntries())[0]).toMatchObject({ amountG: 105, portion: { label: 'Stück', grams: 52.4, count: 2 } })
    sheet = await openEntry(user, /^Ei(?!g)/)
    await user.click(unit(sheet, /^Stück L /))
    await submit(user, sheet, 'Speichern')
    expect((await getAllFoodEntries())[0]).toMatchObject({ amountG: 120, portion: { label: 'Stück (L)', grams: 60, count: 2 } })
  })

  it('alter g-Eintrag auf Portion umgestellt: Anzahl 1, gespeichert mit Portion', async () => {
    await seed({ amountG: 150 })
    const user = await renderDay()
    const sheet = await openEntry(user, /^Ei(?!g)/)
    await user.click(unit(sheet, /^Stück \(ca/))
    expect(amount(sheet)).toHaveValue('1')
    await submit(user, sheet, 'Speichern')
    expect((await getAllFoodEntries())[0]).toMatchObject({ amountG: 52, portion: { ...STUECK, count: 1 } })
  })

  it('gerundet gespeicherte Menge: unverändert auf g umgestellt steht genau sie da (105, nicht 104,8)', async () => {
    await seed({ amountG: 105, portion: { label: 'Stück', grams: 52.4, count: 2 } })
    const user = await renderDay()
    const sheet = await openEntry(user, /^Ei(?!g)/)
    await user.click(unit(sheet, 'g'))
    expect(amount(sheet)).toHaveValue('105')
  })

  it('unpassende Portion (fremd geänderte Menge): öffnet mit g, Speichern entfernt sie', async () => {
    const id = await addFood(makeFood(EI))
    // an der Prüfung der Datenschicht vorbei, wie es ein älterer App-Stand hinterlassen kann
    await db.foodEntries.add({ date: TODAY, foodId: id, amountG: 500, createdAt: 1, portion: { ...STUECK, count: 1 } } as never)
    const user = await renderDay()
    expect(text(screen.getByRole('button', { name: /^Ei(?!g)/ }))).not.toContain('Stück')
    const sheet = await openEntry(user, /^Ei(?!g)/)
    expect(checked(sheet)).toBe('g')
    expect(amount(sheet)).toHaveValue('500')
    await submit(user, sheet, 'Speichern')
    const [saved] = await getAllFoodEntries()
    expect(saved!.amountG).toBe(500)
    expect(saved).not.toHaveProperty('portion')
  })

  it('Fehler im Portionsmodus: nichts gespeichert, der Einheitenwechsel räumt die Meldung weg', async () => {
    await seed({ amountG: 104, portion: { ...STUECK, count: 2 } })
    const user = await renderDay()
    const sheet = await openEntry(user, /^Ei(?!g)/)
    await user.clear(amount(sheet))
    await user.type(amount(sheet), '0')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Bitte eine Menge größer 0 eingeben.')
    await user.click(unit(sheet, /^Stück L /))
    expect(within(sheet).queryByRole('alert')).not.toBeInTheDocument()
    expect(dbModule.updateFoodEntry).not.toHaveBeenCalled()
  })

  it('Eintrag mit Portion ohne Lebensmittel: Zeile zählt nicht mit, Bearbeiten ohne Vorschau', async () => {
    await db.foodEntries.add({ date: TODAY, foodId: 999, amountG: 104, createdAt: 1, portion: { ...STUECK, count: 2 } } as never)
    const user = await renderDay()
    const row = screen.getByRole('button', { name: /Unbekanntes Lebensmittel/ })
    expect(text(row)).toContain('2 Stück (104 g) · zählt nicht mit')
    const sheet = await openEntry(user, /Unbekanntes Lebensmittel/)
    expect(checked(sheet)).toBe('Stück (52 g)')
    expect(amount(sheet)).toHaveValue('2')
    expect(within(sheet).queryByTestId('entry-preview')).not.toBeInTheDocument()
  })

  it('unverändert gespeichert bleibt die gespeicherte Menge, auch wenn sie auf ganze g gerundet war', async () => {
    await seed({ amountG: 105, portion: { label: 'Stück', grams: 52.4, count: 2 } })
    const user = await renderDay()
    const sheet = await openEntry(user, /^Ei(?!g)/)
    await submit(user, sheet, 'Speichern')
    expect((await getAllFoodEntries())[0]).toMatchObject({ amountG: 105, portion: { label: 'Stück', grams: 52.4, count: 2 } })
  })

  it('rechnet mit dem Gewicht des Eintrags, nicht mit dem heutigen der Portion', async () => {
    await seed({ amountG: 140, portion: { label: 'Stück', grams: 70, count: 2 } })
    const user = await renderDay()
    const sheet = await openEntry(user, /^Ei(?!g)/)
    await user.clear(amount(sheet))
    await user.type(amount(sheet), '1')
    await submit(user, sheet, 'Speichern')
    expect((await getAllFoodEntries())[0]).toMatchObject({ amountG: 70, portion: { label: 'Stück', grams: 70, count: 1 } })
  })

  it('alter Eintrag nur mit Gramm: öffnet mit g und unveränderter Menge, die Summe bleibt', async () => {
    await seed({ amountG: 150 })
    const user = await renderDay()
    expect(text(screen.getByRole('button', { name: /^Ei(?!g)/ }))).toContain('150 g')
    expect(ring()).toBe('233 kcal gegessen, kein Ziel festgelegt')
    const sheet = await openEntry(user, /^Ei(?!g)/)
    expect(checked(sheet)).toBe('g')
    expect(amount(sheet)).toHaveValue('150')
    await submit(user, sheet, 'Speichern')
    const [saved] = await getAllFoodEntries()
    expect(saved!.amountG).toBe(150)
    expect(saved).not.toHaveProperty('portion')
    expect(ring()).toBe('233 kcal gegessen, kein Ziel festgelegt')
  })

  it('Löschdialog nennt die Menge wie die Tagesliste', async () => {
    await seed({ amountG: 104, portion: { ...STUECK, count: 2 } })
    const user = await renderDay()
    const sheet = await openEntry(user, /^Ei(?!g)/)
    await user.click(within(sheet).getByRole('button', { name: 'Eintrag löschen' }))
    expect(text(screen.getByRole('alertdialog'))).toContain('Ei, 2 Stück (104 g)')
  })
})

describe('eigene Portionen im FoodSheet', () => {
  async function openFood(user: User, name: RegExp) {
    await user.click(screen.getByRole('button', { name: 'Lebensmittel verwalten' }))
    await user.click(await screen.findByRole('button', { name }))
    return dialog('Lebensmittel bearbeiten')
  }
  const group = (box: HTMLElement, n: number) => within(box).getByRole('group', { name: `Portion ${n}` })

  it('anlegen: Portionen werden gespeichert und sind beim Eintragen sofort wählbar', async () => {
    const user = await renderDay()
    await user.click(screen.getByRole('button', { name: 'Essen hinzufügen' }))
    await user.click(within(dialog('Essen hinzufügen')).getByRole('button', { name: 'Eigenes Lebensmittel anlegen' }))
    const create = dialog('Neues Lebensmittel')
    await user.type(within(create).getByLabelText('Name'), 'Omas Gebäck')
    await user.type(within(create).getByLabelText('Kalorien pro 100 g'), '500')
    await user.click(within(create).getByRole('button', { name: 'Portion hinzufügen' }))
    expect(within(group(create, 1)).getByLabelText('Name der Portion')).toHaveFocus()
    await user.type(within(group(create, 1)).getByLabelText('Name der Portion'), 'Keks')
    await user.type(within(group(create, 1)).getByLabelText('Gewicht'), '12,5')
    await user.click(within(create).getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Neues Lebensmittel' })).not.toBeInTheDocument())
    expect((await getAllFoods())[0]!.portions).toEqual([{ label: 'Keks', grams: 12.5 }])
    const add = dialog('Essen hinzufügen')
    expect(checked(add)).toBe('Keks (12,5 g)')
    expect(amount(add)).toHaveValue('1')
  })

  it('entfernen und ergänzen; bereits erfasste Einträge bleiben unverändert', async () => {
    const id = await addFood(makeFood({ ...EI, portions: [{ label: 'Becher', grams: 90 }, { label: 'Keks', grams: 12 }] }))
    await addFoodEntry(makeFoodEntry(id, { date: TODAY, amountG: 180, portion: { label: 'Becher', grams: 90, count: 2 } }))
    const user = await renderDay()
    const sheet = await openFood(user, /^Ei(?!g)/)
    expect(within(group(sheet, 2)).getByLabelText('Name der Portion')).toHaveValue('Keks')
    await user.click(within(sheet).getByRole('button', { name: 'Portion 1 entfernen' }))
    await user.click(within(sheet).getByRole('button', { name: 'Portion hinzufügen' }))
    await user.type(within(group(sheet, 2)).getByLabelText('Name der Portion'), 'Riegel')
    await user.type(within(group(sheet, 2)).getByLabelText('Gewicht'), '40')
    await submit(user, sheet, 'Speichern')
    expect((await getAllFoods())[0]!.portions).toEqual([{ label: 'Keks', grams: 12 }, { label: 'Riegel', grams: 40 }])
    expect((await getAllFoodEntries())[0]).toMatchObject({ amountG: 180, portion: { label: 'Becher', grams: 90, count: 2 } })
  })

  it('alle entfernt: das Feld portions fällt weg', async () => {
    await addFood(makeFood({ ...EI, portions: [{ label: 'Keks', grams: 12 }] }))
    const user = await renderDay()
    const sheet = await openFood(user, /^Ei(?!g)/)
    await user.click(within(sheet).getByRole('button', { name: 'Portion 1 entfernen' }))
    await submit(user, sheet, 'Speichern')
    expect((await getAllFoods())[0]).not.toHaveProperty('portions')
  })

  it('ungültig: Meldung an der Zeile, nichts gespeichert', async () => {
    await addFood(makeFood(EI))
    const user = await renderDay()
    const sheet = await openFood(user, /^Ei(?!g)/)
    await user.click(within(sheet).getByRole('button', { name: 'Portion hinzufügen' }))
    await user.type(within(group(sheet, 1)).getByLabelText('Name der Portion'), 'g')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    expect(within(group(sheet, 1)).getByText('Gramm ist immer wählbar. Bitte einen anderen Namen eingeben.')).toBeInTheDocument()
    expect(within(group(sheet, 1)).getByText('Bitte eine Zahl größer 0 eingeben.')).toBeInTheDocument()
    expect(dialog('Lebensmittel bearbeiten')).toBeInTheDocument()
    expect((await getAllFoods())[0]).not.toHaveProperty('portions')
  })

  it('eine ganz leere Zeile stört beim Speichern nicht und wird nicht angelegt', async () => {
    await addFood(makeFood(EI))
    const user = await renderDay()
    const sheet = await openFood(user, /^Ei(?!g)/)
    await user.click(within(sheet).getByRole('button', { name: 'Portion hinzufügen' }))
    await submit(user, sheet, 'Speichern')
    expect((await getAllFoods())[0]).not.toHaveProperty('portions')
  })

  it('eigene Portion in der Tagesliste: „3 × Keks (37,5 g)“', async () => {
    const id = await addFood(makeFood({ ...EI, portions: [{ label: 'Keks', grams: 12.5 }] }))
    await addFoodEntry(makeFoodEntry(id, { date: TODAY, amountG: 37.5, portion: { label: 'Keks', grams: 12.5, count: 3 } }))
    await renderDay()
    expect(text(screen.getByRole('button', { name: /^Ei(?!g)/ }))).toContain('3 × Keks (37,5 g)')
  })

  it('bei 20 Portionen gibt es keinen Knopf zum Hinzufügen', async () => {
    await addFood(makeFood({ ...EI, portions: Array.from({ length: 20 }, (_, i) => ({ label: `P${i}`, grams: 1 })) }))
    const user = await renderDay()
    const sheet = await openFood(user, /^Ei(?!g)/)
    expect(within(sheet).queryByRole('button', { name: 'Portion hinzufügen' })).not.toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'Portion 20 entfernen' }))
    expect(within(sheet).getByRole('button', { name: 'Portion hinzufügen' })).toBeInTheDocument()
  }, 20_000)
})

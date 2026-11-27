import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addFood,
  addFoodEntry,
  db,
  getAllFoodEntries,
  getAllFoods,
  getDailyGoal,
  setDailyGoal,
} from '../../db'
import { makeFood, makeFoodEntry, resetDb } from '../../db/testing'
import EssenPage from './EssenPage'
import { loadCatalog } from './catalog'
import { TagView } from './TagView'
import { WeekArrows } from './WeekArrows'

// Die echte Lebensmittelliste (7.090 Einträge) wird in diesen Tests nicht geladen: leerer Katalog als Standard
const importCatalog = vi.hoisted(() => vi.fn<() => Promise<unknown>>())
vi.mock('./catalog/source', () => ({ importCatalogData: importCatalog }))

const TODAY = '2026-11-12'
const YESTERDAY = '2026-11-11'

beforeEach(async () => {
  loadCatalog.reset()
  importCatalog.mockReset()
  importCatalog.mockImplementation(() => Promise.resolve([]))
  await resetDb()
  // nur die Uhr einfrieren (Donnerstag, 12.11.2026), Timer bleiben echt
  vi.setSystemTime(new Date(2026, 10, 12, 12, 0, 0))
})

afterEach(async () => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  if (!db.isOpen()) await db.open()
})

const HAFER = { name: 'Haferflocken', kcal: 372, protein: 13.5, carbs: 58.7, fat: 7 }

async function renderPage() {
  const user = userEvent.setup()
  render(<EssenPage />)
  await screen.findByRole('heading', { level: 1, name: 'Essen' })
  return user
}

async function renderDay() {
  const user = await renderPage()
  await screen.findByTestId('summary')
  return user
}

/** M2: Die Lebensmittelliste ist eine Unteransicht (Zeile „Lebensmittel verwalten“ statt Segment). */
async function renderFoods() {
  const user = await renderPage()
  await user.click(await screen.findByRole('button', { name: 'Lebensmittel verwalten' }))
  return user
}

/** M2: Gegessene kcal und Ziel stehen am Kalorien-Ring (aria-label). */
const ring = () => within(screen.getByTestId('summary')).getByRole('img')
const ringText = () => ring().getAttribute('aria-label')
const noGoal = (kcal: string) => `${kcal} kcal gegessen, kein Ziel festgelegt`
const ringProgress = () => within(ring()).getByTestId('ring-progress')
/** Tag im Wochenstreifen (Name z. B. „Mittwoch, 11. November, mit Einträgen“). */
const day = (label: string) => screen.getByRole('button', { name: new RegExp(`^${label.replace('.', '\\.')}(,|$)`) })
const GESTERN = 'Mittwoch, 11. November'
const MORGEN = 'Freitag, 13. November'

const dialog = (name: string) => screen.getByRole('dialog', { name })
/** Wählt die Einheit g (bei Lebensmitteln mit Portion ist sonst die Portion vorausgewählt) und leert das Mengenfeld. */
async function chooseGrams(user: ReturnType<typeof userEvent.setup>, box: HTMLElement) {
  await user.click(within(box).getByRole('radio', { name: 'g' }))
  await user.clear(within(box).getByLabelText('Menge'))
}
const noDialog = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

describe('K10 Lebensmittelliste', () => {
  it('zeigt den Leerzustand mit Button; Anlegen speichert pro 100 g und zeigt das Lebensmittel in der Liste', async () => {
    const user = await renderFoods()
    expect(await screen.findByText('Noch keine Lebensmittel')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Lebensmittel anlegen' }))
    const sheet = dialog('Neues Lebensmittel')
    expect(within(sheet).getByText('Alle Nährwerte gelten pro 100 g.')).toBeInTheDocument()
    await user.type(within(sheet).getByLabelText('Name'), 'Haferflocken')
    await user.type(within(sheet).getByLabelText('Kalorien pro 100 g'), '372')
    await user.type(within(sheet).getByLabelText('Eiweiß pro 100 g'), '13,5')
    await user.type(within(sheet).getByLabelText('Kohlenhydrate pro 100 g'), '58.7')
    await user.type(within(sheet).getByLabelText('Fett pro 100 g'), '7')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    await noDialog()

    const row = await screen.findByRole('button', { name: /Haferflocken/ })
    expect(row).toHaveTextContent('372 kcal')
    expect(row).toHaveTextContent('pro 100 g · E 13,5 · KH 58,7 · F 7')
    expect(await getAllFoods()).toMatchObject([HAFER])
  })

  it('leere Makros zählen als 0; ungültige Eingaben zeigen Fehler und speichern nichts', async () => {
    const user = await renderFoods()
    await user.click(await screen.findByRole('button', { name: 'Lebensmittel anlegen' }))
    const sheet = dialog('Neues Lebensmittel')

    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    expect(within(sheet).getByText('Bitte einen Namen eingeben.')).toBeInTheDocument()
    expect(within(sheet).getByText('Bitte eine Zahl ab 0 eingeben.')).toBeInTheDocument() // kcal fehlt
    expect(await getAllFoods()).toEqual([])

    await user.type(within(sheet).getByLabelText('Name'), 'Wasser')
    await user.type(within(sheet).getByLabelText('Kalorien pro 100 g'), '-5')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    expect(within(sheet).getByText('Bitte eine Zahl ab 0 eingeben.')).toBeInTheDocument()
    expect(await getAllFoods()).toEqual([])

    await user.clear(within(sheet).getByLabelText('Kalorien pro 100 g'))
    await user.type(within(sheet).getByLabelText('Kalorien pro 100 g'), '0')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    await noDialog()
    expect(await getAllFoods()).toMatchObject([{ name: 'Wasser', kcal: 0, protein: 0, carbs: 0, fat: 0 }])
  })

  it('Ändern: Werte sind vorbelegt und werden gespeichert', async () => {
    await addFood(makeFood(HAFER))
    const user = await renderFoods()
    await user.click(await screen.findByRole('button', { name: /Haferflocken/ }))
    const sheet = dialog('Lebensmittel bearbeiten')
    expect(within(sheet).getByLabelText('Eiweiß pro 100 g')).toHaveValue('13,5')
    await user.clear(within(sheet).getByLabelText('Kalorien pro 100 g'))
    await user.type(within(sheet).getByLabelText('Kalorien pro 100 g'), '380')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    await noDialog()

    await waitFor(() => expect(screen.getByRole('button', { name: /Haferflocken/ })).toHaveTextContent('380 kcal'))
    expect((await getAllFoods())[0]?.kcal).toBe(380)
  })

  it('Löschen fragt nach und entfernt ein unbenutztes Lebensmittel', async () => {
    await addFood(makeFood(HAFER))
    const user = await renderFoods()
    await user.click(await screen.findByRole('button', { name: /Haferflocken/ }))
    await user.click(within(dialog('Lebensmittel bearbeiten')).getByRole('button', { name: 'Lebensmittel löschen' }))

    const confirm = screen.getByRole('alertdialog', { name: 'Lebensmittel löschen?' })
    await user.click(within(confirm).getByRole('button', { name: 'Abbrechen' }))
    expect(await getAllFoods()).toHaveLength(1) // Abbrechen löscht nichts

    await user.click(within(dialog('Lebensmittel bearbeiten')).getByRole('button', { name: 'Lebensmittel löschen' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Löschen' }))
    await noDialog()
    expect(await screen.findByText('Noch keine Lebensmittel')).toBeInTheDocument()
    expect(await getAllFoods()).toEqual([])
  })

  it('Löschen eines verwendeten Lebensmittels zeigt die Anzahl der Einträge und löscht nichts', async () => {
    const id = await addFood(makeFood(HAFER))
    await addFoodEntry(makeFoodEntry(id, { date: TODAY }))
    await addFoodEntry(makeFoodEntry(id, { date: YESTERDAY }))
    const user = await renderFoods()
    await user.click(await screen.findByRole('button', { name: /Haferflocken/ }))
    await user.click(within(dialog('Lebensmittel bearbeiten')).getByRole('button', { name: 'Lebensmittel löschen' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Löschen' }))

    const alert = await within(dialog('Lebensmittel bearbeiten')).findByRole('alert')
    expect(alert).toHaveTextContent('noch in 2 Einträgen verwendet')
    expect(await getAllFoods()).toHaveLength(1)
  })

  it('Liste ist alphabetisch und lässt sich per Suchfeld filtern', async () => {
    for (const name of ['Zucker', 'Apfel', 'Banane']) await addFood(makeFood({ name }))
    const user = await renderFoods()
    await screen.findByRole('button', { name: /Apfel/ })
    const names = () =>
      screen.getAllByRole('button', { name: /pro 100 g/ }).map((b) => b.textContent?.match(/^(Apfel|Banane|Zucker)/)?.[1])
    expect(names()).toEqual(['Apfel', 'Banane', 'Zucker'])

    await user.type(screen.getByLabelText('Suchen'), '  AN ')
    expect(screen.getByRole('button', { name: /Banane/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Apfel/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Zucker/ })).not.toBeInTheDocument()

    await user.clear(screen.getByLabelText('Suchen'))
    await user.type(screen.getByLabelText('Suchen'), 'xyz')
    expect(screen.getByText('Nichts gefunden')).toBeInTheDocument()
  })
})

describe('K11 Essen loggen', () => {
  it('Leerzustand für heute, dann Lebensmittel wählen, Menge eingeben, hinzufügen: Eintrag und Tagessumme', async () => {
    await addFood(makeFood(HAFER))
    await addFood(makeFood({ name: 'Apfel', kcal: 52, protein: 0.3, carbs: 14, fat: 0.2 }))
    const user = await renderDay()
    expect(await screen.findByText('Heute noch nichts gegessen')).toBeInTheDocument()
    expect(ringText()).toBe(noGoal('0'))

    await user.click(screen.getByRole('button', { name: 'Essen hinzufügen' }))
    const sheet = dialog('Essen hinzufügen')
    await user.click(within(sheet).getByRole('button', { name: /Haferflocken/ }))
    await chooseGrams(user, sheet)
    await user.type(within(sheet).getByLabelText('Menge'), '150')
    expect(within(sheet).getByTestId('entry-preview')).toHaveTextContent('558 kcalEiweiß 20,3 g · Kohlenhydrate 88,1 g · Fett 10,5 g')
    await user.click(within(sheet).getByRole('button', { name: 'Hinzufügen' }))
    await noDialog()

    const row = await screen.findByRole('button', { name: /Haferflocken/ })
    expect(row).toHaveTextContent('150 g')
    expect(row).toHaveTextContent('558 kcal')
    expect(ringText()).toBe(noGoal('558'))
    const summary = screen.getByTestId('summary')
    expect(summary).toHaveTextContent('20,3 g') // Eiweiß
    expect(summary).toHaveTextContent('88,1 g') // Kohlenhydrate
    expect(summary).toHaveTextContent('10,5 g') // Fett
    const entries = await getAllFoodEntries()
    expect(entries).toMatchObject([{ date: TODAY, amountG: 150 }])
  })

  it('Auswahl: zuletzt und häufig benutzte Lebensmittel stehen oben (K25), danach unbenutzte alphabetisch', async () => {
    await addFood(makeFood({ name: 'Apfel' }))
    const banane = await addFood(makeFood({ name: 'Banane' }))
    const zucker = await addFood(makeFood({ name: 'Zucker' }))
    await addFood(makeFood({ name: 'Mehl' }))
    await addFoodEntry(makeFoodEntry(zucker, { date: YESTERDAY, createdAt: 100 }))
    await addFoodEntry(makeFoodEntry(banane, { date: YESTERDAY, createdAt: 300 }))
    await addFoodEntry(makeFoodEntry(zucker, { date: YESTERDAY, createdAt: 200 }))
    const user = await renderDay()
    await user.click(await screen.findByRole('button', { name: 'Essen hinzufügen' }))
    const sheet = dialog('Essen hinzufügen')
    const order = ['Zuletzt verwendet', 'Meine Lebensmittel']
      .flatMap((name) => within(within(sheet).getByRole('list', { name })).getAllByRole('button'))
      .map((b) => b.textContent?.match(/^(Apfel|Banane|Mehl|Zucker)/)?.[1])
    // K25 (M2): die App sortiert nach Häufigkeit mit Altersgewicht (orderFoodsByUsage) statt nur nach letzter Benutzung.
    // Zucker (2 Einträge) steht deshalb vor Banane (1 Eintrag, 100 ms neuer).
    expect(order).toEqual(['Zucker', 'Banane', 'Apfel', 'Mehl'])
  })

  it('Menge vom letzten Mal ist vorbelegt, und die Auswahl lässt sich suchen', async () => {
    const id = await addFood(makeFood(HAFER))
    await addFood(makeFood({ name: 'Apfel' }))
    await addFoodEntry(makeFoodEntry(id, { date: YESTERDAY, amountG: 80, createdAt: 100 }))
    await addFoodEntry(makeFoodEntry(id, { date: YESTERDAY, amountG: 45.5, createdAt: 200 }))
    const user = await renderDay()
    await user.click(await screen.findByRole('button', { name: 'Essen hinzufügen' }))
    const sheet = dialog('Essen hinzufügen')
    await user.type(within(sheet).getByLabelText('Lebensmittel suchen'), 'hafer')
    expect(within(sheet).queryByRole('button', { name: /Apfel/ })).not.toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: /Haferflocken/ }))
    expect(within(sheet).getByLabelText('Menge')).toHaveValue('45,5')

    // „Ändern“ geht zurück zur Auswahl
    await user.click(within(sheet).getByRole('button', { name: /Haferflocken/ }))
    expect(within(sheet).getByLabelText('Lebensmittel suchen')).toBeInTheDocument()
  })

  it('Menge muss größer als 0 sein: Fehler, nichts gespeichert', async () => {
    await addFood(makeFood(HAFER))
    const user = await renderDay()
    await user.click(await screen.findByRole('button', { name: 'Essen hinzufügen' }))
    const sheet = dialog('Essen hinzufügen')
    await user.click(within(sheet).getByRole('button', { name: /Haferflocken/ }))
    await chooseGrams(user, sheet)
    await user.click(within(sheet).getByRole('button', { name: 'Hinzufügen' }))
    expect(within(sheet).getByText('Bitte eine Menge größer 0 eingeben.')).toBeInTheDocument()
    await user.type(within(sheet).getByLabelText('Menge'), '0')
    await user.click(within(sheet).getByRole('button', { name: 'Hinzufügen' }))
    expect(within(sheet).getByText('Bitte eine Menge größer 0 eingeben.')).toBeInTheDocument()
    expect(await getAllFoodEntries()).toEqual([])
  })

  it('ohne Lebensmittel: Leerzustand im Sheet; neues Lebensmittel anlegen und direkt eintragen', async () => {
    const user = await renderDay()
    await user.click(await screen.findByRole('button', { name: 'Essen hinzufügen' }))
    const sheet = dialog('Essen hinzufügen')
    expect(within(sheet).getByText(/Tippe einen Namen ein/)).toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'Eigenes Lebensmittel anlegen' }))

    const create = dialog('Neues Lebensmittel')
    await user.type(within(create).getByLabelText('Name'), 'Reis')
    await user.type(within(create).getByLabelText('Kalorien pro 100 g'), '130')
    await user.click(within(create).getByRole('button', { name: 'Speichern' }))

    // zurück im Sheet, Reis ist schon gewählt
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Neues Lebensmittel' })).not.toBeInTheDocument())
    const add = dialog('Essen hinzufügen')
    await chooseGrams(user, add)
    await user.type(within(add).getByLabelText('Menge'), '200')
    await user.click(within(add).getByRole('button', { name: 'Hinzufügen' }))
    await noDialog()
    expect(await screen.findByRole('button', { name: /Reis/ })).toHaveTextContent('260 kcal')
    expect((await getAllFoods()).map((f) => f.name)).toEqual(['Reis'])
  })

  it('Eintrag ändern (Menge) aktualisiert Liste und Summe', async () => {
    const id = await addFood(makeFood(HAFER))
    await addFoodEntry(makeFoodEntry(id, { date: TODAY, amountG: 100 }))
    const user = await renderDay()
    await screen.findByTestId('summary')
    expect(ringText()).toBe(noGoal('372'))
    await user.click(screen.getByRole('button', { name: /Haferflocken/ }))
    const sheet = dialog('Eintrag bearbeiten')
    expect(within(sheet).getByLabelText('Menge')).toHaveValue('100')
    await user.clear(within(sheet).getByLabelText('Menge'))
    await user.type(within(sheet).getByLabelText('Menge'), '200')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    await noDialog()
    await waitFor(() => expect(ringText()).toBe(noGoal('744')))
    expect((await getAllFoodEntries())[0]?.amountG).toBe(200)
  })

  it('Eintrag löschen fragt nach; danach wieder Leerzustand', async () => {
    const id = await addFood(makeFood(HAFER))
    await addFoodEntry(makeFoodEntry(id, { date: TODAY }))
    const user = await renderDay()
    await user.click(await screen.findByRole('button', { name: /Haferflocken/ }))
    await user.click(within(dialog('Eintrag bearbeiten')).getByRole('button', { name: 'Eintrag löschen' }))
    const confirm = screen.getByRole('alertdialog', { name: 'Eintrag löschen?' })
    expect(confirm).toHaveTextContent('Haferflocken, 100 g')
    await user.click(within(confirm).getByRole('button', { name: 'Löschen' }))
    await noDialog()
    expect(await screen.findByText('Heute noch nichts gegessen')).toBeInTheDocument()
    expect(await getAllFoodEntries()).toEqual([])
    expect(await getAllFoods()).toHaveLength(1) // das Lebensmittel bleibt
  })
})

describe('Nacharbeit E: Lebensmittel im Add-Sheet und Obergrenzen', () => {
  it('im Add-Sheet angelegtes Lebensmittel bleibt auch ohne Eintrag erhalten und steht in der Liste', async () => {
    const user = await renderDay()
    await user.click(await screen.findByRole('button', { name: 'Essen hinzufügen' }))
    await user.click(within(dialog('Essen hinzufügen')).getByRole('button', { name: 'Eigenes Lebensmittel anlegen' }))
    const create = dialog('Neues Lebensmittel')
    await user.type(within(create).getByLabelText('Name'), 'Reis')
    await user.type(within(create).getByLabelText('Kalorien pro 100 g'), '130')
    await user.click(within(create).getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Neues Lebensmittel' })).not.toBeInTheDocument())
    // Sheet schließen, ohne einen Eintrag anzulegen
    await user.keyboard('{Escape}')
    await noDialog()
    expect(await getAllFoodEntries()).toHaveLength(0)
    expect(await getAllFoods()).toHaveLength(1)
    // Add-Sheet erneut öffnen: Reis ist wählbar
    await user.click(screen.getByRole('button', { name: 'Essen hinzufügen' }))
    expect(await within(dialog('Essen hinzufügen')).findByText('Reis')).toBeInTheDocument()
    // und in der Lebensmittelliste
    await user.keyboard('{Escape}')
    await noDialog()
    await user.click(screen.getByRole('button', { name: 'Lebensmittel verwalten' }))
    expect(await screen.findByText('Reis')).toBeInTheDocument()
    expect(await getAllFoods()).toHaveLength(1)
  })

  it('Lebensmittel: Grenzwert 10.000 ok, knapp darüber und riesige Zahl werden abgelehnt', async () => {
    const user = await renderFoods()
    await user.click(await screen.findByRole('button', { name: 'Lebensmittel anlegen' }))
    const sheet = dialog('Neues Lebensmittel')
    await user.type(within(sheet).getByLabelText('Name'), 'Öl')
    const kcal = within(sheet).getByLabelText('Kalorien pro 100 g')
    await user.type(kcal, '10000,1')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    expect(within(sheet).getByText('Der Wert darf höchstens 10.000 betragen.')).toBeInTheDocument()
    expect(await getAllFoods()).toEqual([])
    await user.clear(kcal)
    await user.type(kcal, '1000000000000000000000')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    expect(within(sheet).getByText('Der Wert darf höchstens 10.000 betragen.')).toBeInTheDocument()
    expect(await getAllFoods()).toEqual([])
    await user.clear(kcal)
    await user.type(kcal, '10000')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    await noDialog()
    expect(await getAllFoods()).toMatchObject([{ name: 'Öl', kcal: 10000 }])
  })

  it('Menge: 100.000 g ok, knapp darüber und riesige Zahl werden abgelehnt', async () => {
    await addFood(HAFER)
    const user = await renderDay()
    await user.click(await screen.findByRole('button', { name: 'Essen hinzufügen' }))
    await user.click(within(dialog('Essen hinzufügen')).getByText('Haferflocken'))
    const add = dialog('Essen hinzufügen')
    await chooseGrams(user, add)
    const amount = within(add).getByLabelText('Menge')
    await user.type(amount, '100000,1')
    await user.click(within(add).getByRole('button', { name: 'Hinzufügen' }))
    expect(within(add).getByText('Die Menge darf höchstens 100.000 g betragen.')).toBeInTheDocument()
    await user.clear(amount)
    await user.type(amount, '1000000000000000000000')
    await user.click(within(add).getByRole('button', { name: 'Hinzufügen' }))
    expect(within(add).getByText('Die Menge darf höchstens 100.000 g betragen.')).toBeInTheDocument()
    expect(await getAllFoodEntries()).toHaveLength(0)
    await user.clear(amount)
    await user.type(amount, '100000')
    await user.click(within(add).getByRole('button', { name: 'Hinzufügen' }))
    await noDialog()
    expect(await getAllFoodEntries()).toMatchObject([{ amountG: 100000 }])
  })

  it('Tagesziel: 10.000 ok, knapp darüber und riesige Zahl werden abgelehnt', async () => {
    await setDailyGoal({ kcal: 2000, protein: 100, carbs: 200, fat: 60 })
    const user = await renderDay()
    await user.click(await screen.findByRole('button', { name: 'Ziel ändern' }))
    const sheet = dialog('Tagesziel')
    const kcal = within(sheet).getByLabelText('Kalorien')
    await user.clear(kcal)
    await user.type(kcal, '10000,1')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    expect(within(sheet).getByText('Der Wert darf höchstens 10.000 betragen.')).toBeInTheDocument()
    await user.clear(kcal)
    await user.type(kcal, '1000000000000000000000')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    expect(within(sheet).getByText('Der Wert darf höchstens 10.000 betragen.')).toBeInTheDocument()
    expect(await getDailyGoal()).toEqual({ kcal: 2000, protein: 100, carbs: 200, fat: 60 })
    await user.clear(kcal)
    await user.type(kcal, '10000')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    await noDialog()
    expect(await getDailyGoal()).toEqual({ kcal: 10000, protein: 100, carbs: 200, fat: 60 })
  })
})

describe('K11 Datumsnavigation', () => {
  it('Gestern, Morgen (Wochenstreifen) und „Heute“ zeigen die Einträge des jeweiligen Tages im deutschen Format', async () => {
    const id = await addFood(makeFood(HAFER))
    await addFoodEntry(makeFoodEntry(id, { date: TODAY, amountG: 100 }))
    await addFoodEntry(makeFoodEntry(id, { date: YESTERDAY, amountG: 250 }))
    const user = await renderDay()
    expect(await screen.findByText('Heute')).toBeInTheDocument()
    expect(screen.getByText('Donnerstag, 12. November 2026')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Heute' })).not.toBeInTheDocument() // schon heute

    await user.click(day(GESTERN))
    expect(await screen.findByText('Gestern')).toBeInTheDocument()
    expect(screen.getByText('Mittwoch, 11. November 2026')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /Haferflocken/ })).toHaveTextContent('250 g')
    expect(ringText()).toBe(noGoal('930'))

    await user.click(screen.getByRole('button', { name: 'Heute' }))
    expect(await screen.findByText('Donnerstag, 12. November 2026')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /Haferflocken/ })).toHaveTextContent('100 g')

    await user.click(day(MORGEN))
    expect(await screen.findByText('Morgen')).toBeInTheDocument()
    expect(await screen.findByText('Für diesen Tag ist nichts eingetragen')).toBeInTheDocument()
  })

  it('Essen wird für den angezeigten Tag gespeichert, nicht für heute', async () => {
    await addFood(makeFood(HAFER))
    const user = await renderDay()
    await user.click(day(GESTERN))
    await screen.findByText('Gestern')
    await user.click(await screen.findByRole('button', { name: 'Essen hinzufügen' }))
    const sheet = dialog('Essen hinzufügen')
    await user.click(within(sheet).getByRole('button', { name: /Haferflocken/ }))
    await user.type(within(sheet).getByLabelText('Menge'), '50')
    await user.click(within(sheet).getByRole('button', { name: 'Hinzufügen' }))
    await noDialog()
    expect((await getAllFoodEntries()).map((e) => e.date)).toEqual([YESTERDAY])
  })
})

describe('K11 Tagesziel', () => {
  it('ohne Ziel: Ring ohne Ziel mit „Ziel festlegen“; Eingabe speichert das Ziel und zeigt die übrigen kcal', async () => {
    const id = await addFood(makeFood(HAFER))
    await addFoodEntry(makeFoodEntry(id, { date: TODAY, amountG: 150 })) // 558 kcal
    const user = await renderDay()
    await waitFor(() => expect(ringText()).toBe(noGoal('558')))
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ziel ändern' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Ziel festlegen' }))
    const sheet = dialog('Tagesziel')
    await user.type(within(sheet).getByLabelText('Kalorien'), '2500')
    await user.type(within(sheet).getByLabelText('Eiweiß'), '150')
    await user.type(within(sheet).getByLabelText('Kohlenhydrate'), '280,5')
    await user.type(within(sheet).getByLabelText('Fett'), '70')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    await noDialog()

    expect(await getDailyGoal()).toEqual({ kcal: 2500, protein: 150, carbs: 280.5, fat: 70 })
    const summary = await screen.findByTestId('summary')
    await waitFor(() => expect(ringText()).toBe('558 von 2.500 kcal gegessen, 1.942 übrig'))
    expect(summary).toHaveTextContent('1.942kcal übrig')
    expect(summary).toHaveTextContent('Gegessen 558')
    expect(summary).toHaveTextContent('Ziel 2.500')
    expect(summary).toHaveTextContent('20,3 / 150 g')
    expect(summary).toHaveTextContent('88,1 / 280,5 g')
    const bar = screen.getByRole('progressbar', { name: 'Eiweiß' })
    expect(bar).toHaveAttribute('aria-valuenow', '20.3')
    expect(bar).toHaveAttribute('aria-valuemax', '150')
    expect(screen.getByRole('button', { name: 'Ziel ändern' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ziel festlegen' })).not.toBeInTheDocument()
    expect(summary).not.toHaveTextContent('über Ziel')
  })

  it('Ziel überschritten: „+58 kcal über Ziel“, Ring voll in der Warnfarbe', async () => {
    const id = await addFood(makeFood(HAFER))
    await addFoodEntry(makeFoodEntry(id, { date: TODAY, amountG: 150 })) // 558 kcal
    await setDailyGoal({ kcal: 500, protein: 100, carbs: 100, fat: 100 })
    await renderDay()
    const summary = await screen.findByTestId('summary')
    await waitFor(() => expect(ringText()).toBe('558 von 500 kcal gegessen, 58 über Ziel'))
    expect(summary).toHaveTextContent('+58kcal über Ziel')
    expect(summary).not.toHaveTextContent('übrig')
    expect(ringProgress()).toHaveAttribute('stroke', 'var(--c-danger)')
    expect(Number(ringProgress().getAttribute('stroke-dashoffset'))).toBeCloseTo(0, 5)
  })

  it('Ziel ändern ist vorbelegt; ungültige Eingaben zeigen Fehler und speichern nicht', async () => {
    await setDailyGoal({ kcal: 2000, protein: 100, carbs: 200, fat: 60 })
    const user = await renderDay()
    await user.click(await screen.findByRole('button', { name: 'Ziel ändern' }))
    const sheet = dialog('Tagesziel')
    expect(within(sheet).getByLabelText('Kalorien')).toHaveValue('2000')
    await user.clear(within(sheet).getByLabelText('Kalorien'))
    await user.type(within(sheet).getByLabelText('Eiweiß'), 'abc')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    expect(within(sheet).getAllByText('Bitte eine Zahl ab 0 eingeben.').length).toBe(2)
    expect(await getDailyGoal()).toEqual({ kcal: 2000, protein: 100, carbs: 200, fat: 60 })
  })
})

describe('Inkonsistente Daten und Fehler', () => {
  it('Eintrag ohne Lebensmittel wird als „Unbekanntes Lebensmittel“ gezeigt und zählt nicht mit', async () => {
    const id = await addFood(makeFood(HAFER))
    await addFoodEntry(makeFoodEntry(id, { date: TODAY, amountG: 100 })) // 372 kcal
    // Zustand nach einem Import mit verwaister Referenz: direkt in die Tabelle (nur Testaufbau)
    await db.foodEntries.add({ date: TODAY, foodId: 9999, amountG: 500, createdAt: 5 })
    const user = await renderDay()
    const orphan = await screen.findByRole('button', { name: /Unbekanntes Lebensmittel/ })
    expect(orphan).toHaveTextContent('500 g')
    expect(orphan).toHaveTextContent('zählt nicht mit')
    expect(ringText()).toBe(noGoal('372'))
    expect(screen.getByTestId('summary')).toHaveTextContent('1 Eintrag ohne Lebensmittel zählt nicht mit')

    // lässt sich öffnen und löschen
    await user.click(orphan)
    const sheet = dialog('Eintrag bearbeiten')
    expect(within(sheet).getByText('Dieses Lebensmittel gibt es nicht mehr.')).toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'Eintrag löschen' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Löschen' }))
    await noDialog()
    await waitFor(() => expect(screen.queryByRole('button', { name: /Unbekanntes Lebensmittel/ })).not.toBeInTheDocument())
    expect(await getAllFoodEntries()).toHaveLength(1)
  })

  it('Datenbankfehler beim Laden: verständliche Meldung; „Neu laden“ funktioniert wieder', async () => {
    await addFood(makeFood(HAFER))
    db.close()
    const user = await renderPage()
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Daten konnten nicht geladen werden')

    await db.open()
    await user.click(screen.getByRole('button', { name: 'Neu laden' }))
    expect(await screen.findByTestId('summary')).toBeInTheDocument()
  })

  it('Speicherfehler (Lebensmittel inzwischen gelöscht) zeigt eine verständliche Meldung im Sheet', async () => {
    const id = await addFood(makeFood(HAFER))
    const user = await renderDay()
    await user.click(await screen.findByRole('button', { name: 'Essen hinzufügen' }))
    const sheet = dialog('Essen hinzufügen')
    await user.click(within(sheet).getByRole('button', { name: /Haferflocken/ }))
    await user.type(within(sheet).getByLabelText('Menge'), '100')
    // Lebensmittel verschwindet, während das Sheet offen ist
    await db.foods.delete(id)
    await user.click(within(sheet).getByRole('button', { name: 'Hinzufügen' }))
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('Das Lebensmittel gibt es nicht mehr')
    expect(await getAllFoodEntries()).toEqual([])
  })
})

describe('Tippflächen', () => {
  it('jedes Element mit Rolle „button“ (auch Sheet-Aktionen) trägt eine 44-pt-Mindesthöhe', async () => {
    // jsdom lädt kein CSS und kann keine Höhen messen: geprüft wird die Utility-Klasse als exaktes Token
    // (min-h-11 = 44 px, min-h-[50px] = große Buttons); die echte Messung steht in der Screenshot-Runde (H5).
    await addFood(makeFood(HAFER))
    const user = await renderDay()
    await screen.findByTestId('summary')
    await user.click(screen.getByRole('button', { name: 'Ziel festlegen' }))
    const buttons = screen.getAllByRole('button', { hidden: true })
    expect(buttons.length).toBeGreaterThan(5)
    for (const b of buttons) {
      const ok = b.classList.contains('min-h-11') || b.classList.contains('min-h-[50px]')
      expect(ok, `${b.getAttribute('aria-label') ?? b.textContent}`).toBe(true)
    }
  })
})

const APFEL = { name: 'Apfel', kcal: 52, protein: 0.3, carbs: 14, fat: 0.2 }

describe('Tagessumme und Ziel (Grenzfälle)', () => {
  it('mehrere Einträge am Tag: 4 × 33 g Apfel = 69 kcal (Summe wird erst am Ende gerundet, Einzelwerte zeigen 17)', async () => {
    const id = await addFood(makeFood(APFEL))
    for (let i = 0; i < 4; i++) await addFoodEntry(makeFoodEntry(id, { date: TODAY, amountG: 33, createdAt: 10 + i }))
    await renderDay()
    await screen.findByTestId('summary')
    await waitFor(() => expect(ringText()).toBe(noGoal('69')))
    const rows = screen.getAllByRole('button', { name: /Apfel/ })
    expect(rows).toHaveLength(4)
    for (const r of rows) expect(r).toHaveTextContent('17 kcal')
  })

  it('Verbrauch genau = Ziel: „0 kcal übrig“, nicht „über Ziel“, Ring voll in der Normalfarbe', async () => {
    const id = await addFood(makeFood(HAFER))
    await addFoodEntry(makeFoodEntry(id, { date: TODAY, amountG: 100 })) // 372 kcal
    await setDailyGoal({ kcal: 372, protein: 100, carbs: 100, fat: 100 })
    await renderDay()
    const summary = await screen.findByTestId('summary')
    await waitFor(() => expect(ringText()).toBe('372 von 372 kcal gegessen, 0 übrig'))
    expect(summary).toHaveTextContent('0kcal übrig')
    expect(summary).not.toHaveTextContent('über Ziel')
    expect(Number(ringProgress().getAttribute('stroke-dashoffset'))).toBeCloseTo(0, 5)
    expect(ringProgress()).toHaveAttribute('stroke', 'var(--c-ring)')
  })

  it('Verbrauch = Ziel + 1: „+1 kcal über Ziel“, Warnfarbe', async () => {
    const id = await addFood(makeFood(HAFER))
    await addFoodEntry(makeFoodEntry(id, { date: TODAY, amountG: 100 })) // 372 kcal
    await setDailyGoal({ kcal: 371, protein: 100, carbs: 100, fat: 100 })
    await renderDay()
    const summary = await screen.findByTestId('summary')
    await waitFor(() => expect(ringText()).toBe('372 von 371 kcal gegessen, 1 über Ziel'))
    expect(summary).toHaveTextContent('+1kcal über Ziel')
    expect(ringProgress()).toHaveAttribute('stroke', 'var(--c-danger)')
  })

  it('Ring und Balken entsprechen dem Anteil; die Makro-Balken (Eiweiß, Kohlenhydrate, Fett) haben eigene Breite und Farbe', async () => {
    const id = await addFood(makeFood(HAFER)) // 372 kcal, 13,5 E, 58,7 KH, 7 F pro 100 g
    await addFoodEntry(makeFoodEntry(id, { date: TODAY, amountG: 100 }))
    await setDailyGoal({ kcal: 2000, protein: 100, carbs: 200, fat: 5 })
    await renderDay()
    await screen.findByTestId('summary')
    const width = async (name: string) => {
      const bar = await screen.findByRole('progressbar', { name })
      return { w: parseFloat((bar.firstElementChild as HTMLElement).style.width), el: bar.firstElementChild as HTMLElement }
    }
    // 372 von 2000 kcal: der Ring zeigt 18,6 % des Umfangs
    await waitFor(() => expect(ringText()).toBe('372 von 2.000 kcal gegessen, 1.628 übrig'))
    const length = Number(ringProgress().getAttribute('stroke-dasharray'))
    expect(Number(ringProgress().getAttribute('stroke-dashoffset'))).toBeCloseTo(length * (1 - 0.186), 5)
    expect(ringProgress()).toHaveAttribute('stroke', 'var(--c-ring)')
    await waitFor(async () => expect((await width('Eiweiß')).w).toBeCloseTo(13.5, 5))
    expect((await width('Eiweiß')).el).toHaveClass('bg-protein')
    expect((await width('Kohlenhydrate')).el).toHaveClass('bg-carbs')
    expect((await width('Kohlenhydrate')).w).toBeCloseTo(29.35, 5)
    const fat = await width('Fett') // 7 von 5 g: Anteil auf 100 % begrenzt, über dem Ziel
    expect(fat.w).toBe(100)
    expect(fat.el).toHaveClass('bg-fat') // Makrofarbe bleibt; „über Ziel“ steht als Text darunter
    expect(screen.getByTestId('summary')).toHaveTextContent('über Ziel')
  })

  it('Tagesziel mit Nachkommastelle: wird gespeichert und beim erneuten Öffnen genauso vorbelegt', async () => {
    const user = await renderDay()
    await user.click(await screen.findByRole('button', { name: 'Ziel festlegen' }))
    const sheet = dialog('Tagesziel')
    await user.type(within(sheet).getByLabelText('Kalorien'), '2100,5')
    await user.type(within(sheet).getByLabelText('Eiweiß'), '99,5')
    await user.type(within(sheet).getByLabelText('Kohlenhydrate'), '250')
    await user.type(within(sheet).getByLabelText('Fett'), '60,25')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    await noDialog()
    expect(await getDailyGoal()).toEqual({ kcal: 2100.5, protein: 99.5, carbs: 250, fat: 60.25 })

    await user.click(await screen.findByRole('button', { name: 'Ziel ändern' }))
    const again = dialog('Tagesziel')
    expect(within(again).getByLabelText('Kalorien')).toHaveValue('2100,5')
    expect(within(again).getByLabelText('Eiweiß')).toHaveValue('99,5')
    expect(within(again).getByLabelText('Fett')).toHaveValue('60,25')
  })
})

describe('Lebensmittel ändern und anlegen (Eingaben)', () => {
  it('Lebensmittel mit Einträgen ändern: die Tagessumme rechnet mit den neuen Werten; Hinweis auf frühere Tage', async () => {
    const id = await addFood(makeFood(HAFER))
    await addFoodEntry(makeFoodEntry(id, { date: TODAY, amountG: 100 }))
    await addFoodEntry(makeFoodEntry(id, { date: YESTERDAY, amountG: 100 }))
    const user = await renderFoods()
    await user.click(await screen.findByRole('button', { name: /Haferflocken/ }))
    const sheet = dialog('Lebensmittel bearbeiten')
    expect(within(sheet).getByText(/Änderungen gelten auch für frühere Tage/)).toBeInTheDocument()
    await user.clear(within(sheet).getByLabelText('Kalorien pro 100 g'))
    await user.type(within(sheet).getByLabelText('Kalorien pro 100 g'), '400')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    await noDialog()

    await user.click(screen.getByRole('button', { name: 'Zurück zu Essen' }))
    await waitFor(() => expect(ringText()).toBe(noGoal('400')))
    await user.click(day(GESTERN))
    await waitFor(() => expect(ringText()).toBe(noGoal('400')))
  })

  it('neues Lebensmittel zeigt den Hinweis auf frühere Tage nicht', async () => {
    const user = await renderFoods()
    await user.click(await screen.findByRole('button', { name: 'Lebensmittel anlegen' }))
    expect(within(dialog('Neues Lebensmittel')).queryByText(/frühere Tage/)).not.toBeInTheDocument()
  })

  it('Name nur aus Leerzeichen: Fehler, nichts gespeichert; Name mit Leerzeichen außen wird getrimmt gespeichert', async () => {
    const user = await renderFoods()
    await user.click(await screen.findByRole('button', { name: 'Lebensmittel anlegen' }))
    const sheet = dialog('Neues Lebensmittel')
    await user.type(within(sheet).getByLabelText('Name'), '    ')
    await user.type(within(sheet).getByLabelText('Kalorien pro 100 g'), '67')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    expect(within(sheet).getByText('Bitte einen Namen eingeben.')).toBeInTheDocument()
    expect(await getAllFoods()).toEqual([])

    await user.type(within(sheet).getByLabelText('Name'), 'Quark  ')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    await noDialog()
    expect((await getAllFoods()).map((f) => f.name)).toEqual(['Quark'])
  })

  it('Ändern prüft Name und Makros: ungültige Eingaben zeigen Fehler, der gespeicherte Stand bleibt', async () => {
    await addFood(makeFood(HAFER))
    const user = await renderFoods()
    await user.click(await screen.findByRole('button', { name: /Haferflocken/ }))
    const sheet = dialog('Lebensmittel bearbeiten')
    await user.clear(within(sheet).getByLabelText('Name'))
    await user.clear(within(sheet).getByLabelText('Eiweiß pro 100 g'))
    await user.type(within(sheet).getByLabelText('Eiweiß pro 100 g'), 'abc')
    await user.clear(within(sheet).getByLabelText('Fett pro 100 g'))
    await user.type(within(sheet).getByLabelText('Fett pro 100 g'), '-3')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    expect(within(sheet).getByText('Bitte einen Namen eingeben.')).toBeInTheDocument()
    expect(within(sheet).getAllByText('Bitte eine Zahl ab 0 eingeben.')).toHaveLength(2)
    expect(await getAllFoods()).toEqual([expect.objectContaining({ name: 'Haferflocken', protein: 13.5, fat: 7 })])
  })

  it('Lebensmittel wurde inzwischen gelöscht: Speichern meldet es, statt still „erfolgreich“ zu schließen', async () => {
    const id = await addFood(makeFood(HAFER))
    const user = await renderFoods()
    await user.click(await screen.findByRole('button', { name: /Haferflocken/ }))
    const sheet = dialog('Lebensmittel bearbeiten')
    await db.foods.delete(id) // verschwindet bei offenem Sheet (nur Testaufbau)
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('Das Lebensmittel gibt es nicht mehr')
    expect(screen.getByRole('dialog', { name: 'Lebensmittel bearbeiten' })).toBeInTheDocument()
  })
})

describe('Eintrag ändern, der inzwischen fehlt', () => {
  it('Speichern meldet „existiert nicht mehr“ (Rückgabe 0), das Sheet bleibt offen und die Liste wird aktualisiert', async () => {
    const id = await addFood(makeFood(HAFER))
    const entryId = await addFoodEntry(makeFoodEntry(id, { date: TODAY, amountG: 100 }))
    const user = await renderDay()
    await user.click(await screen.findByRole('button', { name: /Haferflocken/ }))
    const sheet = dialog('Eintrag bearbeiten')
    await db.foodEntries.delete(entryId) // gelöscht bei offenem Sheet (nur Testaufbau)
    await user.clear(within(sheet).getByLabelText('Menge'))
    await user.type(within(sheet).getByLabelText('Menge'), '50')
    await user.click(within(sheet).getByRole('button', { name: 'Speichern' }))
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('Dieser Eintrag existiert nicht mehr')
    expect(await getAllFoodEntries()).toEqual([])
    await waitFor(() => expect(ringText()).toBe(noGoal('0')))
  })
})

describe('Datumsnavigation an den Grenzen des Kalenders', () => {
  const data = (date: string) => ({ date, foods: [], items: [], allEntries: [], goal: undefined })
  const view = (date: string, onDate: (d: string) => void) => (
    <>
      <WeekArrows date={date} onDate={onDate} />
      <TagView data={data(date)} date={date} today={TODAY} onDate={onDate} reload={() => {}} note={null} onNote={() => {}} onManage={() => {}} />
    </>
  )

  it('am 01.01.1900 ist „Vorige Woche“ gesperrt (keine Sackgasse), „Nächste Woche“ und der nächste Tag gehen', async () => {
    const onDate = vi.fn()
    const user = userEvent.setup()
    render(view('1900-01-01', onDate))
    expect(screen.getByRole('button', { name: 'Vorige Woche' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Vorige Woche' }))
    expect(onDate).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Nächste Woche' }))
    expect(onDate).toHaveBeenLastCalledWith('1900-01-08')
    await user.click(day('Dienstag, 2. Januar'))
    expect(onDate).toHaveBeenLastCalledWith('1900-01-02')
  })

  it('am 03.01.1900 (erste Kalenderwoche): zurück gesperrt, alle Tage der Woche wählbar', async () => {
    const onDate = vi.fn()
    const user = userEvent.setup()
    render(view('1900-01-03', onDate))
    // eine Woche zurück wäre der 27.12.1899
    expect(screen.getByRole('button', { name: 'Vorige Woche' })).toBeDisabled()
    expect(within(screen.getByRole('group', { name: 'Woche' })).getAllByRole('button')).toHaveLength(7)
    await user.click(day('Montag, 1. Januar'))
    expect(onDate).toHaveBeenLastCalledWith('1900-01-01')
    await user.click(screen.getByRole('button', { name: 'Nächste Woche' }))
    expect(onDate).toHaveBeenLastCalledWith('1900-01-10')
  })

  it('am 31.12.9999 ist „Nächste Woche“ gesperrt; im Streifen sind nur die Tage bis Freitag Knöpfe', async () => {
    const onDate = vi.fn()
    const user = userEvent.setup()
    render(view('9999-12-31', onDate))
    expect(screen.getByRole('button', { name: 'Nächste Woche' })).toBeDisabled()
    const week = within(screen.getByRole('group', { name: 'Woche' }))
    // Montag 27. bis Freitag 31.12.; Samstag und Sonntag lägen außerhalb des Kalenders
    expect(week.getAllByRole('button')).toHaveLength(5)
    await user.click(day('Montag, 27. Dezember'))
    expect(onDate).toHaveBeenLastCalledWith('9999-12-27')
    await user.click(screen.getByRole('button', { name: 'Vorige Woche' }))
    expect(onDate).toHaveBeenCalledWith('9999-12-24')
  })

  it('normale Tage: beide Pfeile aktiv, sieben Tage Mo–So im Streifen', () => {
    render(view(TODAY, () => {}))
    expect(screen.getByRole('button', { name: 'Vorige Woche' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Nächste Woche' })).toBeEnabled()
    expect(within(screen.getByRole('group', { name: 'Woche' })).getAllByRole('button')).toHaveLength(7)
  })
})

describe('Mitternacht', () => {
  it('„Heute“ springt nach Mitternacht beim Zurückkehren zur App auf den neuen Tag (Ansicht folgt heute)', async () => {
    const id = await addFood(makeFood(HAFER))
    await addFoodEntry(makeFoodEntry(id, { date: '2026-11-13', amountG: 100 })) // 372 kcal am nächsten Tag
    await renderDay()
    expect(screen.getByText('Donnerstag, 12. November 2026')).toBeInTheDocument()
    expect(ringText()).toBe(noGoal('0'))

    vi.setSystemTime(new Date(2026, 10, 13, 0, 5, 0))
    fireEvent(window, new Event('focus'))
    expect(await screen.findByText('Freitag, 13. November 2026')).toBeInTheDocument()
    await waitFor(() => expect(ringText()).toBe(noGoal('372')))
    expect(screen.getByText('Heute')).toBeInTheDocument()
  })

  it('wer einen anderen Tag angesehen hat, bleibt dort (nur „Heute“ rückt weiter)', async () => {
    const user = await renderDay()
    await user.click(day(GESTERN))
    expect(await screen.findByText('Mittwoch, 11. November 2026')).toBeInTheDocument()
    vi.setSystemTime(new Date(2026, 10, 13, 0, 5, 0))
    fireEvent(window, new Event('focus'))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Heute' })).toBeInTheDocument())
    expect(screen.getByText('Mittwoch, 11. November 2026')).toBeInTheDocument()
  })
})

describe('Tageswechsel bei offenen Fenstern (W3)', () => {
  it('Mitternacht bei offenem „Essen hinzufügen“: Fenster und Eingabe bleiben, Speichern legt den Eintrag am Ursprungstag an', async () => {
    const id = await addFood(makeFood(HAFER))
    const user = await renderDay()
    await user.click(screen.getByRole('button', { name: 'Essen hinzufügen' }))
    await user.click(await screen.findByRole('button', { name: /Haferflocken/ }))
    await chooseGrams(user, dialog('Essen hinzufügen'))
    await user.type(within(dialog('Essen hinzufügen')).getByLabelText('Menge'), '80')

    vi.setSystemTime(new Date(2026, 10, 13, 0, 5, 0))
    fireEvent(window, new Event('focus'))
    expect(await screen.findByText('Freitag, 13. November 2026')).toBeInTheDocument()
    expect(within(dialog('Essen hinzufügen')).getByLabelText('Menge')).toHaveValue('80')

    expect(within(dialog('Essen hinzufügen')).getByTestId('entry-target-day')).toHaveTextContent('Für Do., 12.11.2026')
    await user.click(within(dialog('Essen hinzufügen')).getByRole('button', { name: 'Hinzufügen' }))
    await noDialog()
    expect(await screen.findByText('Eintrag für 12.11. gespeichert.')).toBeInTheDocument()
    const entries = await getAllFoodEntries()
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ date: TODAY, foodId: id, amountG: 80 })
  })

  it('Gestern antippen: alte Zeilen und Tagessumme bleiben bis zum Laden stehen (kein „Lädt …“-Ersatz)', async () => {
    const id = await addFood(makeFood(HAFER))
    await addFoodEntry(makeFoodEntry(id, { date: TODAY, amountG: 100 })) // 372 kcal
    await addFoodEntry(makeFoodEntry(id, { date: YESTERDAY, amountG: 50 })) // 186 kcal
    const user = await renderDay()
    await waitFor(() => expect(ringText()).toBe(noGoal('372')))

    let release: () => void = () => {}
    const gate = new Promise<void>((r) => (release = r))
    const real = db.foods.bulkGet.bind(db.foods)
    vi.spyOn(db.foods, 'bulkGet').mockImplementation((async (...a: Parameters<typeof real>) => {
      await gate
      return real(...a)
    }) as typeof db.foods.bulkGet)

    await user.click(day(GESTERN))
    expect(await screen.findByText('Aktualisiere …')).toBeInTheDocument()
    expect(screen.queryByText('Lädt …')).not.toBeInTheDocument()
    expect(ringText()).toBe(noGoal('372'))
    expect(screen.getAllByRole('button', { name: /Haferflocken/ })).toHaveLength(1)

    release()
    await waitFor(() => expect(ringText()).toBe(noGoal('186')))
    expect(screen.queryByText('Aktualisiere …')).not.toBeInTheDocument()
    expect(screen.getByText('Mittwoch, 11. November 2026')).toBeInTheDocument()
  })
})

describe('useToday: Aufräumen und Hintergrund', () => {
  it('unmount entfernt focus- und visibilitychange-Listener und löscht das Intervall', async () => {
    const addDoc = vi.spyOn(document, 'addEventListener')
    const remDoc = vi.spyOn(document, 'removeEventListener')
    const addWin = vi.spyOn(window, 'addEventListener')
    const remWin = vi.spyOn(window, 'removeEventListener')
    const setI = vi.spyOn(window, 'setInterval')
    const clearI = vi.spyOn(window, 'clearInterval')
    const { unmount } = render(<EssenPage />)
    await screen.findByTestId('summary')
    const vis = addDoc.mock.calls.find((c) => c[0] === 'visibilitychange')
    const foc = addWin.mock.calls.find((c) => c[0] === 'focus')
    expect(vis).toBeDefined()
    expect(foc).toBeDefined()
    const intervalIds = setI.mock.results.map((r) => r.value as number)
    expect(intervalIds.length).toBeGreaterThan(0)
    unmount()
    expect(remDoc).toHaveBeenCalledWith('visibilitychange', vis![1])
    expect(remWin).toHaveBeenCalledWith('focus', foc![1])
    for (const iid of intervalIds) expect(clearI).toHaveBeenCalledWith(iid)
  })

  it('Intervall prüft das Datum nur bei sichtbarer Seite', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
    vi.setSystemTime(new Date(2026, 10, 12, 12, 0, 0))
    render(<EssenPage />)
    await screen.findByTestId('summary')
    const loads = vi.spyOn(db.foods, 'toArray')
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    vi.setSystemTime(new Date(2026, 10, 13, 0, 5, 0))
    await vi.advanceTimersByTimeAsync(60_000)
    await new Promise((r) => setTimeout(r, 100)) // React Zeit zum Rendern geben
    // im Hintergrund: keine Prüfung, also auch kein Neuladen für den neuen Tag
    expect(loads).not.toHaveBeenCalled()
    hidden.mockReturnValue(false)
    await vi.advanceTimersByTimeAsync(60_000)
    await waitFor(() => expect(loads).toHaveBeenCalled())
    expect(await screen.findByText('Freitag, 13. November 2026')).toBeInTheDocument()
  })
})

describe('Ring und Balken (ARIA)', () => {
  // M2: Der Ring ist kein progressbar mehr (role="img" mit Text); „Ziel 0“ gilt als „kein Ziel“ (src/ui).
  it('Ziel 0 und Verbrauch darüber: keine Balken ohne gültiges Ziel, Ring ohne Fortschritt', async () => {
    const id = await addFood(makeFood(HAFER))
    await addFoodEntry(makeFoodEntry(id, { date: TODAY, amountG: 100 }))
    await setDailyGoal({ kcal: 0, protein: 0, carbs: 0, fat: 0 })
    await renderDay()
    await waitFor(() => expect(ringText()).toBe(noGoal('372')))
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(within(ring()).queryByTestId('ring-progress')).not.toBeInTheDocument()
    expect(screen.getByTestId('summary')).toHaveTextContent('13,5 g')
  })

  it('Verbrauch über dem Ziel: valuenow wird auf valuemax geklemmt', async () => {
    const id = await addFood(makeFood(HAFER))
    await addFoodEntry(makeFoodEntry(id, { date: TODAY, amountG: 100 })) // Fett 7 g
    await setDailyGoal({ kcal: 300, protein: 100, carbs: 100, fat: 5 })
    await renderDay()
    const bar = await screen.findByRole('progressbar', { name: 'Fett' })
    expect(bar).toHaveAttribute('aria-valuemax', '5')
    expect(bar).toHaveAttribute('aria-valuenow', '5')
    expect(bar).toHaveAttribute('aria-valuetext', `7 von 5${String.fromCharCode(0xa0)}g, über Ziel`)
    expect(ringText()).toBe('372 von 300 kcal gegessen, 72 über Ziel')
  })
})

describe('Navigation vom Ziel-Tag aus und Ladefehler beim Tageswechsel (H7b-Nacharbeit)', () => {
  function gateFoodsLookup() {
    let release: () => void = () => {}
    const gate = new Promise<void>((r) => (release = r))
    const real = db.foods.bulkGet.bind(db.foods)
    vi.spyOn(db.foods, 'bulkGet').mockImplementation((async (...a: Parameters<typeof real>) => {
      await gate
      return real(...a)
    }) as typeof db.foods.bulkGet)
    return release
  }

  it('zweimal schnell „Vorige Woche“ ergibt zwei Wochen zurück (gerechnet wird vom Ziel-Tag)', async () => {
    const user = await renderDay()
    const release = gateFoodsLookup()
    await user.click(screen.getByRole('button', { name: 'Vorige Woche' }))
    await user.click(screen.getByRole('button', { name: 'Vorige Woche' }))
    expect(screen.getByText('Donnerstag, 29. Oktober 2026')).toBeInTheDocument()
    release()
    await waitFor(() => expect(screen.queryByText('Aktualisiere …')).not.toBeInTheDocument())
    expect(screen.getByText('Donnerstag, 29. Oktober 2026')).toBeInTheDocument()
  })

  it('„Vorige Woche“, dann sofort „Nächste Woche“ landet wieder am Ausgangstag; „Heute“-Button passt zum Ziel-Tag', async () => {
    const user = await renderDay()
    const release = gateFoodsLookup()
    await user.click(screen.getByRole('button', { name: 'Vorige Woche' }))
    expect(screen.getByRole('button', { name: 'Heute' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Nächste Woche' }))
    expect(screen.queryByRole('button', { name: 'Heute' })).not.toBeInTheDocument()
    expect(screen.getByText('Donnerstag, 12. November 2026')).toBeInTheDocument()
    release()
    await waitFor(() => expect(screen.queryByText('Aktualisiere …')).not.toBeInTheDocument())
    expect(screen.getByText('Donnerstag, 12. November 2026')).toBeInTheDocument()
  })

  it('Laden des neuen Tages scheitert: offenes Sheet samt Eingabe bleibt, Meldung mit „Erneut laden“; danach klappt es', async () => {
    await addFood(makeFood(HAFER))
    const user = await renderDay()
    await user.click(screen.getByRole('button', { name: 'Essen hinzufügen' }))
    await user.click(await screen.findByRole('button', { name: /Haferflocken/ }))
    await chooseGrams(user, dialog('Essen hinzufügen'))
    await user.type(within(dialog('Essen hinzufügen')).getByLabelText('Menge'), '80')

    const spy = vi.spyOn(db.foods, 'bulkGet').mockRejectedValue(new Error('kaputt'))
    vi.setSystemTime(new Date(2026, 10, 13, 0, 5, 0))
    fireEvent(window, new Event('focus'))
    expect(await screen.findByText(/Daten konnten nicht aktualisiert werden/)).toBeInTheDocument()
    expect(within(dialog('Essen hinzufügen')).getByLabelText('Menge')).toHaveValue('80')

    // Speichern klappt (schreibt nur); das anschließende Neuladen scheitert weiter -> Meldung bleibt deterministisch stehen
    await user.click(within(dialog('Essen hinzufügen')).getByRole('button', { name: 'Hinzufügen' }))
    await noDialog()
    expect(await getAllFoodEntries()).toHaveLength(1)
    expect(screen.getByText(/Daten konnten nicht aktualisiert werden/)).toBeInTheDocument()

    spy.mockRestore()
    await user.click(await screen.findByRole('button', { name: 'Erneut laden' }))
    await waitFor(() => expect(screen.queryByText(/Daten konnten nicht aktualisiert werden/)).not.toBeInTheDocument())
    await screen.findByText('Freitag, 13. November 2026')
    expect(screen.queryByText('Aktualisiere …')).not.toBeInTheDocument()
  })

  it('ohne je geladene Daten bleibt es bei der bisherigen Fehleransicht', async () => {
    vi.spyOn(db.foods, 'toArray').mockRejectedValue(new Error('kaputt'))
    render(<EssenPage />)
    expect(await screen.findByText('Daten konnten nicht geladen werden')).toBeInTheDocument()
  })
})

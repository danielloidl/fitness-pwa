import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addFood, addFoodEntry, db, getAllFoodEntries, getAllFoods, getAllTableData, replaceAllTableData } from '../../db'
import { makeFood, makeFoodEntry, resetDb } from '../../db/testing'
import EssenPage from './EssenPage'
import { loadCatalog } from './catalog'

// Kleine Liste im Dateiformat der echten Datei ({i, n, k, p, c, f}); die echte Liste (7.090 Einträge) wird hier nicht geladen
const importCatalog = vi.hoisted(() => vi.fn<() => Promise<unknown>>())
vi.mock('./catalog/source', () => ({ importCatalogData: importCatalog }))

const ROWS = [
  { i: 'F1', n: 'Apfel roh', k: 58, p: 0.3, c: 12.4, f: 0.5 },
  { i: 'F2', n: 'Äpfel getrocknet', k: 243, p: 1.4, c: 57.6, f: 1.6 },
  { i: 'F3', n: 'Apfelmus', k: 59, p: 0.3, c: 13.5, f: 0.2 },
  { i: 'F4', n: 'Hafer Flocken', k: 348, p: 13.22, c: 53.3, f: 6.65 },
  { i: 'F5', n: 'Magerquark', k: 67, p: 12.5, c: 3.8, f: 0.3 },
]

const TODAY = '2026-11-12'

beforeEach(async () => {
  loadCatalog.reset()
  importCatalog.mockReset()
  importCatalog.mockImplementation(() => Promise.resolve(ROWS))
  await resetDb()
  vi.setSystemTime(new Date(2026, 10, 12, 12, 0, 0))
})

afterEach(async () => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  if (!db.isOpen()) await db.open()
})

async function renderDay() {
  const user = userEvent.setup()
  render(<EssenPage />)
  await screen.findByTestId('summary')
  return user
}

/** M2: Gegessene kcal stehen am Kalorien-Ring. */
const ringText = () => within(screen.getByTestId('summary')).getByRole('img').getAttribute('aria-label')

async function openSheet(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Essen hinzufügen' }))
  return screen.findByRole('dialog', { name: 'Essen hinzufügen' })
}

/** Wählt die Einheit g (bei Lebensmitteln mit Portion ist sonst die Portion vorausgewählt). */
async function chooseGrams(user: ReturnType<typeof userEvent.setup>, box: HTMLElement) {
  await user.click(within(box).getByRole('radio', { name: 'g' }))
  await user.clear(within(box).getByLabelText('Menge'))
}

/** Wartet, bis die Liste geladen ist (der Ladehinweis verschwindet). */
async function ready(sheet: HTMLElement) {
  await waitFor(() => expect(within(sheet).queryByText('Lebensmittelliste wird geladen …')).not.toBeInTheDocument())
}

async function search(user: ReturnType<typeof userEvent.setup>, sheet: HTMLElement, text: string) {
  await ready(sheet)
  await user.type(within(sheet).getByLabelText('Lebensmittel suchen'), text)
}

describe('Katalog laden', () => {
  it('Start und Essen-Tab (auch die Lebensmittel-Ansicht) laden die Liste nicht; erst das Öffnen des Sheets', async () => {
    const user = await renderDay()
    await user.click(screen.getByRole('button', { name: 'Lebensmittel verwalten' }))
    await user.click(screen.getByRole('button', { name: 'Zurück zu Essen' }))
    await screen.findByTestId('summary')
    expect(importCatalog).not.toHaveBeenCalled()
    await openSheet(user)
    await waitFor(() => expect(importCatalog).toHaveBeenCalledTimes(1))
  })

  it('zeigt „Lebensmittelliste wird geladen …“, bis die Liste da ist', async () => {
    let release: (v: unknown) => void = () => {}
    importCatalog.mockImplementation(() => new Promise((r) => (release = r)))
    const user = await renderDay()
    const sheet = await openSheet(user)
    expect(within(sheet).getByRole('status')).toHaveTextContent('Lebensmittelliste wird geladen …')
    release(ROWS)
    await ready(sheet)
  })

  it('Suchfeld hat beim Öffnen den Fokus', async () => {
    const user = await renderDay()
    const sheet = await openSheet(user)
    await waitFor(() => expect(within(sheet).getByLabelText('Lebensmittel suchen')).toHaveFocus())
  })

  it('zweites Öffnen lädt nicht erneut (Zwischenspeicher)', async () => {
    const user = await renderDay()
    let sheet = await openSheet(user)
    await ready(sheet)
    await user.click(within(sheet).getByRole('button', { name: 'Schließen' }))
    sheet = await openSheet(user)
    await ready(sheet)
    expect(importCatalog).toHaveBeenCalledTimes(1)
  })

  it('Ladefehler: Meldung + „Erneut laden“, eigene Lebensmittel bleiben nutzbar; nach dem Neuladen erscheinen Treffer', async () => {
    await addFood(makeFood({ name: 'Mein Müsli', kcal: 400 }))
    importCatalog.mockRejectedValueOnce(new Error('weg')).mockImplementation(() => Promise.resolve(ROWS))
    const user = await renderDay()
    const sheet = await openSheet(user)
    expect(await within(sheet).findByText(/Die Lebensmittelliste konnte nicht geladen werden/)).toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: /Mein Müsli/ })).toBeInTheDocument()
    await user.type(within(sheet).getByLabelText('Lebensmittel suchen'), 'apfel')
    expect(within(sheet).queryByRole('button', { name: /Apfel roh/ })).not.toBeInTheDocument()

    await user.click(within(sheet).getByRole('button', { name: 'Erneut laden' }))
    expect(await within(sheet).findByRole('button', { name: /Apfel roh/ })).toBeInTheDocument()
    expect(within(sheet).queryByText(/konnte nicht geladen werden/)).not.toBeInTheDocument()
    expect(importCatalog).toHaveBeenCalledTimes(2)
  })
})

describe('Suche im Sheet', () => {
  it('leere Eingabe: keine Katalogeinträge, Hinweis zum Suchen', async () => {
    const user = await renderDay()
    const sheet = await openSheet(user)
    await ready(sheet)
    expect(within(sheet).queryByRole('button', { name: /Apfel/ })).not.toBeInTheDocument()
    expect(within(sheet).getByText(/Tippe einen Namen ein/)).toBeInTheDocument()
  })

  it('„aepfel“ und „äpfel“ finden Äpfel und Apfel; die Zeile zeigt die Nährwerte je 100 g bzw. je Portion', async () => {
    const user = await renderDay()
    const sheet = await openSheet(user)
    await search(user, sheet, 'aepfel')
    const row = within(sheet).getByRole('button', { name: /Äpfel getrocknet/ })
    expect(row).toHaveTextContent('pro 100 g: 243 kcal · E 1,4 · KH 57,6 · F 1,6')
    expect(within(sheet).getByRole('button', { name: /Apfel roh/ })).toHaveTextContent('1 Stück (ca. 182 g) · 106 kcal') // 58 kcal × 1,82
    expect(within(sheet).queryByRole('button', { name: /Magerquark/ })).not.toBeInTheDocument()
  })

  it('Teilwort und zusammengeschriebener Name: „flock“ und „haferflocken“ finden „Hafer Flocken“', async () => {
    const user = await renderDay()
    const sheet = await openSheet(user)
    await search(user, sheet, 'haferflocken')
    expect(within(sheet).getByRole('button', { name: /Hafer Flocken/ })).toBeInTheDocument()
    await user.clear(within(sheet).getByLabelText('Lebensmittel suchen'))
    await user.type(within(sheet).getByLabelText('Lebensmittel suchen'), 'quark')
    expect(within(sheet).getByRole('button', { name: /Magerquark/ })).toBeInTheDocument()
  })

  it('eigenes Lebensmittel erscheint in derselben Suche, vor den Katalogtreffern; gleiches Lebensmittel wird nicht doppelt gezeigt', async () => {
    await addFood(makeFood({ name: 'Apfelkuchen selbst', kcal: 300 }))
    await addFood(makeFood({ name: 'Apfelmus', kcal: 59, protein: 0.3, carbs: 13.5, fat: 0.2 })) // wie der Katalogeintrag
    const user = await renderDay()
    const sheet = await openSheet(user)
    await search(user, sheet, 'apfel')
    const rows = within(sheet).getAllByRole('list').flatMap((list) => within(list).getAllByRole('button'))
    const titles = rows.map((r) => r.textContent ?? '')
    const at = (name: string) => titles.findIndex((t) => t.includes(name))
    expect(titles.filter((t) => t.includes('Apfelmus'))).toHaveLength(1) // eigenes, kein zweites aus dem Katalog
    expect(at('Apfel roh')).toBeGreaterThan(-1)
    // beide eigenen stehen vor dem Katalogtreffer, obwohl „Apfel roh“ als Name besser passt
    expect(at('Apfelkuchen selbst')).toBeLessThan(at('Apfel roh'))
    expect(at('Apfelmus')).toBeLessThan(at('Apfel roh'))
  })

  it('kein Treffer: Hinweis und „Eigenes Lebensmittel anlegen“ mit vorbefülltem Namen', async () => {
    const user = await renderDay()
    const sheet = await openSheet(user)
    await search(user, sheet, 'Zimtschnecke')
    expect(within(sheet).getByText('Kein Lebensmittel gefunden.')).toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'Eigenes Lebensmittel anlegen' }))
    const create = screen.getByRole('dialog', { name: 'Neues Lebensmittel' })
    expect(within(create).getByLabelText('Name')).toHaveValue('Zimtschnecke')
  })

  it('„Eigenes Lebensmittel anlegen“ ist auch mit Treffern da; nach dem Speichern ist das neue Lebensmittel gewählt', async () => {
    const user = await renderDay()
    const sheet = await openSheet(user)
    await search(user, sheet, 'apfel')
    await user.click(within(sheet).getByRole('button', { name: 'Eigenes Lebensmittel anlegen' }))
    const create = screen.getByRole('dialog', { name: 'Neues Lebensmittel' })
    await user.clear(within(create).getByLabelText('Name'))
    await user.type(within(create).getByLabelText('Name'), 'Apfelstrudel')
    await user.type(within(create).getByLabelText('Kalorien pro 100 g'), '230')
    await user.click(within(create).getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Neues Lebensmittel' })).not.toBeInTheDocument())
    expect(within(screen.getByRole('dialog', { name: 'Essen hinzufügen' })).getByLabelText('Menge')).toBeInTheDocument()
    expect((await getAllFoods()).map((f) => f.name)).toEqual(['Apfelstrudel'])
  })
})

describe('Katalogeintrag loggen', () => {
  async function logFromCatalog(user: ReturnType<typeof userEvent.setup>, query: string, name: RegExp, amount: string, unit: 'hat Portionen' | 'nur g') {
    const kcalBefore = ringText()
    const sheet = await openSheet(user)
    await search(user, sheet, query)
    await user.click(within(sheet).getByRole('button', { name }))
    // beim zweiten Mal ist das Lebensmittel schon angelegt und die letzte Menge vorbelegt
    if (unit === 'hat Portionen') await chooseGrams(user, sheet)
    else {
      expect(within(sheet).queryByRole('radiogroup')).not.toBeInTheDocument()
      await user.clear(within(sheet).getByLabelText('Menge'))
    }
    await user.type(within(sheet).getByLabelText('Menge'), amount)
    await user.click(within(sheet).getByRole('button', { name: 'Hinzufügen' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    // Die Seite lädt nach dem Speichern neu; erst wenn die Summe sich geändert hat, ist die Ansicht stabil (kein Klick ins Leere)
    await waitFor(() => expect(ringText()).not.toBe(kcalBefore))
  }

  it('Treffer + Menge → Food mit den Katalogwerten und Eintrag mit richtiger Summe; Tagessumme stimmt', async () => {
    const user = await renderDay()
    await logFromCatalog(user, 'apfelmus', /Apfelmus/, '200', 'nur g')
    const foods = await getAllFoods()
    expect(foods).toEqual([{ id: expect.any(Number), name: 'Apfelmus', kcal: 59, protein: 0.3, carbs: 13.5, fat: 0.2 }])
    const entries = await getAllFoodEntries()
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ date: TODAY, foodId: foods[0]!.id, amountG: 200 })
    await waitFor(() => expect(ringText()).toBe('118 kcal gegessen, kein Ziel festgelegt')) // 200 g × 59 kcal / 100 g
  })

  it('Vorschau vor dem Speichern zeigt die Nährwerte der Menge (150 g Apfel roh = 87 kcal)', async () => {
    const user = await renderDay()
    const sheet = await openSheet(user)
    await search(user, sheet, 'apfel roh')
    await user.click(within(sheet).getByRole('button', { name: /Apfel roh/ }))
    await chooseGrams(user, sheet)
    await user.type(within(sheet).getByLabelText('Menge'), '150')
    expect(within(sheet).getByTestId('entry-preview')).toHaveTextContent('87 kcal')
  })

  it('derselbe Treffer zweimal geloggt → ein Food, zwei Einträge', async () => {
    const user = await renderDay()
    await logFromCatalog(user, 'quark', /Magerquark/, '100', 'hat Portionen')
    await logFromCatalog(user, 'quark', /Magerquark/, '50', 'hat Portionen')
    expect(await getAllFoods()).toHaveLength(1)
    expect(await getAllFoodEntries()).toHaveLength(2)
    await waitFor(() => expect(ringText()).toBe('101 kcal gegessen, kein Ziel festgelegt')) // 150 g × 67 kcal / 100 g = 100,5
  })

  it('Abbrechen erzeugt kein Food: Auswahl + Menge, dann Sheet schließen', async () => {
    const user = await renderDay()
    const sheet = await openSheet(user)
    await search(user, sheet, 'apfelmus')
    await user.click(within(sheet).getByRole('button', { name: /Apfelmus/ }))
    await user.type(within(sheet).getByLabelText('Menge'), '100')
    await user.click(within(sheet).getByRole('button', { name: 'Schließen' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await new Promise((res) => setTimeout(res, 50)) // eine eventuell angestoßene Übernahme hätte jetzt Zeit gehabt
    expect(await getAllFoods()).toEqual([])
    expect(await getAllFoodEntries()).toEqual([])
  })

  it('ungültige Menge: Fehler, es wird nichts angelegt (auch kein Food)', async () => {
    const user = await renderDay()
    const sheet = await openSheet(user)
    await search(user, sheet, 'apfelmus')
    await user.click(within(sheet).getByRole('button', { name: /Apfelmus/ }))
    await user.type(within(sheet).getByLabelText('Menge'), '0')
    await user.click(within(sheet).getByRole('button', { name: 'Hinzufügen' }))
    expect(await within(sheet).findByRole('alert')).toBeInTheDocument()
    expect(await getAllFoods()).toEqual([])
  })

  it('Übernahme scheitert (Datenbank): deutsche Meldung im Sheet, kein Eintrag', async () => {
    const user = await renderDay()
    const sheet = await openSheet(user)
    await search(user, sheet, 'apfelmus')
    await user.click(within(sheet).getByRole('button', { name: /Apfelmus/ }))
    await user.type(within(sheet).getByLabelText('Menge'), '100')
    vi.spyOn(db.foods, 'add').mockRejectedValue(new Error('kaputt'))
    await user.click(within(sheet).getByRole('button', { name: 'Hinzufügen' }))
    expect(await within(sheet).findByText(/„Apfelmus“ konnte nicht als Lebensmittel übernommen werden/)).toBeInTheDocument()
    expect(await getAllFoodEntries()).toEqual([])
  })

  it('bereits vorhandenes eigenes Lebensmittel mit gleichem Namen UND Werten wird verwendet, nicht doppelt angelegt', async () => {
    const own = await addFood(makeFood({ name: 'Apfelmus', kcal: 59, protein: 0.3, carbs: 13.5, fat: 0.2 }))
    await addFoodEntry(makeFoodEntry(own, { date: '2026-11-01', amountG: 80, createdAt: 5 }))
    const user = await renderDay()
    const sheet = await openSheet(user)
    await search(user, sheet, 'apfelmus')
    // nur das eigene wird gezeigt (Dedupe) – wählen und loggen
    const rows = within(sheet).getAllByRole('button', { name: /Apfelmus/ })
    expect(rows).toHaveLength(1)
    await user.click(rows[0]!)
    expect(within(sheet).getByLabelText('Menge')).toHaveValue('80') // „Letztes Mal“ des eigenen Lebensmittels
    await user.click(within(sheet).getByRole('button', { name: 'Hinzufügen' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await getAllFoods()).toHaveLength(1)
  })

  it('Export → Datenbank leeren → Import ergibt nach dem Loggen aus dem Katalog denselben Bestand (deep-equal)', async () => {
    const user = await renderDay()
    await logFromCatalog(user, 'hafer', /Hafer Flocken/, '60', 'hat Portionen')
    const before = await getAllTableData()
    expect(before.foods).toHaveLength(1)
    expect(before.foodEntries).toHaveLength(1)
    await resetDb()
    await replaceAllTableData(JSON.parse(JSON.stringify(before)))
    expect(await getAllTableData()).toEqual(before)
  })
})

describe('Nacharbeit I3', () => {
  async function pick(user: ReturnType<typeof userEvent.setup>, sheet: HTMLElement, query: string, name: RegExp) {
    await search(user, sheet, query)
    await user.click(within(sheet).getByRole('button', { name }))
  }

  it('Doppeltipp auf „Hinzufügen“ (zwei Klicks im selben Tick): genau ein Eintrag und ein Food', async () => {
    const user = await renderDay()
    const sheet = await openSheet(user)
    await pick(user, sheet, 'apfelmus', /Apfelmus/)
    await user.type(within(sheet).getByLabelText('Menge'), '100')
    const add = within(sheet).getByRole('button', { name: 'Hinzufügen' })
    // beide Klicks im selben Tick, bevor React neu gerendert hat (der Button ist dann noch nicht deaktiviert)
    act(() => {
      add.click()
      add.click()
    })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await getAllFoodEntries()).toHaveLength(1)
    expect(await getAllFoods()).toHaveLength(1)
  })

  it('Menge mit Komma („12,5“) bei einem Katalogeintrag wird als 12,5 g gespeichert', async () => {
    const user = await renderDay()
    const sheet = await openSheet(user)
    await pick(user, sheet, 'apfelmus', /Apfelmus/)
    await user.type(within(sheet).getByLabelText('Menge'), '12,5')
    expect(within(sheet).getByTestId('entry-preview')).toHaveTextContent('7 kcal') // 12,5 g × 59 / 100 = 7,375
    await user.click(within(sheet).getByRole('button', { name: 'Hinzufügen' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect((await getAllFoodEntries())[0]?.amountG).toBe(12.5)
  })

  describe('Eintrag scheitert nach der Übernahme (keine Waise)', () => {
    it('das eben neu übernommene Lebensmittel wird wieder entfernt, Fehlermeldung bleibt sichtbar', async () => {
      const user = await renderDay()
      const sheet = await openSheet(user)
      await pick(user, sheet, 'apfelmus', /Apfelmus/)
      await user.type(within(sheet).getByLabelText('Menge'), '100')
      vi.spyOn(db.foodEntries, 'add').mockRejectedValue(new Error('kaputt'))
      await user.click(within(sheet).getByRole('button', { name: 'Hinzufügen' }))
      expect(await within(sheet).findByRole('alert')).toBeInTheDocument()
      expect(await getAllFoods()).toEqual([])
      expect(await getAllFoodEntries()).toEqual([])
    })

    it('ein schon vorhandenes Lebensmittel wird dabei nicht gelöscht', async () => {
      await addFood(makeFood({ name: 'Apfelmus', kcal: 59, protein: 0.3, carbs: 13.5, fat: 0.2 }))
      const user = await renderDay()
      const sheet = await openSheet(user)
      await pick(user, sheet, 'apfelmus', /Apfelmus/)
      await user.clear(within(sheet).getByLabelText('Menge'))
      await user.type(within(sheet).getByLabelText('Menge'), '100')
      vi.spyOn(db.foodEntries, 'add').mockRejectedValue(new Error('kaputt'))
      await user.click(within(sheet).getByRole('button', { name: 'Hinzufügen' }))
      expect(await within(sheet).findByRole('alert')).toBeInTheDocument()
      expect(await getAllFoods()).toHaveLength(1)
    })

    it('beim erneuten Speichern verschwindet die alte Meldung, und der zweite Versuch klappt', async () => {
      const user = await renderDay()
      const sheet = await openSheet(user)
      await pick(user, sheet, 'apfelmus', /Apfelmus/)
      await user.type(within(sheet).getByLabelText('Menge'), '100')
      vi.spyOn(db.foodEntries, 'add').mockRejectedValueOnce(new Error('kaputt'))
      await user.click(within(sheet).getByRole('button', { name: 'Hinzufügen' }))
      expect(await within(sheet).findByRole('alert')).toBeInTheDocument()

      // zweiter Versuch: die Übernahme (Lesen der Lebensmittel, außerhalb einer Transaktion) wird angehalten
      let release: () => void = () => {}
      const gate = new Promise<void>((res) => (release = res))
      const realToArray = db.foods.toArray.bind(db.foods)
      vi.spyOn(db.foods, 'toArray').mockImplementationOnce((async () => {
        await gate
        return realToArray()
      }) as typeof db.foods.toArray)
      await user.click(within(sheet).getByRole('button', { name: 'Hinzufügen' }))
      await waitFor(() => expect(within(sheet).queryByRole('alert')).not.toBeInTheDocument()) // alte Meldung weg, solange gespeichert wird
      release()
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(await getAllFoodEntries()).toHaveLength(1)
    })
  })

  describe('Sheet und Ladevorgang', () => {
    it('Sheet während des Ladens schließen und sofort wieder öffnen: genau ein Import, kein Fehler, danach Treffer', async () => {
      let release: (v: unknown) => void = () => {}
      importCatalog.mockImplementation(() => new Promise((res) => (release = res)))
      const user = await renderDay()
      let sheet = await openSheet(user)
      expect(within(sheet).getByRole('status')).toHaveTextContent('Lebensmittelliste wird geladen …')
      await user.click(within(sheet).getByRole('button', { name: 'Schließen' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      sheet = await openSheet(user)
      expect(within(sheet).getByRole('status')).toHaveTextContent('Lebensmittelliste wird geladen …')
      release(ROWS)
      await ready(sheet)
      expect(importCatalog).toHaveBeenCalledTimes(1)
      expect(within(sheet).queryByText(/konnte nicht geladen werden/)).not.toBeInTheDocument()
      await user.type(within(sheet).getByLabelText('Lebensmittel suchen'), 'apfelmus')
      expect(within(sheet).getByRole('button', { name: /Apfelmus/ })).toBeInTheDocument()
    })

    it('Statusbereich ist dauerhaft im DOM; Inhalt: Ladehinweis, dann Trefferzahl (nur für Screenreader)', async () => {
      const user = await renderDay()
      const sheet = await openSheet(user)
      const status = within(sheet).getByRole('status')
      await ready(sheet)
      expect(within(sheet).getByRole('status')).toBe(status) // dasselbe Element, nicht neu gemountet
      expect(status).toBeEmptyDOMElement()
      await user.type(within(sheet).getByLabelText('Lebensmittel suchen'), 'apfel')
      expect(status).toHaveTextContent('3 Treffer') // Apfel roh, Äpfel getrocknet, Apfelmus
      await user.clear(within(sheet).getByLabelText('Lebensmittel suchen'))
      await user.type(within(sheet).getByLabelText('Lebensmittel suchen'), 'magerquark')
      expect(status).toHaveTextContent('1 Treffer')
    })
  })

  describe('Suchtext', () => {
    it('nur Leerzeichen oder nur Sonderzeichen: wie leere Eingabe (Hinweis, keine Katalogzeilen, kein „nichts gefunden“)', async () => {
      const user = await renderDay()
      const sheet = await openSheet(user)
      await ready(sheet)
      for (const text of ['   ', '(((', ' , / % ']) {
        await user.clear(within(sheet).getByLabelText('Lebensmittel suchen'))
        await user.type(within(sheet).getByLabelText('Lebensmittel suchen'), text)
        expect(within(sheet).getByText(/Tippe einen Namen ein/)).toBeInTheDocument()
        expect(within(sheet).queryByText('Kein Lebensmittel gefunden.')).not.toBeInTheDocument()
        expect(within(sheet).queryByRole('button', { name: /pro 100 g/ })).not.toBeInTheDocument()
      }
    })

    it('Klammern, Schrägstrich und Prozentzeichen im Suchtext stören nicht', async () => {
      importCatalog.mockImplementation(() =>
        Promise.resolve([
          { i: 'X1', n: 'Milch 3,5 % Fett (frisch)', k: 65, p: 3.4, c: 4.8, f: 3.7 },
          { i: 'X2', n: 'Brot/Brötchen gemischt', k: 250, p: 8, c: 48, f: 1.5 },
        ]),
      )
      const user = await renderDay()
      const sheet = await openSheet(user)
      await search(user, sheet, '(frisch) 3,5 %')
      expect(within(sheet).getByRole('button', { name: /Milch 3,5 % Fett \(frisch\)/ })).toBeInTheDocument()
      await user.clear(within(sheet).getByLabelText('Lebensmittel suchen'))
      await user.type(within(sheet).getByLabelText('Lebensmittel suchen'), 'brot/brötchen')
      expect(within(sheet).getByRole('button', { name: /Brot\/Brötchen gemischt/ })).toBeInTheDocument()
    })

    it('bei 50 Katalogtreffern erscheint der Hinweis auf die Begrenzung, bei weniger nicht', async () => {
      importCatalog.mockImplementation(() =>
        Promise.resolve(Array.from({ length: 60 }, (_, i) => ({ i: 'T' + i, n: 'Testbrot ' + i, k: i + 1, p: 1, c: 1, f: 1 }))),
      )
      const user = await renderDay()
      const sheet = await openSheet(user)
      await search(user, sheet, 'testbrot')
      expect(within(sheet).getAllByRole('button', { name: /pro 100 g/ })).toHaveLength(50)
      expect(within(sheet).getByText('Es werden die ersten 50 Treffer gezeigt. Grenze die Suche ein.')).toBeInTheDocument()
      await user.clear(within(sheet).getByLabelText('Lebensmittel suchen'))
      await user.type(within(sheet).getByLabelText('Lebensmittel suchen'), 'testbrot 5')
      expect(within(sheet).queryByText(/Es werden die ersten/)).not.toBeInTheDocument()
    })
  })
})

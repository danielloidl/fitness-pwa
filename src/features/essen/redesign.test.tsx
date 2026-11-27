import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addFood, addFoodEntry, db, getAllFoodEntries, setDailyGoal } from '../../db'
import { makeFood, makeFoodEntry, resetDb } from '../../db/testing'
import EssenPage from './EssenPage'
import { loadCatalog } from './catalog'

// Echte Lebensmittelliste (nicht ersetzt): hier zählt, was in der App wirklich oben steht

const TODAY = '2026-11-12'
const YESTERDAY = '2026-11-11'
const DAY_MS = 24 * 60 * 60 * 1000

beforeEach(async () => {
  loadCatalog.reset()
  await resetDb()
  vi.setSystemTime(new Date(2026, 10, 12, 12, 0, 0))
})

afterEach(async () => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  if (!db.isOpen()) await db.open()
})

type User = ReturnType<typeof userEvent.setup>

/** `inScroller`: wie in der App in einem eigenen Scroll-Bereich. */
async function renderDay(inScroller = false) {
  const user = userEvent.setup()
  const view = render(inScroller ? <div data-scroll-container>{<EssenPage />}</div> : <EssenPage />)
  await screen.findByTestId('summary')
  return { user, container: view.container }
}

const summary = () => screen.getByTestId('summary')
const ring = () => within(summary()).getByRole('img')
const bar = (name: string) => within(summary()).getByRole('progressbar', { name })
const dayButton = (start: string) => screen.getByRole('button', { name: new RegExp(`^${start}`) })

async function openSheet(user: User) {
  await user.click(screen.getByRole('button', { name: 'Essen hinzufügen' }))
  return screen.findByRole('dialog', { name: 'Essen hinzufügen' })
}

const rowTitles = (list: HTMLElement) => within(list).getAllByRole('button').map((b) => b.querySelector('span > span')?.textContent)

/** Zwei Lebensmittel, drei Einträge heute, einer gestern. Heute: 150 g Hafer, 250 g und 50 g Quark. */
async function seedDay() {
  const hafer = await addFood(makeFood({ name: 'Haferflocken', kcal: 372, protein: 13.5, carbs: 58.7, fat: 7 }))
  const quark = await addFood(makeFood({ name: 'Magertopfen', kcal: 67, protein: 12, carbs: 4, fat: 0.2 }))
  await addFoodEntry(makeFoodEntry(hafer, { date: TODAY, amountG: 150 }))
  await addFoodEntry(makeFoodEntry(quark, { date: TODAY, amountG: 250 }))
  await addFoodEntry(makeFoodEntry(quark, { date: TODAY, amountG: 50 }))
  await addFoodEntry(makeFoodEntry(hafer, { date: YESTERDAY, amountG: 100 }))
}

describe('Hero-Karte: Ring und Balken zeigen die echte Tagessumme', () => {
  // heute: kcal 558 + 201 = 759; Eiweiß 20,25 + 36 = 56,25; Kohlenhydrate 88,05 + 12 = 100,05; Fett 10,5 + 0,6 = 11,1
  it('mit Ziel: Summe mehrerer Einträge kommt bei Ring und allen drei Balken an', async () => {
    await seedDay()
    await setDailyGoal({ kcal: 2400, protein: 150, carbs: 280, fat: 70 })
    await renderDay()
    await waitFor(() => expect(ring()).toHaveAttribute('aria-label', '759 von 2.400 kcal gegessen, 1.641 übrig'))
    expect(bar('Eiweiß')).toHaveAttribute('aria-valuenow', '56.3')
    expect(bar('Eiweiß')).toHaveAttribute('aria-valuemax', '150')
    expect(bar('Kohlenhydrate')).toHaveAttribute('aria-valuenow', '100.1')
    expect(bar('Kohlenhydrate')).toHaveAttribute('aria-valuemax', '280')
    expect(bar('Fett')).toHaveAttribute('aria-valuenow', '11.1')
    expect(bar('Fett')).toHaveAttribute('aria-valuemax', '70')
  })

  it('Tageswechsel im Wochenstreifen: Ring und Liste folgen dem gewählten Tag', async () => {
    await seedDay()
    await setDailyGoal({ kcal: 2400, protein: 150, carbs: 280, fat: 70 })
    const { user } = await renderDay()
    await user.click(dayButton('Mittwoch, 11\\. November'))
    await waitFor(() => expect(ring()).toHaveAttribute('aria-label', '372 von 2.400 kcal gegessen, 2.028 übrig'))
    expect(screen.getByRole('heading', { level: 2, name: 'Gegessen am 11.11.' })).toBeInTheDocument()
    expect(dayButton('Mittwoch, 11\\. November')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('button', { name: /Magertopfen/ })).not.toBeInTheDocument()
  })

  it('Punkte im Wochenstreifen nur an Tagen mit Einträgen', async () => {
    await seedDay()
    await renderDay()
    const week = screen.getByRole('group', { name: 'Woche' })
    await waitFor(() => expect(within(week).getAllByTestId('week-dot')).toHaveLength(2))
    const marked = within(week)
      .getAllByRole('button', { name: /mit Einträgen/ })
      .map((b) => b.getAttribute('aria-label'))
    expect(marked).toEqual(['Mittwoch, 11. November, mit Einträgen', 'Donnerstag, 12. November, heute, mit Einträgen'])
  })

  it('der Hinweis „gespeichert“ verschwindet beim Tageswechsel', async () => {
    await seedDay()
    const { user } = await renderDay()
    const sheet = await openSheet(user)
    await user.click(await within(sheet).findByRole('button', { name: /Haferflocken/ }))
    vi.setSystemTime(new Date(2026, 10, 13, 0, 5, 0))
    window.dispatchEvent(new Event('focus'))
    await screen.findByText('Freitag, 13. November 2026')
    await user.click(within(sheet).getByRole('button', { name: 'Hinzufügen' }))
    expect(await screen.findByText('Eintrag für 12.11. gespeichert.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Vorige Woche' }))
    expect(screen.queryByText('Eintrag für 12.11. gespeichert.')).not.toBeInTheDocument()
  })

  it('Einträge zeigen Anfangsbuchstaben, Menge und kcal; Tippen öffnet das Bearbeiten', async () => {
    await seedDay()
    const { user } = await renderDay()
    const row = await screen.findByRole('button', { name: /Haferflocken/ })
    expect(row.textContent).toContain('H')
    expect(row).toHaveTextContent('150 g')
    expect(row).toHaveTextContent('558 kcal')
    await user.click(row)
    expect(within(screen.getByRole('dialog', { name: 'Eintrag bearbeiten' })).getByLabelText('Menge')).toHaveValue('150')
  })
})

describe('Lange Namen: zweizeilig in der Suche und in „Lebensmittel verwalten“', () => {
  const LONG = 'Eigener sehr langer Name, 20 % Fett i. Tr.'
  const LONG_UNUSED = 'Nie benutzter sehr langer Name, 40 % Fett i. Tr.'
  /** Das Titel-Element der Zeile, in der `name` steht. */
  const title = (root: HTMLElement, name: string) => within(root).getByText(name)
  const expectTwoLines = (el: HTMLElement) => {
    expect(el).toHaveClass('line-clamp-2', 'break-words')
    expect(el).not.toHaveClass('truncate')
  }
  async function seed() {
    const used = await addFood(makeFood({ name: LONG }))
    await addFood(makeFood({ name: LONG_UNUSED }))
    await addFoodEntry(makeFoodEntry(used, { date: TODAY, amountG: 50 }))
  }

  it('Such-Sheet ohne Suche: „Zuletzt verwendet“ und die übrigen eigenen sind zweizeilig', async () => {
    await seed()
    const { user } = await renderDay()
    const sheet = await openSheet(user)
    await within(sheet).findByText(LONG)
    expectTwoLines(title(sheet, LONG))
    expectTwoLines(title(sheet, LONG_UNUSED))
  })

  it('Such-Sheet mit Suche: eigene Treffer und Treffer der Lebensmittelliste sind zweizeilig', async () => {
    await addFood(makeFood({ name: 'Mein Topfen mit sehr langem Namen' }))
    const { user } = await renderDay()
    const sheet = await openSheet(user)
    await user.type(within(sheet).getByLabelText('Lebensmittel suchen'), 'topfen')
    const catalogName = 'Speisequark Halbfettstufe, 20 % Fett i. Tr.'
    await within(sheet).findByText(catalogName)
    expectTwoLines(title(sheet, catalogName))
    expectTwoLines(title(sheet, 'Mein Topfen mit sehr langem Namen'))
  })

  it('„Lebensmittel verwalten“ ist zweizeilig; die Tagesliste bleibt einzeilig', async () => {
    await seed()
    const { user } = await renderDay()
    const dayTitle = await screen.findByText(LONG)
    expect(dayTitle).toHaveClass('truncate')
    expect(dayTitle).not.toHaveClass('line-clamp-2')
    await user.click(screen.getByRole('button', { name: 'Lebensmittel verwalten' }))
    await screen.findByLabelText('Suchen')
    expectTwoLines(screen.getByText(LONG))
    expectTwoLines(screen.getByText(LONG_UNUSED))
  })
})

describe('Zustände der Tagesansicht: Überschrift, „Ziel ändern“, Hinweis', () => {
  /** Alle Überschriften der Tagesliste („Heute gegessen“ bzw. „Gegessen am …“). */
  const listHeadings = () => screen.queryAllByRole('heading', { level: 2, name: /gegessen/i }).map((h) => h.textContent)
  const entryRow = () => screen.queryByRole('button', { name: /Haferflocken/ })
  async function addEntry(date: string) {
    const food = await addFood(makeFood({ name: 'Haferflocken' }))
    await addFoodEntry(makeFoodEntry(food, { date, amountG: 50 }))
  }

  it('Einträge ohne Tagesziel: Überschrift und Liste, kein „Ziel ändern“; der Ring bietet „Ziel festlegen“', async () => {
    await addEntry(TODAY)
    await renderDay()
    expect(entryRow()).toBeInTheDocument()
    expect(listHeadings()).toEqual(['Heute gegessen'])
    expect(screen.queryByRole('button', { name: 'Ziel ändern' })).not.toBeInTheDocument()
    expect(within(summary()).getByRole('button', { name: 'Ziel festlegen' })).toBeInTheDocument()
  })

  it('Einträge mit Tagesziel: „Heute gegessen“, „Ziel ändern“ und die Liste; kein Leer-Hinweis', async () => {
    await addEntry(TODAY)
    await setDailyGoal({ kcal: 2400, protein: 150, carbs: 280, fat: 70 })
    await renderDay()
    expect(entryRow()).toBeInTheDocument()
    expect(listHeadings()).toEqual(['Heute gegessen'])
    expect(screen.getByRole('button', { name: 'Ziel ändern' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ziel festlegen' })).not.toBeInTheDocument()
    expect(screen.queryByText(/noch nichts gegessen|nichts eingetragen/)).not.toBeInTheDocument()
  })

  it('anderer Tag ohne Einträge: Hinweis „Für diesen Tag ist nichts eingetragen“ in der Ring-Karte', async () => {
    await addEntry(TODAY)
    const { user } = await renderDay()
    await user.click(dayButton('Mittwoch, 11\\. November'))
    await waitFor(() => expect(within(summary()).getByText('Für diesen Tag ist nichts eingetragen')).toBeInTheDocument())
    expect(screen.queryByText('Heute noch nichts gegessen')).not.toBeInTheDocument()
    expect(entryRow()).not.toBeInTheDocument()
  })

  it('Tag ohne Einträge und ohne Ziel: keine Überschrift, heute wie an einem anderen Tag', async () => {
    const { user } = await renderDay()
    expect(within(summary()).getByText('Heute noch nichts gegessen')).toBeInTheDocument()
    expect(listHeadings()).toEqual([])
    await user.click(dayButton('Mittwoch, 11\\. November'))
    await waitFor(() => expect(within(summary()).getByText('Für diesen Tag ist nichts eingetragen')).toBeInTheDocument())
    expect(listHeadings()).toEqual([])
  })
})

describe('Überschrift der Tagesliste und Ziel 0', () => {
  it('„Gegessen am“ nennt das Jahr nur, wenn es nicht das laufende ist', async () => {
    vi.setSystemTime(new Date(2027, 0, 2, 12, 0, 0))
    // die Überschrift gibt es nur mit Einträgen (oder Tagesziel)
    const food = await addFood(makeFood({ name: 'Haferflocken' }))
    for (const date of ['2026-12-31', '2027-01-01']) await addFoodEntry(makeFoodEntry(food, { date, amountG: 50 }))
    const { user } = await renderDay()
    await user.click(dayButton('Donnerstag, 31\\. Dezember'))
    expect(await screen.findByRole('heading', { level: 2, name: 'Gegessen am 31.12.2026' })).toBeInTheDocument()
    await user.click(dayButton('Freitag, 1\\. Januar'))
    expect(await screen.findByRole('heading', { level: 2, name: 'Gegessen am 01.01.' })).toBeInTheDocument()
  })

  it('leerer Tag: der Hinweis steht in der Ring-Karte, also über „Essen hinzufügen“; mit Einträgen ist er weg', async () => {
    await renderDay()
    const card = screen.getByTestId('summary')
    expect(within(card).getByText('Heute noch nichts gegessen')).toBeInTheDocument()
    // ohne Ziel und ohne Einträge: keine Überschrift ohne Inhalt
    expect(screen.queryByText('Heute gegessen')).not.toBeInTheDocument()
    const food = await addFood(makeFood({ name: 'Haferflocken' }))
    await addFoodEntry(makeFoodEntry(food, { date: TODAY, amountG: 50 }))
    cleanup()
    await renderDay()
    expect(await screen.findByText('Haferflocken')).toBeInTheDocument()
    expect(screen.queryByText('Heute noch nichts gegessen')).not.toBeInTheDocument()
    expect(screen.getByText('Heute gegessen')).toBeInTheDocument()
  })

  it('leerer Tag mit Ziel: „Ziel ändern“ bleibt erreichbar', async () => {
    await setDailyGoal({ kcal: 2000, protein: 100, carbs: 200, fat: 60 })
    await renderDay()
    expect(within(screen.getByTestId('summary')).getByText('Heute noch nichts gegessen')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ziel ändern' })).toBeInTheDocument()
  })

  it('„Eintrag für … gespeichert“ nennt das Jahr, wenn der Tag nicht im laufenden Jahr liegt', async () => {
    vi.setSystemTime(new Date(2026, 11, 31, 12, 0, 0))
    await addFood(makeFood({ name: 'Haferflocken' }))
    const { user } = await renderDay()
    const sheet = await openSheet(user)
    await user.click(await within(sheet).findByRole('button', { name: /Haferflocken/ }))
    await user.type(within(sheet).getByLabelText('Menge'), '50')
    vi.setSystemTime(new Date(2027, 0, 1, 0, 5, 0))
    window.dispatchEvent(new Event('focus'))
    await screen.findByText('Freitag, 1. Januar 2027')
    await user.click(within(sheet).getByRole('button', { name: 'Hinzufügen' }))
    expect(await screen.findByText('Eintrag für 31.12.2026 gespeichert.')).toBeInTheDocument()
  })

  it('Ziel 0 kcal gilt als kein Ziel: genau ein Knopf „Ziel festlegen“, kein „Ziel ändern“', async () => {
    await setDailyGoal({ kcal: 0, protein: 150, carbs: 280, fat: 70 })
    const { user } = await renderDay()
    await waitFor(() => expect(ring()).toHaveAttribute('aria-label', '0 kcal gegessen, kein Ziel festgelegt'))
    expect(screen.getAllByRole('button', { name: /^Ziel / }).map((b) => b.textContent)).toEqual(['Ziel festlegen'])
    // das gespeicherte Ziel ist im Fenster weiter vorbelegt
    await user.click(screen.getByRole('button', { name: 'Ziel festlegen' }))
    expect(within(screen.getByRole('dialog', { name: 'Tagesziel' })).getByLabelText('Eiweiß')).toHaveValue('150')
  })
})

describe('„Lebensmittel verwalten“ statt Segment', () => {
  it('es gibt keinen Segment-Umschalter mehr; die Zeile führt zur Liste, „Zurück“ zum gewählten Tag', async () => {
    await seedDay()
    const { user } = await renderDay()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    await user.click(dayButton('Mittwoch, 11\\. November'))
    await screen.findByRole('heading', { level: 2, name: 'Gegessen am 11.11.' })

    await user.click(screen.getByRole('button', { name: 'Lebensmittel verwalten' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Lebensmittel' })).toBeInTheDocument()
    expect(screen.queryByTestId('summary')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Vorige Woche' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Suchen')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lebensmittel anlegen' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Zurück zu Essen' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Essen' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Gegessen am 11.11.' })).toBeInTheDocument()
  })

  it('die Liste beginnt oben; beim Zurück steht die Seite wieder an der alten Stelle', async () => {
    await seedDay()
    const { user, container } = await renderDay(true)
    const scroller = container.querySelector<HTMLElement>('[data-scroll-container]')!
    scroller.scrollTop = 420
    await user.click(screen.getByRole('button', { name: 'Lebensmittel verwalten' }))
    expect(scroller.scrollTop).toBe(0)
    scroller.scrollTop = 33
    await user.click(screen.getByRole('button', { name: 'Zurück zu Essen' }))
    expect(scroller.scrollTop).toBe(420)
  })
})

describe('Fehleransicht ohne Daten', () => {
  it('ohne geladene Daten keine Wochenpfeile', async () => {
    vi.spyOn(db.foods, 'toArray').mockRejectedValue(new Error('kaputt'))
    render(<EssenPage />)
    expect(await screen.findByText('Daten konnten nicht geladen werden')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Vorige Woche' })).not.toBeInTheDocument()
  })
})

describe('Suche-Sheet: „Zuletzt verwendet“ (K25)', () => {
  /** Zwieback dreimal vor zwei Tagen, Müsli einmal heute, Apfel nie (Nutzung, „zuletzt“ und Alphabet ergeben je eine andere Folge). */
  async function seedUsage() {
    const now = new Date(2026, 10, 12, 12, 0, 0).getTime()
    const zwieback = await addFood(makeFood({ name: 'Zwieback', kcal: 390 }))
    const muesli = await addFood(makeFood({ name: 'Müsli', kcal: 360 }))
    await addFood(makeFood({ name: 'Apfel selbst', kcal: 52 }))
    for (const [i, amountG] of [40, 45, 55].entries()) {
      await addFoodEntry(makeFoodEntry(zwieback, { date: '2026-11-10', amountG, createdAt: now - 2 * DAY_MS + i }))
    }
    await addFoodEntry(makeFoodEntry(muesli, { date: TODAY, amountG: 20, createdAt: now }))
  }

  it('leere Suche zeigt zuerst Benutztes in Nutzungsreihenfolge, darunter noch nie Benutztes', async () => {
    await seedUsage()
    const { user } = await renderDay()
    const sheet = await openSheet(user)
    expect(within(sheet).getByRole('heading', { name: 'Zuletzt verwendet' })).toBeInTheDocument()
    // dreimal vor zwei Tagen wiegt mehr als einmal heute („zuletzt“ und Alphabet hätten Müsli vorn)
    expect(rowTitles(within(sheet).getByRole('list', { name: 'Zuletzt verwendet' }))).toEqual(['Zwieback', 'Müsli'])
    expect(rowTitles(within(sheet).getByRole('list', { name: 'Meine Lebensmittel' }))).toEqual(['Apfel selbst'])
    expect(within(sheet).queryByText('Hier stehen bald deine zuletzt verwendeten Lebensmittel.')).not.toBeInTheDocument()
  })

  it('ohne Verlauf: Hinweistext statt „Zuletzt verwendet“', async () => {
    await addFood(makeFood({ name: 'Apfel selbst' }))
    const { user } = await renderDay()
    const sheet = await openSheet(user)
    expect(within(sheet).getByText('Hier stehen bald deine zuletzt verwendeten Lebensmittel.')).toBeInTheDocument()
    expect(within(sheet).queryByRole('heading', { name: 'Zuletzt verwendet' })).not.toBeInTheDocument()
    expect(rowTitles(within(sheet).getByRole('list', { name: 'Meine Lebensmittel' }))).toEqual(['Apfel selbst'])
  })

  it('Auswahl aus „Zuletzt verwendet“: Mengenfeld mit der letzten Menge vorbelegt; Speichern legt den Eintrag an', async () => {
    await seedUsage()
    const { user } = await renderDay()
    const sheet = await openSheet(user)
    await user.click(within(sheet).getByRole('button', { name: /Zwieback/ }))
    expect(within(sheet).getByLabelText('Menge')).toHaveValue('55')
    await user.click(within(sheet).getByRole('button', { name: 'Hinzufügen' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect((await getAllFoodEntries()).filter((e) => e.date === TODAY).map((e) => e.amountG)).toEqual([20, 55])
  })

  it('beim Tippen verschwinden die Abschnitte der leeren Suche', async () => {
    await seedUsage()
    const { user } = await renderDay()
    const sheet = await openSheet(user)
    await user.type(within(sheet).getByLabelText('Lebensmittel suchen'), 'zwie')
    expect(within(sheet).queryByRole('heading', { name: 'Zuletzt verwendet' })).not.toBeInTheDocument()
    expect(rowTitles(within(sheet).getByRole('list', { name: 'Meine Lebensmittel' }))).toEqual(['Zwieback'])
  })

  it('„topfen“ (echte Liste): oben steht ein Speisequark als Grundprodukt', async () => {
    const { user } = await renderDay()
    const sheet = await openSheet(user)
    await waitFor(() => expect(within(sheet).queryByText('Lebensmittelliste wird geladen …')).not.toBeInTheDocument(), { timeout: 10_000 })
    await user.type(within(sheet).getByLabelText('Lebensmittel suchen'), 'topfen')
    const titles = rowTitles(await within(sheet).findByRole('list', { name: 'Lebensmittelliste' }))
    expect(titles[0]).toBe('Speisequark Rahmstufe, 50 % Fett i. Tr.')
  }, 20_000)

  it.each([
    ['rahm', 'Sauerrahm/Schmand, mind. 20 % Fett'],
    ['palatschinke', 'Pfannkuchen/Eierkuchen, ungesüßt, mit Milch 1,5 % Fett, gebraten'],
  ])(
    '„%s“ (echte Liste): im Sheet steht „%s“ ganz oben',
    async (query, expected) => {
      const { user } = await renderDay()
      const sheet = await openSheet(user)
      await waitFor(() => expect(within(sheet).queryByText('Lebensmittelliste wird geladen …')).not.toBeInTheDocument(), { timeout: 10_000 })
      await user.type(within(sheet).getByLabelText('Lebensmittel suchen'), query)
      expect(rowTitles(await within(sheet).findByRole('list', { name: 'Lebensmittelliste' }))[0]).toBe(expected)
    },
    20_000,
  )

  it('ein schon eingetragenes Listen-Lebensmittel steht bei leerer Suche unter „Zuletzt verwendet“', async () => {
    const { user } = await renderDay()
    let sheet = await openSheet(user)
    await waitFor(() => expect(within(sheet).queryByText('Lebensmittelliste wird geladen …')).not.toBeInTheDocument(), { timeout: 10_000 })
    await user.type(within(sheet).getByLabelText('Lebensmittel suchen'), 'banane')
    await user.click((await within(sheet).findAllByRole('button', { name: /^Banane roh/ }))[0]!)
    await user.click(within(sheet).getByRole('radio', { name: 'g' }))
    await user.clear(within(sheet).getByLabelText('Menge'))
    await user.type(within(sheet).getByLabelText('Menge'), '120')
    await user.click(within(sheet).getByRole('button', { name: 'Hinzufügen' }))
    await screen.findByRole('button', { name: /Banane roh.*120/ })

    sheet = await openSheet(user)
    expect(rowTitles(within(sheet).getByRole('list', { name: 'Zuletzt verwendet' }))).toEqual(['Banane roh'])
    expect(within(sheet).queryByRole('list', { name: 'Meine Lebensmittel' })).not.toBeInTheDocument()
  }, 20_000)

  it('Suche: „Meine Lebensmittel“ ist nur dann Überschrift, wenn auch Listentreffer folgen', async () => {
    await addFood(makeFood({ name: 'Apfel selbst' }))
    await addFood(makeFood({ name: 'Qxyz Riegel' }))
    const { user } = await renderDay()
    const sheet = await openSheet(user)
    await waitFor(() => expect(within(sheet).queryByText('Lebensmittelliste wird geladen …')).not.toBeInTheDocument(), { timeout: 10_000 })
    const field = within(sheet).getByLabelText('Lebensmittel suchen')
    const heading = () => within(sheet).queryByRole('heading', { name: 'Meine Lebensmittel' })
    expect(heading()).toBeInTheDocument()

    await user.type(field, 'qxyz')
    expect(rowTitles(within(sheet).getByRole('list', { name: 'Meine Lebensmittel' }))).toEqual(['Qxyz Riegel'])
    expect(within(sheet).queryByRole('list', { name: 'Lebensmittelliste' })).not.toBeInTheDocument()
    expect(heading()).not.toBeInTheDocument()

    await user.clear(field)
    await user.type(field, 'apfel')
    expect(await within(sheet).findByRole('list', { name: 'Lebensmittelliste' })).toBeInTheDocument()
    expect(heading()).toBeInTheDocument()
  }, 20_000)

  it('nur teilweise passende Treffer stehen getrennt unter „Weitere Treffer“', async () => {
    await addFood(makeFood({ name: 'Eigenes' }))
    const { user } = await renderDay()
    const sheet = await openSheet(user)
    await waitFor(() => expect(within(sheet).queryByText('Lebensmittelliste wird geladen …')).not.toBeInTheDocument(), { timeout: 10_000 })
    // „Apfel getrocknet“ gibt es vollständig, aber seltener als fünfmal: danach folgen Teiltreffer
    await user.type(within(sheet).getByLabelText('Lebensmittel suchen'), 'apfel getrocknet')
    const full = rowTitles(await within(sheet).findByRole('list', { name: 'Lebensmittelliste' }))
    const more = rowTitles(within(sheet).getByRole('list', { name: 'Weitere Treffer' }))
    const both = (t: string | null | undefined) => /apfel|äpfel/i.test(t ?? '') && /getrocknet/i.test(t ?? '')
    expect(full.length).toBeGreaterThan(0)
    expect(full.filter((t) => !both(t))).toEqual([])
    expect(more.length).toBeGreaterThan(0)
    expect(more.filter(both)).toEqual([])
  }, 20_000)

  it('beide Suchfelder haben eine Lupe; ein Tipp darauf führt ins Feld', async () => {
    await addFood(makeFood({ name: 'Apfel selbst' }))
    const { user } = await renderDay()
    const lupe = (field: HTMLElement) => field.previousElementSibling!.querySelector('svg')!
    const sheet = await openSheet(user)
    const field = within(sheet).getByLabelText('Lebensmittel suchen')
    await waitFor(() => expect(field).toHaveFocus())
    field.blur()
    await user.click(lupe(field))
    expect(field).toHaveFocus()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'Lebensmittel verwalten' }))
    const manage = screen.getByLabelText('Suchen')
    await user.click(lupe(manage))
    expect(manage).toHaveFocus()
  })

  it('Fokus ins Suchfeld ohne Verschieben der Seite (preventScroll)', async () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    const { user } = await renderDay()
    const sheet = await openSheet(user)
    const field = within(sheet).getByLabelText('Lebensmittel suchen')
    await waitFor(() => expect(field).toHaveFocus())
    const calls = focus.mock.calls.filter((_, i) => focus.mock.contexts[i] === field)
    expect(calls).toEqual([[{ preventScroll: true }]])
  })
})

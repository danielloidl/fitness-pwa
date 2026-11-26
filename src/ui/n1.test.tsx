import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { isValidDateString } from '../db/dates'
import { SearchIcon as ExportedSearchIcon } from '.'
import { Button } from './Button'
import { SearchIcon } from './icons'
import { ListGroup, ListRow } from './ListGroup'
import { NumberField } from './NumberField'
import { weekDays } from './progressMath'
import { SectionHeader } from './SectionHeader'
import { TextField } from './TextField'
import { WeekStrip } from './WeekStrip'

describe('weekDays an den Grenzen des Kalenders', () => {
  it('letzte Woche 9999: nur Mo–Fr, Samstag und Sonntag sind null', () => {
    expect(weekDays('9999-12-31')).toEqual(['9999-12-27', '9999-12-28', '9999-12-29', '9999-12-30', '9999-12-31', null, null])
  })

  it('erste Woche 1900 ist vollständig (der 01.01.1900 ist ein Montag)', () => {
    expect(weekDays('1900-01-01')).toEqual(['1900-01-01', '1900-01-02', '1900-01-03', '1900-01-04', '1900-01-05', '1900-01-06', '1900-01-07'])
  })

  it('unter 1900 ist nichts gültig', () => {
    expect(weekDays('1899-12-31')).toEqual(Array(7).fill(null))
  })

  it.each(['', 'quatsch', '2026-13-40'])('unlesbares Datum „%s“ wirft nicht', (date) => {
    expect(weekDays(date)).toEqual(Array(7).fill(null))
  })

  it('Grenzen stimmen mit der Datenschicht überein', () => {
    for (const date of ['1900-01-01', '1900-01-07', '9999-12-26', '9999-12-27', '9999-12-31']) {
      for (const day of weekDays(date)) if (day !== null) expect(isValidDateString(day), day).toBe(true)
    }
  })
})

describe('WeekStrip an den Grenzen des Kalenders', () => {
  it('letzte Woche 9999: 5 Knöpfe, 2 stumme Plätze, kein „Invalid Date“; isDisabled sieht nur echte Tage', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const isDisabled = vi.fn((date: string) => !isValidDateString(date))
    const { container } = render(
      <WeekStrip selected="9999-12-31" today="9999-12-27" marked={['9999-12-31']} onSelect={onSelect} isDisabled={isDisabled} />,
    )
    const days = screen.getAllByRole('button')
    expect(days).toHaveLength(5)
    expect(screen.getByRole('group', { name: 'Woche' }).children).toHaveLength(7)
    expect(container.textContent).toBe('Mo27Di28Mi29Do30Fr31SaSo')
    expect(container.innerHTML).not.toMatch(/Invalid|NaN|\+01/)
    expect(days[4]).toHaveAccessibleName('Freitag, 31. Dezember, mit Einträgen')
    expect(new Set(isDisabled.mock.calls.map(([date]) => date))).toEqual(new Set(weekDays('9999-12-31').slice(0, 5)))
    await user.click(days[3]!)
    expect(onSelect).toHaveBeenCalledWith('9999-12-30')
  })

  it('erste Woche 1900: 7 Knöpfe', () => {
    render(<WeekStrip selected="1900-01-01" today="2026-11-26" onSelect={() => {}} />)
    expect(screen.getAllByRole('button')).toHaveLength(7)
  })

  it('unlesbares Datum: leerer Streifen statt Absturz', () => {
    render(<WeekStrip selected="" today="2026-11-26" onSelect={() => {}} />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('WeekStrip: Punkt mit Abstand zum Auswahlring', () => {
  it('jeder Punktplatz hat Zusatzabstand, damit der Ring (4 px) ihn nicht berührt', () => {
    render(<WeekStrip selected="2026-11-26" today="2026-11-26" marked={['2026-11-26']} onSelect={() => {}} />)
    for (const day of screen.getAllByRole('button')) {
      expect(day.lastElementChild).toHaveClass('mt-1', 'h-1')
      // auch zur Kürzelzeile darüber: der Kreis (mit Auswahlring) hält Abstand
      expect(day.children[1]).toHaveClass('mt-1', 'h-9')
    }
  })
})

describe('SectionHeader: Aktion mittig zum Titel', () => {
  it('mit Aktion: Zeile zentriert, Aktion in titelhoher Hülle, Tippfläche bleibt 44 px', () => {
    render(<SectionHeader action={<Button variant="text">Ziel ändern</Button>}>Heute gegessen</SectionHeader>)
    const button = screen.getByRole('button', { name: 'Ziel ändern' })
    const row = screen.getByRole('heading', { name: 'Heute gegessen' }).parentElement!
    expect(row).toHaveClass('items-center', 'mb-2.5', 'min-h-6')
    expect(row).not.toHaveClass('items-end')
    expect(row).not.toHaveClass('mb-2')
    expect(button.parentElement).toHaveClass('flex', 'h-6', 'items-center', 'shrink-0')
    expect(button.parentElement!.parentElement).toBe(row)
    expect(button).toHaveClass('min-h-11')
  })

  it('ohne Aktion: wie bisher, nur die Überschrift', () => {
    render(<SectionHeader>Einträge</SectionHeader>)
    const row = screen.getByRole('heading').parentElement!
    expect(row).toHaveClass('items-end', 'mb-2', 'mt-6', 'mx-4')
    expect(row).not.toHaveClass('items-center')
    expect(row).not.toHaveClass('mb-2.5')
    expect(row.children).toHaveLength(1)
  })
})

describe('TextField mit Icon links', () => {
  it('zeigt das Icon dekorativ vor der Eingabe; Name und Bedienung bleiben', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<TextField label="Suchen" value="" onChange={onChange} leadingIcon={<SearchIcon />} />)
    const input = screen.getByRole('textbox', { name: 'Suchen' })
    const slot = input.previousElementSibling!
    expect(slot).toHaveAttribute('aria-hidden', 'true')
    expect(slot).toHaveClass('mr-2', 'shrink-0', 'text-label-2')
    expect(slot.querySelector('svg')).not.toBeNull()
    expect(input).toHaveClass('text-body', 'min-h-11')
    await user.type(input, 'T')
    expect(onChange).toHaveBeenCalledWith('T')
  })

  it('Tipp auf die Lupe oder den Rand daneben fokussiert das Eingabefeld', async () => {
    const user = userEvent.setup()
    render(<TextField label="Suchen" value="" onChange={() => {}} leadingIcon={<SearchIcon />} />)
    const input = screen.getByRole('textbox', { name: 'Suchen' })
    const slot = input.previousElementSibling!
    await user.click(slot.querySelector('svg')!)
    expect(input).toHaveFocus()
    input.blur()
    await user.click(input.parentElement!)
    expect(input).toHaveFocus()
  })

  it('ohne Prop kein Icon und keine zusätzliche Hülle', () => {
    const { container } = render(<TextField label="Name" value="" onChange={() => {}} />)
    const input = screen.getByRole('textbox')
    expect(input.parentElement!.children).toHaveLength(1)
    expect(container.querySelector('svg')).toBeNull()
  })

  it('NumberField reicht das Icon durch', () => {
    const { container } = render(<NumberField label="Menge" value="" onChange={() => {}} leadingIcon={<SearchIcon />} />)
    expect(container.querySelector('svg')).not.toBeNull()
  })

  it('SearchIcon: über src/ui exportiert, dekorativ, currentColor', () => {
    expect(ExportedSearchIcon).toBe(SearchIcon)
    const svg = render(<SearchIcon />).container.querySelector('svg')!
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveAttribute('stroke', 'currentColor')
    expect(svg.querySelector('path')!.getAttribute('d')).toMatch(/^M/)
  })
})

describe('ListRow: ein- oder zweizeiliger Titel', () => {
  const long = 'Topfen mager, Magerstufe, aus pasteurisierter Milch'
  const title = (element: ReactElement) => {
    render(<ListGroup>{element}</ListGroup>)
    return screen.getByText(long)
  }

  it('Standard: einzeilig gekürzt wie bisher', () => {
    const el = title(<ListRow title={long} />)
    expect(el).toHaveClass('block', 'truncate', 'text-body', 'text-label')
    expect(el).not.toHaveClass('line-clamp-2')
  })

  it('titleLines={1} entspricht dem Standard', () => {
    expect(title(<ListRow title={long} titleLines={1} />)).toHaveClass('block', 'truncate')
  })

  it('titleLines={2}: Umbruch mit Kürzung nach zwei Zeilen; Untertitel bleibt einzeilig', () => {
    const el = title(<ListRow title={long} titleLines={2} subtitle="100 g" destructive />)
    expect(el).toHaveClass('line-clamp-2', 'break-words', 'text-body', 'text-danger')
    // „block“ würde das display von line-clamp überschreiben
    expect(el).not.toHaveClass('truncate')
    expect(el).not.toHaveClass('block')
    expect(screen.getByText('100 g')).toHaveClass('block', 'truncate')
  })
})

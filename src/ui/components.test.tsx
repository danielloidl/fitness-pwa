import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Badge } from './Badge'
import { Button } from './Button'
import { EmptyState } from './EmptyState'
import { IconButton } from './IconButton'
import { LineChart } from './LineChart'
import { ListGroup, ListRow } from './ListGroup'
import { Notice } from './Notice'
import { formatUnit, formatValue } from './format'

describe('Button / IconButton', () => {
  it('ruft onClick auf und hat die Mindestgröße 44 pt (min-h-11)', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Speichern</Button>)
    const b = screen.getByRole('button', { name: 'Speichern' })
    expect(b).toHaveClass('min-h-11')
    await user.click(b)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('deaktivierter Button löst nichts aus; IconButton hat Label und 44×44-Klassen', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<><Button disabled onClick={onClick}>Aus</Button><IconButton label="Hinzufügen" onClick={onClick}>+</IconButton></>)
    await user.click(screen.getByRole('button', { name: 'Aus' }))
    expect(onClick).not.toHaveBeenCalled()
    const icon = screen.getByRole('button', { name: 'Hinzufügen' })
    expect(icon).toHaveClass('min-h-11', 'min-w-11')
    await user.click(icon)
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

describe('ListGroup / ListRow', () => {
  it('Zeile mit onClick ist ein Button (mind. 44 pt) und löst aus; ohne onClick nur Anzeige', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(
      <ListGroup>
        <ListRow title="Bankdrücken" subtitle="Brust" onClick={onClick} />
        <ListRow title="Gewicht" value={formatUnit(82.5, 'kg')} />
      </ListGroup>,
    )
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    const row = screen.getByRole('button', { name: /Bankdrücken/ })
    expect(row).toHaveClass('min-h-11')
    await user.click(row)
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(screen.getByText('82,5 kg', { normalizer: (s) => s })).toBeInTheDocument()
    expect(screen.getAllByRole('button')).toHaveLength(1)
  })
})

describe('ListRow mit trailing', () => {
  it('die Trennlinie hängt am Listenelement (läuft unter dem trailing-Element bis zum Zeilenende), nicht an der Tippfläche', () => {
    render(
      <ListGroup>
        <ListRow title="Push A" onClick={() => undefined} trailing={<button type="button">Starten</button>} />
        <ListRow title="Letzte" />
      </ListGroup>,
    )
    const [first, last] = screen.getAllByRole('listitem') as [HTMLElement, HTMLElement]
    expect(first).toHaveClass('after:right-0', 'after:border-b', 'last:after:hidden')
    expect(last).toHaveClass('last:after:hidden') // greift per :last-child nur bei der letzten Zeile
    expect(first.lastElementChild).toHaveTextContent('Starten')
    for (const el of [screen.getByRole('button', { name: /Push A/ }), screen.getByRole('button', { name: 'Starten' }).parentElement!]) {
      expect(el.className).not.toMatch(/after:/)
    }
  })
})

describe('EmptyState', () => {
  it('zeigt Titel, Text und löst die Aktion aus; Fehlerzustand ist ein Alert', async () => {
    const user = userEvent.setup()
    const onAction = vi.fn()
    const { rerender } = render(<EmptyState title="Noch keine Übungen" text="Lege deine erste Übung an." actionLabel="Übung anlegen" onAction={onAction} />)
    expect(screen.getByRole('heading', { name: 'Noch keine Übungen' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Übung anlegen' }))
    expect(onAction).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    rerender(<EmptyState tone="error" title="Import fehlgeschlagen" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Import fehlgeschlagen')
  })

  it('zeigt ohne Aktion keinen Button (auch nicht, wenn nur das Label gesetzt ist)', () => {
    const { rerender } = render(<EmptyState title="Noch leer" />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    rerender(<EmptyState title="Noch leer" actionLabel="Anlegen" />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('Notice / Badge', () => {
  it('Fehler werden als alert angekündigt, Info/Erfolg als status', () => {
    const { rerender } = render(<Notice tone="error">Fehler</Notice>)
    expect(screen.getByRole('alert')).toHaveTextContent('Fehler')
    rerender(<Notice tone="success">Gespeichert</Notice>)
    expect(screen.getByRole('status')).toHaveTextContent('Gespeichert')
    rerender(<Notice>Info</Notice>)
    expect(screen.getByRole('status')).toHaveTextContent('Info')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('Badge nutzt für warning/success/danger die Kontrast-Token statt fester Farben', () => {
    render(<><Badge tone="warning">W</Badge><Badge tone="success">S</Badge><Badge tone="danger">D</Badge></>)
    expect(screen.getByText('W')).toHaveClass('bg-warning', 'text-on-warning')
    expect(screen.getByText('S')).toHaveClass('bg-success', 'text-on-success')
    expect(screen.getByText('D')).toHaveClass('bg-danger', 'text-on-danger')
  })
})

describe('Zahlenformat', () => {
  it('formatValue: deutsches Format mit höchstens einer Nachkommastelle', () => {
    expect(formatValue(1840)).toBe('1.840')
    expect(formatValue(81.5)).toBe('81,5')
    expect(formatValue(82.25)).toBe('82,3')
  })

  it('formatUnit: geschütztes Leerzeichen zwischen Zahl und Einheit', () => {
    expect(formatUnit(82.5, 'kg')).toBe('82,5 kg')
    expect(formatUnit(1840, 'kcal')).toBe('1.840 kcal')
  })
})

describe('LineChart', () => {
  it('zeigt bei weniger als 2 Punkten den Leerzustand statt des Diagramms', () => {
    const { rerender } = render(<LineChart data={[]} unit="kg" />)
    expect(screen.getByText(/mindestens zwei Einträge/)).toBeInTheDocument()
    rerender(<LineChart data={[{ x: '01.11.', y: 80 }]} unit="kg" emptyText="Noch zu wenig Werte." />)
    expect(screen.getByText('Noch zu wenig Werte.')).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('beschreibt das Diagramm mit Daten für Screenreader (letzter Wert, Einheit)', () => {
    render(<LineChart data={[{ x: '01.11.', y: 82 }, { x: '08.11.', y: 81.5 }]} unit="kg" label="Körpergewicht" />)
    expect(screen.getByRole('img', { name: 'Körpergewicht: 2 Werte, zuletzt 81,5 kg am 08.11.' })).toBeInTheDocument()
  })
})

import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { NumberField, parseDecimal } from './NumberField'
import { SegmentedControl, Select } from './Select'
import { TextField } from './TextField'

describe('parseDecimal', () => {
  it.each([
    ['82,5', 82.5],
    ['82.5', 82.5],
    [' 100 ', 100],
    ['0,25', 0.25],
    ['0', 0],
    ['82.', 82],
    ['.5', 0.5],
    ['-3', -3],
    ['', null],
    ['abc', null],
    ['1,2,3', null],
    ['-', null],
    ['.', null],
    ['1.234,5', null], // Tausenderpunkte werden nicht unterstützt
  ])('%j → %s', (input, expected) => {
    expect(parseDecimal(input)).toBe(expected)
  })
})

describe('TextField / NumberField', () => {
  it('verknüpft Label, Einheit und Fehlertext mit dem Feld', () => {
    render(<TextField label="Gewicht" unit="kg" value="" onChange={() => {}} error="Bitte eine Zahl eingeben." />)
    const input = screen.getByLabelText('Gewicht')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('Bitte eine Zahl eingeben.')
    expect(screen.getByText('kg')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Bitte eine Zahl eingeben.')
  })

  it('zeigt einen Hinweis ohne Fehlerzustand: kein aria-invalid, kein Alert, aber beschrieben', () => {
    render(<TextField label="Name" value="" onChange={() => {}} hint="Wird in der Liste angezeigt." />)
    const input = screen.getByLabelText('Name')
    expect(input).not.toHaveAttribute('aria-invalid')
    expect(input).toHaveAccessibleDescription('Wird in der Liste angezeigt.')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('zeigt bei Fehler und Hinweis nur den Fehler', () => {
    render(<TextField label="Name" value="" onChange={() => {}} hint="Hinweis" error="Fehler" />)
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Fehler')
    expect(screen.queryByText('Hinweis')).not.toBeInTheDocument()
  })

  it('NumberField nutzt die Dezimaltastatur und meldet Eingaben', async () => {
    const user = userEvent.setup()
    function Harness() {
      const [v, setV] = useState('')
      return <NumberField label="Gewicht" value={v} onChange={setV} />
    }
    render(<Harness />)
    const input = screen.getByLabelText('Gewicht')
    expect(input).toHaveAttribute('inputmode', 'decimal')
    await user.type(input, '82,5')
    expect(input).toHaveValue('82,5')
  })
})

describe('Select', () => {
  const options = [
    { value: 'brust', label: 'Brust' },
    { value: 'beine', label: 'Beine' },
  ]

  it('verknüpft das Label, meldet den gewählten Wert und zeigt einen Chevron', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const { container } = render(<Select label="Muskelgruppe" value="brust" onChange={onChange} options={options} />)
    const select = screen.getByLabelText('Muskelgruppe')
    expect(select).toHaveValue('brust')
    expect(container.querySelector('svg')).toBeInTheDocument()
    await user.selectOptions(select, 'Beine')
    expect(onChange).toHaveBeenCalledWith('beine')
  })
})

describe('SegmentedControl', () => {
  const options = [
    { value: 'g', label: 'g' },
    { value: 'kg', label: 'kg' },
    { value: 'kcal', label: 'kcal' },
  ]

  it('wählt per Tippen; inaktive Optionen sind aria-checked=false', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<SegmentedControl label="Einheit" value="g" onChange={onChange} options={options} />)
    expect(screen.getByRole('radio', { name: 'g' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'kg' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('radio', { name: 'kcal' })).toHaveAttribute('aria-checked', 'false')
    await user.click(screen.getByRole('radio', { name: 'kg' }))
    expect(onChange).toHaveBeenCalledWith('kg')
  })

  it('Roving-Tabindex: nur die aktive Option ist per Tab erreichbar', () => {
    render(<SegmentedControl label="Einheit" value="kg" onChange={() => {}} options={options} />)
    expect(screen.getByRole('radio', { name: 'kg' })).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('radio', { name: 'g' })).toHaveAttribute('tabindex', '-1')
    expect(screen.getByRole('radio', { name: 'kcal' })).toHaveAttribute('tabindex', '-1')
  })

  it('Pfeiltasten wählen die nächste/vorige Option (mit Umlauf), Home/End springen, Fokus folgt', async () => {
    const user = userEvent.setup()
    function Harness() {
      const [v, setV] = useState('g')
      return <SegmentedControl label="Einheit" value={v} onChange={setV} options={options} />
    }
    render(<Harness />)
    await user.tab()
    expect(screen.getByRole('radio', { name: 'g' })).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: 'kg' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'kg' })).toHaveFocus()
    await user.keyboard('{ArrowLeft}{ArrowLeft}') // kg → g → (Umlauf) kcal
    expect(screen.getByRole('radio', { name: 'kcal' })).toBeChecked()
    await user.keyboard('{ArrowDown}{ArrowDown}') // kcal → (Umlauf) g → kg
    expect(screen.getByRole('radio', { name: 'kg' })).toBeChecked()
    await user.keyboard('{ArrowUp}') // kg → g
    expect(screen.getByRole('radio', { name: 'g' })).toBeChecked()
    await user.keyboard('{ArrowUp}') // g → (Umlauf) kcal
    expect(screen.getByRole('radio', { name: 'kcal' })).toBeChecked()
    await user.keyboard('{ArrowRight}') // von der letzten Option vorwärts → g
    expect(screen.getByRole('radio', { name: 'g' })).toBeChecked()
    await user.keyboard('{End}{Home}')
    expect(screen.getByRole('radio', { name: 'g' })).toBeChecked()
    await user.keyboard('{End}')
    expect(screen.getByRole('radio', { name: 'kcal' })).toHaveFocus()
  })
})

import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Avatar } from './Avatar'
import { Badge } from './Badge'
import { Button } from './Button'
import { CalorieRing } from './CalorieRing'
import { Card } from './Card'
import { MacroBar } from './MacroBar'
import { barState, dayLabel, RING_CIRCUMFERENCE, ringState, weekDays } from './progressMath'
import { WeekStrip } from './WeekStrip'

describe('ringState / barState / weekDays (reine Logik)', () => {
  it('unter dem Ziel: Anteil, Rest und dashoffset', () => {
    const s = ringState(600, 2400)
    expect(s).toMatchObject({ consumed: 600, goal: 2400, fraction: 0.25, over: false, remaining: 1800, excess: 0 })
    expect(s.dashOffset).toBeCloseTo(RING_CIRCUMFERENCE * 0.75, 6)
    expect(RING_CIRCUMFERENCE).toBeCloseTo(508.94, 2)
  })

  it('genau am Ziel ist nicht „über“; ein kcal darüber schon, der Ring bleibt voll', () => {
    expect(ringState(2400, 2400)).toMatchObject({ over: false, fraction: 1, remaining: 0, excess: 0, dashOffset: 0 })
    expect(ringState(2401, 2400)).toMatchObject({ over: true, fraction: 1, remaining: 0, excess: 1, dashOffset: 0 })
  })

  it('rundet auf ganze kcal, bevor verglichen wird', () => {
    expect(ringState(2400.4, 2400)).toMatchObject({ consumed: 2400, over: false })
    expect(ringState(68.6, 100.5)).toMatchObject({ consumed: 69, goal: 101, remaining: 32 })
  })

  it.each([undefined, null, 0, -5, Number.NaN, Number.POSITIVE_INFINITY])('Ziel %s gilt als „kein Ziel“', (goal) => {
    expect(ringState(972, goal)).toMatchObject({ goal: null, fraction: 0, over: false })
  })

  it('negative oder unendliche Menge zählt als 0', () => {
    expect(ringState(-3, 100).consumed).toBe(0)
    expect(ringState(Number.POSITIVE_INFINITY, 100).consumed).toBe(0)
  })

  it('barState: Prozent gedeckelt, „über“ erst oberhalb des Ziels, ohne Ziel null', () => {
    expect(barState(94, 150)!.percent).toBeCloseTo(62.667, 2)
    expect(barState(70, 70)).toEqual({ percent: 100, over: false, goal: 70 })
    expect(barState(82, 70)).toEqual({ percent: 100, over: true, goal: 70 })
    expect(barState(-1, 70)!.percent).toBe(0)
    expect(barState(5, 0)).toBeNull()
    expect(barState(5, undefined)).toBeNull()
  })

  it('weekDays: Montag bis Sonntag, auch für einen Sonntag, über Monats-/Jahresgrenzen und die Zeitumstellung', () => {
    expect(weekDays('2026-11-25')).toEqual(['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'])
    expect(weekDays('2026-11-29')[0]).toBe('2026-11-23')
    expect(weekDays('2026-11-23')[0]).toBe('2026-11-23')
    expect(weekDays('2027-01-01')).toContain('2026-12-28')
    expect(weekDays('2026-03-29')).toEqual(['2026-03-23', '2026-03-24', '2026-03-25', '2026-03-26', '2026-03-27', '2026-03-28', '2026-03-29'])
    expect(dayLabel('2026-11-23')).toBe('Montag, 23. November')
  })
})

describe('CalorieRing', () => {
  const ring = () => screen.getByRole('img')
  const exact = { normalizer: (s: string) => s }

  it('unter dem Ziel: aria-label mit allen drei Zahlen (deutsch), Mitte = verbleibend, Gegessen und Ziel sichtbar', () => {
    const { container } = render(<CalorieRing consumed={972} goal={2400} />)
    expect(ring()).toHaveAccessibleName('972 von 2.400 kcal gegessen, 1.428 übrig')
    expect(within(ring()).getByText('1.428', exact)).toBeInTheDocument()
    expect(within(ring()).getByText('kcal übrig')).toBeInTheDocument()
    expect(container).toHaveTextContent('Gegessen 972')
    expect(container).toHaveTextContent('Ziel 2.400')
    const progress = screen.getByTestId('ring-progress')
    expect(progress).toHaveAttribute('stroke', 'var(--c-ring)')
    expect(Number(progress.getAttribute('stroke-dashoffset'))).toBeCloseTo(RING_CIRCUMFERENCE * (1 - 972 / 2400), 4)
    expect(progress.getAttribute('class')).toContain('motion-safe:animate-ring-in')
    expect(progress.getAttribute('class')!.split(' ').filter((c) => /animate|transition|duration/.test(c) && !c.startsWith('motion-safe:'))).toEqual([])
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('über dem Ziel: „+120“ und „kcal über Ziel“ in Fehlerfarbe, Ring voll in Gefahrenfarbe, Text im aria-label', () => {
    render(<CalorieRing consumed={2520} goal={2400} />)
    expect(ring()).toHaveAccessibleName('2.520 von 2.400 kcal gegessen, 120 über Ziel')
    expect(screen.getByText('+120')).toHaveClass('text-danger')
    expect(screen.getByText('kcal über Ziel')).toHaveClass('text-danger')
    expect(screen.getByTestId('ring-progress')).toHaveAttribute('stroke', 'var(--c-danger)')
    expect(screen.getByTestId('ring-progress')).toHaveAttribute('stroke-dashoffset', '0')
  })

  it('ohne Ziel: nur Spur, Mitte „kcal gegessen“, Aktion „Ziel festlegen“ außerhalb des Bildes', async () => {
    const user = userEvent.setup()
    const onSetGoal = vi.fn()
    render(<CalorieRing consumed={972} onSetGoal={onSetGoal} />)
    expect(ring()).toHaveAccessibleName('972 kcal gegessen, kein Ziel festgelegt')
    expect(screen.getByText('kcal gegessen')).toBeInTheDocument()
    expect(screen.getByTestId('ring-track')).toBeInTheDocument()
    expect(screen.queryByTestId('ring-progress')).not.toBeInTheDocument()
    expect(screen.queryByText(/Gegessen/)).not.toBeInTheDocument()
    const button = screen.getByRole('button', { name: 'Ziel festlegen' })
    expect(ring()).not.toContainElement(button)
    expect(button).toHaveClass('min-h-11')
    await user.click(button)
    expect(onSetGoal).toHaveBeenCalledTimes(1)
  })

  it('bei 0 gegessen kein Fortschrittspunkt', () => {
    render(<CalorieRing consumed={0} goal={2000} />)
    expect(screen.queryByTestId('ring-progress')).not.toBeInTheDocument()
  })
})

describe('MacroBar', () => {
  const exact = { normalizer: (s: string) => s }

  it('progressbar mit Name und Werten; Wert auch als Text; Balken in Makrofarbe', () => {
    render(<MacroBar label="Eiweiß" macro="protein" value={94} goal={150} />)
    const bar = screen.getByRole('progressbar', { name: 'Eiweiß' })
    expect(bar).toHaveAttribute('aria-valuenow', '94')
    expect(bar).toHaveAttribute('aria-valuemax', '150')
    expect(bar).toHaveAttribute('aria-valuetext', '94 von 150\u00a0g')
    expect(screen.getByText('94 / 150\u00a0g', exact)).toBeInTheDocument()
    const fill = bar.firstElementChild as HTMLElement
    expect(fill).toHaveClass('bg-protein')
    expect(parseFloat(fill.style.width)).toBeCloseTo(62.667, 2)
    expect(screen.queryByText('über Ziel')).not.toBeInTheDocument()
  })

  it('über dem Ziel: gedeckelt bei 100 %, Hinweistext, aria-valuenow nicht über max', () => {
    render(<MacroBar label="Fett" macro="fat" value={82} goal={70} />)
    const bar = screen.getByRole('progressbar', { name: 'Fett' })
    expect(bar).toHaveAttribute('aria-valuenow', '70')
    expect(bar).toHaveAttribute('aria-valuetext', '82 von 70\u00a0g, über Ziel')
    expect((bar.firstElementChild as HTMLElement).style.width).toBe('100%')
    expect(screen.getByText('über Ziel')).toBeInTheDocument()
  })

  it('ohne Ziel: nur der Wert, kein Balken', () => {
    render(<MacroBar label="Kohlenhydrate" macro="carbs" value={116} />)
    expect(screen.getByText('116\u00a0g', exact)).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })
})

describe('WeekStrip', () => {
  function setup() {
    const onSelect = vi.fn()
    render(
      <WeekStrip selected="2026-11-23" today="2026-11-25" marked={['2026-11-24']} onSelect={onSelect} isDisabled={(d) => d > '2026-11-27'} />,
    )
    return { onSelect, days: screen.getAllByRole('button') }
  }

  it('7 Tage Mo–So als Buttons ≥ 44 px; gewählt = aria-pressed, heute = aria-current', () => {
    const { days } = setup()
    expect(days).toHaveLength(7)
    for (const d of days) expect(d).toHaveClass('min-h-11', 'min-w-11')
    expect(days.map((d) => d.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false', 'false', 'false', 'false', 'false'])
    expect(days.map((d) => d.getAttribute('aria-current'))).toEqual([null, null, 'date', null, null, null, null])
    expect(days[0]).toHaveAccessibleName('Montag, 23. November')
    expect(days[2]).toHaveAccessibleName('Mittwoch, 25. November, heute')
    expect(days[2]!.querySelector('.bg-accent-fill')).not.toBeNull()
    expect(days[0]!.querySelector('.ring-accent')).not.toBeNull()
  })

  it('Punkt nur an Tagen mit Einträgen, auch im Namen genannt', () => {
    const { days } = setup()
    expect(screen.getAllByTestId('week-dot')).toHaveLength(1)
    expect(days[1]).toContainElement(screen.getByTestId('week-dot'))
    expect(days[1]).toHaveAccessibleName('Dienstag, 24. November, mit Einträgen')
  })

  it('Tippen meldet das Datum; gesperrte Tage melden nichts', async () => {
    const user = userEvent.setup()
    const { onSelect, days } = setup()
    await user.click(days[3]!)
    expect(onSelect).toHaveBeenLastCalledWith('2026-11-26')
    expect(days[6]).toBeDisabled()
    await user.click(days[6]!)
    expect(onSelect).toHaveBeenCalledTimes(1)
  })
})

describe('Avatar, Card, Button, Badge', () => {
  it('Avatar zeigt die Initiale (auch Umlaut), ist dekorativ', () => {
    const { container, rerender } = render(<Avatar name="  äpfel" />)
    expect(container.firstElementChild).toHaveTextContent('Ä')
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    rerender(<Avatar name="" />)
    expect(container.firstElementChild).toHaveTextContent('?')
    rerender(<Avatar><svg data-testid="icon" /></Avatar>)
    expect(screen.getByTestId('icon')).toBeInTheDocument()
  })

  it('Card mit Kopf: Titel und Aktion; ohne Kopf keine Überschrift', () => {
    const { rerender } = render(<Card hero heading="Heute" action={<button type="button">Ziel ändern</button>}>Inhalt</Card>)
    expect(screen.getByRole('heading', { name: 'Heute' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ziel ändern' })).toBeInTheDocument()
    expect(screen.getByText('Inhalt')).toHaveClass('p-5', 'rounded-card')
    rerender(<Card>Nur Inhalt</Card>)
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
    expect(screen.getByText('Nur Inhalt')).toHaveClass('p-4')
  })

  it.each([
    ['primary', ['bg-accent-fill', 'text-on-accent']],
    ['soft', ['bg-accent-soft', 'text-on-accent-soft']],
    ['secondary', ['bg-accent-soft', 'text-on-accent-soft']],
    ['gray', ['bg-card-2', 'text-label']],
    ['text', ['text-accent']],
    ['destructive', ['text-danger']],
  ] as const)('Button %s: Pill mit den Tokens der Variante, Tippfläche 44 px', (variant, classes) => {
    render(<Button variant={variant}>Aktion</Button>)
    expect(screen.getByRole('button')).toHaveClass('rounded-pill', 'min-h-11', ...classes)
  })

  it('großer Button erreicht 52 px über Innenabstand und behält min-h-11', () => {
    render(<Button size="large">Los</Button>)
    expect(screen.getByRole('button')).toHaveClass('min-h-11', 'py-[15px]')
  })

  it('Badge „run“ getönt, „record“ mit Pokal-Icon auf Warnfläche', () => {
    render(<><Badge tone="run">Läuft</Badge><Badge tone="record">Rekord</Badge></>)
    expect(screen.getByText('Läuft')).toHaveClass('bg-accent-soft', 'text-on-accent-soft', 'rounded-pill')
    expect(screen.getByText('Läuft').querySelector('svg')).toBeNull()
    expect(screen.getByText('Rekord')).toHaveClass('bg-warning', 'text-on-warning')
    expect(screen.getByText('Rekord').querySelector('svg')).not.toBeNull()
  })
})

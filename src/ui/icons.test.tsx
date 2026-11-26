import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, PlayIcon } from '.'

describe('Icons für M3', () => {
  const icons = { PlayIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon }

  it.each(Object.entries(icons))('%s: exportiert über src/ui, dekoratives SVG in currentColor', (_name, Icon) => {
    const { container } = render(<Icon />)
    const svg = container.querySelector('svg')!
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveAttribute('stroke', 'currentColor')
    expect(svg).toHaveAttribute('viewBox', '0 0 24 24')
    expect(svg).toHaveAttribute('width', '24')
    expect(svg.querySelector('path')!.getAttribute('d')).toMatch(/^[Mm]/)
  })

  it('vier verschiedene Formen; Größe und Klasse lassen sich überschreiben', () => {
    const paths = Object.values(icons).map((Icon) => render(<Icon />).container.querySelector('path')!.getAttribute('d'))
    expect(new Set(paths).size).toBe(4)
    const svg = render(<PlayIcon width={16} height={16} className="text-accent" />).container.querySelector('svg')!
    expect(svg).toHaveAttribute('width', '16')
    expect(svg).toHaveClass('text-accent')
  })
})

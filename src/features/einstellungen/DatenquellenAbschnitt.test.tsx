import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DatenquellenAbschnitt } from './DatenquellenAbschnitt'
import EinstellungenPage from './EinstellungenPage'
import ausgelassen from '../../data/bls/bls-ausgelassen.json'

describe('Datenquellen (CC BY 4.0)', () => {
  it('nennt Herausgeber, Version, Jahr, DOI, Lizenz, Änderungsvermerk und den Hinweis auf Durchschnittswerte', () => {
    render(<DatenquellenAbschnitt />)
    const box = screen.getByTestId('datenquellen')
    expect(screen.getByRole('heading', { name: 'Datenquellen' })).toBeInTheDocument()
    expect(box).toHaveTextContent('Bundeslebensmittelschlüssel (BLS), Version 4.0')
    expect(box).toHaveTextContent('Max Rubner-Institut (2025), Karlsruhe')
    expect(box).toHaveTextContent('Veränderte Fassung: Aus dem BLS wurden Name, Energie (kcal), Protein, Fett und Kohlenhydrate übernommen')
    expect(box).toHaveTextContent('50 Einträge ohne Zahlenwert bei Protein oder Fett sind nicht enthalten')
    expect(box).toHaveTextContent('Durchschnittswerte')
    expect(box).toHaveTextContent('Keine Billigung durch das Max Rubner-Institut')
  })

  it('nennt den Copyright-Vermerk des Herausgebers und verlinkt das Material (CC BY 3.1.1.a)', () => {
    render(<DatenquellenAbschnitt />)
    expect(screen.getByTestId('datenquellen')).toHaveTextContent('© 2005–2026 Max Rubner-Institut (MRI), Standort Karlsruhe')
    const material = screen.getByRole('link', { name: 'blsdb.de' })
    expect(material).toHaveAttribute('href', 'https://blsdb.de')
    expect(material).toHaveAttribute('target', '_blank')
    expect(material.getAttribute('rel')).toContain('noopener')
  })

  it('die genannte Zahl ausgelassener Einträge entspricht der Datei bls-ausgelassen.json (nicht hartkodiert verglichen)', () => {
    render(<DatenquellenAbschnitt />)
    expect(Array.isArray(ausgelassen)).toBe(true)
    expect(screen.getByTestId('datenquellen')).toHaveTextContent(`${(ausgelassen as unknown[]).length} Einträge ohne Zahlenwert bei Protein oder Fett sind nicht enthalten`)
  })

  it('DOI und Lizenz sind normale Links (neuer Tab, noopener, kein Script)', () => {
    render(<DatenquellenAbschnitt />)
    const doi = screen.getByRole('link', { name: '10.25826/Data20251217-134202-0' })
    expect(doi).toHaveAttribute('href', 'https://doi.org/10.25826/Data20251217-134202-0')
    const lizenz = screen.getByRole('link', { name: 'CC BY 4.0' })
    expect(lizenz).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/deed.de')
    for (const a of [doi, lizenz]) {
      expect(a).toHaveAttribute('target', '_blank')
      expect(a.getAttribute('rel')).toContain('noopener')
      expect(a).toHaveClass('min-h-11')
    }
  })

  it('die Einstellungen-Seite zeigt den Abschnitt', async () => {
    render(<EinstellungenPage />)
    const box = await screen.findByTestId('datenquellen')
    expect(within(box).getByText(/Lebensmittelliste/)).toBeInTheDocument()
    expect(box).toHaveTextContent('CC BY 4.0')
  })
})

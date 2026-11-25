import { Card, SectionHeader } from '../../ui'

const LINK_CLASS = 'pressable inline-flex min-h-11 items-center text-accent underline'

/**
 * Quellenangabe der eingebauten Lebensmittelliste (CC BY 4.0: Herausgeber, Version, DOI, Lizenz mit Link, Änderungsvermerk).
 * Texte nach docs/datenquelle-bls.md. Links sind normale Links (öffnen in einem neuen Tab; die App selbst lädt nichts nach).
 */
export function DatenquellenAbschnitt() {
  return (
    <>
      <SectionHeader>Datenquellen</SectionHeader>
      <Card className="mx-4" data-testid="datenquellen">
        <p className="text-body font-semibold">Lebensmittelliste</p>
        <p className="mt-1 text-callout">
          Nährwerte: Bundeslebensmittelschlüssel (BLS), Version 4.0, Deutsche Nährstoffdatenbank. Herausgeber: Max Rubner-Institut (2025), Karlsruhe.
        </p>
        <p className="mt-1 text-callout">© 2005–2026 Max Rubner-Institut (MRI), Standort Karlsruhe</p>
        <p className="text-callout">
          Material:{' '}
          <a href="https://blsdb.de" target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
            blsdb.de
          </a>
        </p>
        <p className="text-callout">
          DOI:{' '}
          <a href="https://doi.org/10.25826/Data20251217-134202-0" target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
            10.25826/Data20251217-134202-0
          </a>
        </p>
        <p className="text-callout">
          Lizenz:{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/deed.de" target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
            CC BY 4.0
          </a>
        </p>
        <p className="mt-1 text-callout">
          Veränderte Fassung: Aus dem BLS wurden Name, Energie (kcal), Protein, Fett und Kohlenhydrate übernommen und in ein kompaktes Format umgewandelt;
          50 Einträge ohne Zahlenwert bei Protein oder Fett sind nicht enthalten. Die Zahlenwerte wurden nicht gerundet oder umgerechnet.
        </p>
        <p className="mt-2 text-footnote text-label-2">
          Die Werte sind Durchschnittswerte und ersetzen keine Ernährungsberatung. Das Material wird ohne Gewähr bereitgestellt (Haftungsausschluss der Lizenz). Keine Billigung durch das Max Rubner-Institut.
        </p>
      </Card>
    </>
  )
}

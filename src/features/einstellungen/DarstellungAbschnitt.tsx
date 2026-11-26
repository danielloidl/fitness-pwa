import { Card, SectionHeader, SegmentedControl, THEME_OPTIONS, useTheme } from '../../ui'

/** Abschnitt „Darstellung“ (K23): Hell (Standard), Dunkel oder wie das System. Gilt sofort und bleibt gespeichert. */
export function DarstellungAbschnitt() {
  const { theme, setTheme } = useTheme()
  return (
    <>
      <SectionHeader>Darstellung</SectionHeader>
      <Card className="mx-4">
        <SegmentedControl label="Darstellung" value={theme} onChange={setTheme} options={THEME_OPTIONS} />
        <p className="mt-2 text-footnote text-label-2">„System“ folgt der Einstellung deines Geräts.</p>
      </Card>
    </>
  )
}

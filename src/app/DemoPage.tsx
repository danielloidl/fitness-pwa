import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Badge, Button, Card, ConfirmDialog, EmptyState, IconButton, LineChart, ListGroup, ListRow, Notice,
  NumberField, Page, formatUnit, PlusIcon, SectionHeader, SegmentedControl, Select, Sheet, TextField, AlertIcon, ChartIcon,
} from '../ui'

// Demo-Ansicht aller Komponenten unter /demo (nicht in der Tab-Bar). Zum Prüfen des Designs.
// Query-Parameter ?sheet=1 / ?confirm=1 öffnen Sheet bzw. Dialog direkt (für Screenshots).
const punkte = [
  { x: '01.11.', y: 82.4 }, { x: '04.11.', y: 82.1 }, { x: '07.11.', y: 82.6 },
  { x: '10.11.', y: 81.8 }, { x: '13.11.', y: 81.5 }, { x: '16.11.', y: 81.9 }, { x: '19.11.', y: 81.2 },
]

export default function DemoPage() {
  const [params] = useSearchParams()
  const [sheet, setSheet] = useState(params.get('sheet') === '1')
  const [confirm, setConfirm] = useState(params.get('confirm') === '1')
  const [name, setName] = useState('Bankdrücken')
  const [kg, setKg] = useState('82,5')
  const [gruppe, setGruppe] = useState('brust')
  const [modus, setModus] = useState('kg')

  return (
    <Page title="Demo" trailing={<IconButton label="Sheet öffnen" onClick={() => setSheet(true)}><PlusIcon /></IconButton>}>
      <SectionHeader>Listen</SectionHeader>
      <ListGroup footer="Tippen zum Bearbeiten">
        <ListRow title="Bankdrücken" subtitle="Brust" value={formatUnit(82.5, 'kg')} onClick={() => setSheet(true)} />
        <ListRow title="Kniebeuge" subtitle="Beine" value={formatUnit(100, 'kg')} onClick={() => setSheet(true)} />
        <ListRow title="Alles löschen" destructive onClick={() => setConfirm(true)} />
      </ListGroup>

      <SectionHeader>Karte & Badge</SectionHeader>
      <div className="mx-4">
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-title-2 font-bold">{formatUnit(1840, 'kcal')}</span>
            <Badge tone="warning">Neuer Rekord</Badge>
          </div>
          <p className="mt-1 text-callout text-label-2">Eiweiß {formatUnit(120, 'g')} · Kohlenhydrate {formatUnit(200, 'g')} · Fett {formatUnit(60, 'g')}</p>
        </Card>
      </div>

      <SectionHeader>Buttons</SectionHeader>
      <div className="mx-4 space-y-2">
        <Button fullWidth size="large">Speichern</Button>
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1">Abbrechen</Button>
          <Button variant="destructive" className="flex-1">Löschen</Button>
        </div>
      </div>

      <SectionHeader>Eingaben</SectionHeader>
      <div className="mx-4">
        <TextField label="Name" value={name} onChange={setName} />
        <NumberField label="Gewicht" unit="kg" value={kg} onChange={setKg} />
        <NumberField label="Wiederholungen" value="" onChange={() => {}} error="Bitte eine Zahl eingeben." />
        <Select label="Muskelgruppe" value={gruppe} onChange={setGruppe} options={[{ value: 'brust', label: 'Brust' }, { value: 'beine', label: 'Beine' }]} />
        <SegmentedControl label="Einheit" value={modus} onChange={setModus} options={[{ value: 'kg', label: 'kg' }, { value: 'g', label: 'g' }, { value: 'kcal', label: 'kcal' }]} />
      </div>

      <SectionHeader>Hinweise</SectionHeader>
      <div className="space-y-2">
        <Notice tone="success">Training gespeichert.</Notice>
        <Notice tone="error">Die Datei konnte nicht gelesen werden.</Notice>
      </div>

      <SectionHeader>Diagramm</SectionHeader>
      <div className="mx-4 space-y-3">
        <LineChart data={punkte} unit="kg" label="Körpergewicht" />
        <LineChart data={punkte.slice(0, 1)} unit="kg" height={120} />
      </div>

      <SectionHeader>Leer- und Fehlerzustand</SectionHeader>
      <EmptyState icon={<ChartIcon width={56} height={56} />} title="Noch keine Übungen" text="Lege deine erste Übung an, um Trainings zu loggen." actionLabel="Übung anlegen" onAction={() => setSheet(true)} />
      <EmptyState tone="error" icon={<AlertIcon width={56} height={56} />} title="Import fehlgeschlagen" text="Die Datei ist keine gültige Sicherung. Es wurden keine Daten verändert." />

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Neue Übung">
        <TextField label="Name" value={name} onChange={setName} />
        <NumberField label="Gewicht" unit="kg" value={kg} onChange={setKg} />
        <Button fullWidth size="large" onClick={() => setSheet(false)}>Speichern</Button>
      </Sheet>
      <ConfirmDialog open={confirm} title="Alles löschen?" message="Diese Aktion kann nicht rückgängig gemacht werden." confirmLabel="Löschen" destructive onConfirm={() => setConfirm(false)} onCancel={() => setConfirm(false)} />
    </Page>
  )
}

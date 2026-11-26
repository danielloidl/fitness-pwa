import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Avatar, Badge, Button, CalorieRing, Card, ConfirmDialog, EmptyState, IconButton, LineChart, ListGroup, ListRow, MacroBar, Notice,
  NumberField, Page, formatUnit, PlusIcon, SectionHeader, SegmentedControl, Select, Sheet, TextField, AlertIcon, ChartIcon,
  THEME_OPTIONS, useTheme, WeekStrip,
} from '../ui'

// Demo-Ansicht aller Komponenten unter /demo (nicht in der Tab-Bar, nur im Entwicklungsmodus). Zum Prüfen des Designs.
// Query-Parameter ?sheet=1 / ?confirm=1 öffnen Sheet bzw. Dialog direkt (für Screenshots).
const punkte = [
  { x: '01.11.', y: 82.4 }, { x: '04.11.', y: 82.1 }, { x: '07.11.', y: 82.6 },
  { x: '10.11.', y: 81.8 }, { x: '13.11.', y: 81.5 }, { x: '16.11.', y: 81.9 }, { x: '19.11.', y: 81.2 },
]

const HEUTE = '2026-11-25'

export default function DemoPage() {
  const [params] = useSearchParams()
  const [sheet, setSheet] = useState(params.get('sheet') === '1')
  const [confirm, setConfirm] = useState(params.get('confirm') === '1')
  const [name, setName] = useState('Bankdrücken')
  const [kg, setKg] = useState('82,5')
  const [gruppe, setGruppe] = useState('brust')
  const [tag, setTag] = useState('2026-11-23')
  const { theme, setTheme } = useTheme()

  return (
    <Page title="Demo" trailing={<IconButton label="Sheet öffnen" onClick={() => setSheet(true)}><PlusIcon /></IconButton>}>
      <div className="mx-4">
        <SegmentedControl label="Darstellung" value={theme} onChange={setTheme} options={THEME_OPTIONS} />
      </div>

      <SectionHeader>Woche</SectionHeader>
      <WeekStrip className="mx-4" selected={tag} today={HEUTE} marked={['2026-11-23', '2026-11-24', HEUTE]} onSelect={setTag} />

      <SectionHeader>Kalorien-Ring und Makros</SectionHeader>
      <div className="mx-4 space-y-3">
        <Card hero heading="Heute" action={<Button variant="text">Ziel ändern</Button>}>
          <CalorieRing consumed={972} goal={2400} />
          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-sep pt-4">
            <MacroBar label="Eiweiß" macro="protein" value={94} goal={150} />
            <MacroBar label="Kohlenhydrate" macro="carbs" value={116} goal={280} />
            <MacroBar label="Fett" macro="fat" value={82} goal={70} />
          </div>
        </Card>
        <Card hero>
          <CalorieRing consumed={2520} goal={2400} />
        </Card>
        <Card hero>
          <CalorieRing consumed={972} onSetGoal={() => setSheet(true)} />
        </Card>
      </div>

      <SectionHeader>Listen</SectionHeader>
      <ListGroup footer="Tippen zum Bearbeiten">
        <ListRow title="Haferflocken" subtitle="80 g" value={formatUnit(298, 'kcal')} leading={<Avatar name="Haferflocken" />} onClick={() => setSheet(true)} />
        <ListRow title="Magerquark" subtitle="250 g" value={formatUnit(168, 'kcal')} leading={<Avatar name="Magerquark" />} onClick={() => setSheet(true)} />
        <ListRow title="Tagessumme" value={formatUnit(1840, 'kcal')} />
        <ListRow title="Kniebeuge" value={formatUnit(100, 'kg')} />
        <ListRow title="Alles löschen" destructive onClick={() => setConfirm(true)} />
      </ListGroup>

      <SectionHeader>Badges</SectionHeader>
      <div className="mx-4 flex flex-wrap gap-2">
        <Badge>Neu</Badge>
        <Badge tone="run">Läuft</Badge>
        <Badge tone="record">Rekord</Badge>
        <Badge tone="warning">Hinweis</Badge>
        <Badge tone="success">Erledigt</Badge>
        <Badge tone="danger">Fehler</Badge>
      </div>

      <SectionHeader>Buttons</SectionHeader>
      <div className="mx-4 space-y-2">
        <Button fullWidth size="large">Speichern</Button>
        <Button fullWidth size="large" variant="soft">Aus Vorlage</Button>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="gray">Heute</Button>
          <Button variant="text">Alle anzeigen</Button>
          <Button variant="destructive">Löschen</Button>
          <IconButton label="Plus"><PlusIcon /></IconButton>
          <Button disabled>Aus</Button>
        </div>
      </div>

      <SectionHeader>Eingaben</SectionHeader>
      <div className="mx-4">
        <Card>
          <TextField label="Name" value={name} onChange={setName} />
          <NumberField label="Gewicht" unit="kg" value={kg} onChange={setKg} />
          <NumberField label="Wiederholungen" value="" onChange={() => {}} error="Bitte eine Zahl eingeben." />
          <Select label="Muskelgruppe" value={gruppe} onChange={setGruppe} options={[{ value: 'brust', label: 'Brust' }, { value: 'beine', label: 'Beine' }]} />
        </Card>
      </div>

      <SectionHeader>Hinweise</SectionHeader>
      <div className="space-y-2">
        <Notice tone="success">Training gespeichert.</Notice>
        <Notice tone="error">Die Datei konnte nicht gelesen werden.</Notice>
      </div>

      <SectionHeader>Diagramm</SectionHeader>
      <div className="mx-4 space-y-3">
        <LineChart data={punkte} unit="kg" label="Körpergewicht" area />
        <LineChart data={punkte.slice(0, 1)} unit="kg" height={120} />
      </div>

      <SectionHeader>Leer- und Fehlerzustand</SectionHeader>
      <EmptyState icon={<ChartIcon width={48} height={48} />} title="Noch keine Übungen" text="Lege deine erste Übung an, um Trainings zu loggen." actionLabel="Übung anlegen" onAction={() => setSheet(true)} />
      <EmptyState tone="error" icon={<AlertIcon width={48} height={48} />} title="Import fehlgeschlagen" text="Die Datei ist keine gültige Sicherung. Es wurden keine Daten verändert." />

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Neue Übung">
        <TextField label="Name" value={name} onChange={setName} />
        <NumberField label="Gewicht" unit="kg" value={kg} onChange={setKg} />
        <Button fullWidth size="large" onClick={() => setSheet(false)}>Speichern</Button>
      </Sheet>
      <ConfirmDialog open={confirm} title="Alles löschen?" message="Diese Aktion kann nicht rückgängig gemacht werden." confirmLabel="Löschen" destructive onConfirm={() => setConfirm(false)} onCancel={() => setConfirm(false)} />
    </Page>
  )
}

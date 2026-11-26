import type { WorkoutTemplate } from '../../types'
import { Button, ChevronRightIcon, SectionHeader } from '../../ui'
import { exerciseCountText } from './overview'

/** Vorlagen als waagrecht scrollende Karten (Tippen startet das Training); „Alle“ führt zur Vorlagenverwaltung. */
export function TemplateCards({
  templates,
  disabled,
  onStart,
  onShowAll,
}: {
  templates: WorkoutTemplate[]
  disabled: boolean
  onStart: (templateId: number) => void
  onShowAll: () => void
}) {
  return (
    <>
      <SectionHeader
        action={
          <Button variant="text" className="-my-2.5 -mr-3 gap-1" aria-label="Alle Vorlagen anzeigen" onClick={onShowAll}>
            Alle
            <ChevronRightIcon width={16} height={16} />
          </Button>
        }
      >
        Vorlagen
      </SectionHeader>
      {/* Innenabstand, damit Schatten und Fokusrahmen im Scroller nicht abgeschnitten werden */}
      <ul className="-my-2 flex list-none gap-3 overflow-x-auto px-4 py-2" aria-label="Vorlagen">
        {templates.map((t) => (
          <li key={t.id} className="flex shrink-0">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onStart(t.id)}
              aria-label={`Vorlage ${t.name} starten, ${exerciseCountText(t.items.length)}`}
              className="pressable min-h-11 w-40 rounded-card bg-card p-4 text-left shadow-card disabled:opacity-40"
            >
              <span className="block truncate text-headline">{t.name}</span>
              <span className="block text-footnote text-label-2">{exerciseCountText(t.items.length)}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

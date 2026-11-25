import { useEffect, useState } from 'react'
import { todayDateString } from '../../db'
import { AlertIcon, Button, EmptyState, Notice, Page, SegmentedControl } from '../../ui'
import type { DateString } from '../../types'
import { FoodsView } from './FoodsView'
import { TagView } from './TagView'
import { useEssenData } from './useEssenData'

type Tab = 'tag' | 'lebensmittel'

/** Heutiges Datum; wird beim Zurückkehren zur App und minütlich neu geprüft (Mitternacht). */
function useToday(): DateString {
  const [today, setToday] = useState(todayDateString)
  useEffect(() => {
    const check = () => setToday(todayDateString())
    // Der Minutentakt ruft im Hintergrund nichts ab (Akku); beim Zurückkehren prüfen focus/visibilitychange
    const tick = () => {
      if (!document.hidden) check()
    }
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
    const id = window.setInterval(tick, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('focus', check)
      window.clearInterval(id)
    }
  }, [])
  return today
}

export default function EssenPage() {
  const today = useToday()
  const [tab, setTab] = useState<Tab>('tag')
  // null = „folgt heute“: nach Mitternacht springt die Ansicht mit auf den neuen Tag
  const [picked, setPicked] = useState<DateString | null>(null)
  const date = picked ?? today
  const setDate = (d: DateString) => setPicked(d === today ? null : d)
  const { state, reload } = useEssenData(date)
  const shown = state.status === 'loading' ? undefined : state.data

  return (
    <Page title="Essen">
      <div className="mx-4 mb-4">
        <SegmentedControl
          label="Ansicht"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'tag', label: 'Tag' },
            { value: 'lebensmittel', label: 'Lebensmittel' },
          ]}
        />
      </div>

      {state.status === 'error' && !shown ? (
        <EmptyState
          tone="error"
          icon={<AlertIcon width={56} height={56} />}
          title="Daten konnten nicht geladen werden"
          text="Die lokale Datenbank antwortet nicht. Bitte versuche es noch einmal."
          actionLabel="Neu laden"
          onAction={reload}
        />
      ) : shown ? (
        <>
          {/* Beim Tageswechsel bleiben die alten Daten (und offene Fenster) stehen, bis die neuen geladen sind */}
          <p className="mx-4 mb-2 min-h-4 text-footnote text-label-2" role="status">
            {state.status === 'ready' && shown.date !== date ? 'Aktualisiere …' : ''}
          </p>
          {state.status === 'error' ? (
            <div className="mb-3">
              <Notice tone="error">Daten konnten nicht aktualisiert werden. Die Anzeige ist möglicherweise nicht aktuell.</Notice>
              <div className="mx-4 mt-2">
                <Button variant="secondary" onClick={reload}>
                  Erneut laden
                </Button>
              </div>
            </div>
          ) : null}
          {tab === 'tag' ? (
            <TagView data={shown} date={date} today={today} onDate={setDate} reload={reload} />
          ) : (
            <FoodsView foods={shown.foods} reload={reload} />
          )}
        </>
      ) : (
        <p className="px-4 text-callout text-label-2" role="status">
          Lädt …
        </p>
      )}
    </Page>
  )
}

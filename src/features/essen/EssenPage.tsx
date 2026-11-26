import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { todayDateString } from '../../db'
import { AlertIcon, Button, ChevronLeftIcon, EmptyState, Notice, Page } from '../../ui'
import type { DateString } from '../../types'
import { FoodsView } from './FoodsView'
import { TagView } from './TagView'
import { useEssenData } from './useEssenData'
import { WeekArrows } from './WeekArrows'

/** „lebensmittel“ ist die Unteransicht „Lebensmittel verwalten“ (kein eigener Pfad). */
type View = 'tag' | 'lebensmittel'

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
  const [view, setView] = useState<View>('tag')
  const [note, setNote] = useState<string | null>(null)
  // null = „folgt heute“: nach Mitternacht springt die Ansicht mit auf den neuen Tag
  const [picked, setPicked] = useState<DateString | null>(null)
  const date = picked ?? today
  const setDate = (d: DateString) => {
    setNote(null)
    setPicked(d === today ? null : d)
  }
  const { state, reload } = useEssenData(date)
  const shown = state.status === 'loading' ? undefined : state.data

  // Beide Ansichten teilen sich den Scroll-Bereich der App: Unteransicht oben beginnen, beim Zurück die alte Stelle zeigen
  const root = useRef<HTMLDivElement>(null)
  const scrollBack = useRef(0)
  const shownView = useRef<View>(view)
  const scroller = () => root.current?.closest('[data-scroll-container]')
  useLayoutEffect(() => {
    if (shownView.current === view) return
    shownView.current = view
    const el = root.current?.closest('[data-scroll-container]')
    if (el) el.scrollTop = view === 'lebensmittel' ? 0 : scrollBack.current
  }, [view])
  const openFoods = () => {
    setNote(null)
    // Stelle merken, solange noch der lange Inhalt da ist
    scrollBack.current = scroller()?.scrollTop ?? 0
    setView('lebensmittel')
  }

  return (
    <div ref={root}>
      <Page title={view === 'tag' ? 'Essen' : 'Lebensmittel'} trailing={view === 'tag' && shown ? <WeekArrows date={date} onDate={setDate} /> : undefined}>
        {view === 'lebensmittel' ? (
          <div className="mx-1 -mt-2 mb-2">
            <Button variant="text" onClick={() => setView('tag')}>
              <ChevronLeftIcon width={20} height={20} />
              Zurück zu Essen
            </Button>
          </div>
        ) : null}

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
            {/* Beim Tageswechsel bleiben die alten Daten (und offene Fenster) stehen, bis die neuen geladen sind.
                Die Statuszeile füllt genau den 12-px-Abstand unter der Titelzeile (pb-3): so verdeckt sie weder die
                Wochenpfeile darüber noch Streifen und „Heute“ darunter. */}
            <div className="relative h-0">
              <p className="pointer-events-none absolute -top-3 right-5 h-3 text-caption leading-3 text-label-2" role="status">
                {state.status === 'ready' && shown.date !== date ? 'Aktualisiere …' : ''}
              </p>
            </div>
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
            {view === 'tag' ? (
              <TagView
                data={shown}
                date={date}
                today={today}
                onDate={setDate}
                reload={reload}
                note={note}
                onNote={setNote}
                onManage={openFoods}
              />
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
    </div>
  )
}

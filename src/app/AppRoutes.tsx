import { lazy, Suspense, useLayoutEffect, useRef } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useTheme } from '../ui/theme'
import { ErrorBoundary } from './ErrorBoundary'
import { RouteFallback } from './RouteFallback'
import { TabBar } from './TabBar'

// Jede Seite wird erst beim Aufruf geladen. Spätere Aufgaben behalten Pfad + Default-Export.
const TrainingPage = lazy(() => import('../features/training/TrainingPage'))
const EssenPage = lazy(() => import('../features/essen/EssenPage'))
const GewichtPage = lazy(() => import('../features/gewicht/GewichtPage'))
const EinstellungenPage = lazy(() => import('../features/einstellungen/EinstellungenPage'))
// Demo nur im Entwicklungsmodus: Im Produktivbuild wird `import.meta.env.DEV` zu false, der Import entfällt (kein Demo-Chunk, nicht im Precache).
const DemoPage = lazy(() => (import.meta.env.DEV ? import('./DemoPage') : Promise.reject(new Error('Demo ist nur im Entwicklungsmodus verfügbar'))))

/** Layout + Routen. Der Router (HashRouter) sitzt in App.tsx, damit Tests MemoryRouter nutzen können. */
export function AppRoutes() {
  const location = useLocation()
  useTheme() // hält Attribut und theme-color aktuell, auch bei „System“ und Wechsel des Gerätemodus
  const scrollRef = useRef<HTMLDivElement>(null)
  // Neue Seite startet immer oben (der Inhaltsbereich ist der einzige Scroll-Container, nicht das Fenster)
  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [location.pathname])
  return (
    // Nur der Inhaltsbereich scrollt, die Tab-Bar liegt als normales Flex-Element darunter (K22).
    // `fixed inset-0` ist die EINZIGE Höhenquelle (der Viewport): nichts liegt im Dokumentfluss, darum können html/body
    // auch programmatisch (scrollIntoView, Fokus) nicht scrollen. Die seitliche Safe-Area sitzt nur hier.
    <div className="fixed inset-0 flex flex-col" style={{ paddingLeft: 'var(--sal)', paddingRight: 'var(--sar)' }}>
      {/* data-scroll-container: useOverlay sperrt und merkt hier die Scrollposition */}
      <div ref={scrollRef} data-scroll-container="" className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
        {/* key = Pfad → kurze Übergangsanimation (Slide/Fade) bei jedem Seitenwechsel */}
        <main key={location.pathname} className="animate-page-in">
          <ErrorBoundary key={location.pathname}>
            <Suspense fallback={<RouteFallback />}>
              <Routes location={location}>
                <Route path="/" element={<Navigate to="/essen" replace />} />
                <Route path="/training" element={<TrainingPage />} />
                <Route path="/essen" element={<EssenPage />} />
                <Route path="/gewicht" element={<GewichtPage />} />
                <Route path="/einstellungen" element={<EinstellungenPage />} />
                {import.meta.env.DEV ? <Route path="/demo" element={<DemoPage />} /> : null}
                <Route path="*" element={<Navigate to="/essen" replace />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
      <TabBar />
    </div>
  )
}

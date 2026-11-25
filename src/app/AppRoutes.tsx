import { lazy, Suspense, useLayoutEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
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
  // Neue Seite startet immer oben (Fenster ist der Scroll-Container)
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])
  return (
    <div className="min-h-dvh pb-[calc(var(--tabbar-h)+var(--sab))]">
      {/* key = Pfad → kurze Übergangsanimation (Slide/Fade) bei jedem Seitenwechsel */}
      <main key={location.pathname} className="animate-page-in">
        <ErrorBoundary key={location.pathname}>
          <Suspense fallback={<RouteFallback />}>
            <Routes location={location}>
              <Route path="/" element={<Navigate to="/training" replace />} />
              <Route path="/training" element={<TrainingPage />} />
              <Route path="/essen" element={<EssenPage />} />
              <Route path="/gewicht" element={<GewichtPage />} />
              <Route path="/einstellungen" element={<EinstellungenPage />} />
              {import.meta.env.DEV ? <Route path="/demo" element={<DemoPage />} /> : null}
              <Route path="*" element={<Navigate to="/training" replace />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
      <TabBar />
    </div>
  )
}

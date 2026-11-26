import { NavLink } from 'react-router-dom'
import type { ReactNode } from 'react'
import { DumbbellIcon, ForkKnifeIcon, GearIcon, ScaleIcon } from '../ui'

/**
 * Tab-Bar als schwebende Pill (Spec §6.6). Der aktive Tab kommt aus der Route.
 * Bewusst NICHT `position: fixed`: sie ist das letzte Flex-Element der App-Spalte (siehe AppRoutes, K22).
 */
const tabs: { to: string; label: string; icon: ReactNode }[] = [
  { to: '/essen', label: 'Essen', icon: <ForkKnifeIcon /> },
  { to: '/training', label: 'Training', icon: <DumbbellIcon /> },
  { to: '/gewicht', label: 'Gewicht', icon: <ScaleIcon /> },
  { to: '/einstellungen', label: 'Einstellungen', icon: <GearIcon /> },
]

export function TabBar() {
  return (
    <nav
      aria-label="Hauptnavigation"
      className="shrink-0 bg-bg px-3 pt-2"
      // links/rechts bewusst keine Safe-Area: die setzt schon die App-Wurzel (AppRoutes)
      style={{ paddingBottom: 'calc(8px + var(--sab))' }}
    >
      <ul className="m-0 mx-auto flex h-16 max-w-xl list-none items-center rounded-pill bg-bar px-1.5 shadow-bar">
        {tabs.map((t) => (
          <li key={t.to} className="flex-1">
            <NavLink
              to={t.to}
              className={({ isActive }) =>
                `pressable flex h-[52px] min-h-11 min-w-16 flex-col items-center justify-center gap-0.5 rounded-pill text-caption ${
                  isActive ? 'bg-accent-soft text-on-accent-soft' : 'text-label-2'
                }`
              }
            >
              {t.icon}
              <span>{t.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

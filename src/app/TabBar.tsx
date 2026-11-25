import { NavLink } from 'react-router-dom'
import type { ReactNode } from 'react'
import { DumbbellIcon, ForkKnifeIcon, GearIcon, ScaleIcon } from '../ui'

/**
 * Tab-Bar unten (Blur, halbtransparent, Safe-Area unten). Der aktive Tab kommt aus der Route.
 */
const tabs: { to: string; label: string; icon: ReactNode }[] = [
  { to: '/training', label: 'Training', icon: <DumbbellIcon /> },
  { to: '/essen', label: 'Essen', icon: <ForkKnifeIcon /> },
  { to: '/gewicht', label: 'Gewicht', icon: <ScaleIcon /> },
  { to: '/einstellungen', label: 'Einstellungen', icon: <GearIcon /> },
]

export function TabBar() {
  return (
    <nav
      aria-label="Hauptnavigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-sep bg-bar backdrop-blur-xl backdrop-saturate-150"
      style={{ paddingBottom: 'var(--sab)', paddingLeft: 'var(--sal)', paddingRight: 'var(--sar)' }}
    >
      <ul className="m-0 mx-auto flex max-w-xl list-none p-0">
        {tabs.map((t) => (
          <li key={t.to} className="flex-1">
            <NavLink
              to={t.to}
              className={({ isActive }) =>
                `pressable flex min-h-[49px] flex-col items-center justify-center gap-0.5 text-caption font-medium ${
                  isActive ? 'text-accent' : 'text-label-2'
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

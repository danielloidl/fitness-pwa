import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'

/**
 * Runder Icon-Button 44×44 auf card-2 (Spec §6.7). `label` ist Pflicht (Screenreader, Deutsch).
 * Nutzung: <IconButton label="Hinzufügen" onClick={…}><PlusIcon /></IconButton>
 */
export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  label: string
  tone?: 'default' | 'accent' | 'danger' | 'neutral'
  /** false = ohne Kreisfläche (z. B. dicht in Listenzeilen). */
  filled?: boolean
  children: ReactNode
}

const tones = { default: 'text-label', accent: 'text-accent', danger: 'text-danger', neutral: 'text-label-2' }

export function IconButton({ label, tone = 'default', filled = true, className, type = 'button', children, ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cx(
        'pressable inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill disabled:opacity-40',
        filled && 'bg-card-2',
        tones[tone],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

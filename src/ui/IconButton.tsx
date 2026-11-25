import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'

/**
 * Runder Icon-Button, Tippfläche 44×44 pt. `label` ist Pflicht (Screenreader, Deutsch).
 * Nutzung: <IconButton label="Hinzufügen" onClick={…}><PlusIcon /></IconButton>
 */
export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  label: string
  tone?: 'accent' | 'danger' | 'neutral'
  children: ReactNode
}

const tones = { accent: 'text-accent', danger: 'text-danger', neutral: 'text-label-2' }

export function IconButton({ label, tone = 'accent', className, type = 'button', children, ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cx(
        'pressable inline-flex min-h-11 min-w-11 items-center justify-center rounded-full',
        tones[tone],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

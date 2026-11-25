import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'

/**
 * Button im iOS-Stil. Mindesthöhe 44 pt (Standard) bzw. 50 pt (groß).
 * Nutzung: <Button onClick={…}>Speichern</Button>
 *          <Button variant="destructive" size="large" fullWidth>Löschen</Button>
 */
export type ButtonVariant = 'primary' | 'secondary' | 'destructive'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'regular' | 'large'
  fullWidth?: boolean
  children: ReactNode
}

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-accent-fill text-on-accent font-semibold',
  secondary: 'bg-card text-accent font-semibold shadow-card',
  destructive: 'bg-card text-danger font-semibold shadow-card',
}

export function Button({
  variant = 'primary',
  size = 'regular',
  fullWidth = false,
  className,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'pressable inline-flex items-center justify-center gap-2 rounded-card px-4 text-body disabled:opacity-40 disabled:pointer-events-none',
        size === 'large' ? 'min-h-[50px]' : 'min-h-11',
        fullWidth && 'w-full',
        variants[variant],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

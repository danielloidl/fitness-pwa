import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'

/**
 * Pill-Button (Spec §6.7). 44 px (regular) bzw. 52 px (large).
 * primary: Hauptaktion · soft: getönt · gray: neutral · text: ohne Fläche · destructive: roter Text.
 * `secondary` ist der bisherige Name für soft.
 * Nutzung: <Button onClick={…}>Speichern</Button>  ·  <Button variant="soft" size="large" fullWidth>Aus Vorlage</Button>
 */
export type ButtonVariant = 'primary' | 'soft' | 'secondary' | 'gray' | 'text' | 'destructive'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'regular' | 'large'
  fullWidth?: boolean
  children: ReactNode
}

const soft = 'bg-accent-soft text-on-accent-soft'
const variants: Record<ButtonVariant, string> = {
  primary: 'bg-accent-fill text-on-accent',
  soft,
  secondary: soft,
  gray: 'bg-card-2 text-label',
  text: 'text-accent',
  destructive: 'text-danger',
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
        'pressable inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-pill px-5 text-headline disabled:pointer-events-none disabled:opacity-40',
        // min-h-11 bleibt immer; die große Variante erreicht 52 px über den Innenabstand (22 px Zeile + 2 × 15 px)
        size === 'large' && 'py-[15px]',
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

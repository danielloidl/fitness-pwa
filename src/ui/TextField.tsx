import { useId } from 'react'
import type { InputHTMLAttributes } from 'react'
import { cx } from './cx'

/**
 * Beschriftetes Eingabefeld (Schrift 17 px → kein iOS-Zoom), optional mit Einheit rechts und Fehlertext.
 * Werte sind Strings (Eingabe); Umwandlung macht der Aufrufer (bei Zahlen: parseDecimal aus NumberField).
 * Nutzung: <TextField label="Name" value={name} onChange={setName} error={fehler} />
 */
export interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'size'> {
  label: string
  value: string
  onChange: (value: string) => void
  /** Einheit als Suffix, z. B. „kg“, „kcal“, „g“. */
  unit?: string
  error?: string
  hint?: string
}

export function TextField({ label, value, onChange, unit, error, hint, id, className, ...rest }: TextFieldProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const msgId = `${inputId}-msg`
  const message = error ?? hint
  return (
    <div className={cx('mb-3', className)}>
      <label htmlFor={inputId} className="mb-1 block px-1 text-footnote text-label-2">
        {label}
      </label>
      <div
        className={cx(
          'flex min-h-11 items-center rounded-card bg-card px-4 shadow-card',
          error && 'ring-2 ring-danger',
        )}
      >
        <input
          id={inputId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? msgId : undefined}
          className="min-h-11 min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-label-2"
          {...rest}
        />
        {unit ? <span className="ml-2 text-body text-label-2">{unit}</span> : null}
      </div>
      {message ? (
        <p id={msgId} role={error ? 'alert' : undefined} className={cx('mt-1 px-1 text-footnote', error ? 'text-danger' : 'text-label-2')}>
          {message}
        </p>
      ) : null}
    </div>
  )
}

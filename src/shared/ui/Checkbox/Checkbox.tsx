import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import styles from './Checkbox.module.css'

export interface CheckboxProps {
  readonly id: string
  readonly label: ReactNode
  readonly checked: boolean
  readonly onChange: (checked: boolean) => void
  readonly disabled?: boolean
  /** Borde rojo: falta aceptar la casilla. */
  readonly invalid?: boolean
  readonly description?: string
  readonly name?: string
  readonly className?: string
}

/** Casilla de verificación. */
export function Checkbox({
  id,
  label,
  checked,
  onChange,
  disabled = false,
  invalid = false,
  description,
  name,
  className,
}: CheckboxProps) {
  return (
    <div className={cn(styles.wrapper, className)}>
      <input
        id={id}
        name={name}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        onChange={(event) => onChange(event.currentTarget.checked)}
        className={cn(styles.input, styles.checkbox)}
      />
      <label htmlFor={id} className={styles.labelBlock}>
        <span className={styles.label}>{label}</span>
        {description !== undefined && description !== '' && (
          <span className={styles.description}>{description}</span>
        )}
      </label>
    </div>
  )
}

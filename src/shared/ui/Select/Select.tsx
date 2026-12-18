import { useState } from 'react'
import type { SelectHTMLAttributes } from 'react'
import type { SelectOption } from '@/core/types/common'
import { cn } from '@/shared/lib/cn'
import { Field, fieldControlClasses, fieldDescribedBy } from '@/shared/ui/Field'
import styles from './Select.module.css'

type NativeSelectProps = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  'className' | 'id' | 'aria-describedby' | 'children'
>

export interface SelectProps extends NativeSelectProps {
  readonly id: string
  readonly label: string
  readonly options: readonly SelectOption[]
  readonly error?: string | null
  readonly hint?: string
  /** Marca el marco en rojo sin mostrar texto de apoyo (ver `Input`). */
  readonly invalid?: boolean
  readonly tooltip?: string
  readonly className?: string
  /**
   * Texto de la opción vacía. Por defecto `''`: el select vacío no muestra
   * nada y el label hace de placeholder (Figma v2.0, brecha 1.3). Un texto
   * con significado propio (p. ej. «Todos» en los filtros) se muestra como
   * valor y deja el label arriba. Pasar `null` si no hay opción vacía.
   */
  readonly placeholderOption?: string | null
  readonly placeholderOptionValue?: string
}

/**
 * Desplegable con label flotante.
 *
 * Mismo comportamiento que el `Input` (Figma v2.0): sin valor, el label
 * descansa centrado como placeholder; sube al enfocar o al elegir una opción.
 * La opción vacía queda oculta en la lista: no se puede volver a elegir «nada».
 */
export function Select({
  id,
  label,
  options,
  error,
  hint,
  invalid = false,
  tooltip,
  className,
  placeholderOption = '',
  placeholderOptionValue = '-1',
  onFocus,
  onBlur,
  ...rest
}: SelectProps) {
  const [isFocused, setIsFocused] = useState(false)
  const hasError = error !== undefined && error !== null && error !== ''
  const showInvalid = hasError || invalid
  const hasHint = hint !== undefined && hint !== ''

  const rawValue = rest.value ?? rest.defaultValue
  const currentValue = rawValue === undefined || rawValue === null ? '' : String(rawValue)
  const isEmpty = currentValue === '' || currentValue === placeholderOptionValue
  const blankPlaceholder = placeholderOption === ''
  /* El label baja sólo si el select está vacío Y la opción vacía no tiene texto. */
  const floatLabel = isFocused || !isEmpty || !blankPlaceholder

  return (
    <Field
      id={id}
      label={label}
      error={error}
      hint={hint}
      className={className}
      floatLabel={floatLabel}
      labelActive={isFocused}
    >
      <select
        id={id}
        title={tooltip}
        aria-invalid={showInvalid || undefined}
        aria-describedby={fieldDescribedBy(id, { hasHint, hasError })}
        className={cn(
          fieldControlClasses.control,
          styles.select,
          showInvalid && fieldControlClasses.controlInvalid,
        )}
        onFocus={(event) => {
          setIsFocused(true)
          onFocus?.(event)
        }}
        onBlur={(event) => {
          setIsFocused(false)
          onBlur?.(event)
        }}
        {...rest}
      >
        {placeholderOption !== null && (
          <option value={placeholderOptionValue} hidden={blankPlaceholder}>
            {placeholderOption}
          </option>
        )}
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  )
}

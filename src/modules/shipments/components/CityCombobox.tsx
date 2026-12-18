import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { cn } from '@/shared/lib/cn'
import { Field, fieldControlClasses, fieldDescribedBy } from '@/shared/ui/Field'
import styles from './CountryCombobox.module.css'
import own from './CityCombobox.module.css'

const OTHER = 'Otros'

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

export interface CityComboboxProps {
  readonly id: string
  /** Ciudades de la provincia elegida. Vacío: no hay provincia y el campo queda deshabilitado. */
  readonly cities: readonly string[]
  readonly disabled: boolean
  readonly value: string
  readonly onChange: (city: string) => void
  /** «Otros»: la ciudad no está en la lista y se escribe a mano. */
  readonly other: boolean
  readonly onOtherChange: (other: boolean) => void
  readonly error?: string | null
  readonly onBlur?: () => void
}

/**
 * Ciudad de destino (D-57, como DEV en ambiente QA).
 *
 * - Sin provincia elegida: deshabilitada, «Elegí provincia primero».
 * - Con provincia: buscador con las ciudades de esa provincia; filtra mientras se escribe y no
 *   acepta texto libre. La última opción es «Otros».
 * - Sin coincidencias: «Sin coincidencias. Podés elegir «Otros».».
 * - «Otros»: el campo pasa a «Ciudad (otros)», acepta texto libre y muestra «Volver al catálogo
 *   de ciudades».
 */
export function CityCombobox({
  id,
  cities,
  disabled,
  value,
  onChange,
  other,
  onOtherChange,
  error,
  onBlur,
}: CityComboboxProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listId = useId()
  const listRef = useRef<HTMLUListElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const hasError = error !== undefined && error !== null && error !== ''

  const q = normalize(query)
  const matches = cities.filter((city) => normalize(city).includes(q))
  const options = [...matches, OTHER]

  useEffect(() => {
    if (!open) return
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  const choose = (option: string) => {
    setQuery('')
    setOpen(false)
    if (option === OTHER) {
      onOtherChange(true)
      onChange('')
      // El campo queda listo para escribir la ciudad.
      requestAnimationFrame(() => inputRef.current?.focus())
    } else {
      onChange(option)
    }
  }

  if (other) {
    return (
      <div className={own.wrap}>
        <Field id={id} label="Ciudad (otros)" error={error} floatLabel={value !== ''}>
          <input
            ref={inputRef}
            id={id}
            type="text"
            autoComplete="address-level2"
            aria-invalid={hasError || undefined}
            aria-describedby={fieldDescribedBy(id, { hasHint: false, hasError })}
            className={cn(fieldControlClasses.control, hasError && fieldControlClasses.controlInvalid)}
            value={value}
            onChange={(event) => onChange(event.currentTarget.value)}
            onBlur={onBlur}
          />
        </Field>
        <button
          type="button"
          className={own.back}
          onClick={() => {
            onOtherChange(false)
            onChange('')
          }}
        >
          Volver al catálogo de ciudades
        </button>
      </div>
    )
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setActive((current) => Math.min(current + 1, options.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((current) => Math.max(current - 1, 0))
    } else if (event.key === 'Enter') {
      if (open && options[active] !== undefined) {
        event.preventDefault()
        choose(options[active])
      }
    } else if (event.key === 'Escape' && open) {
      event.preventDefault()
      setOpen(false)
      setQuery('')
    }
  }

  return (
    <Field id={id} label="Ciudad" error={error} floatLabel={disabled || open || value !== ''} labelActive={open}>
      <div className={styles.root}>
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listId}
          aria-invalid={hasError || undefined}
          aria-describedby={fieldDescribedBy(id, { hasHint: false, hasError })}
          disabled={disabled}
          // Cerrado y vacío, el label hace de placeholder (como DEV); el texto de ayuda se ve deshabilitado o al buscar.
          placeholder={disabled ? 'Elegí provincia primero' : open ? 'Escribí para buscar' : ' '}
          className={cn(fieldControlClasses.control, own.input, hasError && fieldControlClasses.controlInvalid)}
          value={open ? query : value}
          onFocus={() => {
            setOpen(true)
            setActive(0)
          }}
          onClick={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.currentTarget.value)
            setActive(0)
            setOpen(true)
          }}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            // Sin elegir de la lista, el campo vuelve a la ciudad que tenía (o queda vacío).
            setOpen(false)
            setQuery('')
            onBlur?.()
          }}
        />

        {open && (
          <ul ref={listRef} id={listId} className={styles.listbox} role="listbox" aria-label="Ciudad">
            {matches.length === 0 && (
              <li className={styles.empty} role="presentation">
                Sin coincidencias. Podés elegir «Otros».
              </li>
            )}
            {options.map((option, index) => (
              <li
                key={option}
                data-index={index}
                role="option"
                aria-selected={option === value}
                className={cn(
                  styles.option,
                  option === OTHER && own.other,
                  index === active && styles.optionActive,
                  option === value && styles.optionSelected,
                )}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(option)}
              >
                <span className={styles.optionText}>{option}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Field>
  )
}

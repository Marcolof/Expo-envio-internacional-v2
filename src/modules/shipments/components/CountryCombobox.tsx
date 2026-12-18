import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { cn } from '@/shared/lib/cn'
import { countryName, searchCountries } from '@/shared/lib/worldCountries'
import { Field, fieldControlClasses, fieldDescribedBy } from '@/shared/ui/Field'
import { CountryFlag } from './CountryFlag'
import styles from './CountryCombobox.module.css'

export interface CountryComboboxProps {
  readonly id: string
  readonly label: string
  /** Código ISO elegido, o `''` sin selección. */
  readonly value: string
  readonly onChange: (code: string) => void
  /** Texto de soporte (regla FV): se muestra debajo del campo. */
  readonly error?: string | null
  /** Se llama al salir del campo (regla FV: marca el campo como tocado). */
  readonly onBlur?: () => void
  readonly hint?: string
}

/**
 * Desplegable de país con buscador y bandera (PEI-294, «Hecho en»).
 *
 * Es un combobox: el usuario escribe para filtrar y elige de la lista; no se acepta texto libre.
 * Al salir sin elegir, el campo vuelve al país que tenía (o queda vacío). Flechas, Enter y Escape
 * funcionan como en un select.
 */
export function CountryCombobox({ id, label, value, onChange, error, onBlur, hint }: CountryComboboxProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listId = useId()
  const listRef = useRef<HTMLUListElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  /** Se abre hacia arriba si abajo no hay lugar (por ejemplo, al final de un modal con scroll). */
  const [dropUp, setDropUp] = useState(false)
  const results = searchCountries(query)
  const hasError = error !== undefined && error !== null && error !== ''
  const hasHint = hint !== undefined && hint !== ''
  const selectedName = value === '' ? '' : countryName(value)
  const showFlag = value !== '' && !open

  useEffect(() => {
    if (!open || rootRef.current === null) return
    const box = rootRef.current.getBoundingClientRect()
    let clip: HTMLElement | null = rootRef.current.parentElement
    while (clip !== null && getComputedStyle(clip).overflowY === 'visible') clip = clip.parentElement
    const area = clip?.getBoundingClientRect() ?? { top: 0, bottom: window.innerHeight }
    const below = Math.min(area.bottom, window.innerHeight) - box.bottom
    const above = box.top - Math.max(area.top, 0)
    setDropUp(below < 248 && above > below)
  }, [open])

  useEffect(() => {
    if (!open) return
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  const choose = (code: string) => {
    onChange(code)
    setQuery('')
    setOpen(false)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setActive((current) => Math.min(current + 1, results.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((current) => Math.max(current - 1, 0))
    } else if (event.key === 'Enter') {
      if (open && results[active] !== undefined) {
        event.preventDefault()
        choose(results[active].code)
      }
    } else if (event.key === 'Escape') {
      if (open) {
        // Cierra solo la lista; el modal no se cierra (ver Modal: respeta defaultPrevented).
        event.preventDefault()
        setOpen(false)
        setQuery('')
      }
    }
  }

  return (
    // Sin país elegido y cerrado, el label hace de placeholder (Figma v2.0, brecha 1.3).
    <Field id={id} label={label} error={error} hint={hint} floatLabel={open || value !== ''} labelActive={open}>
      <div ref={rootRef} className={styles.root}>
        {showFlag && <CountryFlag code={value} className={styles.flag} />}
        <input
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listId}
          aria-invalid={hasError || undefined}
          aria-describedby={fieldDescribedBy(id, { hasHint, hasError })}
          placeholder={open ? 'Escribí para buscar' : 'Elegí un país'}
          className={cn(
            fieldControlClasses.control,
            styles.input,
            showFlag && styles.inputWithFlag,
            hasError && fieldControlClasses.controlInvalid,
          )}
          value={open ? query : selectedName}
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
            setOpen(false)
            setQuery('')
            onBlur?.()
          }}
        />
        <svg className={cn(styles.chevron, open && styles.chevronOpen)} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M1.646 4.646a.5.5 0 0 1 .708 0L8 10.293l5.646-5.647a.5.5 0 0 1 .708.708l-6 6a.5.5 0 0 1-.708 0l-6-6a.5.5 0 0 1 0-.708z" />
        </svg>

        {open && (
          <ul ref={listRef} id={listId} className={cn(styles.listbox, dropUp && styles.listboxUp)} role="listbox" aria-label={label}>
            {results.length === 0 ? (
              <li className={styles.empty} role="presentation">
                No encontramos países con «{query.trim()}».
              </li>
            ) : (
              results.map((country, index) => (
                <li
                  key={country.code}
                  data-index={index}
                  role="option"
                  aria-selected={country.code === value}
                  className={cn(
                    styles.option,
                    index === active && styles.optionActive,
                    country.code === value && styles.optionSelected,
                  )}
                  // Evita que el input pierda el foco antes de elegir.
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => choose(country.code)}
                >
                  <CountryFlag code={country.code} className={styles.flag} />
                  <span className={styles.optionText}>{country.name}</span>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </Field>
  )
}

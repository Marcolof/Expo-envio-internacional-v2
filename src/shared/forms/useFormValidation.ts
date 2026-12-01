import { useState } from 'react'

/**
 * Regla FV v0.2 (documentation/reglas/REGLA-VALIDACION-FORMULARIOS.md), global para el prototipo:
 *
 * - Al salir de un campo obligatorio sin completarlo (`onBlur`, también al abrir un select y
 *   cerrarlo sin elegir), se muestra SOLO el texto de soporte debajo del campo. La Error Box no
 *   aparece por interacción.
 * - Al presionar el CTA (Siguiente, Guardar…) con errores, todos los obligatorios vacíos muestran
 *   su texto de soporte y la Error Box al final del formulario lista TODOS los errores: campos
 *   vacíos, formatos inválidos, acciones explícitas pendientes (Declaración Jurada) y faltantes
 *   que no son un campo (por ejemplo, ningún artículo agregado).
 * - Los mensajes se recalculan en cada render: al corregir un dato, su error desaparece del campo
 *   y de la Error Box.
 */
/** Estado visible de un campo: texto de soporte (o null) y el handler de `onBlur`. */
export interface FieldValidationState {
  readonly error: string | null
  readonly onBlur: () => void
}

export interface FormValidation<FieldId extends string> {
  /** Props para el campo: `error` visible (si fue tocado o se intentó enviar) y `onBlur`. */
  readonly field: (id: FieldId) => FieldValidationState
  /** Marca el envío; devuelve true si no hay ningún error. */
  readonly submit: () => boolean
  /** Lista para la Error Box: vacía hasta el primer intento de envío. */
  readonly errors: readonly string[]
  readonly reset: () => void
}

export function useFormValidation<FieldId extends string>(
  /** Mensaje actual de cada campo (null = válido), en el orden del formulario. */
  fields: Readonly<Record<FieldId, string | null>>,
  /** Errores que no se muestran debajo de un campo: van solo a la Error Box. */
  extra: readonly (string | null | false | undefined)[] = [],
): FormValidation<FieldId> {
  const [touched, setTouched] = useState<ReadonlySet<string>>(() => new Set())
  const [submitted, setSubmitted] = useState(false)

  const fieldMessages = (Object.values(fields) as (string | null)[]).filter((m): m is string => m !== null)
  const extraMessages = extra.filter((m): m is string => typeof m === 'string' && m !== '')
  const all = [...fieldMessages, ...extraMessages]

  return {
    field: (id) => ({
      error: touched.has(id) || submitted ? fields[id] : null,
      onBlur: () =>
        setTouched((current) => {
          if (current.has(id)) return current
          const next = new Set(current)
          next.add(id)
          return next
        }),
    }),
    submit: () => {
      setSubmitted(true)
      return all.length === 0
    },
    errors: submitted ? all : [],
    reset: () => {
      setTouched(new Set())
      setSubmitted(false)
    },
  }
}

/** Texto de soporte para inputs (FV-02): «Ingresá [dato].» */
export const enterText = (what: string) => `Ingresá ${what}.`
/** Texto de soporte para selects (definición del 01/12/2026): «Tenés que elegir [dato].» */
export const chooseText = (what: string) => `Tenés que elegir ${what}.`

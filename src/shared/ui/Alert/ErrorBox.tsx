import { useEffect, useRef } from 'react'
import { Alert } from './Alert'
import styles from './Alert.module.css'

export interface ErrorBoxProps {
  readonly errors: readonly string[]
  /**
   * Desplaza la Error Box a la vista cuando aparece. Para formularios cuyo CTA queda lejos del
   * final del formulario (p. ej. «Guardar» en el Resumen). V-05 sigue pendiente como regla general.
   */
  readonly scrollIntoView?: boolean
}

/**
 * Error Box al final del formulario (regla FV v0.2): fondo rojo y texto rojo con TODOS los
 * errores que quedan al presionar el CTA. Con un solo error se muestra como texto; con varios,
 * como lista. Sin errores no se renderiza.
 */
export function ErrorBox({ errors, scrollIntoView = false }: ErrorBoxProps) {
  const ref = useRef<HTMLDivElement>(null)
  const visible = errors.length > 0
  useEffect(() => {
    if (visible && scrollIntoView) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [visible, scrollIntoView])

  if (!visible) return null
  return (
    <div ref={ref}>
      <Alert tone="danger">
        {errors.length === 1 ? (
          errors[0]
        ) : (
          <ul className={styles.list}>
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        )}
      </Alert>
    </div>
  )
}

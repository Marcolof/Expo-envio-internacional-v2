import { Fragment } from 'react'
import { cn } from '@/shared/lib/cn'
import styles from './StepFlow.module.css'

/**
 * Stepper de envíos — componentes de Figma (Mi Correo 2.0):
 * - `StepNode`: «step envio» (5611:10629), variantes incompleto / en curso / completado.
 * - `StepConnector`: «node conector», variantes active=true / false.
 * - `StepFlow`: armado como «Stepper gestionar» (15947:35918): pasos y conectores
 *   en una fila de 24 px de alto, con márgenes 16 / 32 / 40 / 32.
 *
 * Medidas exactas del paso (5611:10631): caja 24×24; texto debajo a 8 px,
 * Gilroy SemiBold 14/24, centrado bajo el círculo.
 */

export type StepStatus = 'incompleto' | 'en curso' | 'completado'

export interface StepNodeProps {
  readonly label: string
  readonly status: StepStatus
  readonly className?: string
  /** Si está, el paso es un botón para ir a ese paso (D-21). */
  readonly onSelect?: () => void
}

export function StepNode({ label, status, className, onSelect }: StepNodeProps) {
  const content = (
    <>
      <span className={styles.marker} aria-hidden="true">
        {status === 'incompleto' && <span className={styles.ringPending} />}
        {status === 'en curso' && (
          <>
            <span className={styles.ringCurrent} />
            <span className={styles.dotCurrent} />
          </>
        )}
        {status === 'completado' && <span className={styles.dotDone} />}
      </span>
      <span className={styles.label}>
        {label}
        <span className="visually-hidden">
          {status === 'completado' ? ' (completado)' : status === 'en curso' ? ' (en curso)' : ''}
        </span>
      </span>
    </>
  )
  return (
    <div
      className={cn(styles.node, className)}
      role="listitem"
      aria-current={status === 'en curso' ? 'step' : undefined}
    >
      {onSelect ? (
        <button type="button" className={styles.nodeButton} onClick={onSelect} aria-label={`Ir al paso ${label}`}>
          {content}
        </button>
      ) : (
        content
      )}
    </div>
  )
}

export function StepConnector({ active }: { readonly active: boolean }) {
  return <span className={cn(styles.connector, active && styles.connectorActive)} aria-hidden="true" />
}

export interface StepFlowProps {
  readonly steps: readonly string[]
  /** Índice del paso en curso. Los anteriores quedan completados; los siguientes, incompletos. */
  readonly current: number
  readonly label?: string
  /** Sin márgenes del contenedor (para usarlo dentro de otra tarjeta con su propio padding). */
  readonly bare?: boolean
  readonly className?: string
  /** Pasos ya cumplidos aunque estén después del actual (p. ej. volver a Tributos con el envío pagado). */
  readonly completed?: readonly boolean[]
  /** Pasos a los que se puede ir. Si se pasa, esos pasos (salvo el actual) son clicables. */
  readonly canSelect?: (index: number) => boolean
  readonly onSelect?: (index: number) => void
  /**
   * `segmented`: barras con el texto debajo, para flujos de 2 pasos (Figma «Stepper gestionar»,
   * variante «Fines comerciales=false», 16297:38199; pasos «Mini step» version=segmented).
   */
  readonly variant?: 'nodes' | 'segmented'
}

export function StepFlow({
  steps,
  current,
  label = 'Progreso',
  bare = false,
  className,
  completed,
  canSelect,
  onSelect,
  variant = 'nodes',
}: StepFlowProps) {
  const isDone = (index: number) => index < current || completed?.[index] === true
  const selectHandler = (index: number) =>
    onSelect && index !== current && (canSelect?.(index) ?? false) ? () => onSelect(index) : undefined

  if (variant === 'segmented') {
    return (
      <div className={cn(styles.segmented, className)} role="list" aria-label={label}>
        {steps.map((step, index) => {
          const status: StepStatus = index === current ? 'en curso' : isDone(index) ? 'completado' : 'incompleto'
          const handler = selectHandler(index)
          const content = (
            <>
              <span className={styles.segmentBar} aria-hidden="true" />
              <span className={styles.segmentLabel}>
                {index + 1} {step}
                <span className="visually-hidden">
                  {status === 'completado' ? ' (completado)' : status === 'en curso' ? ' (en curso)' : ''}
                </span>
              </span>
            </>
          )
          return (
            <div
              key={step}
              role="listitem"
              className={cn(styles.segment, status !== 'incompleto' && styles.segmentActive)}
              aria-current={status === 'en curso' ? 'step' : undefined}
            >
              {handler ? (
                <button type="button" className={styles.segmentButton} onClick={handler} aria-label={`Ir al paso ${step}`}>
                  {content}
                </button>
              ) : (
                content
              )}
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div className={cn(styles.flow, bare && styles.flowBare, className)}>
      <div className={styles.row} role="list" aria-label={label}>
        {steps.map((step, index) => (
          <Fragment key={step}>
            {index > 0 && <StepConnector active={index <= current || isDone(index)} />}
            <StepNode
              label={step}
              status={index === current ? 'en curso' : isDone(index) ? 'completado' : 'incompleto'}
              onSelect={selectHandler(index)}
            />
          </Fragment>
        ))}
      </div>
    </div>
  )
}

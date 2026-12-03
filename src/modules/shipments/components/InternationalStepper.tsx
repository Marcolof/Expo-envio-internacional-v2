import { StepFlow } from '@/shared/ui/StepFlow'

/** Pasos del flujo internacional, en orden. */
export const INTERNATIONAL_STEPS = ['Declaración', 'Paquete', 'Origen', 'Destino'] as const

export type InternationalStep = (typeof INTERNATIONAL_STEPS)[number]

export interface InternationalStepperProps {
  /** Paso en curso. Los anteriores/siguientes se muestran como incompletos. */
  readonly current: InternationalStep
  /**
   * Paso más avanzado al que llegó el usuario. Los pasos hasta ese (salvo el actual) se pueden
   * tocar para volver; los que todavía no se alcanzaron no (D-26).
   */
  readonly reached?: InternationalStep
  readonly onSelect?: (step: InternationalStep) => void
  readonly className?: string
}

/**
 * Stepper del flujo internacional (Figma 5611:10671) armado con el componente
 * compartido `StepFlow` («step envio» + «node conector», Figma 5611:10629).
 */
export function InternationalStepper({ current, reached, onSelect, className }: InternationalStepperProps) {
  const reachedIndex = INTERNATIONAL_STEPS.indexOf(reached ?? current)
  const currentIndex = INTERNATIONAL_STEPS.indexOf(current)
  return (
    <StepFlow
      steps={INTERNATIONAL_STEPS}
      current={currentIndex}
      label="Progreso del envío"
      className={className}
      completed={INTERNATIONAL_STEPS.map((_, i) => i < reachedIndex)}
      canSelect={onSelect === undefined ? undefined : (i) => i <= reachedIndex}
      onSelect={onSelect === undefined ? undefined : (i) => {
        const step = INTERNATIONAL_STEPS[i]
        if (step !== undefined) onSelect(step)
      }}
    />
  )
}

import { StepFlow } from '@/shared/ui/StepFlow'

/** Pasos del flujo internacional, en orden. */
export const INTERNATIONAL_STEPS = ['Declaración', 'Paquete', 'Origen', 'Destino'] as const

export type InternationalStep = (typeof INTERNATIONAL_STEPS)[number]

export interface InternationalStepperProps {
  /** Paso en curso. Los anteriores/siguientes se muestran como incompletos. */
  readonly current: InternationalStep
  readonly className?: string
}

/**
 * Stepper del flujo internacional (Figma 5611:10671) armado con el componente
 * compartido `StepFlow` («step envio» + «node conector», Figma 5611:10629).
 */
export function InternationalStepper({ current, className }: InternationalStepperProps) {
  return (
    <StepFlow
      steps={INTERNATIONAL_STEPS}
      current={INTERNATIONAL_STEPS.indexOf(current)}
      label="Progreso del envío"
      className={className}
    />
  )
}

import { useEffect, useRef, useSyncExternalStore } from 'react'

/**
 * Pasos del flujo internacional para el stepper del panel de la maqueta.
 * NO forma parte del producto: las pantallas avisan en qué paso están y el
 * panel permite saltar a cualquiera con los datos necesarios ya cargados.
 */

export type FlowStepId =
  | 'DECLARACION'
  | 'PAQUETE'
  | 'ORIGEN'
  | 'DESTINO'
  | 'MIS_ENVIOS'
  | 'TRIBUTOS'
  | 'PAGO'
  | 'FACTURA_E'
  | 'EXITO'

export interface FlowStep {
  readonly id: FlowStepId
  readonly label: string
  readonly group: 'Nuevo envío' | 'Mis envíos y Gestionar'
  /** D-11: Factura E solo existe con fines comerciales. */
  readonly commercialOnly?: boolean
}

export const FLOW_STEPS: readonly FlowStep[] = [
  { id: 'DECLARACION', label: 'Declaración', group: 'Nuevo envío' },
  { id: 'PAQUETE', label: 'Paquete', group: 'Nuevo envío' },
  { id: 'ORIGEN', label: 'Origen', group: 'Nuevo envío' },
  { id: 'DESTINO', label: 'Destino', group: 'Nuevo envío' },
  { id: 'MIS_ENVIOS', label: 'Mis envíos', group: 'Mis envíos y Gestionar' },
  { id: 'TRIBUTOS', label: 'Tributos', group: 'Mis envíos y Gestionar' },
  { id: 'PAGO', label: 'Pago', group: 'Mis envíos y Gestionar' },
  { id: 'FACTURA_E', label: 'Factura E', group: 'Mis envíos y Gestionar', commercialOnly: true },
  { id: 'EXITO', label: 'Éxito', group: 'Mis envíos y Gestionar' },
]

/** Pasos del alta que se abren en `/internacional?demo=…`. */
export const ALTA_STEPS: readonly FlowStepId[] = ['DECLARACION', 'PAQUETE', 'ORIGEN', 'DESTINO']

/** Parámetros de la URL que usa el salto del panel. */
export const DEMO_STEP_PARAM = 'demo'
export const DEMO_COMMERCIAL_PARAM = 'comercial'

let current: FlowStepId | null = null
const listeners = new Set<() => void>()

/** Las pantallas llaman a esto cuando cambia el paso visible. */
export function setFlowStep(step: FlowStepId | null) {
  if (current === step) return
  current = step
  listeners.forEach((listener) => listener())
}

export function useFlowStep(): FlowStepId | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
}

/* --- Autocompletar con datos de ejemplo ------------------------------------ */

const AUTOFILL_KEY = 'micorreo-maqueta:autocompletar'

interface FlowOptions {
  /** Los saltos del stepper y el switch completan los campos con datos de ejemplo. */
  readonly autofill: boolean
  /** Variante del flujo que usan los datos de ejemplo y el stepper. */
  readonly commercial: boolean
  /** Cada pedido de «completar ahora» suma 1; las pantallas reaccionan al cambio. */
  readonly fillRequest: number
  /** Cada pedido de «vaciar ahora» (switch apagado) suma 1. */
  readonly clearRequest: number
}

function readAutofill(): boolean {
  try {
    return window.localStorage.getItem(AUTOFILL_KEY) !== 'false'
  } catch {
    return true
  }
}

let options: FlowOptions = { autofill: readAutofill(), commercial: false, fillRequest: 0, clearRequest: 0 }
const optionListeners = new Set<() => void>()

function commitOptions(next: FlowOptions) {
  options = next
  optionListeners.forEach((listener) => listener())
}

export function setAutofill(value: boolean) {
  try {
    window.localStorage.setItem(AUTOFILL_KEY, String(value))
  } catch {
    // Sin almacenamiento: queda en memoria.
  }
  // Al prenderlo se completa la pantalla actual; al apagarlo se vacía.
  commitOptions({
    ...options,
    autofill: value,
    fillRequest: value ? options.fillRequest + 1 : options.fillRequest,
    clearRequest: value ? options.clearRequest : options.clearRequest + 1,
  })
}

/**
 * Las pantallas registran cómo completarse y cómo vaciarse; el switch del panel
 * dispara una u otra sobre la pantalla visible. Solo reacciona a cambios
 * posteriores al montaje (no al entrar a la pantalla).
 */
export function useAutofillRequests(fill: () => void, clear: () => void) {
  const { fillRequest, clearRequest } = useFlowOptions()
  const handlers = useRef({ fill, clear })
  handlers.current = { fill, clear }
  const last = useRef({ fillRequest, clearRequest })
  useEffect(() => {
    if (fillRequest !== last.current.fillRequest) handlers.current.fill()
    else if (clearRequest !== last.current.clearRequest) handlers.current.clear()
    last.current = { fillRequest, clearRequest }
  }, [fillRequest, clearRequest])
}

export function setFlowCommercial(value: boolean) {
  commitOptions({ ...options, commercial: value })
}

export function getFlowOptions(): FlowOptions {
  return options
}

export function useFlowOptions(): FlowOptions {
  return useSyncExternalStore(
    (listener) => {
      optionListeners.add(listener)
      return () => optionListeners.delete(listener)
    },
    () => options,
  )
}

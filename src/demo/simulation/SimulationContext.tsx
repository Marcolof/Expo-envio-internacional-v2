import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { DEFAULT_SIMULATION } from './simulation.config'
import type { SimulationValues } from './simulation.config'

/**
 * Estado de las simulaciones del panel de la maqueta. NO forma parte del
 * producto: las pantallas lo leen para decidir qué respuesta "devuelve" un
 * servicio simulado. Se guarda en el navegador para que sobreviva a un F5.
 */

const STORAGE_KEY = 'micorreo-maqueta:simulacion'

interface SimulationContextValue {
  readonly values: SimulationValues
  readonly setValue: (id: string, value: string | boolean) => void
  readonly reset: () => void
  /** Cantidad de controles con un valor distinto al por defecto. */
  readonly changedCount: number
}

const SimulationContext = createContext<SimulationContextValue | null>(null)

function readStored(): SimulationValues {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === null) return DEFAULT_SIMULATION
    const parsed = JSON.parse(raw) as Record<string, string | boolean>
    // Sólo se toman las claves que siguen existiendo en el catálogo.
    return Object.fromEntries(
      Object.entries(DEFAULT_SIMULATION).map(([id, value]) => [id, parsed[id] ?? value]),
    )
  } catch {
    return DEFAULT_SIMULATION
  }
}

function writeStored(values: SimulationValues) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(values))
  } catch {
    // Sin almacenamiento (modo privado): la simulación vive sólo en memoria.
  }
}

export function SimulationProvider({ children }: { readonly children: ReactNode }) {
  const [values, setValues] = useState<SimulationValues>(readStored)

  const setValue = useCallback((id: string, value: string | boolean) => {
    setValues((current) => {
      const next = { ...current, [id]: value }
      writeStored(next)
      return next
    })
  }, [])

  const reset = useCallback(() => {
    setValues(DEFAULT_SIMULATION)
    writeStored(DEFAULT_SIMULATION)
  }, [])

  const changedCount = useMemo(
    () => Object.keys(DEFAULT_SIMULATION).filter((id) => values[id] !== DEFAULT_SIMULATION[id]).length,
    [values],
  )

  const value = useMemo(() => ({ values, setValue, reset, changedCount }), [values, setValue, reset, changedCount])

  return <SimulationContext.Provider value={value}>{children}</SimulationContext.Provider>
}

export function useSimulation(): SimulationContextValue {
  const context = useContext(SimulationContext)
  if (context === null) throw new Error('useSimulation debe usarse dentro de <SimulationProvider>.')
  return context
}

/** Valor de un control puntual, para las pantallas. */
export function useSimulated<T extends string | boolean>(id: string): T {
  return useSimulation().values[id] as T
}

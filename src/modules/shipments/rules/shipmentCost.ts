/**
 * Costo del envío internacional a pagar a Correo Argentino (D-12, 01/12/2026).
 *
 * Regla tomada del HTML de la PM (fuente 3), `TARIFAS`, `tribOf` y `REP_COST`:
 *
 *   total = servicio postal + tributos nacionales (ARCA) + representación ante Aduana
 *         + tasa de gestión + derecho de exportación (D-20, D-28)
 *
 * D-28 (03/12/2026, reglas del cotizador del backend, documentation/fuentes/COTIZADOR-EXPO-BACKEND.md):
 * - Tasa de gestión = 2,7 % de los Derechos de Exportación en pesos, solo con fines comerciales.
 * - La tasa está exenta de IVA.
 * - Tipo de cambio: BNA billete venta del día hábil anterior.
 * - Derechos de Exportación: lo que muestra el modal de artículo (USD 0,00 por ahora).
 *
 * - Servicio postal: tarifa por servicio y tramo de peso. En EMS Paquetería se
 *   cobra el mayor entre el peso real y el volumétrico (L × A × H / 6000).
 *   El destino no cambia la tarifa (regla por destino sin definir, F-12/F-13).
 * - Tributos ARCA: sin fines comerciales, exento. Con fines comerciales,
 *   valor declarado en USD × tipo de cambio × 4,5 %.
 * - Representación ante Aduana: sin costo si se elige; si no, cargo fijo.
 * - Los derechos del país de destino NO entran: se prepagan aparte en Zonos.
 *
 * Todos los valores son de ejemplo (PMI-08). Cuando se definan los reales,
 * se cambian las constantes de este archivo.
 */

/** Tramos [peso máximo en gramos, precio en pesos]. HTML de la PM, `TARIFAS`. */
const TARIFFS: Record<string, readonly (readonly [number, number])[]> = {
  'Pequeño Paquete': [[100, 5200], [500, 7500], [1000, 11800], [2000, 16900]],
  'EMS Documentación': [[100, 9800], [250, 12400], [500, 15600], [1000, 21300], [1500, 26900], [2000, 32500]],
  'Encomienda Internacional': [[1000, 18500], [3000, 29900], [5000, 41200], [10000, 68500], [15000, 93800], [20000, 118900]],
  // EMS Paquetería: hasta 2 kg por tramo y después + $7.200 por cada kg adicional, hasta 20 kg.
  'EMS Paquetería': [
    [500, 24900], [1000, 31800], [1500, 38200], [2000, 44600],
    ...Array.from({ length: 18 }, (_, i) => [(i + 3) * 1000, 44600 + (i + 1) * 7200] as const),
  ],
}

/** Servicios que cobran por el mayor entre peso real y volumétrico (PAQ-04). */
const VOLUMETRIC_SERVICES = new Set(['EMS Paquetería'])
export const VOLUMETRIC_DIVISOR = 6000
/** Tipo de cambio de ejemplo: BNA billete venta del día hábil anterior (D-28). */
export const EXCHANGE_RATE_ARS_PER_USD = 1000
/** Fecha de ejemplo del tipo de cambio (día hábil anterior). */
export const EXCHANGE_RATE_DATE = '02/12/2026'
export const EXCHANGE_RATE_LABEL = 'Cotización USD (BNA billete venta)'
export const ARCA_TAX_RATE = 0.045
/** Cargo por continuar sin representación ante Aduana (ejemplo, $16.000). */
export const NO_REPRESENTATION_COST = 16000
/** Tasa de gestión administrativa: 2,7 % de los Derechos de Exportación en pesos (D-28, ZP01). */
export const MANAGEMENT_FEE_RATE = 0.027
/** Derecho de exportación: lo que muestra el modal de artículo, USD 0,00 (D-28). */
export const EXPORT_DUTY_USD = 0

export const roundCents = (value: number) => Math.round(value * 100) / 100

export interface ShipmentCostInput {
  readonly service: string
  readonly weightKg: number
  /** Ej.: «50 × 40 × 30 cm». Si no se puede leer, no hay peso volumétrico. */
  readonly measures: string
  readonly commercial: boolean
  readonly declaredValueUsd: number
  readonly customsRepresentation: boolean
}

export interface ShipmentCost {
  readonly postalPrice: number
  /** null = exento (sin fines comerciales). */
  readonly arcaTax: number | null
  readonly representationCost: number
  readonly managementFee: number
  readonly exportDutyUsd: number
  /** Derecho de exportación en pesos. */
  readonly exportDuty: number
  /** La tasa de gestión está exenta de IVA (D-28): siempre 0. */
  readonly vat: number
  readonly total: number
  readonly volumetricKg: number | null
  /** Peso por el que se cobra el servicio. */
  readonly chargeKg: number
  readonly usesVolumetric: boolean
  /** Peso máximo del tramo aplicado, en kg, o null si el peso supera la tabla. */
  readonly tierKg: number | null
}

/** Lee «50 × 40 × 30 cm» (también con «x») y devuelve el peso volumétrico en kg. */
export function volumetricWeightKg(measures: string): number | null {
  const dims = (measures.match(/\d+(?:[.,]\d+)?/g) ?? []).slice(0, 3).map((n) => Number(n.replace(',', '.')))
  if (dims.length < 3 || !dims.every((n) => Number.isFinite(n) && n > 0)) return null
  return dims.reduce((product, n) => product * n, 1) / VOLUMETRIC_DIVISOR
}

export function computeShipmentCost(input: ShipmentCostInput): ShipmentCost {
  const volumetricKg = volumetricWeightKg(input.measures)
  const usesVolumetric =
    VOLUMETRIC_SERVICES.has(input.service) && volumetricKg !== null && volumetricKg > input.weightKg
  const chargeKg = usesVolumetric && volumetricKg !== null ? volumetricKg : input.weightKg
  const tiers = TARIFFS[input.service] ?? []
  const tier = tiers.find(([maxGrams]) => chargeKg * 1000 <= maxGrams)
  const postalPrice = tier ? tier[1] : 0
  const arcaTax = input.commercial
    ? Math.round(input.declaredValueUsd * EXCHANGE_RATE_ARS_PER_USD * ARCA_TAX_RATE)
    : null
  const representationCost = input.customsRepresentation ? 0 : NO_REPRESENTATION_COST
  const exportDuty = input.commercial ? roundCents(EXPORT_DUTY_USD * EXCHANGE_RATE_ARS_PER_USD) : 0
  const managementFee = input.commercial ? roundCents(exportDuty * MANAGEMENT_FEE_RATE) : 0
  const vat = 0
  return {
    postalPrice,
    arcaTax,
    representationCost,
    managementFee,
    exportDutyUsd: input.commercial ? EXPORT_DUTY_USD : 0,
    exportDuty,
    vat,
    total: roundCents(postalPrice + (arcaTax ?? 0) + representationCost + managementFee + exportDuty),
    volumetricKg,
    chargeKg,
    usesVolumetric,
    tierKg: tier ? tier[0] / 1000 : null,
  }
}

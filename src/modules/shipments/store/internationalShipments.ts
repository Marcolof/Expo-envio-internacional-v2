import { useSyncExternalStore } from 'react'
import { computeShipmentCost, roundCents, type ShipmentCost } from '../rules/shipmentCost'

/**
 * Envíos internacionales guardados (Mis envíos). Maqueta: vive en memoria y en
 * `sessionStorage`, para que «Guardar» del paso 4 aparezca en la lista.
 *
 * Estados: HTML de la PM v2 (fuente 3) y Figma 15876:37121. D-07: pendientes →
 * «Gestionar»; listos → «Crear rótulo»; caducado → «Gestionar» (D-08).
 */

export type InternationalShipmentStatus =
  | 'PENDIENTE_ZONOS'
  | 'PENDIENTE_FE'
  | 'PREPAGADO_ZONOS'
  /** Decisión propuesta (01/12/2026, Figma 16297:38188): al entrar a Gestionar se recotiza y se avisa. */
  | 'COTIZACION_VENCIDA'
  | 'LISTO'
  | 'CADUCADO'

/** Detalle del envío que usan Gestionar, el pago y el Éxito (cada fila conserva el suyo). */
export interface ShipmentArticle {
  readonly name: string
  readonly code: string
  readonly quantity: number
  readonly unitPriceUsd: number
  readonly unitWeightKg: number
}

export interface ShipmentDetails {
  readonly service: string
  readonly sender: string
  readonly articles: readonly ShipmentArticle[]
  /** Ej.: «50 × 40 × 30 cm». */
  readonly measures: string
  readonly weightKg: number
  readonly customsRepresentation: boolean
  // Los montos no se guardan: se calculan con `shipmentCost(row)` (D-12).
}

export interface InternationalShipmentRow {
  readonly id: string
  readonly date: string
  readonly originBranch: string
  readonly recipient: string
  readonly destination: string
  /** ID de declaración de Zonos o null si falta. */
  readonly zonosId: string | null
  readonly commercial: boolean
  readonly category: string
  readonly tracking: string | null
  readonly status: InternationalShipmentStatus
  /** Para «Lista para llevar a sucursal hasta el …». */
  readonly readyUntil?: string
  readonly paid: boolean
  readonly details?: ShipmentDetails
  /** Diferencia de precio al recotizar una cotización vencida (ejemplo). */
  readonly quoteIncreaseArs?: number
  /** N° de factura E ya validada (solo con fines comerciales). */
  readonly invoiceE?: string
}

/**
 * Caso de ejemplo único (carpeta «Envio internacionales figma»,
 * `modules/documentation/caso-de-ejemplo.md`, 30/11 y 01/12/2026).
 * Sin fines comerciales: Uruguay, 3 artículos, USD 450,00, 12 kg → $93.800,00 (D-12, D-30).
 */
const GIFT_DETAILS: ShipmentDetails = {
  service: 'Encomienda Internacional',
  sender: 'Sofía Gómez',
  articles: [
    { name: 'Remera de algodón', code: '61.09', quantity: 3, unitPriceUsd: 30, unitWeightKg: 0.5 },
    { name: 'Libro', code: '49.01', quantity: 3, unitPriceUsd: 40, unitWeightKg: 1.5 },
    { name: 'Termo de acero', code: '96.17', quantity: 3, unitPriceUsd: 80, unitWeightKg: 2 },
  ],
  measures: '50 × 40 × 30 cm',
  weightKg: 12,
  customsRepresentation: true,
}

/** Con fines comerciales: Estados Unidos, 3 artículos, USD 645,00, 12 kg → $93.800,00: los derechos de exportación son USD 0,00 por ahora (D-12, D-30). */
const COMMERCIAL_DETAILS: ShipmentDetails = {
  service: 'Encomienda Internacional',
  sender: 'Sofía Gómez',
  articles: [
    { name: 'Cartera de cuero', code: '42.02', quantity: 3, unitPriceUsd: 120, unitWeightKg: 1 },
    { name: 'Poncho de lana', code: '62.14', quantity: 3, unitPriceUsd: 80, unitWeightKg: 2 },
    { name: 'Yerba mate (1 kg)', code: '09.03', quantity: 3, unitPriceUsd: 15, unitWeightKg: 1 },
  ],
  measures: '50 × 40 × 30 cm',
  weightKg: 12,
  customsRepresentation: true,
}

/**
 * Sin fines comerciales · Ayuda familiar (caso-de-ejemplo.md §7.2, 02/12/2026):
 * España, 3 artículos, USD 210,00, 5 kg con embalaje → $41.203,27.
 */
const FAMILY_AID_DETAILS: ShipmentDetails = {
  service: 'Encomienda Internacional',
  sender: 'Sofía Gómez',
  articles: [
    { name: 'Campera de abrigo', code: '62.01', quantity: 2, unitPriceUsd: 60, unitWeightKg: 1.2 },
    { name: 'Bufanda de lana', code: '61.17', quantity: 3, unitPriceUsd: 15, unitWeightKg: 0.3 },
    { name: 'Útiles escolares (kit)', code: '48.20', quantity: 3, unitPriceUsd: 15, unitWeightKg: 0.5 },
  ],
  measures: '40 × 30 × 30 cm',
  weightKg: 5,
  customsRepresentation: true,
}

export const DEFAULT_DETAILS = GIFT_DETAILS

/** Detalle de la fila, o el de ejemplo según si es comercial (filas viejas sin detalle). */
export function shipmentDetails(row: InternationalShipmentRow): ShipmentDetails {
  return row.details ?? (row.commercial ? COMMERCIAL_DETAILS : GIFT_DETAILS)
}

/** D-12: costo calculado del envío (servicio por tramo + ARCA + representación). */
export function shipmentCost(row: InternationalShipmentRow): ShipmentCost {
  const d = shipmentDetails(row)
  const cost = computeShipmentCost({
    service: d.service,
    weightKg: d.weightKg,
    measures: d.measures,
    commercial: row.commercial,
    declaredValueUsd: d.articles.reduce((sum, a) => sum + a.quantity * a.unitPriceUsd, 0),
    customsRepresentation: d.customsRepresentation,
  })
  // Cotización vencida: el servicio postal se recotiza (la diferencia es de ejemplo).
  const increase = row.quoteIncreaseArs ?? 0
  return increase === 0 ? cost : { ...cost, postalPrice: cost.postalPrice + increase, total: roundCents(cost.total + increase) }
}

/** Diferencia de ejemplo al recotizar (Figma 16297:38188: $93.800,00 → $95.200,00). */
export const REQUOTE_INCREASE_ARS = 1400

export const STATUS_LABELS: Record<InternationalShipmentStatus, string> = {
  PENDIENTE_ZONOS: 'Pendiente de declaración en Zonos',
  PENDIENTE_FE: 'Pendiente de ingreso de FE',
  PREPAGADO_ZONOS: 'Prepagado en Zonos · falta pagar el envío',
  COTIZACION_VENCIDA: 'Cotización vencida',
  LISTO: 'Lista para llevar a sucursal hasta el',
  CADUCADO: 'Caducado',
}

/** Caso de ejemplo: sucursal de imposición 9 de Julio. */
const ORIGIN = 'Sucursal 9 de Julio (Buenos Aires)'
const DEST_NO_COMMERCIAL = 'Uruguay - Montevideo'
const DEST_COMMERCIAL = 'Estados Unidos - Houston'

const GIFT = { originBranch: ORIGIN, recipient: 'Juan Perez', destination: DEST_NO_COMMERCIAL, commercial: false, category: 'Regalo', details: GIFT_DETAILS }
const COMMERCIAL = { originBranch: ORIGIN, recipient: 'Juan Perez', destination: DEST_COMMERCIAL, commercial: true, category: 'Venta de mercadería', details: COMMERCIAL_DETAILS }
const FAMILY_AID = { originBranch: ORIGIN, recipient: 'Lucía Pérez', destination: 'España - Madrid', commercial: false, category: 'Ayuda familiar', details: FAMILY_AID_DETAILS }

/**
 * Un caso por estado y tipo de envío: Figma «Mis envíos · todos los estados» (16296:37157,
 * sección Gestionar EDGE CASES 16291:50912). Destinos y montos de ejemplo.
 * D-18 (02/12/2026): se quitó la fila «Pendiente de pago» de destino sin Zonos; todo envío
 * tiene ID de declaración de Zonos.
 */
const FIGMA_ROWS: readonly InternationalShipmentRow[] = [
  { id: 'f1', date: '26/11/2026', ...GIFT, zonosId: null, tracking: null, status: 'PENDIENTE_ZONOS', paid: false },
  { id: 'f2', date: '26/11/2026', ...COMMERCIAL, zonosId: null, tracking: null, status: 'PENDIENTE_ZONOS', paid: false },
  { id: 'f3', date: '26/11/2026', ...COMMERCIAL, zonosId: 'ZN7K2P9Q4R1XA', tracking: null, status: 'PREPAGADO_ZONOS', paid: false },
  { id: 'f4', date: '26/11/2026', ...GIFT, zonosId: 'ZN9H1D5S7L2KP', tracking: null, status: 'PREPAGADO_ZONOS', paid: false },
  { id: 'f6', date: '26/11/2026', ...GIFT, zonosId: null, tracking: null, status: 'COTIZACION_VENCIDA', paid: false },
  { id: 'f7', date: '26/11/2026', ...COMMERCIAL, zonosId: 'ZN9H1D5S7L2KP', tracking: 'RR967910755AR', status: 'PENDIENTE_FE', paid: true },
  { id: 'f8', date: '26/11/2026', ...GIFT, zonosId: 'ZN9H1D5S7L2KP', tracking: 'RR967910755AR', status: 'LISTO', readyUntil: '23/12/2026', paid: true },
  { id: 'f9', date: '26/11/2026', ...COMMERCIAL, zonosId: 'ZN9H1D5S7L2KP', tracking: 'RR967910755AR', status: 'LISTO', readyUntil: '23/12/2026', paid: true, invoiceE: '0001-00012345' },
  { id: 'f10', date: '26/11/2026', ...GIFT, zonosId: 'ZN6R2T9W4K8MP', tracking: 'RR967910755AR', status: 'CADUCADO', paid: true },
  { id: 'f11', date: '26/11/2026', ...COMMERCIAL, zonosId: 'ZN6R2T9W4K8MP', tracking: 'RR967910755AR', status: 'CADUCADO', paid: true },
  // 02/12/2026: caso Ayuda familiar (caso-de-ejemplo.md §7.2), también visible en el Backoffice.
  { id: 'f12', date: '27/11/2026', ...FAMILY_AID, zonosId: 'ZN3F8M1C6V5QT', tracking: 'RR967910769AR', status: 'LISTO', readyUntil: '27/12/2026', paid: true },
]

// v5 (02/12/2026): suma la fila Ayuda familiar; la clave nueva descarta lo guardado antes.
const STORAGE_KEY = 'micorreo-maqueta:envios-internacionales:v5'
const listeners = new Set<() => void>()

function load(): readonly InternationalShipmentRow[] {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    return raw === null ? FIGMA_ROWS : (JSON.parse(raw) as InternationalShipmentRow[])
  } catch {
    return FIGMA_ROWS
  }
}

let rows: readonly InternationalShipmentRow[] = load()

function commit(next: readonly InternationalShipmentRow[]) {
  rows = next
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Sin almacenamiento: queda en memoria.
  }
  listeners.forEach((listener) => listener())
}

const DEMO_PREFIX = 'demo-'

export function addInternationalShipment(row: Omit<InternationalShipmentRow, 'id'>, idPrefix = ''): string {
  const id = `${idPrefix}${crypto.randomUUID()}`
  // Un solo envío de ejemplo del panel a la vez: el nuevo reemplaza al anterior.
  const base = idPrefix === DEMO_PREFIX ? rows.filter((r) => !r.id.startsWith(DEMO_PREFIX)) : rows
  commit([{ ...row, id }, ...base])
  return id
}

export function updateInternationalShipment(id: string, patch: Partial<Omit<InternationalShipmentRow, 'id'>>) {
  commit(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)))
}

export function removeInternationalShipment(id: string) {
  commit(rows.filter((row) => row.id !== id))
}

export function useInternationalShipments(): readonly InternationalShipmentRow[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => rows,
  )
}

/** D-07 / D-08: botón de la fila. */
export function rowAction(status: InternationalShipmentStatus): 'GESTIONAR' | 'CREAR_ROTULO' {
  return status === 'LISTO' ? 'CREAR_ROTULO' : 'GESTIONAR'
}

/** HTML de la PM v2: Modificar sin pago, sin ID de Zonos y sin factura E; Eliminar solo sin pago. */
export function canModify(row: InternationalShipmentRow): boolean {
  return !row.paid && row.zonosId === null && row.status !== 'PENDIENTE_FE'
}

export function canDelete(row: InternationalShipmentRow): boolean {
  return !row.paid
}

/**
 * Panel de la maqueta: crea un envío de ejemplo en el estado que necesita el
 * paso de Gestionar al que se quiere saltar (no forma parte del producto).
 */
export function createDemoShipment(
  step: 'TRIBUTOS' | 'PAGO' | 'FACTURA_E' | 'EXITO',
  commercial: boolean,
): string {
  const base = {
    date: '30/11/2026',
    originBranch: 'Sucursal 9 de Julio (Buenos Aires)',
    recipient: 'Juan Perez',
    destination: commercial ? DEST_COMMERCIAL : DEST_NO_COMMERCIAL,
    commercial,
    category: commercial ? 'Venta de mercadería' : 'Regalo',
    details: commercial ? COMMERCIAL_DETAILS : GIFT_DETAILS,
  }
  switch (step) {
    case 'TRIBUTOS':
      return addInternationalShipment({ ...base, zonosId: null, tracking: null, status: 'PENDIENTE_ZONOS', paid: false }, DEMO_PREFIX)
    case 'PAGO':
      return addInternationalShipment({ ...base, zonosId: 'ZN7K2P9Q4R1XA', tracking: null, status: 'PREPAGADO_ZONOS', paid: false }, DEMO_PREFIX)
    case 'FACTURA_E':
      return addInternationalShipment({ ...base, commercial: true, category: 'Venta de mercadería', details: COMMERCIAL_DETAILS, zonosId: 'ZN7K2P9Q4R1XA', tracking: 'RR123456785AR', status: 'PENDIENTE_FE', paid: true }, DEMO_PREFIX)
    case 'EXITO':
      return addInternationalShipment({ ...base, zonosId: 'ZN7K2P9Q4R1XA', tracking: 'RR123456785AR', status: 'LISTO', readyUntil: '30/12/2026', paid: true }, DEMO_PREFIX)
  }
}

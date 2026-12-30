import { useSyncExternalStore } from 'react'
import { computeShipmentCost, roundCents, type ShipmentCost } from '../rules/shipmentCost'

/**
 * Envíos internacionales guardados (Mis envíos). Maqueta: vive en memoria y en
 * `sessionStorage`, para que «Guardar» del paso 4 aparezca en la lista.
 *
 * Estados según Figma 15876:37121. Pendientes →
 * «Gestionar»; listos → «Crear rótulos» o «Ver rótulos»; caducado → «Gestionar».
 */

export type InternationalShipmentStatus =
  | 'PENDIENTE_ZONOS'
  | 'PENDIENTE_FE'
  | 'PREPAGADO_ZONOS'
  /** Figma 16297:38188: al entrar a Gestionar se recotiza y se avisa. */
  | 'COTIZACION_VENCIDA'
  | 'LISTO'
  | 'CADUCADO'
  /** Destino sin Zonos, todavía sin pagar. */
  | 'PENDIENTE_PAGO'
  /** Ambiente QA (15/12/2026): la factura E se está validando con ARCA. */
  | 'VALIDANDO_FE'
  /** Ambiente QA (15/12/2026): estado intermedio mientras se genera el número de seguimiento. */
  | 'GENERANDO_TT'
  /** El usuario canceló el envío sin pagar desde el menú ⋮. */
  | 'CANCELADO'

/** Los dos rótulos obligatorios de todo envío internacional. */
export type ShipmentLabelId = 'correo' | 'aduana'

export const SHIPMENT_LABELS: readonly { readonly id: ShipmentLabelId; readonly name: string }[] = [
  { id: 'correo', name: 'Rótulo 1: Envío Correo Argentino' },
  { id: 'aduana', name: 'Rótulo 2: Declaración de Aduana' },
]

/** Detalle del envío que usan Gestionar, el pago y el Éxito (cada fila conserva el suyo). */
export interface ShipmentArticle {
  readonly name: string
  readonly code: string
  readonly quantity: number
  readonly unitPriceUsd: number
  readonly unitWeightKg: number
  /** «Hecho en», código ISO del país de fabricación (sin dato en documentos). */
  readonly origin?: string
}

export interface ShipmentDetails {
  readonly service: string
  readonly sender: string
  readonly articles: readonly ShipmentArticle[]
  /** Ej.: «50 × 40 × 30 cm». */
  readonly measures: string
  readonly weightKg: number
  readonly customsRepresentation: boolean
  // Los montos no se guardan: se calculan con `shipmentCost(row)`.
}

export interface InternationalShipmentRow {
  readonly id: string
  readonly date: string
  readonly originBranch: string
  readonly recipient: string
  readonly destination: string
  /** ID de declaración de Zonos o null si falta. */
  readonly zonosId: string | null
  /**
   * El destino va con Zonos. Sin el dato (filas guardadas antes del 15/12/2026) se toma
   * con Zonos. Sin Zonos no hay ID de declaración ni paso Tributos, y Correo declara el contenido.
   */
  readonly zonos?: boolean
  readonly commercial: boolean
  readonly category: string
  readonly tracking: string | null
  readonly status: InternationalShipmentStatus
  /** Rótulos ya creados y guardados. Sin los dos, el envío queda «Pendiente de rótulos». */
  readonly labels?: Readonly<Partial<Record<ShipmentLabelId, boolean>>>
  readonly paid: boolean
  readonly details?: ShipmentDetails
  /** Diferencia de precio al recotizar una cotización vencida (ejemplo). */
  readonly quoteIncreaseArs?: number
  /** N° de factura E asociada al envío, o en curso de asociarse, con el pago acreditado (solo con fines comerciales). */
  readonly invoiceE?: string
  /** N° de factura E validada con ARCA, todavía sin asociar. */
  readonly invoiceValidated?: string
  /** N° de factura E ingresado sin respuesta de ARCA: se conserva para volver a validarlo. */
  readonly invoiceDraft?: string
  /** Zonos rechazó el ID al asociarlo con el pago; se borra con un ID nuevo vigente. */
  readonly zonosRejected?: boolean
  /** Motivo si ARCA rechazó la factura después del pago. */
  readonly invoiceRejection?: string
}

/**
 * Caso de ejemplo único.
 * Sin fines comerciales: España (antes Uruguay), 12 kg → $93.800,00. Sin artículos (contenido en Zonos).
 */
const GIFT_DETAILS: ShipmentDetails = {
  service: 'EMS Paquetería',
  sender: 'Sofía Gómez',
  // Destino con Zonos y sin fines comerciales → el contenido se declara en Zonos,
  // no hay artículos cargados en Correo (Gestionar: «Artículos: Se declara en Zonos», sin tabla).
  articles: [],
  // 40 × 20 × 10 (suma 70 cm). Peso volumétrico 1,3 kg < 12 kg: el precio no cambia.
  measures: '40 × 20 × 10 cm',
  weightKg: 12,
  customsRepresentation: true,
}

/** Con fines comerciales: Estados Unidos, 3 artículos, USD 645,00, 12 kg → $93.800,00: los derechos de exportación son USD 0,00 por ahora. */
const COMMERCIAL_DETAILS: ShipmentDetails = {
  service: 'EMS Paquetería',
  sender: 'Sofía Gómez',
  articles: [
    { name: 'Cartera de cuero', code: '42.02', quantity: 3, unitPriceUsd: 120, unitWeightKg: 1, origin: 'AR' },
    { name: 'Poncho de lana', code: '62.14', quantity: 3, unitPriceUsd: 80, unitWeightKg: 2, origin: 'AR' },
    { name: 'Yerba mate (1 kg)', code: '09.03', quantity: 3, unitPriceUsd: 15, unitWeightKg: 1, origin: 'BR' },
  ],
  measures: '40 × 20 × 10 cm',
  weightKg: 12,
  customsRepresentation: true,
}

/**
 * Sin fines comerciales · Ayuda familiar:
 * España, 5 kg con embalaje → $41.203,27. Sin artículos (contenido en Zonos).
 */
const FAMILY_AID_DETAILS: ShipmentDetails = {
  service: 'EMS Paquetería',
  sender: 'Sofía Gómez',
  // España va con Zonos; sin fines comerciales el contenido se declara en Zonos.
  articles: [],
  // 16/12/2026: 40 × 30 × 20 para que el peso volumétrico de EMS (4 kg) no supere los 5 kg declarados.
  measures: '40 × 30 × 20 cm',
  weightKg: 5,
  customsRepresentation: true,
}

export const DEFAULT_DETAILS = GIFT_DETAILS

/** Detalle de la fila, o el de ejemplo según si es comercial (filas viejas sin detalle). */
export function shipmentDetails(row: InternationalShipmentRow): ShipmentDetails {
  return row.details ?? (row.commercial ? COMMERCIAL_DETAILS : GIFT_DETAILS)
}

/** Costo calculado del envío (servicio por tramo + ARCA + representación). */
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
  PENDIENTE_FE: 'Pagado sin factura E',
  PREPAGADO_ZONOS: 'Prepagado en Zonos · falta pagar el envío',
  COTIZACION_VENCIDA: 'Cotización vencida',
  LISTO: 'Listo para llevar a la sucursal',
  CADUCADO: 'Caducado',
  PENDIENTE_PAGO: 'Pendiente de pago',
  VALIDANDO_FE: 'Validando Factura E (ARCA)',
  GENERANDO_TT: 'Obteniendo datos del envío (generando T&T)',
  CANCELADO: 'Cancelado',
}

/** Los dos rótulos están creados. */
export function labelsReady(row: Pick<InternationalShipmentRow, 'labels'>): boolean {
  return SHIPMENT_LABELS.every(({ id }) => row.labels?.[id] === true)
}

/** Estado que ve el usuario: un envío confirmado espera los dos rótulos antes de ir a la sucursal. */
export function statusLabel(row: Pick<InternationalShipmentRow, 'status' | 'labels'>): string {
  return row.status === 'LISTO' && !labelsReady(row) ? 'Pendiente de rótulos' : STATUS_LABELS[row.status]
}

/** El envío va con Zonos (las filas viejas, sin el dato, van con Zonos). */
export function rowUsesZonos(row: Pick<InternationalShipmentRow, 'zonos'>): boolean {
  return row.zonos !== false
}

/**
 * Sin fines comerciales y con Zonos, el contenido se declara solo en Zonos: el envío no
 * tiene artículos cargados en Correo.
 */
export function contentDeclaredInZonos(row: Pick<InternationalShipmentRow, 'zonos' | 'commercial'>): boolean {
  return rowUsesZonos(row) && !row.commercial
}

/** Caso de ejemplo: sucursal de imposición 9 de Julio. */
const ORIGIN = 'Sucursal 9 de Julio (Buenos Aires)'
// El caso de ejemplo sin fines con Zonos va a España (Uruguay no tiene Zonos).
const DEST_NO_COMMERCIAL = 'España - Madrid'
const DEST_COMMERCIAL = 'Estados Unidos - Houston'

const GIFT = { originBranch: ORIGIN, recipient: 'Juan Perez', destination: DEST_NO_COMMERCIAL, commercial: false, category: 'Regalo', details: GIFT_DETAILS }
const COMMERCIAL = { originBranch: ORIGIN, recipient: 'Juan Perez', destination: DEST_COMMERCIAL, commercial: true, category: 'Venta de mercadería', details: COMMERCIAL_DETAILS }
/** Destinos sin Zonos (ambiente QA, 15/12/2026). */
const NO_ZONOS_GIFT_DETAILS: ShipmentDetails = {
  service: 'EMS Paquetería',
  sender: 'Sofía Gómez',
  articles: [{ name: 'Antiparras de natación', code: '', quantity: 2, unitPriceUsd: 350, unitWeightKg: 0.15, origin: 'CN' }],
  measures: '10 × 10 × 10 cm',
  weightKg: 1,
  customsRepresentation: true,
}
const NO_ZONOS_GIFT = { originBranch: ORIGIN, recipient: 'Juan Perez', destination: 'Andorra - Andorra la Vella', commercial: false, category: 'Regalo', details: NO_ZONOS_GIFT_DETAILS, zonos: false }
const NO_ZONOS_COMMERCIAL = { originBranch: ORIGIN, recipient: 'Juan Perez', destination: 'Brasil - Río de Janeiro', commercial: true, category: 'Venta de mercadería', details: COMMERCIAL_DETAILS, zonos: false }

const FAMILY_AID = { originBranch: ORIGIN, recipient: 'Lucía Pérez', destination: 'España - Madrid', commercial: false, category: 'Ayuda familiar', details: FAMILY_AID_DETAILS }

/**
 * Un caso por estado y tipo de envío: Figma «Mis envíos · todos los estados» (16296:37157,
 * sección Gestionar EDGE CASES 16291:50912). Destinos y montos de ejemplo.
 * Vuelven los destinos sin Zonos (filas n1 a n4, con
 * «No aplica» en Declaración Zonos) y los estados nuevos vistos en el ambiente QA.
 */
const FIGMA_ROWS: readonly InternationalShipmentRow[] = [
  { id: 'f1', date: '26/11/2026', ...GIFT, zonosId: null, tracking: null, status: 'PENDIENTE_ZONOS', paid: false },
  { id: 'f2', date: '26/11/2026', ...COMMERCIAL, zonosId: null, tracking: null, status: 'PENDIENTE_ZONOS', paid: false },
  { id: 'f3', date: '26/11/2026', ...COMMERCIAL, zonosId: 'ZN7K2P9Q4R1XA', tracking: null, status: 'PREPAGADO_ZONOS', paid: false },
  { id: 'f4', date: '26/11/2026', ...GIFT, zonosId: 'ZN9H1D5S7L2KP', tracking: null, status: 'PREPAGADO_ZONOS', paid: false },
  { id: 'f6', date: '26/11/2026', ...GIFT, zonosId: null, tracking: null, status: 'COTIZACION_VENCIDA', paid: false },
  { id: 'f7', date: '26/11/2026', ...COMMERCIAL, zonosId: 'ZN9H1D5S7L2KP', tracking: 'RR967910755AR', status: 'PENDIENTE_FE', paid: true, invoiceValidated: '0001-00012345' },
  { id: 'f8', date: '26/11/2026', ...GIFT, zonosId: 'ZN9H1D5S7L2KP', tracking: 'RR967910755AR', status: 'LISTO', paid: true },
  { id: 'f9', date: '26/11/2026', ...COMMERCIAL, zonosId: 'ZN9H1D5S7L2KP', tracking: 'RR967910755AR', status: 'LISTO', labels: { correo: true, aduana: true }, paid: true, invoiceE: '0001-00012345' },
  { id: 'f10', date: '26/11/2026', ...GIFT, zonosId: 'ZN6R2T9W4K8MP', tracking: 'RR967910755AR', status: 'CADUCADO', paid: true },
  { id: 'f11', date: '26/11/2026', ...COMMERCIAL, zonosId: 'ZN6R2T9W4K8MP', tracking: 'RR967910755AR', status: 'CADUCADO', paid: true, invoiceE: '0001-00012345' },
  // 02/12/2026: caso Ayuda familiar, también visible en el Backoffice.
  { id: 'f12', date: '27/11/2026', ...FAMILY_AID, zonosId: 'ZN3F8M1C6V5QT', tracking: 'RR967910769AR', status: 'LISTO', labels: { correo: true }, paid: true },
  // Destinos sin Zonos y estados nuevos vistos en el ambiente QA.
  { id: 'n1', date: '15/12/2026', ...NO_ZONOS_GIFT, zonosId: null, tracking: null, status: 'PENDIENTE_PAGO', paid: false },
  { id: 'n2', date: '15/12/2026', ...NO_ZONOS_COMMERCIAL, zonosId: null, tracking: null, status: 'PENDIENTE_PAGO', paid: false },
  { id: 'n3', date: '15/12/2026', ...NO_ZONOS_COMMERCIAL, zonosId: null, tracking: 'EE967910768AR', status: 'VALIDANDO_FE', paid: true, invoiceE: '0002-00009997' },
  { id: 'n4', date: '15/12/2026', ...NO_ZONOS_GIFT, zonosId: null, tracking: null, status: 'GENERANDO_TT', paid: true },
  // Ejemplos sin Zonos en «Pagado sin factura E» y con el envío confirmado.
  { id: 'n5', date: '15/12/2026', ...NO_ZONOS_COMMERCIAL, zonosId: null, tracking: 'EE967910771AR', status: 'PENDIENTE_FE', paid: true, invoiceValidated: '0001-00012345' },
  { id: 'n6', date: '15/12/2026', ...NO_ZONOS_GIFT, zonosId: null, tracking: 'EE967910785AR', status: 'LISTO', paid: true },
  { id: 'n7', date: '15/12/2026', ...NO_ZONOS_COMMERCIAL, zonosId: null, tracking: 'EE967910799AR', status: 'LISTO', labels: { correo: true, aduana: true }, paid: true, invoiceE: '0002-00009998' },
  // Envíos cancelados, como en el ambiente QA (con y sin Zonos).
  { id: 'c1', date: '15/12/2026', ...NO_ZONOS_GIFT, zonosId: null, tracking: null, status: 'CANCELADO', paid: false },
  { id: 'c2', date: '15/12/2026', ...NO_ZONOS_COMMERCIAL, zonosId: null, tracking: null, status: 'CANCELADO', paid: false },
]

// v6 (15/12/2026): filas sin Zonos y estados nuevos; la clave nueva descarta lo guardado antes.
const STORAGE_KEY = 'micorreo-maqueta:envios-internacionales:v17'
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

/** Guarda un rótulo creado, sin pisar el otro. */
export function saveShipmentLabel(id: string, label: ShipmentLabelId) {
  commit(rows.map((row) => (row.id === id ? { ...row, labels: { ...row.labels, [label]: true } } : row)))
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

/**
 * Botón de la fila. Mientras se valida la factura E o se
 * genera el N° de seguimiento, el usuario no tiene nada que hacer: la fila ofrece «Ver detalle».
 */
export function rowAction(
  row: Pick<InternationalShipmentRow, 'status' | 'labels'>,
): 'GESTIONAR' | 'CREAR_ROTULOS' | 'VER_ROTULOS' | 'VER_DETALLE' {
  if (row.status === 'VALIDANDO_FE' || row.status === 'GENERANDO_TT') return 'VER_DETALLE'
  if (row.status !== 'LISTO') return 'GESTIONAR'
  return labelsReady(row) ? 'VER_ROTULOS' : 'CREAR_ROTULOS'
}

export interface MenuOption {
  readonly enabled: boolean
  /** Tooltip de la opción deshabilitada (textos del ambiente QA). */
  readonly reason?: string
}

export interface RowMenuOptions {
  readonly modify: MenuOption
  readonly withdraw: MenuOption
  readonly cancel: MenuOption
}

const on: MenuOption = { enabled: true }
const off = (reason: string): MenuOption => ({ enabled: false, reason })

/**
 * Menú ⋮ de Mis envíos igual al ambiente QA. Reglas y tooltips de DEV:
 * - Modificar y Cancelar: solo sin pagar (incluye «Prepagado en Zonos», que todavía no pagó el envío).
 * - Arrepentimiento: solo pagos.
 * - Cancelado: todo deshabilitado salvo «Ver detalle».
 * DEV también deshabilita Cancelar y Arrepentimiento cuando el envío ya está en camino o salió del
 * país («El envío ya está en camino o salió del país.»); la maqueta no tiene esos estados.
 * Reemplaza la regla anterior de Modificar (sin pago, sin ID de Zonos y sin factura E).
 */
export function rowMenuOptions(row: InternationalShipmentRow): RowMenuOptions {
  const cancelled = row.status === 'CANCELADO'
  const blocked = 'El envío ya está cancelado.'
  return {
    modify: !cancelled && !row.paid ? on : off('Solo envíos sin pagar.'),
    withdraw: !cancelled && row.paid ? on : off(cancelled ? blocked : 'Arrepentimiento es para envíos pagos.'),
    cancel: !cancelled && !row.paid ? on : off(cancelled ? blocked : 'El envío ya está pago. Usá Arrepentimiento.'),
  }
}

/**
 * Panel de la maqueta: crea un envío de ejemplo en el estado que necesita el
 * paso de Gestionar al que se quiere saltar (no forma parte del producto).
 */
export function createDemoShipment(
  step: 'TRIBUTOS' | 'PAGO' | 'EXITO',
  commercial: boolean,
  zonos = true,
): string {
  const linked = commercial ? { invoiceE: '0001-00012345' } : {}
  // Sin Zonos no hay paso Tributos; el salto a Tributos arranca en Pago.
  if (!zonos) {
    const noZonos = commercial ? NO_ZONOS_COMMERCIAL : NO_ZONOS_GIFT
    const base = { ...noZonos, date: '30/11/2026', zonosId: null }
    switch (step) {
      case 'TRIBUTOS':
      case 'PAGO':
        return addInternationalShipment({ ...base, tracking: null, status: 'PENDIENTE_PAGO', paid: false }, DEMO_PREFIX)
      case 'EXITO':
        return addInternationalShipment({ ...base, ...linked, tracking: 'EE123456785AR', status: 'LISTO', paid: true }, DEMO_PREFIX)
    }
  }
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
    case 'EXITO':
      return addInternationalShipment({ ...base, ...linked, zonosId: 'ZN7K2P9Q4R1XA', tracking: 'RR123456785AR', status: 'LISTO', paid: true }, DEMO_PREFIX)
  }
}

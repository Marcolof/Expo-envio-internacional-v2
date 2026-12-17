import { useMemo } from 'react'
import {
  contentDeclaredInZonos,
  rowUsesZonos,
  shipmentDetails,
  useInternationalShipments,
} from '@/modules/shipments/store/internationalShipments'
import type { InternationalShipmentRow } from '@/modules/shipments/store/internationalShipments'
import {
  computeShipmentCost,
  EXCHANGE_RATE_ARS_PER_USD,
  EXPORT_DUTY_USD,
  MANAGEMENT_FEE_RATE,
  roundCents as round2,
} from '@/modules/shipments/rules/shipmentCost'

/**
 * Datos del Backoffice internacional (BO-INT-EXPO-107).
 *
 * El BO lee los MISMOS envíos que Mis envíos de Mi Correo (02/12/2026): todo
 * envío pagado aparece acá con su ID de Zonos, su factura E y su estado. Lo que
 * el cliente no carga (DJEN, LMAN, factura SAP, N° de cliente SAP) se genera de
 * ejemplo a partir del ID del envío. Mapa de datos y decisiones:
 * `mapa-datos-micorreo-bo.md` y `caso-de-ejemplo.md` §7, en el proyecto de Figma.
 */

export type BoStatus = 'PAGADO' | 'PENDIENTE_FE' | 'VALIDANDO_FE' | 'GENERANDO_TT' | 'CADUCADO'
export type BoTone = 'success' | 'warning' | 'danger'

export const BO_STATUS: Record<BoStatus, { readonly label: string; readonly tone: BoTone }> = {
  PAGADO: { label: 'Pagado', tone: 'success' },
  PENDIENTE_FE: { label: 'Pendiente de factura E', tone: 'warning' },
  // 17/12/2026: estados nuevos de Mis envíos (ambiente QA, 15/12).
  VALIDANDO_FE: { label: 'Validando factura E (ARCA)', tone: 'warning' },
  GENERANDO_TT: { label: 'Obteniendo datos del envío', tone: 'warning' },
  CADUCADO: { label: 'Caducado', tone: 'danger' },
}

export interface BoShipmentItem {
  readonly name: string
  readonly quantity: number
  readonly hsCode: string
  readonly unit: string
  readonly unitWeightKg: number
  readonly unitValueUsd: number
  /** País de fabricación (ISO 3166-1); '' si el envío se guardó sin el dato. */
  readonly origin: string
}

interface Destination {
  readonly country: string
  readonly region: string
  readonly state: string
  readonly city: string
  readonly zip: string
  readonly address: string
}

interface Recipient {
  readonly name: string
  readonly company: string
  readonly phone: string
  readonly email: string
  readonly taxId: string
}

export interface BoShipment {
  /** ID interno del envío (el de Mis envíos). Identifica la ruta del detalle. */
  readonly id: string
  readonly tracking: string
  readonly djen: string
  readonly lman: string
  /** ISO local: `aaaa-mm-ddThh:mm`. */
  readonly registeredAt: string
  readonly service: string
  readonly weightKg: number
  readonly status: BoStatus
  readonly sapInvoice: string
  readonly commercial: boolean
  readonly category: string
  readonly customsRepresentation: boolean
  readonly sender: {
    readonly name: string
    readonly cuit: string
    readonly sapClient: string
    readonly miCorreoId: string
    readonly returnAddress: string
    readonly branch: string
  }
  readonly declaredUsd: number
  readonly items: readonly BoShipmentItem[]
  readonly parcel: { readonly measures: string; readonly weightKg: number; readonly chargeableKg: number }
  readonly destination: Destination
  readonly recipient: Recipient
  /**
   * 17/12/2026: el destino trabaja con Zonos. Sin Zonos no hay ID de declaración ni prepago de
   * derechos e impuestos del destino, y Correo declara el contenido.
   */
  readonly usesZonos: boolean
  /** Con Zonos y sin fines comerciales: el contenido se declara en Zonos y no hay artículos en Mi Correo. */
  readonly contentInZonos: boolean
  /** null = el destino no trabaja con Zonos. */
  readonly zonos: { readonly id: string; readonly expired: boolean } | null
  /** null = no requiere (sin fines comerciales). */
  readonly invoiceE: { readonly number: string | null; readonly amountUsd: number; readonly validating: boolean } | null
  /** Fecha de la factura SAP (`dd/mm/aaaa`): la del registro del envío. */
  readonly sapInvoiceDate: string
  /**
   * Costos del BO (03/12/2026), con las columnas de la tabla del BO de Figma:
   * servicio postal, tasa de gestión, derecho de exportación, costo de no
   * representación, cotización USD (BNA billete venta, D-28), IVA (exento) y total. No muestra los
   * tributos ARCA (pregunta abierta BO-C1).
   */
  readonly costs: {
    readonly postal: number
    readonly managementFee: number
    readonly exportDutyUsd: number
    /** Solo se cobra si el cliente elige no ser representado ante Aduana. */
    readonly noRepresentation: number
    readonly usdRate: number
    readonly vat: number
    readonly total: number
  }
}

/** Tipo de cambio de ejemplo de Mi Correo: BNA billete venta del día hábil anterior (D-28). */
export const BO_USD_RATE = EXCHANGE_RATE_ARS_PER_USD

const round3 = (value: number) => Math.round(value * 1000) / 1000

/** D-28: tasa = 2,7 % de los Derechos de Exportación en pesos, solo con fines comerciales; exenta de IVA. */
function boCosts(postal: number, noRepresentation: number, commercial: boolean): BoShipment['costs'] {
  const dutyUsd = commercial ? EXPORT_DUTY_USD : 0
  const duty = round2(dutyUsd * BO_USD_RATE)
  const managementFee = commercial ? round2(duty * MANAGEMENT_FEE_RATE) : 0
  return {
    postal,
    managementFee,
    exportDutyUsd: dutyUsd,
    noRepresentation,
    usdRate: BO_USD_RATE,
    vat: 0,
    total: round2(postal + managementFee + duty + noRepresentation),
  }
}

/** Cuenta de ejemplo del prototipo (la misma de Mi Correo). */
const SENDER_ACCOUNT = {
  cuit: '20-12345678-9',
  sapClient: '0001045872',
  miCorreoId: 'MC-00458213',
  returnAddress: 'DEP - Depósito c24 (San Martín 2500)',
}

/** Destinos y destinatarios del caso de ejemplo (caso-de-ejemplo.md §7), por país. */
const DESTINATIONS: Record<string, { readonly destination: Destination; readonly recipient: Recipient }> = {
  Uruguay: {
    destination: {
      country: 'Uruguay',
      region: 'País limítrofe',
      state: 'Montevideo',
      city: 'Montevideo',
      zip: '11200',
      address: 'Av. 18 de Julio 1234, apto. 5',
    },
    recipient: {
      name: 'Juan Perez',
      company: 'Distribuidora del Plata',
      phone: '+598 30 12345678',
      email: 'destinatario@ejemplo.com',
      taxId: '12345678900123123',
    },
  },
  'Estados Unidos': {
    destination: {
      country: 'Estados Unidos',
      region: 'Países del resto del mundo',
      state: 'Texas',
      city: 'Houston',
      zip: '77002',
      address: '1200 Main St',
    },
    recipient: {
      name: 'Juan Perez',
      company: 'Houston Imports LLC',
      phone: '+1 713 555 0100',
      email: 'compras@ejemplo.com',
      taxId: 'EIN 12-3456789',
    },
  },
  Brasil: {
    destination: {
      country: 'Brasil',
      region: 'Países limítrofes',
      state: 'Río de Janeiro',
      city: 'Río de Janeiro',
      zip: '22021-001',
      address: 'Av. Atlântica 1702',
    },
    recipient: {
      name: 'Juan Perez',
      company: 'Rio Importações Ltda.',
      phone: '+55 21 91234-5678',
      email: 'compras@ejemplo.com',
      taxId: 'CNPJ 12.345.678/0001-90',
    },
  },
  Andorra: {
    destination: {
      country: 'Andorra',
      region: 'Países de Europa',
      state: '-',
      city: 'Andorra la Vella',
      zip: 'AD500',
      address: 'Av. Meritxell 45',
    },
    recipient: {
      name: 'Juan Perez',
      company: '-',
      phone: '+376 812 345',
      email: 'destinatario@ejemplo.com',
      taxId: '-',
    },
  },
  España: {
    destination: {
      country: 'España',
      region: 'Países de Europa',
      state: 'Madrid',
      city: 'Madrid',
      zip: '28013',
      address: 'Calle Mayor 22, 3.º B',
    },
    recipient: {
      name: 'Lucía Pérez',
      company: '-',
      phone: '+34 911 234 567',
      email: 'lucia.perez@ejemplo.com',
      taxId: 'NIE X1234567L',
    },
  },
}

/** Número estable de ejemplo a partir del ID del envío (DJEN, LMAN, SAP). */
function seed(id: string, mod: number): number {
  let h = 7
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 1_000_003
  return h % mod
}

const pad = (n: number, size: number) => String(n).padStart(size, '0')

/** `dd/mm/aaaa` → `aaaa-mm-ddThh:mm` (la hora es de ejemplo). */
function toIso(date: string, id: string): string {
  const [d = '01', m = '01', y = '2026'] = date.split('/')
  const hour = 9 + seed(id, 9)
  const minute = seed(id + 'm', 4) * 15
  return `${y}-${m}-${d}T${pad(hour, 2)}:${pad(minute, 2)}`
}

function boStatus(row: InternationalShipmentRow): BoStatus {
  if (row.status === 'CADUCADO') return 'CADUCADO'
  if (row.status === 'PENDIENTE_FE') return 'PENDIENTE_FE'
  if (row.status === 'VALIDANDO_FE') return 'VALIDANDO_FE'
  if (row.status === 'GENERANDO_TT') return 'GENERANDO_TT'
  return 'PAGADO'
}

/** Arma la vista del BO de un envío pagado de Mis envíos. */
export function toBoShipment(row: InternationalShipmentRow): BoShipment {
  const full = shipmentDetails(row)
  /*
   * BO con 1 solo artículo por envío (03/12/2026, pedido del usuario, igual que el
   * Figma del BO). Mi Correo sigue con sus 3 artículos: el recorte es solo del BO.
   * El peso del paquete pasa a ser el del artículo (sin embalaje, supuesto) y el
   * costo se recalcula con ese peso.
   */
  const articles = full.articles.slice(0, 1)
  // D-38: sin artículos (contenido declarado solo en Zonos) se usa el peso del paquete.
  const weightKg = articles.length === 0 ? full.weightKg : round3(articles.reduce((sum, a) => sum + a.quantity * a.unitWeightKg, 0))
  const declaredUsd = articles.reduce((sum, a) => sum + a.quantity * a.unitPriceUsd, 0)
  const details = { ...full, articles, weightKg }
  const base = computeShipmentCost({
    service: details.service,
    weightKg,
    measures: details.measures,
    commercial: row.commercial,
    declaredValueUsd: declaredUsd,
    customsRepresentation: details.customsRepresentation,
  })
  const cost = { ...base, postalPrice: base.postalPrice + (row.quoteIncreaseArs ?? 0) }
  /** Peso aforado: el mayor entre el real y el volumétrico (como en el Figma del BO). */
  const chargeableKg = round3(Math.max(weightKg, base.volumetricKg ?? 0))
  const country = row.destination.split(' - ')[0] ?? ''
  const city = row.destination.split(' - ')[1] ?? '-'
  const known = DESTINATIONS[country]
  return {
    id: row.id,
    tracking: row.tracking ?? '-',
    djen: `DJEN-2026-${pad(5000 + seed(row.id, 900), 5)}`,
    lman: `LMAN-2026-${pad(100 + seed(row.id + 'l', 400), 5)}`,
    registeredAt: toIso(row.date, row.id),
    service: details.service,
    weightKg: details.weightKg,
    status: boStatus(row),
    sapInvoice: `005-${pad(12000 + seed(row.id + 's', 900), 8)}`,
    commercial: row.commercial,
    category: row.category,
    customsRepresentation: details.customsRepresentation,
    sender: { name: details.sender, ...SENDER_ACCOUNT, branch: row.originBranch },
    declaredUsd,
    items: details.articles.map((a) => ({
      name: a.name,
      quantity: a.quantity,
      hsCode: a.code,
      unit: 'Unidad',
      unitWeightKg: a.unitWeightKg,
      unitValueUsd: a.unitPriceUsd,
      origin: a.origin ?? '',
    })),
    parcel: { measures: details.measures, weightKg: details.weightKg, chargeableKg },
    destination: known?.destination ?? { country, region: '-', state: '-', city, zip: '-', address: '-' },
    recipient: known?.recipient ?? { name: row.recipient, company: '-', phone: '-', email: '-', taxId: '-' },
    usesZonos: rowUsesZonos(row),
    contentInZonos: contentDeclaredInZonos(row),
    zonos: rowUsesZonos(row) ? { id: row.zonosId ?? '-', expired: row.status === 'CADUCADO' } : null,
    invoiceE: row.commercial
      ? { number: row.invoiceE ?? null, amountUsd: declaredUsd, validating: row.status === 'VALIDANDO_FE' }
      : null,
    sapInvoiceDate: row.date,
    costs: boCosts(cost.postalPrice, cost.representationCost, row.commercial),
  }
}

/** Envíos que ve el BO: los pagados de Mis envíos (sin pago no hay N° de seguimiento ni DJEN). */
export function useBoShipments(): readonly BoShipment[] {
  const rows = useInternationalShipments()
  return useMemo(
    () =>
      rows
        .filter((row) => row.paid)
        .map(toBoShipment)
        .sort((a, b) => b.registeredAt.localeCompare(a.registeredAt)),
    [rows],
  )
}

/** CUIT/CUIL de ejemplo que trae resultados (la cuenta de Mi Correo). */
export const BO_DEMO_CUIT = SENDER_ACCOUNT.cuit

/** Rango de fechas de ejemplo para la búsqueda por fecha. */
export const BO_DEMO_RANGE = { from: '2026-11-01', to: '2026-11-30' } as const

/** Envío que abre el paso «Detalle» del panel (con fines comerciales, factura E validada). */
export const BO_SAMPLE_ID = 'f9'

/**
 * Atajos del panel: un detalle por caso de ejemplo, agrupados por destino con o sin Zonos
 * (17/12/2026). Son los mismos envíos pagados de Mis envíos.
 */
export const BO_SAMPLE_GROUPS = [
  {
    title: 'Destino con Zonos',
    cases: [
      { id: 'f8', label: 'Regalo · contenido en Zonos' },
      { id: 'f12', label: 'Ayuda familiar · contenido en Zonos' },
      { id: 'f9', label: 'Comercial · factura E' },
      { id: 'f7', label: 'Comercial · sin factura E' },
      { id: 'f10', label: 'Caducado' },
    ],
  },
  {
    title: 'Destino sin Zonos',
    cases: [
      { id: 'n6', label: 'Regalo · artículos en Mi Correo' },
      { id: 'n7', label: 'Comercial · factura E' },
      { id: 'n3', label: 'Comercial · validando factura E' },
      { id: 'n5', label: 'Comercial · sin factura E' },
      { id: 'n4', label: 'Obteniendo datos del envío' },
    ],
  },
] as const

const digits = (value: string) => value.replace(/\D/g, '')

/** Envíos de un remitente. Coincide por CUIT/CUIL parcial (solo dígitos) o por nombre. */
export function searchByCuit(all: readonly BoShipment[], query: string): readonly BoShipment[] {
  const q = query.trim()
  if (q === '') return []
  const qDigits = digits(q)
  return all.filter((s) =>
    qDigits.length > 0
      ? digits(s.sender.cuit).includes(qDigits)
      : s.sender.name.toLowerCase().includes(q.toLowerCase()),
  )
}

/** Envíos registrados entre dos fechas (`aaaa-mm-dd`, ambas incluidas), de todos los remitentes. */
export function searchByDate(all: readonly BoShipment[], from: string, to: string): readonly BoShipment[] {
  if (from === '' || to === '') return []
  return all.filter((s) => {
    const day = s.registeredAt.slice(0, 10)
    return day >= from && day <= to
  })
}

/* --- Formatos ------------------------------------------------------------- */

const ars = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const formatArs = (value: number) => `$ ${ars.format(value)}`
export const formatUsd = (value: number) => `USD ${ars.format(value)}`
export const formatKg = (value: number) =>
  `${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 3 }).format(value)} kg`

/** `aaaa-mm-ddThh:mm` → `{ date: dd/mm/aaaa, time: hh:mm hs }`. */
export function splitDateTime(iso: string) {
  const [day = '', time = ''] = iso.split('T')
  const [y = '', m = '', d = ''] = day.split('-')
  return { date: `${d}/${m}/${y}`, time: `${time} hs`, short: `${d}/${m}/${y.slice(2)}` }
}

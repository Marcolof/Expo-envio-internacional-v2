/**
 * Datos de ejemplo del Backoffice internacional (BO-INT-EXPO-107).
 *
 * Todo es ficticio. El primer envío replica el de Figma (`577:11921` y
 * `577:12080`), con los datos de la fila para que la tabla y el detalle
 * coincidan. Definición: `bo-historial-envios-expo.md` en el proyecto de Figma.
 */

export type BoShipmentStatus = 'PAGADO'

export const BO_STATUS_LABELS: Record<BoShipmentStatus, string> = {
  PAGADO: 'Pagado',
}

export interface BoShipmentItem {
  readonly name: string
  readonly quantity: number
  readonly hsCode: string
  readonly unit: string
  readonly unitWeightKg: number
  readonly unitValueUsd: number
  readonly exportDutyUsd: number
}

export interface BoShipment {
  readonly tracking: string
  readonly djen: string
  readonly lman: string
  /** ISO local: `aaaa-mm-ddThh:mm`. */
  readonly registeredAt: string
  readonly service: string
  readonly weightKg: number
  readonly status: BoShipmentStatus
  readonly sapInvoice: string
  readonly sender: {
    readonly name: string
    readonly cuit: string
    readonly sapClient: string
    readonly miCorreoId: string
    readonly returnAddress: string
    readonly branch: string
  }
  readonly declaration: {
    readonly country: string
    readonly region: string
    readonly category: string
    readonly totalUsd: number
  }
  readonly items: readonly BoShipmentItem[]
  readonly parcel: {
    readonly measures: string
    readonly weightKg: number
    readonly chargeableKg: number
  }
  readonly destination: {
    readonly country: string
    readonly state: string
    readonly city: string
    readonly zip: string
    readonly address: string
  }
  readonly recipient: {
    readonly name: string
    readonly company: string
    readonly phone: string
    readonly email: string
    readonly taxId: string
  }
  readonly costs: {
    readonly postal: number
    readonly representation: number
    readonly taxes: number
    readonly exportDuty: number
  }
}

/** Cotización de referencia del derecho de exportación (Figma). */
export const BO_USD_RATE = 1520

export const BO_SHIPMENTS: readonly BoShipment[] = [
  {
    tracking: 'EX100245881AR',
    djen: 'DJEN-2026-05184',
    lman: 'LMAN-2026-00192',
    registeredAt: '2026-11-03T16:40',
    service: 'Encomienda Internacional',
    weightKg: 12,
    status: 'PAGADO',
    sapInvoice: '005-00012421',
    sender: {
      name: 'Sofía Ríos',
      cuit: '20-22123123-1',
      sapClient: '0001045872',
      miCorreoId: 'MC-00458213',
      returnAddress: 'Av. 9 de Julio 1500',
      branch: 'BUENOS AIRES - 9 DE JULIO',
    },
    declaration: { country: 'Estados Unidos', region: 'América del Norte', category: 'Regalos', totalUsd: 890 },
    items: [
      { name: 'Remera de algodón', quantity: 2, hsCode: '6109.10.00', unit: 'Unidad', unitWeightKg: 0.25, unitValueUsd: 30, exportDutyUsd: 0 },
    ],
    parcel: { measures: '50 x 40 x 30 cm', weightKg: 12, chargeableKg: 12 },
    destination: { country: 'Estados Unidos', state: 'Texas', city: 'Houston', zip: '77002', address: 'Golden Tower, piso 9 D' },
    recipient: {
      name: 'Juan Perez',
      company: 'Distribuidora del Plata',
      phone: '+1 713 555 0142',
      email: 'destinatario@ejemplo.com',
      taxId: '12345678900123123',
    },
    costs: { postal: 10000, representation: 10000, taxes: 0, exportDuty: 0 },
  },
  {
    tracking: 'EX100245902AR',
    djen: 'DJEN-2026-05231',
    lman: 'LMAN-2026-00201',
    registeredAt: '2026-11-12T10:15',
    service: 'Encomienda Internacional',
    weightKg: 3.2,
    status: 'PAGADO',
    sapInvoice: '005-00012488',
    sender: {
      name: 'Sofía Ríos',
      cuit: '20-22123123-1',
      sapClient: '0001045872',
      miCorreoId: 'MC-00458213',
      returnAddress: 'Av. 9 de Julio 1500',
      branch: 'BUENOS AIRES - 9 DE JULIO',
    },
    declaration: { country: 'Chile', region: 'América del Sur', category: 'Muestras comerciales', totalUsd: 240 },
    items: [
      { name: 'Taza de cerámica', quantity: 4, hsCode: '6912.00.00', unit: 'Unidad', unitWeightKg: 0.4, unitValueUsd: 25, exportDutyUsd: 0 },
      { name: 'Mate de calabaza', quantity: 2, hsCode: '4602.19.00', unit: 'Unidad', unitWeightKg: 0.3, unitValueUsd: 70, exportDutyUsd: 0 },
    ],
    parcel: { measures: '30 x 25 x 20 cm', weightKg: 3.2, chargeableKg: 3.2 },
    destination: { country: 'Chile', state: 'Región Metropolitana', city: 'Santiago', zip: '8320000', address: 'Av. Providencia 1234, of. 5' },
    recipient: {
      name: 'Camila Soto',
      company: 'Importadora Andina SpA',
      phone: '+56 2 2345 6789',
      email: 'compras@ejemplo.cl',
      taxId: '76.123.456-7',
    },
    costs: { postal: 6200, representation: 4500, taxes: 0, exportDuty: 0 },
  },
  {
    tracking: 'EX100246117AR',
    djen: 'DJEN-2026-05302',
    lman: 'LMAN-2026-00215',
    registeredAt: '2026-11-18T09:05',
    service: 'Encomienda Internacional',
    weightKg: 5.5,
    status: 'PAGADO',
    sapInvoice: '005-00012530',
    sender: {
      name: 'Martín Acosta',
      cuit: '20-30456789-4',
      sapClient: '0001046120',
      miCorreoId: 'MC-00461877',
      returnAddress: 'Bv. Oroño 845',
      branch: 'ROSARIO - CENTRO',
    },
    declaration: { country: 'España', region: 'Europa', category: 'Venta de mercadería', totalUsd: 1350 },
    items: [
      { name: 'Cartera de cuero', quantity: 3, hsCode: '4202.21.00', unit: 'Unidad', unitWeightKg: 0.9, unitValueUsd: 450, exportDutyUsd: 40.5 },
    ],
    parcel: { measures: '45 x 35 x 25 cm', weightKg: 5.5, chargeableKg: 6.563 },
    destination: { country: 'España', state: 'Madrid', city: 'Madrid', zip: '28013', address: 'Calle Mayor 22, 3.º B' },
    recipient: {
      name: 'Lucía Fernández',
      company: 'Marroquinería Sol SL',
      phone: '+34 911 234 567',
      email: 'pedidos@ejemplo.es',
      taxId: 'B12345678',
    },
    costs: { postal: 21500, representation: 10000, taxes: 0, exportDuty: 61560 },
  },
  {
    tracking: 'EX100246230AR',
    djen: 'DJEN-2026-05347',
    lman: 'LMAN-2026-00219',
    registeredAt: '2026-11-21T14:30',
    service: 'Encomienda Internacional',
    weightKg: 8,
    status: 'PAGADO',
    sapInvoice: '005-00012562',
    sender: {
      name: 'Distribuidora del Sur S.A.',
      cuit: '30-71234567-9',
      sapClient: '0001039954',
      miCorreoId: 'MC-00433019',
      returnAddress: 'Calle 12 n.º 1020',
      branch: 'LA PLATA - CENTRO',
    },
    declaration: { country: 'Brasil', region: 'América del Sur', category: 'Venta de mercadería', totalUsd: 980 },
    items: [
      { name: 'Vino Malbec 750 ml', quantity: 6, hsCode: '2204.21.00', unit: 'Botella', unitWeightKg: 1.3, unitValueUsd: 120, exportDutyUsd: 0 },
      { name: 'Dulce de leche 450 g', quantity: 10, hsCode: '1901.90.20', unit: 'Unidad', unitWeightKg: 0.5, unitValueUsd: 26, exportDutyUsd: 0 },
    ],
    parcel: { measures: '60 x 40 x 35 cm', weightKg: 8, chargeableKg: 14 },
    destination: { country: 'Brasil', state: 'São Paulo', city: 'São Paulo', zip: '01310-100', address: 'Av. Paulista 1000, sala 41' },
    recipient: {
      name: 'Rafael Costa',
      company: 'Empório Sul Ltda.',
      phone: '+55 11 3456 7890',
      email: 'compras@ejemplo.com.br',
      taxId: '12.345.678/0001-90',
    },
    costs: { postal: 32400, representation: 10000, taxes: 0, exportDuty: 0 },
  },
]

/** CUIT/CUIL de ejemplo que trae resultados (el de Figma). */
export const BO_DEMO_CUIT = '20-22123123-1'

/** Rango de fechas de ejemplo para la búsqueda por fecha. */
export const BO_DEMO_RANGE = { from: '2026-11-01', to: '2026-11-30' } as const

const digits = (value: string) => value.replace(/\D/g, '')

/** Envíos de un remitente. Coincide por CUIT/CUIL parcial (solo dígitos) o por nombre. */
export function searchByCuit(query: string): readonly BoShipment[] {
  const q = query.trim()
  if (q === '') return []
  const qDigits = digits(q)
  return BO_SHIPMENTS.filter((s) =>
    qDigits.length > 0
      ? digits(s.sender.cuit).includes(qDigits)
      : s.sender.name.toLowerCase().includes(q.toLowerCase()),
  )
}

/** Envíos registrados entre dos fechas (`aaaa-mm-dd`, ambas incluidas), de todos los remitentes. */
export function searchByDate(from: string, to: string): readonly BoShipment[] {
  if (from === '' || to === '') return []
  return BO_SHIPMENTS.filter((s) => {
    const day = s.registeredAt.slice(0, 10)
    return day >= from && day <= to
  })
}

export function findBoShipment(tracking: string | undefined): BoShipment | undefined {
  return BO_SHIPMENTS.find((s) => s.tracking === tracking)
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

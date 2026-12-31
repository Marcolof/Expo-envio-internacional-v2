import { formatWeightKg } from '@/shared/lib/formatCurrency'
import { Modal } from '@/shared/ui/Modal'
import { statusLabel, contentDeclaredInZonos, shipmentDetails } from '../store/internationalShipments'
import { DESTINATIONS } from '../mocks/destinations.mocks'
import type { InternationalShipmentRow } from '../store/internationalShipments'
import styles from './ShipmentDetailModal.module.css'

/**
 * «Ver detalle» abre el modal «Detalles del envío internacional»
 * (Figma, componente «modal detalle cotización» 11786:87001; pantallas v2.0 16970:53515 y
 * 16970:53705). Reemplaza a la página de detalle del 16/12. Origen, Destino y Datos del paquete
 * en tablas de solo lectura. Los datos de contacto y direcciones son de ejemplo.
 *
 * 21/12/2026: alineado con DEV (pedido del usuario). Suma arriba el bloque «Envío» (N° de orden y
 * Estado; con seguimiento, también Fecha y N° de seguimiento). El modal es el mismo con y sin fines
 * comerciales y con y sin Zonos: el valor del contenido va siempre en USD y no hay bloque de
 * artículos. Figma: pantallas 16970:53515, 16970:53705, 17199:61609 y 17199:61650.
 */

/** Valor de ejemplo cuando el contenido se declaró en Zonos y no hay artículos cargados en Correo. */
const ZONOS_EXAMPLE_VALUE_USD = 450

interface Cell {
  readonly label: string
  readonly value: string
}

/** Sucursal de imposición del caso de ejemplo (9 de Julio). */
const ORIGIN_ROW: readonly Cell[] = [
  { label: 'Sucursal de imposición', value: '9 DE JULIO' },
  { label: 'Provincia', value: 'BUENOS AIRES' },
  { label: 'Dirección', value: 'Av. Vedia 1120' },
  { label: 'Código postal', value: '6500' },
  { label: 'Teléfono', value: '02317 42-1234' },
]

const formatDecimal = (n: number) => n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function Table({ rows }: { readonly rows: readonly (readonly Cell[])[] }) {
  return (
    <div className={styles.table}>
      {rows.map((row, i) => (
        <div key={i} className={styles.block} style={{ gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))` }}>
          {row.map((c) => (
            <span key={`h-${c.label}`} className={styles.head}>
              {c.label}
            </span>
          ))}
          {row.map((c) => (
            <span key={`v-${c.label}`} className={styles.cell}>
              {c.value}
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}

export interface ShipmentDetailModalProps {
  readonly row: InternationalShipmentRow | null
  readonly onClose: () => void
}

export function ShipmentDetailModal({ row, onClose }: ShipmentDetailModalProps) {
  if (row === null) return null
  const d = shipmentDetails(row)
  const dest = DESTINATIONS[row.destination]
  const [length = '-', width = '-', height = '-'] = (d.measures.match(/\d+(?:[.,]\d+)?/g) ?? []).map(
    (n) => `${formatDecimal(Number(n.replace(',', '.')))} cm`,
  )
  const articlesUsd = d.articles.reduce((sum, a) => sum + a.quantity * a.unitPriceUsd, 0)
  const valueUsd = articlesUsd === 0 && contentDeclaredInZonos(row) ? ZONOS_EXAMPLE_VALUE_USD : articlesUsd
  const status = statusLabel(row)
  const envio: Cell[] = [
    { label: 'N° de orden', value: row.id },
    { label: 'Estado', value: status },
    ...(row.tracking !== null
      ? [
          { label: 'Fecha', value: row.date },
          { label: 'N° de seguimiento', value: row.tracking },
        ]
      : []),
  ]
  const email = `${row.recipient.toLowerCase().replace(/\s+/g, '.').normalize('NFD').replace(/[̀-ͯ]/g, '')}@ejemplo.com`

  return (
    <Modal isOpen onClose={onClose} title="Detalles del envío internacional" size="xl" centered className={styles.dialog}>
      <section className={styles.section}>
        <h3 className={styles.sectionLabel}>Envío</h3>
        <Table rows={[envio]} />
      </section>
      <section className={styles.section}>
        <h3 className={styles.sectionLabel}>Origen</h3>
        <Table rows={[ORIGIN_ROW]} />
      </section>
      <section className={styles.section}>
        <h3 className={styles.sectionLabel}>Destino</h3>
        <Table
          rows={[
            [
              { label: 'Nombre del destinatario', value: row.recipient },
              { label: 'Teléfono', value: dest?.phone ?? '-' },
              { label: 'Email', value: email },
            ],
            [
              { label: 'Dirección', value: dest?.address ?? '-' },
              { label: 'Código postal', value: dest?.postalCode ?? '-' },
              { label: 'Ciudad', value: dest?.city ?? row.destination },
              { label: 'Provincia / Región', value: dest?.region ?? '-' },
              { label: 'País', value: dest?.country ?? row.destination },
            ],
          ]}
        />
      </section>
      <section className={styles.section}>
        <h3 className={styles.sectionLabel}>Datos del paquete</h3>
        <Table
          rows={[
            [
              { label: 'Servicio postal', value: d.service },
              { label: 'Tipo de producto', value: 'Paquete' },
              { label: 'N° de bultos', value: '1' },
              { label: 'Peso del paquete (contenido + embalaje)', value: formatWeightKg(d.weightKg) },
            ],
            [
              { label: 'Largo', value: length },
              { label: 'Ancho', value: width },
              { label: 'Alto', value: height },
              // Como DEV: el valor va en USD también cuando el contenido se declaró en Zonos.
              { label: 'Valor del contenido', value: `USD ${formatDecimal(valueUsd)}` },
              { label: 'Moneda', value: 'USD' },
            ],
          ]}
        />
      </section>
    </Modal>
  )
}

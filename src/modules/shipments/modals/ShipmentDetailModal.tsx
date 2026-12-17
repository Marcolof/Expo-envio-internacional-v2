import { countryName } from '@/shared/lib/worldCountries'
import { Modal } from '@/shared/ui/Modal'
import { contentDeclaredInZonos, shipmentDetails } from '../store/internationalShipments'
import type { InternationalShipmentRow } from '../store/internationalShipments'
import styles from './ShipmentDetailModal.module.css'

/**
 * PM-26 (17/12/2026): «Ver detalle» abre el modal «Detalles del envío internacional»
 * (Figma, componente «modal detalle cotización» 11786:87001; pantallas v2.0 16970:53515 y
 * 16970:53705). Reemplaza a la página de detalle del 16/12. Origen, Destino y Datos del paquete
 * en tablas de solo lectura. Los datos de contacto y direcciones son de ejemplo.
 */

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

interface DestinationContact {
  readonly phone: string
  readonly address: string
  readonly postalCode: string
  readonly city: string
  readonly region: string
  readonly country: string
}

/** Datos de ejemplo por destino de las filas de Mis envíos. */
const DESTINATIONS: Readonly<Record<string, DestinationContact>> = {
  'España - Madrid': { phone: '+34 612 345 678', address: 'Calle de Alcalá 123, 4.º B', postalCode: '28009', city: 'Madrid', region: 'Madrid', country: '🇪🇸 España' },
  'Estados Unidos - Houston': { phone: '+1 713 555 0142', address: '1200 Main St, Apt 4B', postalCode: '77002', city: 'Houston', region: 'Texas', country: '🇺🇸 Estados Unidos' },
  'Brasil - Río de Janeiro': { phone: '+55 21 91234-5678', address: 'Av. Atlântica 1702', postalCode: '22021-001', city: 'Río de Janeiro', region: 'Río de Janeiro', country: '🇧🇷 Brasil' },
  'Andorra - Andorra la Vella': { phone: '+376 812 345', address: 'Av. Meritxell 45', postalCode: 'AD500', city: 'Andorra la Vella', region: '-', country: '🇦🇩 Andorra' },
}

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
  const inZonos = contentDeclaredInZonos(row)
  const valueUsd = d.articles.reduce((sum, a) => sum + a.quantity * a.unitPriceUsd, 0)
  const email = `${row.recipient.toLowerCase().replace(/\s+/g, '.').normalize('NFD').replace(/[̀-ͯ]/g, '')}@ejemplo.com`

  return (
    <Modal isOpen onClose={onClose} title="Detalles del envío internacional" size="xl" centered>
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
              { label: 'Peso del paquete (contenido + embalaje)', value: `${formatDecimal(d.weightKg)} kg` },
            ],
            [
              { label: 'Largo', value: length },
              { label: 'Ancho', value: width },
              { label: 'Alto', value: height },
              // D-38: sin fines comerciales con Zonos, el contenido se declara en Zonos.
              { label: 'Valor del contenido', value: inZonos ? 'Se declara en Zonos' : `USD ${formatDecimal(valueUsd)}` },
              { label: 'Moneda', value: inZonos ? '-' : 'USD' },
            ],
          ]}
        />
      </section>
      {/* PEI-294: contenido por artículo con «Hecho en». Con Zonos y sin fines comerciales no hay artículos. */}
      {!inZonos && d.articles.length > 0 && (
        <section className={styles.section}>
          <h3 className={styles.sectionLabel}>Contenido</h3>
          <Table
            rows={d.articles.map((a) => [
              { label: 'Artículo', value: a.name },
              { label: 'Cantidad', value: String(a.quantity) },
              { label: 'Valor unitario', value: `USD ${formatDecimal(a.unitPriceUsd)}` },
              { label: 'Hecho en', value: a.origin !== undefined && a.origin !== '' ? countryName(a.origin) : '-' },
            ])}
          />
        </section>
      )}
    </Modal>
  )
}

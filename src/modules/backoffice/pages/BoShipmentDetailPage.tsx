import type { ReactNode } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useToast } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import {
  BO_STATUS_LABELS,
  BO_USD_RATE,
  findBoShipment,
  formatArs,
  formatKg,
  formatUsd,
  splitDateTime,
} from '../data/boShipments'
import { ArrowLeftIcon, CopyIcon, DownloadIcon } from '../components/icons'
import styles from './BoShipmentDetailPage.module.css'

function Field({ label, children, wide }: { readonly label: string; readonly children: ReactNode; readonly wide?: boolean }) {
  return (
    <div className={cn(styles.field, wide && styles.fieldWide)}>
      <span className={styles.label}>{label}</span>
      <span className={styles.value}>{children}</span>
    </div>
  )
}

function Card({ title, aside, children }: { readonly title: string; readonly aside?: ReactNode; readonly children: ReactNode }) {
  return (
    <section className={styles.card}>
      <header className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>{title}</h2>
        {aside !== undefined && <span className={styles.cardAside}>{aside}</span>}
      </header>
      {children}
    </section>
  )
}

/**
 * Detalle del envío (BO-INT-EXPO-107, Figma `577:12080`). Solo lectura.
 * «Volver» regresa al histórico con la búsqueda que traía.
 */
export function BoShipmentDetailPage() {
  const { tracking } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { showToast } = useToast()
  const shipment = findBoShipment(tracking)

  if (shipment === undefined) return <Navigate to="/backoffice/envios" replace />

  const from = (location.state as { from?: string } | null)?.from ?? '/backoffice/envios'
  const { short } = splitDateTime(shipment.registeredAt)
  const itemsCount = shipment.items.reduce((sum, item) => sum + item.quantity, 0)
  const exportDutyUsd = shipment.items.reduce((sum, item) => sum + item.exportDutyUsd, 0)
  const exportDutyArs = exportDutyUsd * BO_USD_RATE
  const total = shipment.costs.postal + shipment.costs.representation + shipment.costs.taxes + shipment.costs.exportDuty

  const copy = () => {
    void navigator.clipboard?.writeText(shipment.tracking)
    showToast('Número de envío copiado.', 'success')
  }

  return (
    <div className={styles.page}>
      <button type="button" className={styles.back} onClick={() => navigate(from)}>
        <ArrowLeftIcon />
        Volver
      </button>

      <div className={styles.head}>
        <div>
          <h1 className={styles.name}>{shipment.sender.name}</h1>
          <div className={styles.meta}>
            <span className={styles.number}>#{shipment.tracking}</span>
            <button type="button" className={styles.copy} aria-label="Copiar número de envío" onClick={copy}>
              <CopyIcon />
            </button>
            <span className={styles.chip}>{BO_STATUS_LABELS[shipment.status]}</span>
            <span className={styles.registered}>Registrado el {short}</span>
          </div>
        </div>
        <button
          type="button"
          className={styles.download}
          onClick={() => showToast('Falta definir qué documento descarga «Descargar declaración».', 'info')}
        >
          <DownloadIcon />
          Descargar declaración
        </button>
      </div>

      <div className={styles.ids}>
        <Field label="Tracking/ID internacional">{shipment.tracking}</Field>
        <Field label="DJEN">{shipment.djen}</Field>
        <Field label="LMAN">{shipment.lman}</Field>
        <Field label="Servicio">{shipment.service}</Field>
        <Field label="Factura SAP">{shipment.sapInvoice}</Field>
      </div>

      <div className={styles.columns}>
        <div className={styles.column}>
          <Card title="Declaración">
            <div className={styles.grid}>
              <Field label="País">{shipment.declaration.country}</Field>
              <Field label="Rango geográfico">{shipment.declaration.region}</Field>
              <Field label="Categoría de envío">{shipment.declaration.category}</Field>
              <Field label="Cantidad de artículos">{itemsCount}</Field>
            </div>
            <div className={cn(styles.grid, styles.divided)}>
              <div className={styles.field}>
                <span className={styles.labelLg}>Valor total declarado</span>
                <span className={styles.valueLg}>{formatUsd(shipment.declaration.totalUsd)}</span>
              </div>
              <div className={styles.field}>
                <span className={styles.labelLg}>Peso declarado</span>
                <span className={styles.valueLg}>{formatKg(shipment.weightKg)}</span>
              </div>
            </div>
          </Card>

          <Card
            title="Contenido declarado"
            aside={`${shipment.items.length} ${shipment.items.length === 1 ? 'ítem' : 'ítems'}`}
          >
            {shipment.items.map((item) => (
              <div key={item.name} className={styles.item}>
                <div className={styles.itemHead}>
                  <span className={styles.itemName}>{item.name}</span>
                  <span className={styles.itemQty}>
                    Cantidad <strong>{item.quantity}</strong>
                  </span>
                </div>
                <div className={styles.grid}>
                  <Field label="Posición arancelaria">{item.hsCode}</Field>
                  <Field label="Unidad de medida">{item.unit}</Field>
                  <Field label="Peso unitario">{formatKg(item.unitWeightKg)}</Field>
                  <Field label="Peso total">{formatKg(item.unitWeightKg * item.quantity)}</Field>
                  <Field label="Valor unitario">{formatUsd(item.unitValueUsd)}</Field>
                  <Field label="Total">{formatUsd(item.unitValueUsd * item.quantity)}</Field>
                </div>
                <div className={styles.divided}>
                  <Field label="Derecho de exportación">{formatUsd(item.exportDutyUsd)}</Field>
                </div>
              </div>
            ))}
          </Card>

          <Card title="Paquete">
            <div className={styles.grid3}>
              <Field label="Medidas">{shipment.parcel.measures}</Field>
              <Field label="Peso">{formatKg(shipment.parcel.weightKg)}</Field>
              <Field label="Peso aforado">{formatKg(shipment.parcel.chargeableKg)}</Field>
            </div>
          </Card>

          <Card title="Origen">
            <div className={styles.grid}>
              <Field label="N.º de cliente SAP">{shipment.sender.sapClient}</Field>
              <Field label="ID de Mi Correo">{shipment.sender.miCorreoId}</Field>
              <Field label="Nombre y apellido / Razón social" wide>
                {shipment.sender.name}
              </Field>
              <Field label="CUIT/CUIL" wide>
                {shipment.sender.cuit}
              </Field>
              <Field label="Dirección de devolución" wide>
                {shipment.sender.returnAddress}
              </Field>
              <Field label="Sucursal de imposición" wide>
                {shipment.sender.branch}
              </Field>
            </div>
          </Card>

          <Card title="Destino">
            <div className={styles.grid}>
              <Field label="País de destino">{shipment.destination.country}</Field>
              <Field label="Provincia/Estado">{shipment.destination.state}</Field>
              <Field label="Ciudad">{shipment.destination.city}</Field>
              <Field label="Código postal">{shipment.destination.zip}</Field>
              <Field label="Dirección" wide>
                {shipment.destination.address}
              </Field>
            </div>
            <div className={styles.divided}>
              <h3 className={styles.subTitle}>Destinatario</h3>
              <div className={styles.stack}>
                <Field label="Nombre y apellido">{shipment.recipient.name}</Field>
                <Field label="Razón social">{shipment.recipient.company}</Field>
                <Field label="Número de teléfono">{shipment.recipient.phone}</Field>
                <Field label="Correo electrónico">{shipment.recipient.email}</Field>
                <Field label="Identificación tributaria del destinatario">{shipment.recipient.taxId}</Field>
              </div>
            </div>
          </Card>
        </div>

        <div className={styles.column}>
          <Card title="Derecho de exportación">
            <div className={styles.grid}>
              <Field label="Importe en USD">{formatUsd(exportDutyUsd)}</Field>
              <Field label="Importe en pesos">{formatArs(exportDutyArs)}</Field>
            </div>
            <div className={styles.divided}>
              <Field label="Total derecho de exportación">
                {formatUsd(exportDutyUsd)} - {formatArs(exportDutyArs)}
              </Field>
              <p className={styles.rate}>
                Cotización: USD 1 = {new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2 }).format(BO_USD_RATE)}{' '}
                según Banco Nación / BCRA
              </p>
            </div>
          </Card>

          <Card title="Detalle de costos">
            <dl className={styles.costs}>
              <div>
                <dt>Servicio postal</dt>
                <dd>{formatArs(shipment.costs.postal)}</dd>
              </div>
              <div>
                <dt>Costos de representación</dt>
                <dd>{formatArs(shipment.costs.representation)}</dd>
              </div>
              <div>
                <dt>Tributos incluidos</dt>
                <dd>{formatArs(shipment.costs.taxes)}</dd>
              </div>
              <div>
                <dt>Derecho de exportación</dt>
                <dd>{formatArs(shipment.costs.exportDuty)}</dd>
              </div>
              <div className={styles.costsTotal}>
                <dt>Total</dt>
                <dd>{formatArs(total)}</dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  )
}

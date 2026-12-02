import type { ReactNode } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useToast } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import {
  BO_STATUS,
  BO_USD_RATE,
  formatArs,
  formatKg,
  formatUsd,
  splitDateTime,
  useBoShipments,
} from '../data/boShipments'
import type { BoTone } from '../data/boShipments'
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

function Pill({ tone, children }: { readonly tone: BoTone | 'neutral'; readonly children: ReactNode }) {
  return <span className={cn(styles.pill, styles[`pill_${tone}`])}>{children}</span>
}

/** Valor pendiente de regla o decisión (mapa de datos §4). */
function ToDefine({ children = 'A definir' }: { readonly children?: ReactNode }) {
  return <span className={styles.toDefine}>{children}</span>
}

/**
 * Detalle del envío (BO-INT-EXPO-107, Figma `577:12080`). Solo lectura.
 * Muestra lo que el cliente cargó y gestionó en Mi Correo (mismo envío de Mis
 * envíos), más Zonos y factura E (02/12/2026). «Volver» conserva la búsqueda.
 */
export function BoShipmentDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { showToast } = useToast()
  const shipment = useBoShipments().find((s) => s.id === id)

  if (shipment === undefined) return <Navigate to="/backoffice/envios" replace />

  const from = (location.state as { from?: string } | null)?.from ?? '/backoffice/envios'
  const { short } = splitDateTime(shipment.registeredAt)
  const itemsCount = shipment.items.reduce((sum, item) => sum + item.quantity, 0)
  const status = BO_STATUS[shipment.status]

  const copy = () => {
    void navigator.clipboard?.writeText(shipment.tracking)
    showToast('Número de seguimiento copiado.', 'success')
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
            <button type="button" className={styles.copy} aria-label="Copiar número de seguimiento" onClick={copy}>
              <CopyIcon />
            </button>
            <Pill tone={status.tone}>{status.label}</Pill>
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
        <Field label="ID declaración Zonos">{shipment.zonos.id}</Field>
        <Field label="DJEN">{shipment.djen}</Field>
        <Field label="LMAN">{shipment.lman}</Field>
        <Field label="Factura SAP">{shipment.sapInvoice}</Field>
        <Field label="Factura E">
          {shipment.invoiceE === null ? 'No requiere' : (shipment.invoiceE.number ?? 'Pendiente')}
        </Field>
      </div>

      <div className={styles.columns}>
        <div className={styles.column}>
          <Card title="Declaración">
            <div className={styles.grid}>
              <Field label="País">{shipment.destination.country}</Field>
              <Field label="Rango geográfico">{shipment.destination.region}</Field>
              <Field label="Tipo de envío">
                {shipment.commercial ? 'Con fines comerciales' : 'Sin fines comerciales'}
              </Field>
              <Field label="Categoría de envío">{shipment.category}</Field>
              <Field label="Cantidad de artículos">{itemsCount}</Field>
            </div>
            <div className={cn(styles.grid, styles.divided)}>
              <div className={styles.field}>
                <span className={styles.labelLg}>Valor total declarado</span>
                <span className={styles.valueLg}>{formatUsd(shipment.declaredUsd)}</span>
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
                  <Field label="Derecho de exportación">
                    {shipment.commercial ? <ToDefine /> : 'No corresponde'}
                  </Field>
                </div>
              </div>
            ))}
          </Card>

          <Card title="Paquete">
            <div className={styles.grid3}>
              <Field label="Medidas">{shipment.parcel.measures}</Field>
              <Field label="Peso">{formatKg(shipment.parcel.weightKg)}</Field>
              <Field label="Peso aforado">{formatKg(shipment.parcel.chargeableKg)}</Field>
              <Field label="Servicio" wide>
                {shipment.service}
              </Field>
              <Field label="Representación ante Aduana" wide>
                {shipment.customsRepresentation ? 'Sí, sin costo' : 'No'}
              </Field>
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
          <Card
            title="Declaración Zonos"
            aside={
              <Pill tone={shipment.zonos.expired ? 'danger' : 'success'}>
                {shipment.zonos.expired ? 'Caducada' : 'Asociada'}
              </Pill>
            }
          >
            <div className={styles.stack}>
              <Field label="ID de declaración">{shipment.zonos.id}</Field>
              <Field label="N° de seguimiento asociado">{shipment.tracking}</Field>
            </div>
            <p className={styles.note}>
              {shipment.zonos.expired
                ? 'El ID caducó o Zonos lo rechazó al asociarlo. El cliente tiene que cargar un ID nuevo en Gestionar; el pago se conserva.'
                : 'Los derechos e impuestos del país de destino se prepagaron en Zonos. No forman parte de los costos de Correo Argentino.'}
            </p>
          </Card>

          <Card
            title="Factura E"
            aside={
              shipment.invoiceE === null ? (
                <Pill tone="neutral">No requiere</Pill>
              ) : shipment.invoiceE.number === null ? (
                <Pill tone="warning">Pendiente</Pill>
              ) : (
                <Pill tone="success">Validada en ARCA</Pill>
              )
            }
          >
            {shipment.invoiceE === null ? (
              <p className={styles.noteFlat}>
                Los envíos sin fines comerciales no llevan factura E. Categoría: {shipment.category}.
              </p>
            ) : (
              <>
                <div className={styles.grid}>
                  <Field label="N° de factura E">
                    {shipment.invoiceE.number ?? 'Pendiente de carga'}
                  </Field>
                  <Field label="Monto">{formatUsd(shipment.invoiceE.amountUsd)}</Field>
                </div>
                {shipment.invoiceE.number === null && (
                  <p className={styles.note}>
                    El cliente la carga en Mi Correo › Gestionar › Factura E. Hasta entonces el envío no se puede imponer.
                  </p>
                )}
              </>
            )}
          </Card>

          <Card title="Derecho de exportación">
            {shipment.commercial ? (
              <>
                <div className={styles.grid}>
                  <Field label="Importe en USD">
                    <ToDefine />
                  </Field>
                  <Field label="Importe en pesos">
                    <ToDefine />
                  </Field>
                </div>
                <div className={styles.divided}>
                  <p className={styles.rate}>
                    Cotización de ejemplo: USD 1 = {formatArs(BO_USD_RATE)} (la misma de Mi Correo)
                  </p>
                  <p className={styles.note}>
                    Falta la regla de cálculo y definir si se cobra con el envío. Mi Correo hoy no lo muestra en
                    Gestionar ni lo suma al total.
                  </p>
                </div>
              </>
            ) : (
              <p className={styles.noteFlat}>No corresponde a envíos sin fines comerciales (a confirmar).</p>
            )}
          </Card>

          <Card title="Detalle de costos">
            <dl className={styles.costs}>
              <div>
                <dt>Servicio postal</dt>
                <dd>{formatArs(shipment.costs.postal)}</dd>
              </div>
              <div>
                <dt>Tributos nacionales (ARCA)</dt>
                <dd>{shipment.costs.arca === null ? 'Exento' : formatArs(shipment.costs.arca)}</dd>
              </div>
              <div>
                <dt>Representación ante Aduana</dt>
                <dd>{shipment.costs.representation === 0 ? 'Sin costo' : formatArs(shipment.costs.representation)}</dd>
              </div>
              {shipment.commercial && (
                <div>
                  <dt>Derecho de exportación</dt>
                  <dd>
                    <ToDefine>A definir · no incluido</ToDefine>
                  </dd>
                </div>
              )}
              <div className={styles.costsTotal}>
                <dt>Total pagado</dt>
                <dd>{formatArs(shipment.costs.total)}</dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  )
}

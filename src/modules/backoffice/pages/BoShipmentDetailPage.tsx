import type { ReactNode } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useToast } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import { countryName } from '@/shared/lib/worldCountries'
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
  const hasTracking = shipment.tracking !== '-'
  /*
   * 17/12/2026: casos nuevos de Mi Correo. Con Zonos y sin fines comerciales el contenido se
   * declara en Zonos (no hay artículos ni valor en Mi Correo); sin Zonos no hay ID de Zonos y
   * Correo declara el contenido; sin fines comerciales no se pide posición arancelaria.
   */
  const inZonos = shipment.contentInZonos
  const zonosId = shipment.zonos === null ? 'No aplica' : shipment.zonos.id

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
            <span className={styles.number}>{hasTracking ? `#${shipment.tracking}` : 'N° de seguimiento en generación'}</span>
            {hasTracking && (
              <button type="button" className={styles.copy} aria-label="Copiar número de seguimiento" onClick={copy}>
                <CopyIcon />
              </button>
            )}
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
        <Field label="Tracking/ID internacional">{hasTracking ? shipment.tracking : 'En generación'}</Field>
        <Field label="ID declaración Zonos">{zonosId}</Field>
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
              <Field label="Cantidad de artículos">{inZonos ? 'Se declara en Zonos' : itemsCount}</Field>
            </div>
            <div className={cn(styles.grid, styles.divided)}>
              <div className={styles.field}>
                <span className={styles.labelLg}>Valor total declarado</span>
                <span className={styles.valueLg}>{inZonos ? 'Se declara en Zonos' : formatUsd(shipment.declaredUsd)}</span>
              </div>
              <div className={styles.field}>
                <span className={styles.labelLg}>Peso declarado</span>
                <span className={styles.valueLg}>{formatKg(shipment.weightKg)}</span>
              </div>
            </div>
          </Card>

          <Card
            title="Contenido declarado"
            aside={
              inZonos ? (
                <Pill tone="neutral">En Zonos</Pill>
              ) : (
                `${shipment.items.length} ${shipment.items.length === 1 ? 'ítem' : 'ítems'}`
              )
            }
          >
            {inZonos && (
              <p className={styles.noteFlat}>
                El cliente declaró el contenido en Zonos: Mi Correo no tiene artículos ni valor declarado de este
                envío. Consultalo en Zonos con el ID de declaración {zonosId}.
              </p>
            )}
            {shipment.items.map((item) => (
              <div key={item.name} className={styles.item}>
                <div className={styles.itemHead}>
                  <span className={styles.itemName}>{item.name}</span>
                  <span className={styles.itemQty}>
                    Cantidad <strong>{item.quantity}</strong>
                  </span>
                </div>
                <div className={styles.grid}>
                  <Field label="Posición arancelaria">{item.hsCode === '' ? 'No aplica' : item.hsCode}</Field>
                  <Field label="Unidad de medida">{item.unit}</Field>
                  <Field label="Peso unitario">{formatKg(item.unitWeightKg)}</Field>
                  <Field label="Peso total">{formatKg(item.unitWeightKg * item.quantity)}</Field>
                  <Field label="Valor unitario">{formatUsd(item.unitValueUsd)}</Field>
                  <Field label="Total">{formatUsd(item.unitValueUsd * item.quantity)}</Field>
                  <Field label="Hecho en">{item.origin === '' ? 'Sin dato' : countryName(item.origin)}</Field>
                </div>
                <div className={styles.divided}>
                  <Field label="Derecho de exportación">{formatUsd(shipment.costs.exportDutyUsd)}</Field>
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
              <Field label="Domicilio remitente/depósito" wide>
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
          {shipment.zonos === null ? (
            <Card title="Declaración Zonos" aside={<Pill tone="neutral">No aplica</Pill>}>
              <p className={styles.noteFlat}>
                {shipment.destination.country} no trabaja con Zonos: no hay ID de declaración ni prepago de derechos
                e impuestos del país de destino. Correo Argentino declara el contenido con los artículos que cargó el
                cliente.
              </p>
            </Card>
          ) : (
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
                <Field label="N° de seguimiento asociado">{hasTracking ? shipment.tracking : 'En generación'}</Field>
                <Field label="Contenido">{inZonos ? 'Declarado en Zonos' : 'Declarado en Mi Correo'}</Field>
              </div>
              <p className={styles.note}>
                {shipment.zonos.expired
                  ? 'El ID caducó o Zonos lo rechazó al asociarlo. El cliente tiene que cargar un ID nuevo en Gestionar; el pago se conserva.'
                  : 'Los derechos e impuestos del país de destino se prepagaron en Zonos. No forman parte de los costos de Correo Argentino.'}
              </p>
            </Card>
          )}

          <Card
            title="Factura E"
            aside={
              shipment.invoiceE === null ? (
                <Pill tone="neutral">No requiere</Pill>
              ) : shipment.invoiceE.number === null ? (
                <Pill tone="warning">Pendiente</Pill>
              ) : shipment.invoiceE.validating ? (
                <Pill tone="warning">Validando en ARCA</Pill>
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
                    El pago está acreditado, pero no se pudo asociar la factura. El cliente la completa en Mi Correo ›
                    Gestionar › Factura E. Hasta entonces el envío no se puede imponer.
                  </p>
                )}
                {shipment.invoiceE.validating && (
                  <p className={styles.note}>
                    ARCA está validando la factura E que cargó el cliente. Hasta que la valide, el envío no se puede
                    imponer.
                  </p>
                )}
              </>
            )}
          </Card>

          <Card title="Derecho de exportación">
            <div className={styles.grid}>
              <Field label="Importe en USD">{formatUsd(shipment.costs.exportDutyUsd)}</Field>
              <Field label="Importe en pesos">
                {formatArs(shipment.costs.exportDutyUsd * shipment.costs.usdRate)}
              </Field>
            </div>
            <div className={styles.divided}>
              <Field label="Total derecho de exportación">
                {formatUsd(shipment.costs.exportDutyUsd)} - {formatArs(shipment.costs.exportDutyUsd * shipment.costs.usdRate)}
              </Field>
              <p className={styles.note}>
                {shipment.commercial
                  ? `Valor provisorio: USD 0,00 hasta que se defina la regla de cálculo. Cotización de ejemplo: USD 1 = ${formatArs(BO_USD_RATE)} (la de Mi Correo).`
                  : 'Los envíos sin fines comerciales no pagan derecho de exportación (a confirmar con el cliente).'}
              </p>
            </div>
          </Card>

          <Card title="Detalle de costos">
            <div className={styles.grid3}>
              <Field label="N.° factura SAP">{shipment.sapInvoice}</Field>
              <Field label="Fecha factura">{shipment.sapInvoiceDate}</Field>
              <Field label="Cotización USD (BNA billete venta)">{formatArs(shipment.costs.usdRate)}</Field>
            </div>
            <dl className={cn(styles.costs, styles.divided)}>
              <div>
                <dt>Servicio postal</dt>
                <dd>{formatArs(shipment.costs.postal)}</dd>
              </div>
              <div>
                <dt>Tasa de gestión</dt>
                <dd>{formatArs(shipment.costs.managementFee)}</dd>
              </div>
              <div>
                <dt>Derecho de exportación</dt>
                <dd>{formatUsd(shipment.costs.exportDutyUsd)}</dd>
              </div>
              <div>
                <dt>Costo de no representación</dt>
                <dd>{formatArs(shipment.costs.noRepresentation)}</dd>
              </div>
              <div>
                <dt>IVA (tasa de gestión)</dt>
                <dd>Exento</dd>
              </div>
              <div className={styles.costsTotal}>
                <dt>Total</dt>
                <dd>{formatArs(shipment.costs.total)}</dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  )
}

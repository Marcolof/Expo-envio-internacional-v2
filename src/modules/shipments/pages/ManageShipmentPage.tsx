import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { cn } from '@/shared/lib/cn'
import { countryName } from '@/shared/lib/worldCountries'
import { PageContainer } from '@/shared/layout/PageContainer'
import { Alert } from '@/shared/ui/Alert'
import { Button } from '@/shared/ui/Button'
import { Checkbox } from '@/shared/ui/Checkbox'
import { Input } from '@/shared/ui/Input'
import { Modal } from '@/shared/ui/Modal'
import { StepFlow } from '@/shared/ui/StepFlow'
import { useToast } from '@/shared/ui/Toast'
// Simulación de la maqueta (Zonos, ARCA). No forma parte del producto.
import { useSimulated } from '@/demo/simulation'
import { enterText, useFormValidation } from '@/shared/forms/useFormValidation'
import { DEMO_STEP_PARAM, getFlowOptions, setFlowStep, useAutofillRequests } from '@/demo/flow/flowProgress'
import internacionalIcon from '@/assets/icons/internacional.svg'
import { MercadoPagoCheckout, SecurityCheckModal } from '../components/manage/PaymentSimulation'
import {
  REQUOTE_INCREASE_ARS,
  contentDeclaredInZonos,
  rowUsesZonos,
  shipmentCost,
  shipmentDetails,
  updateInternationalShipment,
  useInternationalShipments,
} from '../store/internationalShipments'
import { EXCHANGE_RATE_ARS_PER_USD, EXCHANGE_RATE_DATE, EXCHANGE_RATE_LABEL } from '../rules/shipmentCost'
import type { InternationalShipmentRow } from '../store/internationalShipments'
import { formatCurrency, formatUsd, formatWeightKg } from '@/shared/lib/formatCurrency'
import styles from './ManageShipmentPage.module.css'

/**
 * La barra de scroll de «Datos para declarar» arranca debajo del encabezado (Figma 16419:39388).
 * El encabezado puede ocupar dos líneas en pantallas angostas: se mide y se pasa a la CSS.
 */
function trackZonosHeadHeight(thead: HTMLTableSectionElement | null) {
  const scroller = thead?.closest('div')
  if (thead == null || scroller == null) return
  const observer = new ResizeObserver(() => {
    scroller.style.setProperty('--zonos-head-height', `${thead.getBoundingClientRect().height}px`)
  })
  observer.observe(thead)
  return () => observer.disconnect()
}

/**
 * Gestionar — Figma 15954:38518. Los pasos dependen de si el destino va con Zonos y de si el
 * envío tiene fines comerciales. El rótulo no es un paso.
 *
 * | | Con Zonos | Sin Zonos |
 * |---|---|---|
 * | Sin fines comerciales | Tributos · Pago | Pago (sin stepper, solo el título) |
 * | Con fines comerciales | Tributos · Factura E de ARCA · Pago | Factura E de ARCA · Pago |
 *
 * La factura E se valida antes de pagar y se asocia al envío cuando se acredita el pago.
 */

type StepKey = 'TRIBUTOS' | 'FACTURA' | 'PAGO'
const STEP_TITLES: Record<StepKey, string> = { TRIBUTOS: 'Tributos', FACTURA: 'Factura E de ARCA', PAGO: 'Pago' }

type View = 'TRIBUTOS' | 'PAGO' | 'PAGADO' | 'FACTURA' | 'EXITO' | 'ERROR' | 'ERROR_FACTURA'

/** Esperas de Gestionar. */
type WaitKind = 'pago' | 'factura' | 'datos'
const WAIT_TEXTS: Record<WaitKind, { title: string; text: string; slow: string }> = {
  pago: { title: 'Procesando tu pago', text: 'No cierres esta ventana.', slow: '' },
  factura: {
    title: 'Validando tu factura E con ARCA',
    text: 'Puede tardar unos segundos.',
    slow: 'Estamos validando tu factura E. Te avisamos en Mis envíos cuando esté lista.',
  },
  datos: {
    title: 'Obteniendo datos del envío',
    text: 'Estamos generando el número de seguimiento.',
    slow: 'Estamos generando el número de seguimiento. Lo vas a ver en Mis envíos cuando esté listo.',
  },
}
/** Sin pagar, la validación no sigue en Mis envíos: hay que volver a tocar «Validar». */
const INVOICE_SLOW_UNPAID = 'ARCA está tardando más de lo normal. Volvé a intentarlo en unos minutos desde Gestionar.'
const WAIT_MS = 1600
type ZonosError = 'invalid' | 'expired' | null
/** Variante del aviso verde del paso Pago ya pagado. */
type PaidBanner = 'ok' | 'id-expired' | 'kept'

/** Montos, artículos y paquete salen del detalle de cada envío (`shipmentDetails`). */
function money(amount: number) {
  return formatCurrency(amount, 'ARS')
}

/** Fecha de la cotización del dólar, de ejemplo (Figma 15958:36165; BO-C5). */

interface InvoiceError {
  readonly title: string
  readonly text: string
  /** Ofrece «Modificar envío» para corregir los artículos (solo sin pagar). */
  readonly canModify?: boolean
}

/** N° de factura E: punto de venta (4 o 5 dígitos) y número (8 dígitos). Ej.: 0001-00012345. */
const INVOICE_FORMAT = /^\d{4,5}-\d{8}$/

/** Errores de la factura E: Error Box al final del formulario (Figma 16237:37551 y siguientes). */
function invoiceErrorFor(code: string): InvoiceError {
  switch (code) {
    case 'format':
      return {
        title: 'Revisá el N° de factura E',
        text: 'El formato no es válido. Ingresá el punto de venta y el número, por ejemplo: 0001-00012345.',
      }
    case 'usada':
      return {
        title: 'Factura E ya utilizada',
        text: 'La factura E ya está asociada a otro envío. Ingresá una factura E distinta.',
      }
    case 'cuit':
      return {
        title: 'CUIT emisor distinto al de tu cuenta',
        text: 'La factura fue emitida por otro CUIT. Solo podés asociar facturas emitidas con el CUIT de tu cuenta.',
      }
    case 'monto':
      return {
        title: 'El monto no coincide con lo declarado',
        text: 'Revisá la factura o los artículos declarados.',
        canModify: true,
      }
    case 'sin-respuesta':
      return {
        title: 'No pudimos validar la factura E',
        text: 'ARCA no respondió. Intentá de nuevo en unos minutos.',
      }
    default:
      return {
        title: 'Factura E inexistente',
        text: 'ARCA no encuentra una factura E con ese número. Revisá el número e intentá de nuevo.',
      }
  }
}

/** Con el envío pagado, el aviso dice el motivo y aclara que el pago se mantiene (Figma 17451:67984). */
function rejectedAfterPayment(code: string): InvoiceError {
  return {
    title: 'No pudimos asociar la factura E',
    text: `${invoiceErrorFor(code).text} No tenés que volver a pagar el envío: tu pago se mantiene.`,
  }
}

function newTracking() {
  return `RR${String(Math.floor(100000000 + Math.random() * 899999999))}AR`
}

function inThirtyDays() {
  const date = new Date()
  date.setDate(date.getDate() + 30)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`
}

/** «dd/mm/aaaa» + n días (plazo de 5 días del prepago de Zonos). */
function addDays(date: string, days: number) {
  const [d = 1, m = 1, y = 2026] = date.split('/').map(Number)
  const result = new Date(y, m - 1, d + days)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(result.getDate())}/${pad(result.getMonth() + 1)}/${result.getFullYear()}`
}

/**
 * Vista inicial: el primer paso pendiente. Con la cotización vencida arranca en Tributos con el
 * precio recotizado (Figma 16291:50912).
 */
function initialView(row: InternationalShipmentRow): View {
  switch (row.status) {
    case 'PENDIENTE_ZONOS':
    case 'COTIZACION_VENCIDA':
    case 'CADUCADO':
      return 'TRIBUTOS'
    case 'PENDIENTE_FE':
      return 'FACTURA'
    case 'VALIDANDO_FE':
    case 'GENERANDO_TT':
      return 'PAGADO'
    case 'LISTO':
      return 'EXITO'
    default:
      return row.commercial && row.invoiceValidated === undefined ? 'FACTURA' : 'PAGO'
  }
}

/* Íconos de «Enlaces Zonos» (Figma 15954:38322): smartphone, brand logo y globe. */
function SmartphoneIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
      <path d="M11 18h2" />
    </svg>
  )
}

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z" />
      <path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" />
      <path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14z" />
      <path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.3 3-4 5.6-4z" />
    </svg>
  )
}

function GlobeIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" />
      <path d="M2.5 12h19M12 2.5c2.6 2.6 3.9 5.8 3.9 9.5s-1.3 6.9-3.9 9.5c-2.6-2.6-3.9-5.8-3.9-9.5S9.4 5.1 12 2.5z" />
    </svg>
  )
}

function ArrowUpRightIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 17L17 7M8 7h9v9" />
    </svg>
  )
}

const STORE_LINKS = [
  { label: 'App Store', icon: <SmartphoneIcon /> },
  { label: 'Google Play', icon: <GoogleIcon /> },
  { label: 'Versión web', icon: <GlobeIcon /> },
]

function SummaryPanel({ row }: { readonly row: InternationalShipmentRow }) {
  // En celular es un panel fijo al pie, plegado por defecto.
  const [sheetOpen, setSheetOpen] = useState(false)
  // Cada fila conserva sus datos: lo que se ve acá es lo de ese envío.
  const d = shipmentDetails(row)
  const units = d.articles.reduce((sum, a) => sum + a.quantity, 0)
  const value = d.articles.reduce((sum, a) => sum + a.quantity * a.unitPriceUsd, 0)
  const items: readonly [string, string][] = [
    ['Categoría de envío', row.category],
    ['Servicio postal', d.service],
    ['Sucursal de imposición', row.originBranch],
    ['Remitente', d.sender],
    ['Destinatario', row.recipient],
    ['Destino', row.destination],
    // Con Zonos y sin fines comerciales el contenido no se carga en Correo.
    ['Artículos', units === 0 && contentDeclaredInZonos(row) ? 'Se declara en Zonos' : `${units} unidades · ${formatUsd(value)}`],
    ['Paquete', `${d.measures} · ${formatWeightKg(d.weightKg)}`],
    // 21/12/2026 (Figma «Resumen gestiones internacional», variante «Fines comerciales=Sin»):
    // sin fines comerciales el resumen no muestra la representación ante Aduana.
    ...(row.commercial
      ? [['Representación ante Aduana', d.customsRepresentation ? 'Sí · sin costo' : `No · ${money(shipmentCost(row).representationCost)}`] as [string, string]]
      : []),
  ]
  return (
    <aside className={cn(styles.summary, sheetOpen && styles.summaryOpen)} aria-label="Resumen">
      <h2 className={styles.summaryTitle}>Resumen</h2>
      <h2 className={styles.summarySheetTitle}>
        <button
          type="button"
          className={styles.summaryToggle}
          onClick={() => setSheetOpen((value) => !value)}
          aria-expanded={sheetOpen}
          aria-controls="resumen-datos"
        >
          Resumen
          <svg className={styles.summaryChevron} width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="m18 15-6-6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </h2>
      <dl id="resumen-datos" className={styles.summaryList}>
        {items.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </aside>
  )
}

/**
 * Avisos deshabilitados por ahora (pedido del usuario, 22/12/2026; ocultos también en Figma).
 * Para volver a mostrarlos, pasar a `true`.
 */
/** Pago: «Pagá el envío hasta el …» (Figma 16297:37744 con fines y 16297:37904 sin fines). */
const SHOW_PREPAID_NOTICE: boolean = false
/** Tributos: «Actualizamos el precio de tu envío» (Figma 16297:38335). */
const SHOW_REQUOTE_NOTICE: boolean = false

/** Códigos de ejemplo con el formato de DEV QA (captura del 22/12/2026, Figma 16221:36981). */
const SAMPLE_TARIFF_CODES = ['46012100000H', '82041100930R'] as const

/**
 * Posición arancelaria en «Datos para declarar en Zonos»: completa y sin puntos, como DEV QA.
 * Los envíos de ejemplo guardan el código corto («42.02»), que también usan el backoffice y la
 * intervención de terceros: acá se muestra un código de ejemplo, sin cambiar ese dato.
 */
function zonosTariffCode(code: string, index: number): string {
  if (code === '') return ''
  const plain = code.replace(/\./g, '')
  return /^\d{11}[A-Z]$/i.test(plain) ? plain : (SAMPLE_TARIFF_CODES[index % SAMPLE_TARIFF_CODES.length] ?? plain)
}

export function ManageShipmentPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const row = useInternationalShipments().find((item) => item.id === id)

  if (row === undefined) {
    return (
      <PageContainer>
        <Alert tone="warning">No encontramos el envío.</Alert>
        <Button variant="secondary" onClick={() => navigate('/internacional/envios')}>
          Volver a Mis envíos
        </Button>
      </PageContainer>
    )
  }

  return <ManageShipment key={row.id} row={row} />
}

/**
 * Simulación «Agregar listado grande de artículos» (panel de la maqueta, Tributos):
 * artículos de ejemplo que se suman a la tabla «Datos para declarar» para ver el
 * scroll (Figma 16418:41340). Solo afecta la tabla, no el resumen ni el costo.
 */
const LARGE_ARTICLE_LIST = [
  { name: 'Mate de calabaza', code: '46.02', quantity: 4, unitPriceUsd: 18, origin: 'AR' },
  { name: 'Bombilla de alpaca', code: '71.14', quantity: 4, unitPriceUsd: 12, origin: 'AR' },
  { name: 'Dulce de leche (450 g)', code: '04.04', quantity: 6, unitPriceUsd: 6.5, origin: 'AR' },
  { name: 'Alfajores (caja x 12)', code: '19.05', quantity: 5, unitPriceUsd: 9, origin: 'AR' },
  { name: 'Vino Malbec (750 ml)', code: '22.04', quantity: 2, unitPriceUsd: 25, origin: 'AR' },
  { name: 'Cinturón de cuero', code: '42.03', quantity: 2, unitPriceUsd: 35, origin: 'AR' },
  { name: 'Manta de telar', code: '63.01', quantity: 1, unitPriceUsd: 60, origin: 'AR' },
  { name: 'Libro de cocina', code: '49.01', quantity: 1, unitPriceUsd: 22, origin: 'AR' },
  { name: 'Aceite de oliva (500 ml)', code: '15.09', quantity: 3, unitPriceUsd: 11, origin: 'AR' },
] as const

function ManageShipment({ row }: { readonly row: InternationalShipmentRow }) {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const zonosCheck = useSimulated<string>('zonosConsulta')
  const zonosLink = useSimulated<string>('zonosAsociacion')
  const largeArticleList = useSimulated<boolean>('zonosListadoGrande')
  const invoiceCheck = useSimulated<string>('facturaE')
  const invoiceRecheck = useSimulated<string>('facturaRevalidacion')
  const invoiceLink = useSimulated<string>('facturaAsociacion')
  const zonosValidity = useSimulated<string>('zonosVigencia')
  const finishCheck = useSimulated<string>('finalizar')
  const waitSpeed = useSimulated<string>('esperas')
  const [wait, setWait] = useState<{ kind: WaitKind; slow: boolean } | null>(
    row.status === 'VALIDANDO_FE' ? { kind: 'factura', slow: true } : null,
  )

  const [searchParams] = useSearchParams()
  /** Salto desde el panel de la maqueta: los campos del paso vienen completos. */
  const isDemo = searchParams.has(DEMO_STEP_PARAM) && getFlowOptions().autofill
  const [view, setView] = useState<View>(() => initialView(row))
  const [zonosId, setZonosId] = useState(
    row.status === 'CADUCADO' ? (row.zonosId ?? '') : isDemo ? 'ZN7K2P9Q4R1XA' : '',
  )
  const [zonosError, setZonosError] = useState<ZonosError>(row.status === 'CADUCADO' ? 'expired' : null)
  const [howToOpen, setHowToOpen] = useState(true)
  const [payPhase, setPayPhase] = useState<'security' | 'mp' | null>(null)
  // Figma 16027:76943 / 16279:40128: envío pago con el ID de Zonos caducado. Pago muestra el
  // aviso rojo con «Renovar ID declaración» en lugar de «Envío pagado».
  const [paidBanner, setPaidBanner] = useState<PaidBanner>(
    row.paid && (row.status === 'CADUCADO' || row.zonosRejected === true) ? 'id-expired' : 'ok',
  )
  /** Con un ID nuevo ya no se avisa el vencimiento, hasta que la simulación vuelva a «vigente». */
  const [zonosIdRenewed, setZonosIdRenewed] = useState(false)
  useEffect(() => {
    if (zonosValidity === 'ok') setZonosIdRenewed(false)
  }, [zonosValidity])
  /** Entró a Tributos con «Renovar ID declaración». */
  const [renewingId, setRenewingId] = useState(false)
  /**
   * Zonos indicó que el envío no se declara en la app (por ejemplo, documentos) y no entrega
   * ID de declaración. Con la casilla marcada el ID no se pide.
   */
  const [zonosNotRequired, setZonosNotRequired] = useState(false)
  const [invoice, setInvoice] = useState(row.invoiceE ?? row.invoiceValidated ?? row.invoiceDraft ?? (isDemo ? '0001-00012345' : ''))

  /** Al cambiar el número, la factura deja de estar validada y el botón vuelve a «Validar». */
  const changeInvoice = (value: string) => {
    setInvoice(value)
    // Con el envío pagado, el número que ARCA rechazó vuelve a mostrar el motivo.
    const rejected = row.paid && row.invoiceRejection !== undefined && value.trim() === row.invoiceValidated
    setInvoiceError(rejected ? rejectedAfterPayment(row.invoiceRejection ?? '') : null)
    if (row.invoiceDraft !== undefined) updateInternationalShipment(row.id, { invoiceDraft: undefined })
    if (!row.paid && row.invoiceValidated !== undefined && value.trim() !== row.invoiceValidated) {
      updateInternationalShipment(row.id, { invoiceValidated: undefined })
    }
  }

  /** Switch del panel: completa o vacía el ID de declaración y la factura E de ejemplo. */
  useAutofillRequests(
    () => {
      setZonosId('ZN7K2P9Q4R1XA')
      setZonosError(null)
      changeInvoice('0001-00012345')
    },
    () => {
      setZonosId('')
      setZonosError(null)
      changeInvoice('')
    },
  )
  const [invoiceError, setInvoiceError] = useState<InvoiceError | null>(
    row.paid && row.invoiceRejection !== undefined ? rejectedAfterPayment(row.invoiceRejection) : null,
  )
  /** Modal «¿Confirmás esta factura E para asociar al envío?»; `checking` mientras se revalida. */
  const [confirmPhase, setConfirmPhase] = useState<'ask' | 'checking' | null>(null)
  const [labelModalOpen, setLabelModalOpen] = useState(false)
  // Regla FV v0.2: campos de formularios cortos (CTA deshabilitado con el campo vacío, FV-06);
  // al salir vacíos muestran su texto de soporte. Los errores de Zonos y ARCA siguen en su aviso.
  const manageForm = useFormValidation({
    zonosId: zonosNotRequired || zonosId.trim() !== '' ? null : enterText('el ID de declaración'),
    invoice: invoice.trim() === '' ? enterText('el N° de factura E') : null,
  })

  /** Entró desde «Prepagado en Zonos»: el paso Pago avisa el plazo del prepago (Figma 16297:37616). */
  const [enteredPrepaid] = useState(row.status === 'PREPAGADO_ZONOS')
  /** Cotización vencida (Figma 16297:38188): precio anterior, para el aviso. */
  const [requotedFrom] = useState<number | null>(() =>
    row.status === 'COTIZACION_VENCIDA' ? shipmentCost(row).total : null,
  )
  useEffect(() => {
    // Al entrar se recotiza: el envío vuelve a «Pendiente de declaración en Zonos» con el precio nuevo.
    if (row.status === 'COTIZACION_VENCIDA') {
      updateInternationalShipment(row.id, { status: 'PENDIENTE_ZONOS', quoteIncreaseArs: REQUOTE_INCREASE_ARS })
    }
  }, [row.id, row.status])

  // Tributos solo con Zonos; Factura E solo con fines comerciales y antes del pago.
  const usesZonos = rowUsesZonos(row)
  const stepKeys: readonly StepKey[] = [
    ...(usesZonos ? (['TRIBUTOS'] as const) : []),
    ...(row.commercial ? (['FACTURA'] as const) : []),
    'PAGO',
  ]
  const steps = stepKeys.map((key) => STEP_TITLES[key])
  const details = shipmentDetails(row)
  // El costo se calcula (servicio por tramo de peso + ARCA + representación).
  const cost = shipmentCost(row)
  const POSTAL_PRICE = money(cost.postalPrice)
  const TOTAL = money(cost.total)
  const MP_TOTAL = `$ ${cost.total.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  /** Lo que se factura en la factura E: el valor declarado de los productos (Figma 16237:36997). */
  const DECLARED_USD = formatUsd(details.articles.reduce((sum, a) => sum + a.quantity * a.unitPriceUsd, 0))
  // PAQ-04: el peso volumétrico solo se informa en los servicios que lo usan (EMS Paquetería).
  const VOLUMETRIC = cost.usesVolumetric && cost.volumetricKg !== null ? formatWeightKg(cost.volumetricKg) : '-'
  // Con Zonos y sin fines comerciales no hay artículos en Correo → no hay tabla «Datos para declarar».
  const zonosItems = [...details.articles, ...(largeArticleList && !contentDeclaredInZonos(row) ? LARGE_ARTICLE_LIST : [])].map((a, index) => ({
    name: a.name,
    code: zonosTariffCode(a.code, index),
    qty: `${a.quantity} u.`,
    value: formatUsd(a.unitPriceUsd),
    origin: 'origin' in a && a.origin !== undefined && a.origin !== '' ? countryName(a.origin) : '-',
  }))
  /** «Hecho en» para copiar en Zonos (solo artículos; los documentos no lo llevan). */
  const showZonosOrigin = zonosItems.some((item) => item.origin !== '-')
  /** Los artículos sin fines comerciales no tienen posición arancelaria. */
  const showZonosCode = zonosItems.some((item) => item.code !== '')

  useEffect(() => {
    setFlowStep(
      view === 'TRIBUTOS' ? 'TRIBUTOS' : view === 'FACTURA' ? 'FACTURA_E' : view === 'EXITO' || view === 'ERROR' ? 'EXITO' : 'PAGO',
    )
  }, [view])
  const currentKey: StepKey = view === 'TRIBUTOS' ? 'TRIBUTOS' : view === 'FACTURA' ? 'FACTURA' : 'PAGO'
  const currentStep = Math.max(0, stepKeys.indexOf(currentKey))
  /**
   * El stepper es clicable. Con Tributos hecho se puede ir a Factura E y a Pago: sin una factura
   * validada, Pago avisa que falta y no deja pagar. Con el envío pagado, Factura E solo se abre si
   * falta asociar la factura.
   */
  // Sin Zonos no hay Tributos: el paso siguiente se habilita de entrada.
  const tributosDone = !usesZonos || row.paid || row.status === 'PREPAGADO_ZONOS'
  const invoiceValidated = row.invoiceE !== undefined || (!row.paid && row.invoiceValidated !== undefined)
  const invoiceMissing = row.commercial && !invoiceValidated
  /** El ID de Zonos venció antes de pagar: no se avanza hasta renovarlo (Figma 16432:40098 y 17451:67661). */
  const zonosExpiredUnpaid =
    usesZonos && !row.paid && row.zonosId !== null && zonosValidity === 'expired' && !zonosIdRenewed
  const doneByKey: Record<StepKey, boolean> = { TRIBUTOS: tributosDone, FACTURA: invoiceValidated, PAGO: row.paid }
  const stepDone = stepKeys.map((key) => doneByKey[key])
  const canSelectByKey: Record<StepKey, boolean> = {
    TRIBUTOS: true,
    FACTURA: row.paid ? invoiceMissing : tributosDone,
    PAGO: tributosDone,
  }
  const canSelectStep = (index: number) => canSelectByKey[stepKeys[index] ?? 'PAGO']
  const selectStep = (index: number) => {
    setPayPhase(null)
    const key = stepKeys[index]
    if (key === 'TRIBUTOS') return setView('TRIBUTOS')
    if (key === 'PAGO') return setView(row.paid ? 'PAGADO' : 'PAGO')
    setView('FACTURA')
  }

  const finish = () => {
    // Panel de la maqueta: el servicio que confirma el envío puede fallar (Figma 16260:39931).
    // Sin confirmar no hay rótulo: la fila espera los datos. «Reintentar» vuelve a llamar a esta función.
    if (finishCheck === 'error') {
      updateInternationalShipment(row.id, { status: 'GENERANDO_TT', readyUntil: undefined })
      setView('ERROR')
      return
    }
    setWait({ kind: 'datos', slow: false })
    window.setTimeout(() => {
      if (waitSpeed === 'lenta') {
        updateInternationalShipment(row.id, { status: 'GENERANDO_TT' })
        setWait({ kind: 'datos', slow: true })
        return
      }
      setWait(null)
      updateInternationalShipment(row.id, { status: 'LISTO', readyUntil: inThirtyDays() })
      setView('EXITO')
    }, WAIT_MS)
  }

  /* --- Tributos ----------------------------------------------------------- */
  const handleTributosNext = () => {
    // Con la casilla marcada no se valida ni se guarda un ID; el resto del recorrido sigue igual.
    if (!zonosNotRequired) {
      if (zonosCheck === 'invalid') return setZonosError('invalid')
      if (zonosCheck === 'expired') return setZonosError('expired')
    }
    setZonosError(null)
    updateInternationalShipment(row.id, { zonosId: zonosNotRequired ? null : zonosId.trim() })
    setZonosIdRenewed(true)
    if (row.paid) {
      // El envío ya estaba pagado: con un ID vigente no se vuelve a pagar y la factura asociada se mantiene.
      setPaidBanner('kept')
      updateInternationalShipment(row.id, {
        zonosRejected: undefined,
        ...(invoiceMissing ? { status: 'PENDIENTE_FE' as const } : { status: 'LISTO' as const, readyUntil: inThirtyDays() }),
      })
      if (renewingId && !row.commercial) {
        setRenewingId(false)
        finish()
        return
      }
      setRenewingId(false)
      setView('PAGADO')
      return
    }
    setRenewingId(false)
    updateInternationalShipment(row.id, { status: 'PREPAGADO_ZONOS' })
    setView(invoiceMissing ? 'FACTURA' : 'PAGO')
  }

  /* --- Pago --------------------------------------------------------------- */
  const handlePaid = () => {
    setPayPhase(null)
    // «Procesando tu pago» mientras se confirma el pago.
    setWait({ kind: 'pago', slow: false })
    window.setTimeout(() => {
      setWait(null)
      confirmPaid()
    }, WAIT_MS)
  }

  const confirmPaid = () => {
    const tracking = row.tracking ?? newTracking()
    // Sin Zonos no hay declaración que asociar al N° de seguimiento.
    const zonosOk = !usesZonos || zonosLink === 'ok'
    setPaidBanner(zonosOk ? 'ok' : 'id-expired')
    updateInternationalShipment(row.id, {
      paid: true,
      tracking,
      zonosRejected: zonosOk ? undefined : true,
      ...(zonosOk ? { status: 'LISTO' as const, readyUntil: inThirtyDays() } : { status: 'CADUCADO' as const }),
    })
    if (row.commercial) {
      const number = row.invoiceValidated ?? invoice.trim()
      // ARCA tarda en asociar la factura: se sigue desde Mis envíos.
      if (waitSpeed === 'lenta') {
        updateInternationalShipment(row.id, { status: 'VALIDANDO_FE', invoiceE: number, invoiceValidated: undefined })
        return setWait({ kind: 'factura', slow: true })
      }
      return linkInvoice(number, zonosOk, () => setView('PAGADO'))
    }
    setView('PAGADO')
  }

  /** Con el pago aprobado, asocia la factura E al envío. Si falla, el pago se mantiene. */
  const linkInvoice = (number: string, zonosOk: boolean, onLinked: () => void) => {
    // Panel de la maqueta: el rechazo vale para la primera factura; con otra distinta se asocia.
    const rejected = invoiceLink === 'rechazada' && (row.invoiceRejection === undefined || number === row.invoiceValidated)
    if (invoiceLink === 'error' || rejected) {
      updateInternationalShipment(row.id, {
        status: 'PENDIENTE_FE',
        invoiceValidated: number,
        invoiceRejection: rejected ? 'usada' : undefined,
      })
      setInvoiceError(rejected ? rejectedAfterPayment('usada') : null)
      setView(rejected ? 'FACTURA' : 'ERROR_FACTURA')
      return
    }
    updateInternationalShipment(row.id, {
      invoiceE: number,
      invoiceValidated: undefined,
      invoiceRejection: undefined,
      ...(zonosOk ? { status: 'LISTO' as const, readyUntil: inThirtyDays() } : { status: 'CADUCADO' as const }),
    })
    onLinked()
  }

  /** Espera «Validando tu factura E con ARCA». Si tarda, se puede seguir desde Mis envíos. */
  const waitForInvoice = (onDone: () => void) => {
    setWait({ kind: 'factura', slow: false })
    window.setTimeout(() => {
      if (waitSpeed === 'lenta') {
        updateInternationalShipment(
          row.id,
          row.paid
            ? { status: 'VALIDANDO_FE', invoiceE: invoice.trim(), invoiceValidated: undefined, invoiceRejection: undefined }
            : { invoiceDraft: invoice.trim() },
        )
        setWait({ kind: 'factura', slow: true })
        return
      }
      setWait(null)
      onDone()
    }, WAIT_MS)
  }

  const retryLink = () =>
    waitForInvoice(() =>
      linkInvoice(row.invoiceValidated ?? invoice.trim(), row.zonosRejected !== true, () => setView('PAGADO')),
    )

  /** «Confirmar y pagar»: la factura se vuelve a validar antes de ir a Mercado Pago. */
  const handleConfirmInvoice = () => {
    setConfirmPhase('checking')
    window.setTimeout(() => {
      setConfirmPhase(null)
      if (invoiceRecheck !== 'ok') {
        updateInternationalShipment(row.id, { invoiceValidated: undefined })
        setInvoiceError(invoiceErrorFor(invoiceRecheck))
        setView('FACTURA')
        return
      }
      setPayPhase('security')
    }, WAIT_MS)
  }

  const handleOtherInvoice = () => {
    setConfirmPhase(null)
    changeInvoice('')
    setView('FACTURA')
  }

  /**
   * «Renovar ID declaración» (Pago y Factura E): vuelve a Tributos en el estado «ID de declaración
   * caducado» (Figma 16135:38698), con el ID vencido marcado, para cargar uno nuevo.
   */
  const renewZonosId = () => {
    setZonosId(row.zonosId ?? '')
    setZonosError('expired')
    setRenewingId(true)
    setPayPhase(null)
    setView('TRIBUTOS')
  }

  const handlePaidNext = () => {
    if (paidBanner === 'id-expired') return renewZonosId()
    if (invoiceMissing) return setView('FACTURA')
    finish()
  }

  /* --- Factura E ---------------------------------------------------------- */
  const handleInvoiceNext = () => {
    const number = invoice.trim()
    if (!row.paid && invoiceValidated) return setView('PAGO')
    // Primero el formato; recién con un formato válido se consulta ARCA.
    if (!INVOICE_FORMAT.test(number)) return setInvoiceError(invoiceErrorFor('format'))
    setInvoiceError(null)
    waitForInvoice(() => {
      if (invoiceCheck !== 'ok') {
        if (row.paid && invoiceCheck !== 'sin-respuesta') {
          updateInternationalShipment(row.id, { invoiceValidated: number, invoiceRejection: invoiceCheck })
        }
        setInvoiceError(
          row.paid && invoiceCheck !== 'sin-respuesta' ? rejectedAfterPayment(invoiceCheck) : invoiceErrorFor(invoiceCheck),
        )
        return
      }
      if (row.paid) {
        const zonosOk = row.zonosRejected !== true
        linkInvoice(number, zonosOk, () => (zonosOk ? finish() : setView('PAGADO')))
        return
      }
      updateInternationalShipment(row.id, { invoiceValidated: number, invoiceDraft: undefined })
    })
  }

  const createLabel = () => {
    window.open(`/rotulo/${row.id}`, '_blank', 'noopener')
    setLabelModalOpen(true)
  }

  const goToList = () => navigate('/internacional/envios')

  /* --- Error al confirmar o al asociar la factura (Figma 16260:39931 y 17451:67945) ------------------------------ */
  if (wait === null && (view === 'ERROR' || view === 'ERROR_FACTURA')) {
    const isInvoice = view === 'ERROR_FACTURA'
    return (
      <PageContainer width="full" className={styles.successPage}>
        <h1 className={styles.title}>Gestionar envío</h1>
        <div className={styles.success} role="alert">
          <span className={cn(styles.successIcon, styles.errorIcon)} aria-hidden="true">
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
              <circle cx="20" cy="20" r="16" stroke="currentColor" strokeWidth="3" />
              <path d="M20 12v10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              <circle cx="20" cy="27.5" r="1.8" fill="currentColor" />
            </svg>
          </span>
          <h2 className={styles.successTitle}>
            {isInvoice ? 'No pudimos asociar la factura E a tu envío' : 'No pudimos confirmar tu envío'}
          </h2>
          <p className={styles.successText}>
            {!isInvoice && 'Hubo un problema al registrar tu envío. '}
            El pago ya está acreditado y no se vuelve a cobrar. Reintentá en unos minutos.
          </p>
          <div className={styles.successActions}>
            <Button variant="secondary" onClick={goToList}>
              Volver a Mis envíos
            </Button>
            <Button variant="primary" onClick={isInvoice ? retryLink : finish}>
              Reintentar
            </Button>
          </div>
        </div>
      </PageContainer>
    )
  }

  /* --- Esperas ---------------------------------------------------- */
  if (wait !== null) {
    const t = WAIT_TEXTS[wait.kind]
    return (
      <PageContainer width="full" className={styles.successPage}>
        <h1 className={styles.title}>Gestionar envío</h1>
        <div className={styles.wait} role="status" aria-live="polite">
          {!wait.slow && <span className={styles.spinner} aria-hidden="true" />}
          <h2 className={styles.successTitle}>{t.title}</h2>
          <p className={styles.successText}>{!wait.slow ? t.text : wait.kind === 'factura' && !row.paid ? INVOICE_SLOW_UNPAID : t.slow}</p>
          {wait.slow && (
            <Button variant="primary" onClick={goToList}>
              Ir a Mis envíos
            </Button>
          )}
        </div>
      </PageContainer>
    )
  }

  /* --- Éxito -------------------------------------------------------------- */
  if (view === 'EXITO') {
    return (
      <PageContainer width="full" className={styles.successPage}>
        <h1 className={styles.title}>Gestionar envío</h1>
        <div className={styles.success}>
          <span className={styles.successIcon} aria-hidden="true">
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
              <circle cx="20" cy="20" r="16" stroke="currentColor" strokeWidth="3" />
              <path d="M13 20.5l5 5 9-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <h2 className={styles.successTitle}>Tu envío está listo para llevar a la sucursal</h2>
          <p className={styles.successText}>
            Imprimí el rótulo, pegalo en el paquete y llevalo a la sucursal dentro de los 30 días posteriores al pago.
          </p>
          <div className={styles.successCard}>
            <h3>Resumen del envío</h3>
            <dl>
              <div>
                <dt>Origen</dt>
                <dd>{row.originBranch}</dd>
              </div>
              <div>
                <dt>Destino</dt>
                <dd>{row.destination}</dd>
              </div>
              <div>
                <dt>N° de seguimiento</dt>
                <dd>{row.tracking ?? '-'}</dd>
              </div>
              <div className={styles.successTotal}>
                <dt>Total pagado</dt>
                <dd>{TOTAL}</dd>
              </div>
            </dl>
          </div>
          <div className={styles.successActions}>
            <Button variant="secondary" onClick={createLabel}>
              Crear rótulo
            </Button>
            <Button variant="primary" onClick={goToList}>
              Volver a Mis envíos
            </Button>
          </div>
        </div>
        <LabelModal isOpen={labelModalOpen} onClose={() => setLabelModalOpen(false)} />
      </PageContainer>
    )
  }

  return (
    <PageContainer width="full">
      <div className={styles.layout}>
        <div className={styles.head}>
          {/* Encabezado con el título y el N° de seguimiento, si existe. */}
          <h1 className={styles.title}>Gestionar envío</h1>
          {row.tracking !== null && <p className={styles.headTracking}>N° de seguimiento: {row.tracking}</p>}
          <button type="button" className={styles.back} onClick={goToList}>
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M16 10H4M9 4.5L3.5 10 9 15.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Volver a mis envíos
          </button>

        </div>

        <div className={styles.main}>
          {/* «Stepper gestionar» (Figma 15947:35918): 834 de ancho, 80 de alto, a la altura del Resumen. */}
          {/* Sin Zonos y sin fines comerciales hay un solo paso (Pago): sin stepper, solo el título. */}
          {steps.length > 1 && (
            <StepFlow
              steps={steps}
              current={currentStep}
              label="Pasos de Gestionar"
              completed={stepDone}
              canSelect={canSelectStep}
              onSelect={selectStep}
              wideStart={stepKeys[0] === 'FACTURA'}
            />
          )}

          {view === 'TRIBUTOS' && (
            <section className={styles.section}>
              {/* Cotización vencida (decisión propuesta, Figma 16297:38188). Texto a validar. */}
              {SHOW_REQUOTE_NOTICE && requotedFrom !== null && (
                <Alert tone="warning" title="Actualizamos el precio de tu envío">
                  La cotización anterior venció. El nuevo precio es {TOTAL} (antes {money(requotedFrom)}) y lo vas a pagar
                  en el paso Pago.
                </Alert>
              )}
              <h2 className={styles.sectionTitle}>Tributos internacionales</h2>
              <p className={styles.text}>
                Los derechos e impuestos del país de destino se declaran y se prepagan en Zonos, y Zonos los cobra recién
                cuando pagues el envío. El destinatario recibe sin pagar nada más.
              </p>
              <p className={styles.label}>¿Ya prepagaste en Zonos? Ingresá el ID de declaración</p>
              <div className={styles.narrow}>
                <Input
                  id="zonos-id"
                  label="ID de declaración"
                  placeholder="ID de declaración"
                  value={zonosId}
                  invalid={zonosError !== null}
                  disabled={zonosNotRequired}
                  {...manageForm.field('zonosId')}
                  onChange={(event) => {
                    setZonosId(event.currentTarget.value.toUpperCase())
                    setZonosError(null)
                  }}
                />
              </div>
              <p className={styles.helper}>Tenés 5 días para pagar el envío. Si no, Zonos anula el prepago y no te cobra nada.</p>
              <Checkbox
                id="zonos-not-required"
                className={styles.zonosNotRequired}
                label="Luego de hacer la declaración en Zonos, la aplicación me indicó que no es necesario declarar este envío en la app."
                checked={zonosNotRequired}
                onChange={(checked) => {
                  setZonosNotRequired(checked)
                  setZonosError(null)
                  if (checked) setZonosId('')
                }}
              />

              {/* Figma 16262:39603 (03/12/2026): siempre visible, fuera del acordeón. Con muchos
                  artículos la tabla tiene scroll interno (variante «Con scroll», 16418:39029). */}
              {/* Sin artículos cargados (contenido declarado solo en Zonos) no hay tabla de datos. */}
              {zonosItems.length > 0 && (
              <div className={styles.zonosData}>
                <h3 className={styles.subTitle}>Datos para declarar en Zonos</h3>
                <p className={styles.text}>
                  Cargá en Zonos cada artículo con estos mismos datos. El valor es <strong>por unidad</strong>, tal como
                  lo declaraste.
                </p>
                <div className={cn(styles.zonosTableWrap, zonosItems.length > 5 && styles.zonosTableScroll)}>
                  <table className={styles.zonosTable}>
                    <thead ref={trackZonosHeadHeight}>
                      <tr>
                        <th>Artículo</th>
                        {showZonosCode && (
                          <th>
                            Posición
                            <br />
                            arancelaria
                          </th>
                        )}
                        <th>Cantidad</th>
                        <th>Valor unitario</th>
                        {showZonosOrigin && <th>Hecho en</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {zonosItems.map((item, index) => (
                        <tr key={`${item.name}-${index}`}>
                          <td>{item.name}</td>
                          {showZonosCode && <td>{item.code}</td>}
                          <td>{item.qty}</td>
                          <td>
                            <strong>{item.value}</strong>
                          </td>
                          {showZonosOrigin && <td>{item.origin}</td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              )}

              <div className={styles.howTo}>
                <button
                  type="button"
                  className={styles.howToHeader}
                  aria-expanded={howToOpen}
                  onClick={() => setHowToOpen((value) => !value)}
                >
                  ¿Cómo declaro en Zonos?
                  {/* Lucide «chevron-down» (ISC), en línea: el proyecto no tiene lucide-react instalado. */}
                  <span className={cn(styles.chevron, howToOpen && styles.chevronOpen)} aria-hidden="true">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </span>
                </button>
                {howToOpen && (
                  <div className={styles.howToBody}>
                    <ol className={styles.howToSteps}>
                      <li>Declará tu envío en Zonos</li>
                      <li>Prepagá en Zonos</li>
                      <li>Ingresá el ID acá</li>
                    </ol>
                    <h3 className={styles.subTitle}>¿Qué es Zonos?</h3>
                    <p className={styles.text}>
                      Zonos es la plataforma donde preparás tu paquete con destino a EE. UU. o la Unión Europea: declarás
                      el contenido y prepagás los derechos e impuestos del país de destino.
                    </p>
                    <p className={styles.text}>
                      Descargá la app Zonos o usala en versión web. <strong>No requiere suscripción</strong>: abrila,
                      registrate y empezá a usarla.
                    </p>
                    <div className={styles.storeLinks}>
                      {STORE_LINKS.map(({ label, icon }) => (
                        <button
                          key={label}
                          type="button"
                          className={styles.storeLink}
                          onClick={() => showToast(`El enlace a ${label} todavía no está definido.`, 'info')}
                        >
                          {icon}
                          {label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className={styles.zonosButton}
                      onClick={() => showToast('El enlace a Zonos todavía no está definido.', 'info')}
                    >
                      Ir a Zonos
                      <ArrowUpRightIcon />
                    </button>
                  </div>
                )}
              </div>

              {zonosError === 'invalid' && <Alert tone="danger">El ID de declaración es incorrecto</Alert>}
              {zonosError === 'expired' && (
                <Alert tone="danger" title="ID de declaración caducado">
                  Pasaron más de 5 días y el ID de declaración caducó. Declaralo de nuevo en Zonos e ingresá el nuevo ID.
                </Alert>
              )}
            </section>
          )}

          {(view === 'PAGO' || view === 'PAGADO') && (
            <section className={styles.section}>
              {/* Entrada desde «Prepagado en Zonos» (Figma 16297:37616 / 16297:37779). Texto a validar (OPEN-GE-04). */}
              {SHOW_PREPAID_NOTICE && view === 'PAGO' && enteredPrepaid && (
                <Alert tone="warning" title={`Pagá el envío hasta el ${addDays(row.date, 5)}`}>
                  Ya registramos tu declaración en Zonos (ID {row.zonosId}). Si no pagás el envío dentro de los 5 días del
                  prepago, Zonos lo anula y vas a tener que declarar de nuevo.
                </Alert>
              )}
              {view === 'PAGADO' && paidBanner === 'ok' && (
                <Alert tone="success" title={`Envío pagado · ${TOTAL}`}>
                  N° de seguimiento: {row.tracking}.
                  {usesZonos && ` Zonos asoció la declaración ${row.zonosId ?? ''} a este N° de seguimiento.`}
                  {row.invoiceE !== undefined && ` La factura E ${row.invoiceE} quedó asociada al envío.`}
                </Alert>
              )}
              {view === 'PAGADO' && paidBanner === 'kept' && (
                <Alert tone="success" title={`Tu pago se mantiene · ${TOTAL}`}>
                  Registramos el nuevo ID de declaración y no tenés que volver a pagar el envío. N° de seguimiento:{' '}
                  {row.tracking}. Zonos asoció la nueva declaración a este N° de seguimiento.
                </Alert>
              )}

              <p className={styles.sectionTitle}>
                {view === 'PAGO' ? 'Realizá tu pago' : 'Detalle del pago'}{' '}
                {view === 'PAGADO' && <span className={styles.inlineMuted}>N° de seguimiento: {row.tracking}</span>}
              </p>
              {/* 17/12/2026: se quitó «Ítems cotizados: 1». */}

              {/* Scroll horizontal cuando la columna mide menos de 720 (Figma «Scroll horizontal»). */}
              <div className={styles.itemsScroll}>
              <table className={styles.itemsTable}>
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Integración</th>
                    <th>Origen</th>
                    <th>Destino</th>
                    <th>
                      Peso <small>(informado)</small>
                    </th>
                    <th>
                      Peso <small>(volumétrico)</small>
                    </th>
                    <th>
                      Medidas <small>(Largo x Ancho x Alto)</small>
                    </th>
                    <th>
                      Precio <small>(IVA incluido)</small>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <img src={internacionalIcon} alt="Envío internacional" className={styles.productIcon} />
                    </td>
                    <td>MiCorreo</td>
                    <td>{row.originBranch}</td>
                    <td>{row.destination}</td>
                    <td>{formatWeightKg(details.weightKg)}</td>
                    <td>{VOLUMETRIC}</td>
                    <td>{details.measures}</td>
                    <td>{POSTAL_PRICE}</td>
                  </tr>
                </tbody>
              </table>
              </div>

              <div className={styles.payRow}>
                {/* En el estado pagado el selector no se muestra (Figma lo deja, deshabilitado). */}
                {view === 'PAGO' || paidBanner === 'id-expired' ? (
                  <div>
                    <p className={styles.payTitle}>Seleccioná un medio de pago</p>
                    {/* Con el ID caducado el envío ya está pago; Figma deja el selector deshabilitado. */}
                    <label className={cn(styles.payMethod, view === 'PAGADO' && styles.payMethodDisabled)}>
                      <input type="radio" name="pay-method" defaultChecked disabled={view === 'PAGADO'} />
                      Mercado Pago
                    </label>
                  </div>
                ) : (
                  <span />
                )}
                <div className={styles.totalsCard}>
                  <p>
                    <span>{details.service}</span>
                    <span>{POSTAL_PRICE}</span>
                  </p>
                  {/* Una sola línea de Derechos de exportación (antes «Tributos nacionales (ARCA)») y debajo la tasa. */}
                  <p>
                    <span>Derechos de exportación{row.commercial ? ` (${formatUsd(cost.exportDutyUsd)})` : ''}</span>
                    <span>{row.commercial ? money(cost.exportDuty) : 'Exento'}</span>
                  </p>
                  <p>
                    <span>Tasa de gestión</span>
                    <span>{money(cost.managementFee)}</span>
                  </p>
                  <p>
                    <span>Costo de no representación</span>
                    <span>{money(cost.representationCost)}</span>
                  </p>
                  <p>
                    {/* Como DEV, «IVA: No aplica». */}
                    <span>IVA</span>
                    <span>No aplica</span>
                  </p>
                  <p className={styles.subtotal}>
                    <strong>Subtotal:</strong>
                    <strong>{TOTAL}</strong>
                  </p>
                  <p className={styles.quoteRate}>
                    {EXCHANGE_RATE_LABEL} del {EXCHANGE_RATE_DATE}: {money(EXCHANGE_RATE_ARS_PER_USD)}
                  </p>
                </div>
              </div>
              <p className={styles.grandTotal}>
                {view === 'PAGO' ? 'Precio total' : 'Total pagado'}: {TOTAL}
                <small>(con impuestos e IVA incluido)</small>
              </p>

              {/* Figma 16027:76943: el aviso trae la acción para cargar un ID nuevo (el pago se conserva). */}
              {view === 'PAGADO' && paidBanner === 'id-expired' && (
                <Alert
                  tone="danger"
                  title="ID declaración de Zonos vencido"
                  action={
                    <button type="button" className={styles.alertAction} onClick={renewZonosId}>
                      Renovar ID declaración <span aria-hidden="true">›</span>
                    </button>
                  }
                >
                  Ingresá un nuevo código. No tenés que volver a pagar el envío: tu pago se mantiene.
                </Alert>
              )}
              {view === 'PAGO' && zonosExpiredUnpaid && (
                <Alert
                  tone="danger"
                  title="ID declaración de Zonos vencido"
                  action={
                    <button type="button" className={styles.alertAction} onClick={renewZonosId}>
                      Renovar ID declaración <span aria-hidden="true">›</span>
                    </button>
                  }
                >
                  Ingresá un nuevo ID de declaración para poder pagar.
                  {row.commercial && !invoiceMissing && ' Tu factura E validada se mantiene.'}
                </Alert>
              )}
              {view === 'PAGO' && !zonosExpiredUnpaid && invoiceMissing && (
                <Alert tone="warning">Falta validar la factura E en la pestaña Factura E de ARCA</Alert>
              )}
            </section>
          )}

          {view === 'FACTURA' && (
            <section className={styles.section}>
              <p className={styles.text}>
                {!row.paid
                  ? 'Este envío tiene fines comerciales: antes de pagar, validá la factura E de exportación de la venta de los productos que enviás. Se asocia al envío cuando se acredita el pago.'
                  : invoiceError !== null
                    ? 'El envío ya está pagado. Para terminar, ingresá una factura E válida de la venta de los productos que enviás.'
                    : 'El envío ya está pagado. Para terminar, falta asociar la factura E de la venta de los productos que enviás.'}
              </p>
              <div className={styles.narrow}>
                <Input
                  id="invoice-e"
                  label="N° de factura E"
                  placeholder="0001-00012345"
                  value={invoice}
                  invalid={invoiceError !== null}
                  {...manageForm.field('invoice')}
                  onChange={(event) => changeInvoice(event.currentTarget.value)}
                />
              </div>
              {/* Componente «Qué factura cargar» (Figma 16243:38424): va debajo del campo y antes de la Error Box. */}
              <div className={styles.invoiceCard}>
                <p className={styles.invoiceCardTitle}>¿Qué factura tenés que cargar?</p>
                <ul className={styles.invoiceList}>
                  <li>La emitís vos en ARCA, con el CUIT de tu cuenta, antes de cargarla acá.</li>
                  <li>Se factura el valor declarado de los productos que enviás, no el costo del envío.</li>
                  <li>Cuando la cargues, la validamos con ARCA: que exista, que no esté asociada a otro envío, que la haya emitido tu CUIT y que el monto coincida.</li>
                </ul>
                <p className={styles.invoiceAmount}>
                  <span>Monto a facturar (valor declarado)</span>
                  <strong>{DECLARED_USD}</strong>
                </p>
              </div>
              {invoiceError !== null && (
                <Alert
                  tone="danger"
                  title={invoiceError.title}
                  action={
                    invoiceError.canModify === true && !row.paid ? (
                      <button
                        type="button"
                        className={styles.alertAction}
                        onClick={() => navigate(`/internacional?modificar=${row.id}`)}
                      >
                        Modificar envío <span aria-hidden="true">›</span>
                      </button>
                    ) : undefined
                  }
                >
                  {invoiceError.text}
                </Alert>
              )}
              {invoiceError === null && zonosExpiredUnpaid && (
                <Alert
                  tone="danger"
                  title="ID declaración de Zonos vencido"
                  action={
                    <button type="button" className={styles.alertAction} onClick={renewZonosId}>
                      Renovar ID declaración <span aria-hidden="true">›</span>
                    </button>
                  }
                >
                  Ingresá un nuevo ID de declaración para continuar al pago.
                  {invoiceValidated && ' Tu factura E validada se mantiene.'}
                </Alert>
              )}
              {invoiceError === null && !zonosExpiredUnpaid && !row.paid && invoiceValidated && (
                <Alert tone="success">Factura E validada. Ya podés continuar al pago.</Alert>
              )}
              {invoiceError === null && row.paid && invoice.trim() !== '' && row.invoiceRejection === undefined && invoice.trim() === row.invoiceValidated && (
                <Alert tone="warning" title="Falta asociar la factura E">
                  El pago ya está acreditado y no se vuelve a cobrar. Tocá «Finalizar» para volver a intentarlo.
                </Alert>
              )}
            </section>
          )}

          <div className={styles.actions}>
            <Button variant="tertiary" onClick={goToList}>
              Cancelar
            </Button>
            <div className={styles.actionsEnd}>
              {/* Con fines comerciales y el envío pagado no hay «Atrás»; el primer paso tampoco lo tiene. */}
              {((view === 'PAGO' && currentStep > 0) ||
                (view === 'FACTURA' && !row.paid && currentStep > 0) ||
                (view === 'PAGADO' && !row.commercial && usesZonos && paidBanner === 'id-expired')) && (
                <Button
                  variant="secondary"
                  size="step"
                  onClick={() => setView(view === 'PAGO' && row.commercial ? 'FACTURA' : 'TRIBUTOS')}
                >
                  Atrás
                </Button>
              )}
              {view === 'TRIBUTOS' && (
                <Button variant="primary" size="step" disabled={!zonosNotRequired && zonosId.trim() === ''} onClick={handleTributosNext}>
                  Siguiente
                </Button>
              )}
              {view === 'PAGO' && (
                <Button
                  variant="primary"
                  size="step"
                  disabled={zonosExpiredUnpaid || invoiceMissing}
                  onClick={() => (row.commercial ? setConfirmPhase('ask') : setPayPhase('security'))}
                >
                  Pagar
                </Button>
              )}
              {view === 'PAGADO' && (
                <Button variant="primary" size="step" onClick={handlePaidNext}>
                  Siguiente
                </Button>
              )}
              {view === 'FACTURA' && (
                <Button variant="primary" size="step" disabled={invoice.trim() === '' || (zonosExpiredUnpaid && invoiceValidated)} onClick={handleInvoiceNext}>
                  {row.paid ? 'Finalizar' : invoiceValidated ? 'Continuar al pago' : 'Validar'}
                </Button>
              )}
            </div>
          </div>
        </div>

        <SummaryPanel row={row} />
      </div>

      <Modal
        isOpen={confirmPhase !== null}
        onClose={() => setConfirmPhase(null)}
        closable={confirmPhase !== 'checking'}
        title="¿Confirmás esta factura E para asociar al envío?"
        size="md"
        centered
        footer={
          <>
            <Button variant="secondary" disabled={confirmPhase === 'checking'} onClick={handleOtherInvoice}>
              Ingresar otra factura E
            </Button>
            <Button variant="primary" disabled={confirmPhase === 'checking'} onClick={handleConfirmInvoice}>
              Confirmar y pagar
            </Button>
          </>
        }
      >
        <p className={styles.confirmText}>N° de factura E: {row.invoiceValidated}</p>
        <p className={styles.confirmText} role="status">
          {confirmPhase === 'checking' && 'Validando la factura E con ARCA…'}
        </p>
      </Modal>
      {payPhase === 'security' && <SecurityCheckModal onPassed={() => setPayPhase('mp')} />}
      {payPhase === 'mp' && (
        <MercadoPagoCheckout amountLabel={MP_TOTAL} onBack={() => setPayPhase(null)} onPaid={handlePaid} />
      )}
    </PageContainer>
  )
}

function LabelModal({ isOpen, onClose }: { readonly isOpen: boolean; readonly onClose: () => void }) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Mensaje"
      size="md"
      centered
      footer={
        <Button variant="primary" onClick={onClose}>
          Aceptar
        </Button>
      }
    >
      <p style={{ margin: 0, textAlign: 'center' }}>Mientras procesamos tus rótulos, podés seguir operando con normalidad</p>
    </Modal>
  )
}

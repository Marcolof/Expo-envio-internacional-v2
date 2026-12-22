import { useEffect, useRef, useState } from 'react'
import { userFullName } from '@/core/auth/currentUser'
import { useActiveUser } from '@/core/session/activeUser'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { cn } from '@/shared/lib/cn'
import type { SelectOption } from '@/core/types/common'
import { COUNTRIES } from '@/shared/lib/countries'
import { PageContainer } from '@/shared/layout/PageContainer'
import { formatUsd, formatWeightKg, formatWeightLimitKg, limitWeightDecimals } from '@/shared/lib/formatCurrency'
import { Alert, ErrorBox } from '@/shared/ui/Alert'
import { chooseText, enterText, useFormValidation } from '@/shared/forms/useFormValidation'
import { Button } from '@/shared/ui/Button'
import { Checkbox } from '@/shared/ui/Checkbox'
import { EmptyState } from '@/shared/ui/EmptyState'
import { Input } from '@/shared/ui/Input'
import { Modal } from '@/shared/ui/Modal'
import { Select } from '@/shared/ui/Select'
import { Switch } from '@/shared/ui/Switch'
// Simulación de la maqueta (ARCA). No forma parte del producto.
import { useSimulated } from '@/demo/simulation'
import {
  DEMO_COMMERCIAL_PARAM,
  DEMO_STEP_PARAM,
  getFlowOptions,
  setFlowStep,
  useAutofillRequests,
} from '@/demo/flow/flowProgress'
import type { FlowStepId } from '@/demo/flow/flowProgress'
import { ScopeSwitch } from '../components/ScopeSwitch'
import { InternationalSummary } from '../components/InternationalSummary'
import { InternationalStepper } from '../components/InternationalStepper'
import type { InternationalStep } from '../components/InternationalStepper'
import { AddArticleModal } from '../components/AddArticleModal'
import { InternationalInfoModal } from '../modals/InternationalInfoModal'
import { addInternationalShipment, updateInternationalShipment, useInternationalShipments } from '../store/internationalShipments'
import { COUNTRY_SHIPPING_INFO, UNAVAILABLE_COUNTRIES, countryUsesZonos, rangeFormLabel, rangeSummaryLabel } from '../data/countryShipping'
import { ArticleAccordionItem } from '../components/ArticleAccordionItem'
import { THIRD_PARTY_ERROR, requiresThirdPartyAgreement } from '../rules/thirdPartyIntervention'
import { ARCA_REJECTION_ERROR, isArcaRejection } from '../rules/arcaTariffRejection'
import { DestinatarioFields } from '../components/DestinatarioFields'
import type { DestinatarioValues } from '../components/DestinatarioFields'
import { DestinoFields } from '../components/DestinoFields'
import { PostalServiceCard } from '../components/PostalServiceCard'
import { CUSTOMS_REPRESENTATION_ERROR, TERMS_ERROR, TermsAcceptance } from '../components/TermsAcceptance'
import { DOCUMENT_CATEGORY, exceedsMeasures, measuresToReview, packageLimits, serviceAvailability } from '../rules/serviceAvailability'
import type { PackageLimits } from '../rules/serviceAvailability'
import { ARTICLE_KIND_TEXT, articleTotalPriceUsd, articleTotalWeightKg } from '../types/article.types'
import type { ArticleKind, DeclaredArticle } from '../types/article.types'
import { POSTAL_SERVICE_DELIVERY_TIMES, POSTAL_SERVICE_LABELS } from '../types/shipment.types'
import type { InternationalService } from '../types/shipment.types'
import {
  PHONE_COUNTRY_CODES,
  PROVINCE_OPTIONS,
  SAVED_ORIGIN_ADDRESSES,
  branchesByProvince,
} from '../mocks/shipments.mocks'
import fileTextIcon from '@/assets/icons/file-text-muted.svg'

/** Brecha 5.5 (18/12/2026): «Hasta X kg» al final de cada servicio, como Figma 16077:36396 y DEV. */
const SERVICE_MAX_WEIGHT_TEXT: Record<InternationalService, string> = {
  EMS_PAQUETERIA: 'Hasta 20kg.',
  ENCOMIENDA_INTERNACIONAL: 'Hasta 20kg.',
  PEQUENO_PAQUETE: 'Hasta 2kg.',
  EMS_DOCUMENTACION: 'Hasta 2kg.',
}
import packageOpenIcon from '@/assets/icons/package-open.svg'
import layout from './NewShipmentPage.module.css'
import formLayout from '../forms/ShipmentForm.module.css'
import styles from './InternationalShipmentPage.module.css'

type InternationalWizardStep = 'DECLARACION' | 'PAQUETE' | 'ORIGEN' | 'DESTINO'

/** Paso del wizard → label del `InternationalStepper` / `InternationalSummary`. */
const STEP_LABELS: Record<InternationalWizardStep, InternationalStep> = {
  DECLARACION: 'Declaración',
  PAQUETE: 'Paquete',
  ORIGEN: 'Origen',
  DESTINO: 'Destino',
}

/**
 * PM-09 (16/12/2026): por ahora solo los dos servicios que mostró DEV. Por detrás, cada servicio
 * agrupa «materiales» (peso, volumen y medidas) y el backend decide cuál aplica: es una regla dinámica.
 * Encomienda Internacional y EMS Documentación quedan fuera.
 */
const INTERNATIONAL_SERVICES: readonly InternationalService[] = ['EMS_PAQUETERIA', 'PEQUENO_PAQUETE']

const EMPTY_DESTINATARIO: DestinatarioValues = {
  fullName: '',
  company: '',
  phoneCountryCode: '-1',
  phone: '',
  email: '',
  taxId: '',
}


/**
 * Categorías — Figma DEC-05 (16096:40647 / 16096:40697). Sin fines comerciales:
 * Regalo, Documentos, Ayuda familiar (sin «Muestra comercial», D-25). Con fines comerciales:
 * «Venta de mercadería», única y no editable.
 */
const NON_COMMERCIAL_CATEGORIES: readonly SelectOption[] = [
  { value: 'REGALO', label: 'Regalo' },
  { value: 'DOCUMENTO', label: 'Documento' },
  { value: 'AYUDA_FAMILIAR', label: 'Ayuda familiar' },
  // D-25 (03/12/2026): «Muestra comercial» no se ofrece por ahora.
]

const COMMERCIAL_CATEGORY = 'MERCADERIA'
const COMMERCIAL_CATEGORIES: readonly SelectOption[] = [{ value: COMMERCIAL_CATEGORY, label: 'Venta de mercadería' }]

/** DEC-01 (16096:39520) — PENDIENTE: regla a confirmar con la PM. */

/**
 * Dirección de la cuenta para el resumen de Origen (Figma 11695:16283). La maqueta no
 * guarda domicilio en el usuario: es un dato de ejemplo.
 */
const ACCOUNT_ADDRESS = 'Cuenca 4567, San Martín, Buenos Aires'

/** DEC-04 (16096:40314): duración simulada de la consulta a ARCA. */
const ARCA_VALIDATION_MS = 1200

interface DeclarationBlock {
  readonly message: string
  /** Texto debajo de «Siguiente» (Figma DEC-01 / DEC-06). */
  readonly actionHint?: string
  /** FV v0.2: el CTA no se deshabilita; «Siguiente» queda activo y no avanza (Figma 11739:25379). */
  readonly keepCtaEnabled?: boolean
}

/**
 * Reglas del paso Paquete (doc funcional §6.2 "Medidas", §6.3 "Peso total",
 * §6.4 "Peso máximo"). §6.2 dice "dos de los lados no pueden superar
 * 90 cm × 90 cm": se interpreta como que a lo sumo UN lado puede superar los
 * 90 cm (si dos o más lo superan, no cumple). Interpretación registrada en
 * ANALISIS-FUNCIONAL.md §3.1 para que quede a la vista, no como decisión
 * silenciosa.
 */
const PACKAGE_LIGHTER_THAN_CONTENT_ERROR =
  'El peso total del paquete incluye el contenido y el embalaje. No puede ser menor al peso total del contenido declarado. Revisá el peso ingresado para continuar.'
/** D-64 (21/12/2026): texto de la PM, un solo mensaje para las dos reglas de medidas. */
const packageMeasuresError = (limits: PackageLimits, destinationText: string) =>
  `Las medidas ingresadas exceden los límites para envíos internacionales${destinationText}. La suma del largo, ancho y alto no puede superar los ${limits.maxSidesSumCm} cm, y el lado más largo debe ser menor o igual a ${limits.maxSideCm} cm. Si excede estas medidas, Correo Argentino rechazará el paquete y no podrá ser enviado. Revisá las dimensiones ingresadas para continuar.`
const packageWeightError = (limits: PackageLimits, destinationText: string) =>
  `El peso del paquete supera el máximo permitido para envíos internacionales${destinationText}. Ingresá un peso de hasta ${limits.maxWeightKg} kg para continuar.`

/** Valor numérico positivo de un input, o null si está vacío o no es válido. */
function positiveNumber(value: string): number | null {
  if (value.trim() === '') return null
  const n = Number(value.replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : null
}

/**
 * Reglas de negocio del paso Paquete (los campos vacíos se informan aparte, debajo de cada
 * campo y en la Error Box: regla FV v0.2). Solo se evalúan con los datos ya cargados.
 */
function packageRuleErrors(
  lengthCm: string,
  widthCm: string,
  heightCm: string,
  packageWeightKg: string,
  declaredContentWeightKg: number,
  limits: PackageLimits,
  measuresError: string,
  weightError: string,
): string[] {
  const length = positiveNumber(lengthCm)
  const width = positiveNumber(widthCm)
  const height = positiveNumber(heightCm)
  const weight = positiveNumber(packageWeightKg)
  const errors: string[] = []

  // Los límites son los del servicio más grande que admite el país (ver `packageLimits`). Si admite
  // EMS, los de Pequeño Paquete se aplican al elegir el servicio en Destino.
  const measuresExceeded =
    length !== null && width !== null && height !== null && exceedsMeasures([length, width, height], limits)
  const lighterThanContent = weight !== null && weight < declaredContentWeightKg
  if (measuresExceeded) errors.push(measuresError)
  if (lighterThanContent) errors.push(PACKAGE_LIGHTER_THAN_CONTENT_ERROR)
  if (weight !== null && weight > limits.maxWeightKg) errors.push(weightError)
  return errors
}

/** Formato mínimo de email (FV-12: el error de formato va a la Error Box). */
const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function InfoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.2" />
      <path d="M8 7.2v3.6M8 5.2v.1" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

function ChevronRightIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function PlusIcon() {
  return (
    <svg
      className={styles.addArticleIcon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

/**
 * Paso 1 — Declaración del flujo de envío internacional.
 * Diseño de Figma (Mi Correo 2.0, node 7323:94738), estado inicial (vacío).
 * Reutiliza el layout y los componentes del proyecto; las validaciones se
 * incorporan en una etapa posterior.
 */
/** Destinos del caso de ejemplo (PM-19, 16/12/2026). */
const DEMO_DESTINATIONS = {
  US: { company: 'Houston Imports LLC', dial: '+1', phone: '713 555 0100', email: 'compras@ejemplo.com', province: 'Texas', city: 'Houston', zip: '77002', street: 'Main St', number: '1200', line: 'Suite 4' },
  ES: { company: 'Distribuidora del Plata', dial: '+34', phone: '612 345 678', email: 'destinatario@ejemplo.com', province: 'Madrid', city: 'Madrid', zip: '28009', street: 'Calle de Alcalá', number: '123', line: '4.º B' },
  UY: { company: 'Distribuidora del Plata', dial: '+598', phone: '30 12345678', email: 'destinatario@ejemplo.com', province: 'Montevideo', city: 'Montevideo', zip: '11200', street: 'Av. 18 de Julio', number: '1234', line: 'Apto. 5' },
} as const

/** D-66: la aceptación vale para el artículo con esa posición; si se edita y cambia la posición, se vuelve a pedir. */
const agreementKey = (article: DeclaredArticle) => `${article.id}:${article.harmonizedCode}`
const needsAgreement = (article: DeclaredArticle) => requiresThirdPartyAgreement(article.harmonizedCode)

export function InternationalShipmentPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  /**
   * D-61 (21/12/2026): «Modificar» de Mis envíos abre el envío guardado (`?modificar=<id>`). El
   * Resumen dice «Guardar cambios» y, antes de guardar, se confirma en «¿Guardás los cambios del envío?».
   */
  const [editingId] = useState(() => searchParams.get('modificar'))
  const editingRow = useInternationalShipments().find((r) => r.id === editingId)
  const [confirmChangesOpen, setConfirmChangesOpen] = useState(false)
  const [step, setStep] = useState<InternationalWizardStep>('DECLARACION')
  /** D-26: paso más avanzado alcanzado; hasta ahí el stepper del Resumen es navegable. */
  const [reachedStep, setReachedStep] = useState<InternationalWizardStep>('DECLARACION')
  useEffect(() => {
    const order: readonly InternationalWizardStep[] = ['DECLARACION', 'PAQUETE', 'ORIGEN', 'DESTINO']
    setReachedStep((current) => (order.indexOf(step) > order.indexOf(current) ? step : current))
  }, [step])
  /** Figma 14469:65168: el modal informativo es lo primero que se ve al entrar. */
  const [isInfoModalOpen, setInfoModalOpen] = useState(editingId === null)
  const [isCommercialInfoOpen, setCommercialInfoOpen] = useState(false)
  const [country, setCountry] = useState('-1')
  const [commercial, setCommercial] = useState(false)
  const [commercialBlock, setCommercialBlock] = useState<{
    title: string
    text: string
  } | null>(null)
  const [validatingCuit, setValidatingCuit] = useState(false)
  const arcaTimer = useRef<number | null>(null)
  /**
   * D-27 (03/12/2026): tipo de cuenta, desde el panel de la maqueta. Consumidor final (DNI
   * validado en RENAPER) no puede hacer envíos con fines comerciales; empresa (CUIT) puede
   * solo si el CUIT está validado en ARCA.
   */
  const accountType = useSimulated<string>('tipoCuenta')
  const arcaValidated = useSimulated<boolean>('arcaValidado')
  const accountHasCuit = accountType === 'empresa'
  const contentCheck = useSimulated<string>('zonosArticulos')
  /** Respuesta simulada de ARCA sobre la posición arancelaria (Figma 17307:60780). */
  const arcaTariffResponse = useSimulated<string>('arcaPosicion')
  /** D-38: el panel puede forzar el flujo con Zonos o sin Zonos (en el producto lo define el país). */
  const zonosDestino = useSimulated<string>('zonosDestino')
  /** El panel puede simular un país que admite solo Pequeño Paquete. */
  const serviciosDestino = useSimulated<string>('serviciosDestino')
  useEffect(
    () => () => {
      if (arcaTimer.current !== null) window.clearTimeout(arcaTimer.current)
    },
    [],
  )
  const [category, setCategory] = useState('-1')
  const [declarationAccepted, setDeclarationAccepted] = useState(false)
  /** D-66: acuerdos aceptados de posiciones con intervención de terceros, por artículo y posición. */
  const [acceptedAgreements, setAcceptedAgreements] = useState<readonly string[]>([])
  /** Posición que ARCA rechazó en el modal «Agregar artículo»: con otra posición, el artículo se agrega. */
  const [arcaRejectedCode, setArcaRejectedCode] = useState<string | null>(null)
  /** D-38: sin fines comerciales y con Zonos, el usuario confirma que declara el contenido en Zonos. */
  const [zonosContentConfirmed, setZonosContentConfirmed] = useState(false)
  /** Figma 11695:15658: categoría elegida mientras hay artículos cargados (espera confirmación). */
  const [pendingCategory, setPendingCategory] = useState<string | null>(null)
  const [articles, setArticles] = useState<readonly DeclaredArticle[]>([])
  const [isArticleModalOpen, setArticleModalOpen] = useState(false)
  /** PM-16: artículo que se está editando (null = el modal agrega uno nuevo). */
  const [editingArticle, setEditingArticle] = useState<DeclaredArticle | null>(null)

  const [lengthCm, setLengthCm] = useState('')
  const [widthCm, setWidthCm] = useState('')
  const [heightCm, setHeightCm] = useState('')
  const [packageWeightKg, setPackageWeightKg] = useState('')

  const [originRemitenteId, setOriginRemitenteId] = useState('-1')
  // PM-06 (17/12/2026): domicilio de devolución, para productos ya entregados que el cliente devuelve.
  const [originReturnId, setOriginReturnId] = useState('-1')
  const [originProvinceCode, setOriginProvinceCode] = useState('-1')
  const [originBranchCode, setOriginBranchCode] = useState('-1')

  const [destinatario, setDestinatario] = useState<DestinatarioValues>(EMPTY_DESTINATARIO)
  const [destinationOrderNumber, setDestinationOrderNumber] = useState('')
  const [destinationProvince, setDestinationProvince] = useState('')
  const [destinationCity, setDestinationCity] = useState('')
  const [destinationCityOther, setDestinationCityOther] = useState(false)
  const [destinationPostalCode, setDestinationPostalCode] = useState('')
  /** Ambiente QA (15/12/2026): Calle y Altura separadas; Línea 2 y 3 opcionales. */
  const [destinationStreet, setDestinationStreet] = useState('')
  const [destinationStreetNumber, setDestinationStreetNumber] = useState('')
  const [destinationAddressLines, setDestinationAddressLines] = useState<readonly string[]>([])
  const [selectedService, setSelectedService] = useState<InternationalService | null>(null)
  const [saveOriginBranch, setSaveOriginBranch] = useState(false)
  const [customsRepresentation, setCustomsRepresentation] = useState(false)
  const [termsAccepted, setTermsAccepted] = useState(false)
  const { user, featureFlags } = useActiveUser()

  const categoryOptions = commercial ? COMMERCIAL_CATEGORIES : NON_COMMERCIAL_CATEGORIES

  /** D-25: solo se muestran los servicios que corresponden a la categoría y admiten el peso y las medidas. */
  const serviceSides = ((): readonly [number, number, number] | null => {
    const l = positiveNumber(lengthCm)
    const w = positiveNumber(widthCm)
    const h = positiveNumber(heightCm)
    return l !== null && w !== null && h !== null ? [l, w, h] : null
  })()
  /**
   * País que admite solo Pequeño Paquete (22/12/2026, Figma `17323:68719`). En el producto lo define
   * el país; acá lo fuerza el panel. Pequeño Paquete no aplica a fines comerciales ni a Documento (D-25).
   */
  const onlySmallPacket = serviciosDestino === 'solo-pequeno' && !commercial && category !== DOCUMENT_CATEGORY
  const limits = packageLimits(onlySmallPacket)
  const measuresError = packageMeasuresError(limits, onlySmallPacket ? ' a este destino' : '')
  const weightError = packageWeightError(limits, onlySmallPacket ? ' a este destino' : '')
  const destinationServices = onlySmallPacket
    ? INTERNATIONAL_SERVICES.filter((service) => service === 'PEQUENO_PAQUETE')
    : INTERNATIONAL_SERVICES
  const visibleServices = destinationServices.map((service) => ({
    service,
    ...serviceAvailability(service, {
      category,
      commercial,
      weightKg: positiveNumber(packageWeightKg),
      sides: serviceSides,
    }),
  })).filter((s) => !s.hidden && s.disabledReason === null)
  // D-25 (ajuste 03/12): solo se muestran los servicios que cumplen con la categoría, el peso y las medidas.
  const selectableServices = visibleServices.map((s) => s.service).join(',')
  useEffect(() => {
    // Si el servicio elegido deja de estar disponible (cambió la categoría, el peso o las medidas), se desmarca.
    if (selectedService !== null && !selectableServices.split(',').includes(selectedService)) setSelectedService(null)
  }, [selectableServices, selectedService])

  /** País y categoría completos habilitan "Agregar artículo" (ver doc funcional §5.5). */
  const canAddArticle = country !== '-1' && category !== '-1'

  /** Categoría "Documento" cambia el vocabulario de toda la sección (ver `article.types.ts`). */
  const articleKind: ArticleKind = category === 'DOCUMENTO' ? 'DOCUMENT' : 'ARTICLE'
  const articleKindText = ARTICLE_KIND_TEXT[articleKind]

  /** Figma 11695:15088: «Cantidad de artículos» suma unidades (3 artículos × 3 = 9). */
  const totalArticles = articles.reduce((sum, article) => sum + article.quantity, 0)
  const totalValueUsd = articles.reduce((sum, article) => sum + articleTotalPriceUsd(article), 0)
  const totalWeightKg = articles.reduce((sum, article) => sum + articleTotalWeightKg(article), 0)
  const overWeight = totalWeightKg > limits.maxWeightKg

  /** D-42 (16/12/2026): en internacional solo se ofrecen sucursales con asiento aduanero, pese lo que pese. */
  const originBranchOptions = branchesByProvince(originProvinceCode, true)

  /** País elegido en Declaración, mostrado (no editable) en Destino — doc funcional §8.4. */
  const destinationCountryLabel = COUNTRIES.find((option) => option.value === country)?.label ?? '-'

  /** PEI-107: el país trae su rango geográfico (tabla propia de países). */
  const countryInfo = country === '-1' ? undefined : COUNTRY_SHIPPING_INFO[country]
  const countryUnavailable = UNAVAILABLE_COUNTRIES.has(country)
  const categoryLabel = categoryOptions.find((option) => option.value === category)?.label ?? '-'
  /**
   * D-38 (ambiente QA, 15/12/2026; reemplaza D-18): hay destinos con Zonos y sin Zonos, y la lista
   * es dinámica. Sin fines comerciales y con Zonos, el contenido se declara solo en Zonos: no se
   * cargan artículos acá. Sin Zonos, Correo hace la declaración y necesita los artículos.
   */
  const usesZonos = country === '-1' || countryUsesZonos(country, zonosDestino)
  const contentInZonos = country !== '-1' && usesZonos && !commercial
  /**
   * Relevamiento DEV QA (17/12/2026, Figma `16999:52620`): con Zonos y sin fines comerciales,
   * «Documento» tampoco carga documentos, pero no se declara en Zonos: se confirma que el envío
   * lleva solo documentos.
   */
  const documentsOnly = contentInZonos && category === 'DOCUMENTO'
  /** Texto del check de Zonos (DEV QA 17/12/2026: Regalo y Ayuda familiar, Figma `16999:52576`). */
  const zonosContentLabel = category === 'AYUDA_FAMILIAR' ? 'de la ayuda familiar' : 'del regalo'
  const totalUnits = articles.reduce((sum, article) => sum + article.quantity, 0)

  /** PEI «Mis envíos»: al guardar en el paso 4 el envío aparece en Mis envíos, pendiente de gestionar. */
  const handleSave = () => {
    const today = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    const saved = {
      date: `${pad(today.getDate())}/${pad(today.getMonth() + 1)}/${today.getFullYear()}`,
      originBranch: originBranchOptions.find((o) => o.value === originBranchCode)?.label ?? '-',
      recipient: destinatario.fullName.trim() === '' ? '-' : destinatario.fullName,
      destination: [destinationCountryLabel, destinationCity].filter((part) => part.trim() !== '').join(' - '),
      zonosId: null,
      zonos: usesZonos,
      commercial,
      category: categoryLabel,
      tracking: null,
      // D-38: con Zonos falta el ID de declaración; sin Zonos se pasa directo al pago.
      status: usesZonos ? 'PENDIENTE_ZONOS' : 'PENDIENTE_PAGO',
      paid: false,
      // Gestionar, el pago y el Éxito muestran los datos reales de este envío.
      details: {
        service: selectedService === null ? '-' : POSTAL_SERVICE_LABELS[selectedService],
        sender: userFullName(user),
        // D-38: con Zonos y sin fines comerciales, el contenido no se carga en Correo.
        articles: (contentInZonos ? [] : articles).map((article) => ({
          name: article.description,
          code: article.harmonizedCode,
          quantity: article.quantity,
          unitPriceUsd: article.unitPriceUsd,
          unitWeightKg: article.unitWeightKg,
          origin: article.countryOfOrigin,
        })),
        measures: hasMeasures ? `${lengthCm} × ${widthCm} × ${heightCm} cm` : '-',
        weightKg: Number(packageWeightKg) || totalWeightKg,
        customsRepresentation,
      },
    } as const
    // D-61: al confirmar los cambios se reemplaza el envío (se cancela el link de pago y se recotiza).
    if (editingRow !== undefined) updateInternationalShipment(editingRow.id, { ...saved, date: editingRow.date })
    else addInternationalShipment(saved)
    navigate('/internacional/envios')
  }

  /** Figma 11695:15764: el código de país del teléfono se precarga según el país elegido. */
  useEffect(() => {
    if (step !== 'DESTINO') return
    const dial = PHONE_COUNTRY_CODES.find((option) => option.isoCode === country)?.dialCode
    if (dial !== undefined) {
      setDestinatario((current) =>
        current.phoneCountryCode === '-1' ? { ...current, phoneCountryCode: dial } : current,
      )
    }
  }, [step, country])

  /* --- Panel de la maqueta: aviso de paso y salto con datos cargados ---------- */
  useEffect(() => {
    const map: Record<InternationalWizardStep, FlowStepId> = {
      DECLARACION: 'DECLARACION',
      PAQUETE: 'PAQUETE',
      ORIGEN: 'ORIGEN',
      DESTINO: 'DESTINO',
    }
    setFlowStep(map[step])
  }, [step])

  /** Datos de ejemplo del panel de la maqueta (Figma 11695:15088 y 16077:36396). */
  const applyDemoData = (isCommercial: boolean) => {
    // Datos de ejemplo (Figma 11695:15088 y 16077:36396). Se completa TODO el alta, no solo hasta el
    // paso pedido: así, al saltar hacia atrás y volver a avanzar, los pasos siguientes no quedan vacíos.
    setCommercialBlock(null)
    // PM-19 (16/12/2026): con fines → Estados Unidos; sin fines con Zonos → España (sin artículos, D-38);
    // sin fines sin Zonos (panel «Siempre sin Zonos») → Uruguay, con artículos.
    const demoCountry = isCommercial ? 'US' : zonosDestino === 'sin' ? 'UY' : 'ES'
    const demo = DEMO_DESTINATIONS[demoCountry]
    const demoSmallPacket = !isCommercial && serviciosDestino === 'solo-pequeno'
    setCountry(demoCountry)
    setCommercial(isCommercial)
    setCategory(isCommercial ? COMMERCIAL_CATEGORY : 'REGALO')
    setArticles(!isCommercial && countryUsesZonos(demoCountry, zonosDestino) ? [] : [
      {
        id: crypto.randomUUID(),
        description: 'Remera de algodón',
        // D-40: sin fines comerciales no se declara posición arancelaria.
        harmonizedCode: isCommercial ? '6109.10.00.110Y' : '',
        quantity: 3,
        unitPriceUsd: 40,
        unitWeightKg: demoSmallPacket ? 0.4 : 1,
        countryOfOrigin: 'AR',
      },
    ])
    setDeclarationAccepted(true)
    setZonosContentConfirmed(true)
    {
      setLengthCm('40')
      // Ejemplo 40 × 20 × 10 (suma 70 cm): entra en las medidas internacionales.
      setWidthCm('20')
      setHeightCm('10')
      setPackageWeightKg(demoSmallPacket ? '1.5' : '12')
    }
    {
      setOriginRemitenteId(SAVED_ORIGIN_ADDRESSES[0]?.value ?? '-1')
      setOriginReturnId(SAVED_ORIGIN_ADDRESSES[1]?.value ?? '-1')
      const province = PROVINCE_OPTIONS.find((option) => branchesByProvince(option.value, true).length > 0)
      setOriginProvinceCode(province?.value ?? '-1')
      setOriginBranchCode(province === undefined ? '-1' : (branchesByProvince(province.value, true)[0]?.value ?? '-1'))
    }
    {
      setDestinatario({
        fullName: 'Juan Perez',
        company: demo.company,
        phoneCountryCode: demo.dial,
        phone: demo.phone,
        email: demo.email,
        taxId: '12345678900123123',
      })
      setDestinationProvince(demo.province)
      setDestinationCity(demo.city)
      setDestinationPostalCode(demo.zip)
      setDestinationStreet(demo.street)
      setDestinationStreetNumber(demo.number)
      setDestinationAddressLines([demo.line])
      setSelectedService(demoSmallPacket ? 'PEQUENO_PAQUETE' : 'EMS_PAQUETERIA')
      setCustomsRepresentation(true)
      setTermsAccepted(true)
    }
  }

  // D-61: el envío a modificar se abre con datos cargados (de ejemplo, según tenga o no fines comerciales).
  useEffect(() => {
    if (editingRow !== undefined) applyDemoData(editingRow.commercial)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingId])

  useEffect(() => {
    const target = searchParams.get(DEMO_STEP_PARAM) as InternationalWizardStep | null
    if (target === null) return
    const order: InternationalWizardStep[] = ['DECLARACION', 'PAQUETE', 'ORIGEN', 'DESTINO']
    if (!order.includes(target)) return
    setInfoModalOpen(false)
    // Con «Completar con datos de ejemplo» apagado, el salto solo cambia de paso.
    if (getFlowOptions().autofill) applyDemoData(searchParams.get(DEMO_COMMERCIAL_PARAM) === '1')
    setStep(target)
    setSearchParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, setSearchParams])

  /** Vuelve todos los campos del alta a su valor inicial (switch del panel apagado). */
  const clearDemoData = () => {
    setArcaRejectedCode(null)
    setCommercialBlock(null)
    setCountry('-1')
    setCommercial(false)
    setCategory('-1')
    setArticles([])
    setDeclarationAccepted(false)
    setZonosContentConfirmed(false)
    setLengthCm('')
    setWidthCm('')
    setHeightCm('')
    setPackageWeightKg('')
    setOriginRemitenteId('-1')
    setOriginReturnId('-1')
    setOriginProvinceCode('-1')
    setOriginBranchCode('-1')
    setDestinatario(EMPTY_DESTINATARIO)
    setDestinationOrderNumber('')
    setDestinationProvince('')
    setDestinationCity('')
    setDestinationCityOther(false)
    setDestinationPostalCode('')
    setDestinationStreet('')
    setDestinationStreetNumber('')
    setDestinationAddressLines([])
    setSelectedService(null)
    setCustomsRepresentation(false)
    setTermsAccepted(false)
  }

  /** Switch del panel: completa o vacía la pantalla actual sin cambiar de paso. */
  useAutofillRequests(
    () => {
      setInfoModalOpen(false)
      applyDemoData(getFlowOptions().commercial)
    },
    clearDemoData,
  )

  // Al cambiar la respuesta en el panel, se vuelve a consultar al agregar un artículo.
  useEffect(() => setArcaRejectedCode(null), [arcaTariffResponse])

  /** Bloqueos del paso 1 según Figma, en orden de prioridad. */
  const declarationBlock: DeclarationBlock | null = (() => {
    if (countryUnavailable) {
      return {
        message: 'El país seleccionado no está disponible para envíos internacionales.',
      }
    }
    // D-38: con el contenido declarado en Zonos, las reglas de artículos no aplican acá.
    if (contentInZonos) return null
    // FP-15 (16/12/2026): Zonos revisa el contenido solo con fines comerciales y destino con Zonos
    // (sin fines comerciales con Zonos no se cargan artículos; sin Zonos no hay revisión).
    if (commercial && usesZonos && articles.length > 0 && contentCheck === 'block') {
      return {
        message: `El contenido declarado no está permitido para envíos con destino a ${destinationCountryLabel}. Para continuar, deberás eliminarlo o modificar la declaración del contenido.`,
      }
    }
    // PM-25 (16/12/2026): sin límite de unidades por artículo, al menos por ahora.
    // Figma 11739:25379 (brecha 1.17, 18/12/2026): texto de Figma y DEV, peso total en rojo, CTA activo.
    if (totalWeightKg > limits.maxWeightKg) {
      return {
        message: `Tus artículos declarados superan el límite de peso de ${limits.maxWeightKg} kg${onlySmallPacket ? ' para este destino' : ''}. Ajustá los pesos ingresados para continuar.`,
        keepCtaEnabled: true,
      }
    }
    return null
  })()

  const arcaRejection = commercial && isArcaRejection(arcaTariffResponse) ? arcaTariffResponse : null
  /** Respuesta de ARCA al agregar o guardar un artículo. La maqueta rechaza la primera posición que se intenta. */
  const validateTariffCode = (harmonizedCode: string): string | null => {
    if (arcaRejection === null) return null
    if (arcaRejectedCode !== null && arcaRejectedCode !== harmonizedCode) return null
    setArcaRejectedCode(harmonizedCode)
    return ARCA_REJECTION_ERROR[arcaRejection]
  }

  /* --- Validación de formularios (regla FV v0.2, global) -----------------------
   * Al salir de un campo vacío: solo texto de soporte. Al presionar Siguiente / Guardar:
   * Error Box con todos los errores del paso. */
  const declarationForm = useFormValidation(
    {
      country: country === '-1' ? chooseText('un país de destino') : null,
      category: category === '-1' ? chooseText('una categoría de envío') : null,
    },
    contentInZonos
      ? // D-38: con Zonos y sin fines comerciales, el único requisito es confirmar (FV: requiresExplicitAction).
        [
          !zonosContentConfirmed &&
            (documentsOnly
              ? // Texto pendiente de confirmar: DEV QA solo mostró el error de la casilla de Zonos.
                'Tenés que confirmar que el envío contiene solo documentos.'
              : 'Debés confirmar que declararás el contenido en Zonos para continuar.' /* D-54 (18/12/2026, 1.31): texto de DEV. */),
        ]
      : [
          articles.length === 0 &&
            (articleKind === 'DOCUMENT' ? 'Tenés que agregar al menos un documento.' : 'Tenés que agregar al menos un artículo.'),
          // PM-01 (15/12/2026): el check de la Declaración de Exportación Simplificada Postal es solo con fines comerciales.
          // D-52 (18/12/2026): texto igual a DEV QA.
          commercial && !declarationAccepted && 'Debés aceptar la Declaración Jurada para continuar.',
          // D-66 (21/12/2026): posición arancelaria con intervención de terceros organismos, sin aceptar el acuerdo.
          commercial &&
            articles.some(
              (article) =>
                needsAgreement(article) &&
                !acceptedAgreements.includes(agreementKey(article)),
            ) &&
            THIRD_PARTY_ERROR,
          // PEI-294: artículos guardados antes del cambio, sin «Hecho en» (a confirmar).
          articleKind === 'ARTICLE' &&
            articles.some((article) => article.countryOfOrigin === '') &&
            'Tenés que indicar dónde se fabricó cada artículo. Editá los que dicen «Falta indicar».',
        ],
  )

  const packageForm = useFormValidation(
    {
      length: positiveNumber(lengthCm) === null ? enterText('el largo') : null,
      width: positiveNumber(widthCm) === null ? enterText('el ancho') : null,
      height: positiveNumber(heightCm) === null ? enterText('el alto') : null,
      weight: positiveNumber(packageWeightKg) === null ? enterText('el peso del paquete') : null,
    },
    packageRuleErrors(lengthCm, widthCm, heightCm, packageWeightKg, totalWeightKg, limits, measuresError, weightError),
  )
  // Borde rojo solo en los campos a revisar, junto con la Error Box (recién al presionar «Siguiente»).
  const [reviewLength, reviewWidth, reviewHeight] = packageForm.errors.includes(measuresError)
    ? measuresToReview([positiveNumber(lengthCm) ?? 0, positiveNumber(widthCm) ?? 0, positiveNumber(heightCm) ?? 0], limits)
    : [false, false, false]
  const reviewWeight =
    packageForm.errors.includes(weightError) || packageForm.errors.includes(PACKAGE_LIGHTER_THAN_CONTENT_ERROR)

  const originForm = useFormValidation({
    senderAddress: originRemitenteId === '-1' ? chooseText('un domicilio remitente/depósito') : null,
    returnAddress: originReturnId === '-1' ? chooseText('un domicilio de devolución') : null,
    province: originProvinceCode === '-1' ? chooseText('una provincia') : null,
    branch: originBranchCode === '-1' ? chooseText('una sucursal de origen') : null,
  })

  // Obligatorios de Destino: Figma no los marca; se toma como supuesto (OPEN-FV-01) nombre,
  // teléfono, correo, ciudad, código postal, calle, altura y servicio postal.
  const emailValue = destinatario.email.trim()
  const destinationForm = useFormValidation(
    {
      'recipient-full-name': destinatario.fullName.trim() === '' ? enterText('el nombre y apellido') : null,
      'recipient-phone': destinatario.phone.trim() === '' ? enterText('el número de teléfono') : null,
      'recipient-email': emailValue === '' ? enterText('el correo electrónico') : null,
      // D-57: Provincia / estado es un select y Ciudad se elige de la lista (o se escribe con «Otros»).
      'destination-province': destinationProvince === '' ? chooseText('la provincia o estado') : null,
      'destination-city':
        destinationProvince === '' || destinationCity.trim() !== ''
          ? null
          : destinationCityOther
            ? enterText('la ciudad')
            : chooseText('la ciudad'),
      'destination-postal-code': destinationPostalCode.trim() === '' ? enterText('el código postal') : null,
      // Supuesto: Calle y Altura obligatorias (el proveedor las exige; falta confirmar si hay «sin número»).
      'destination-street': destinationStreet.trim() === '' ? enterText('la calle') : null,
      'destination-street-number': destinationStreetNumber.trim() === '' ? enterText('la altura') : null,
    },
    [
      destinatario.phoneCountryCode === '-1' && chooseText('el código de país del teléfono'),
      emailValue !== '' && !EMAIL_FORMAT.test(emailValue) && 'Revisá el correo electrónico: el formato no es válido.',
      selectedService === null && chooseText('un servicio postal'),
      // D-67 (22/12/2026, reemplaza el texto de D-23/D-54): dos aceptaciones obligatorias, con y sin fines comerciales.
      featureFlags.CUSTOMS_REPRESENTATION && !customsRepresentation && CUSTOMS_REPRESENTATION_ERROR,
      !termsAccepted && TERMS_ERROR,
    ],
  )

  const handleGuardar = () => {
    if (!destinationForm.submit()) return
    if (editingRow !== undefined) setConfirmChangesOpen(true)
    else handleSave()
  }

  const summaryDeclarationRows = [
    { label: 'País', value: country === '-1' ? '-' : destinationCountryLabel },
    { label: 'Rango geográfico', value: countryInfo === undefined ? '-' : rangeSummaryLabel(countryInfo.range) },
    { label: 'Categoría de envío', value: categoryLabel },
    // D-38 y PM-20 (16/12/2026): con el contenido declarado en Zonos no hay artículos para resumir;
    // en todos lados se muestra «Se declara en Zonos» (DEV todavía muestra 0 / USD 0,00 / 0,000 kg).
    // Documento con Zonos: el Resumen está pendiente de definir; por ahora solo País, Rango y Categoría.
    ...(documentsOnly
      ? []
      : contentInZonos
      ? [{ label: 'Contenido', value: 'Se declara en Zonos' }]
      : [
          {
            label: 'Cantidad de artículos',
            value: articles.length === 0 ? '-' : String(totalUnits),
          },
          {
            label: 'Valor total declarado',
            value: articles.length === 0 ? '-' : formatUsd(totalValueUsd),
          },
          {
            label: 'Peso total declarado',
            value: articles.length === 0 ? '-' : formatWeightKg(totalWeightKg),
          },
        ]),
  ]

  const length = Number(lengthCm)
  const width = Number(widthCm)
  const height = Number(heightCm)
  const hasMeasures = length > 0 && width > 0 && height > 0
  const summaryPackageRows = [
    {
      label: 'Medidas',
      value: hasMeasures ? `${lengthCm}x${widthCm}x${heightCm}cm` : '-',
    },
    {
      label: 'Peso',
      value: Number(packageWeightKg) > 0 ? formatWeightKg(Number(packageWeightKg)) : '-',
    },
    // D-54 (18/12/2026, 3.1): sin «Peso aforado», como DEV QA.
  ]

  const senderAddressLabel = SAVED_ORIGIN_ADDRESSES.find((o) => o.value === originRemitenteId)?.label
  const returnAddressLabel = SAVED_ORIGIN_ADDRESSES.find((o) => o.value === originReturnId)?.label
  const summaryOriginRows = [
    {
      label: 'Nombre y apellido / Razón social',
      value: userFullName(user),
      stacked: true,
    },
    // Figma 11695:16283 (18/12/2026): Nombre, Dirección de la cuenta, Remitente y Devolución.
    { label: 'Dirección', value: ACCOUNT_ADDRESS, stacked: true },
    { label: 'Remitente', value: senderAddressLabel ?? '-', stacked: true },
    { label: 'Devolución', value: returnAddressLabel ?? '-', stacked: true },
  ]

  const summaryDestinationRows = [
    {
      label: 'País de destino',
      value: country === '-1' ? '-' : destinationCountryLabel,
    },
    {
      label: 'Ciudad',
      value: destinationCity.trim() === '' ? '-' : destinationCity,
    },
    {
      label: 'Dirección',
      value:
        [`${destinationStreet.trim()} ${destinationStreetNumber.trim()}`.trim(), ...destinationAddressLines.map((l) => l.trim())]
          .filter((l) => l !== '')
          .join(', ') || '-',
      // D-55 (18/12/2026, 5.13): Destino en filas, como DEV y Figma 5638:15690.
      wrap: true,
    },
  ]

  const removeArticle = (article: DeclaredArticle) => {
    setArticles((current) => current.filter((item) => item.id !== article.id))
  }

  const handleDestinatarioChange = <K extends keyof DestinatarioValues>(field: K, value: DestinatarioValues[K]) => {
    setDestinatario((current) => ({ ...current, [field]: value }))
  }

  const handleAddressLineChange = (index: number, value: string) => {
    setDestinationAddressLines((current) => current.map((line, i) => (i === index ? value : line)))
  }

  const handleAddAddressLine = () => {
    setDestinationAddressLines((current) => (current.length < 2 ? [...current, ''] : current))
  }

  const handleRemoveAddressLine = (index: number) => {
    setDestinationAddressLines((current) => current.filter((_, i) => i !== index))
  }

  /** HTML de la PM v2: sin CUIT o con CUIT no habilitado en ARCA el interruptor queda apagado. */
  const handleCommercialChange = (checked: boolean) => {
    if (arcaTimer.current !== null) window.clearTimeout(arcaTimer.current)
    if (!checked) {
      setCommercial(false)
      setCommercialBlock(null)
      setValidatingCuit(false)
      if (category === COMMERCIAL_CATEGORY) setCategory('-1')
      return
    }
    if (!accountHasCuit) {
      setCommercialBlock({
        title: 'Cuenta con CUIT requerida',
        text: 'Para realizar envíos con fines comerciales, deberás crear una cuenta con CUIT. La cuenta deberá estar asociada a un CUIT habilitado para envíos al exterior en ARCA.',
      })
      return
    }
    // DEC-04: mientras se consulta ARCA, el interruptor se ve encendido y se avisa.
    setCommercialBlock(null)
    setValidatingCuit(true)
    arcaTimer.current = window.setTimeout(() => {
      setValidatingCuit(false)
      finishCommercialValidation()
    }, ARCA_VALIDATION_MS)
  }

  const finishCommercialValidation = () => {
    if (!arcaValidated) {
      setCommercialBlock({
        title: 'Inscripción en ARCA requerida',
        text: 'Para realizar envíos con fines comerciales, el CUIT asociado a la cuenta debe estar habilitado para envíos al exterior en ARCA. Para continuar con el envío, deberás realizar la gestión correspondiente.',
      })
      return
    }
    setCommercialBlock(null)
    setCommercial(true)
    setCategory(COMMERCIAL_CATEGORY)
    // Figma 14459:53985: al activar fines comerciales se abre su modal informativo.
    setCommercialInfoOpen(true)
  }

  /** Figma 11695:15658: con artículos cargados, cambiar la categoría pide confirmación y los elimina. */
  const handleCategoryChange = (next: string) => {
    if (next === category) return
    if (articles.length > 0 && !contentInZonos) {
      setPendingCategory(next)
      return
    }
    setCategory(next)
  }

  const confirmCategoryChange = () => {
    if (pendingCategory !== null) {
      setCategory(pendingCategory)
      setArticles([])
    }
    setPendingCategory(null)
  }

  const handleAcceptDeclaration = (checked: boolean) => {
    setDeclarationAccepted(checked)
  }

  /** Avanza de Declaración a Paquete. Requiere país, categoría, al menos un
   * artículo y la declaración jurada confirmada (ver doc funcional §5.5). */
  const handleNext = () => {
    if (declarationBlock !== null) return
    if (declarationForm.submit()) setStep('PAQUETE')
  }

  /** Valida el paso Paquete (doc funcional §6.2 / §6.3 / §6.4) y avanza a Origen. */
  const handleNextFromPackage = () => {
    if (packageForm.submit()) setStep('ORIGEN')
  }

  const handleNextFromOrigin = () => {
    if (originForm.submit()) setStep('DESTINO')
  }

  return (
    <PageContainer width="full">
      <div className={layout.prin}>
        {/* Columna izquierda: título, tabs y formulario de Declaración */}
        <div className={cn(layout.carga, styles.cargaMobile)}>
          <h3 className={cn(layout.title, styles.titleMobile)}>Nuevo envío | Paquetería</h3>

          {/* Sólo en responsive: en desktop este switch vive en el panel de
              Resumen (más abajo, `layout.infoRe`), alineado con los tabs. */}
          <ScopeSwitch
            className={styles.scopeSwitchMobileOnly}
            value="internacional"
            onChange={(scope) => {
              if (scope === 'nacional') navigate('/')
            }}
          />

          <div className={layout.loadTabs} role="tablist" aria-label="Tipo de carga">
            <div className={layout.loadTablist}>
              <button type="button" role="tab" aria-selected="true" className={layout.loadTabActive}>
                Individual
              </button>
              {/* D-01: el envío masivo está fuera de alcance (sin tab «Masivo»). */}
            </div>
          </div>

          {/* Sólo en mobile: en escritorio el stepper vive dentro del Resumen. */}
          <InternationalStepper
            className={styles.stepperMobileOnly}
            current={STEP_LABELS[step]}
            reached={STEP_LABELS[reachedStep]}
            onSelect={(label) => {
              const target = (Object.keys(STEP_LABELS) as InternationalWizardStep[]).find((k) => STEP_LABELS[k] === label)
              if (target !== undefined) setStep(target)
            }}
          />

          <div className={styles.form}>
            {step === 'DECLARACION' && (
              <>
                {/* País de destino */}
                <section className={cn(styles.section, styles.narrowSection)}>
                  <h4 className={cn(styles.sectionTitle, styles.sectionTitleWithIcon)}>
                    Seleccioná el país de destino
                    <span className={styles.infoIcon} aria-hidden="true">
                      <InfoIcon />
                    </span>
                  </h4>
                  <Select
                    id="destination-country"
                    label="País de destino"
                    options={COUNTRIES}
                    value={country}
                    invalid={countryUnavailable}
                    {...declarationForm.field('country')}
                    onChange={(event) => {
                      setCountry(event.currentTarget.value)
                      // D-57: las provincias y ciudades dependen del país.
                      setDestinationProvince('')
                      setDestinationCity('')
                      setDestinationCityOther(false)
                    }}
                  />
                  {countryInfo !== undefined && (
                    <p className={cn(styles.rangeLine, countryUnavailable && styles.rangeLineError)}>
                      Rango geográfico: {rangeFormLabel(countryInfo.range)}
                    </p>
                  )}
                </section>

                {/* Declaración jurada de contenido */}
                <section className={cn(styles.section, styles.narrowSection)}>
                  <h4 className={styles.sectionTitle}>Declaración jurada de contenido</h4>

                  <div className={styles.fields}>
                    {/* Figma 11695:15109 y DEV: switch y link «Información a tener en cuenta» juntos (16 px). */}
                    <div className={styles.commercialBlock}>
                      <Switch
                        id="commercial-purpose"
                        label="Envío con fines comerciales"
                        checked={commercial || validatingCuit}
                        onChange={handleCommercialChange}
                        labelPosition="top"
                        stateText={{ on: 'Sí', off: 'No' }}
                      />

                      {validatingCuit && (
                        <p className={styles.validating} role="status">
                          <span className={styles.spinner} aria-hidden="true" />
                          Validando CUIT en ARCA…
                        </p>
                      )}

                      <button type="button" className={styles.infoLink} onClick={() => (commercial ? setCommercialInfoOpen(true) : setInfoModalOpen(true))}>
                        Información a tener en cuenta
                        <ChevronRightIcon />
                      </button>
                    </div>

                    <p className={styles.hint}>Detallá la categoría del envío y el contenido del paquete.</p>

                    <Select
                      id="shipment-category"
                      label="Categoría de envío"
                      options={categoryOptions}
                      value={category}
                      disabled={commercial}
                      hint={commercial ? 'Única categoría disponible para envíos con fines comerciales.' : undefined}
                      {...declarationForm.field('category')}
                      onChange={(event) => handleCategoryChange(event.currentTarget.value)}
                    />

                    {contentInZonos ? (
                      <>
                        {/* D-38 (ambiente QA, captura 06:54): el contenido se declara solo en Zonos. */}
                        {documentsOnly ? (
                          <EmptyState title="" iconSrc={fileTextIcon} />
                        ) : (
                          <EmptyState title="El contenido se declara en Zonos" iconSrc={packageOpenIcon} emphasis />
                        )}
                        <Checkbox
                          id="zonos-content-confirmed"
                          label={
                            documentsOnly
                              ? 'Confirmo que el envío contiene exclusivamente documentos y ningún artículo sujeto a tributos'
                              : `Confirmo que declararé el contenido ${zonosContentLabel} en Zonos (sin cargar artículos aquí)`
                          }
                          checked={zonosContentConfirmed}
                          onChange={setZonosContentConfirmed}
                        />
                        <ErrorBox errors={declarationForm.errors} />
                      </>
                    ) : (
                    <>
                    <button
                      type="button"
                      className={cn(styles.addArticle, canAddArticle && styles.addArticleEnabled)}
                      disabled={!canAddArticle}
                      onClick={() => setArticleModalOpen(true)}
                    >
                      <PlusIcon />
                      {articleKindText.addButtonLabel}
                    </button>

                    {articles.length === 0 ? (
                      <EmptyState title={articleKindText.emptyStateTitle} iconSrc={packageOpenIcon} />
                    ) : (
                      <div className={styles.articleList}>
                        {articles.map((article, index) => (
                          <ArticleAccordionItem
                            key={article.id}
                            article={article}
                            onRemove={removeArticle}
                            onEdit={(item) => {
                              setEditingArticle(item)
                              setArticleModalOpen(true)
                            }}
                            defaultOpen={index === articles.length - 1}
                            kind={articleKind}
                            thirdPartyAgreement={
                              commercial && needsAgreement(article)
                                ? {
                                    accepted: acceptedAgreements.includes(agreementKey(article)),
                                    onChange: (accepted) =>
                                      setAcceptedAgreements((current) =>
                                        accepted
                                          ? [...current, agreementKey(article)]
                                          : current.filter((key) => key !== agreementKey(article)),
                                      ),
                                  }
                                : undefined
                            }
                          />
                        ))}
                      </div>
                    )}

                    <div className={styles.totals}>
                      <div className={styles.totalRow}>
                        <span className={styles.totalLabel}>{articleKindText.quantityTotalLabel}</span>
                        <span className={styles.totalValue}>{totalArticles}</span>
                      </div>
                      <div className={styles.totalRow}>
                        <span className={styles.totalLabel}>Valor total declarado</span>
                        <span className={styles.totalValue}>{formatUsd(totalValueUsd)}</span>
                      </div>
                      {commercial && (
                        // Figma 14459:53985. Regla de cálculo pendiente: se muestra USD 0,00 como en Figma.
                        <div className={styles.totalRow}>
                          <span className={styles.totalLabel}>Derechos de exportación</span>
                          <span className={styles.totalValue}>{formatUsd(0)}</span>
                        </div>
                      )}
                      <div className={styles.totalRow}>
                        <span className={cn(styles.totalLabel, overWeight && styles.totalDanger)}>Peso total declarado</span>
                        <span className={cn(styles.totalValue, overWeight && styles.totalDanger)}>{formatWeightKg(totalWeightKg)}</span>
                      </div>
                      <div className={styles.totalRow}>
                        <span className={cn(styles.totalLabel, styles.totalLabelWithIcon)}>
                          <InfoIcon />
                          Peso máximo (tener en cuenta el peso del embalaje)
                        </span>
                        <span className={styles.totalValue}>{formatWeightLimitKg(limits.maxWeightKg)}</span>
                      </div>
                    </div>

                    {/* D-65 (21/12/2026): sin avisos de Zonos (PRODUCT_COMPLIANCE, INFORMATION, COST). Decisión definitiva de comercial. */}

                    {/* PM-01 (Figma 11695:15258, nota de la PM; decisión del usuario 15/12/2026): solo con fines comerciales. */}
                    {commercial && (
                      <Checkbox
                        id="declaration-accepted"
                        label={
                          <>
                            Los datos ingresados serán utilizados para la{' '}
                            <strong>Declaración de Exportación Simplificada Postal</strong> ante ARCA/DGA y deben ser
                            exactos y veraces siendo el expedidor responsable según la Resolución General ARCA 5886/2026
                            punto E.
                          </>
                        }
                        checked={declarationAccepted}
                        onChange={handleAcceptDeclaration}
                      />
                    )}

                    {declarationBlock !== null ? (
                      <Alert tone="danger">{declarationBlock.message}</Alert>
                    ) : (
                      <ErrorBox errors={declarationForm.errors} />
                    )}
                    </>
                    )}
                  </div>
                </section>
              </>
            )}

            {step === 'PAQUETE' && (
              <section className={cn(styles.section, styles.narrowSection)}>
                <h4 className={styles.sectionTitle}>Medidas del paquete (cm)</h4>

                <div className={cn(styles.fields, styles.packageFields)}>
                  {/* D-54 (18/12/2026, 3.2): sin «Medidas frecuentes» ni «Guardar medida», como Figma y DEV. */}
                  <div className={formLayout.measuresRow}>
                    <Input
                      id="package-length"
                      label="Largo"
                      inputMode="decimal"
                      value={lengthCm}
                      {...packageForm.field('length')}
                      invalid={reviewLength}
                      onChange={(event) => setLengthCm(event.currentTarget.value)}
                    />
                    <Input
                      id="package-width"
                      label="Ancho"
                      inputMode="decimal"
                      value={widthCm}
                      {...packageForm.field('width')}
                      invalid={reviewWidth}
                      onChange={(event) => setWidthCm(event.currentTarget.value)}
                    />
                    <Input
                      id="package-height"
                      label="Alto"
                      inputMode="decimal"
                      value={heightCm}
                      {...packageForm.field('height')}
                      invalid={reviewHeight}
                      onChange={(event) => setHeightCm(event.currentTarget.value)}
                    />
                  </div>

                  <Input
                    id="package-weight"
                    label="Peso del paquete (kg)"
                    inputMode="decimal"
                    hint="Hasta 3 decimales. Ej.: 3.200"
                    value={packageWeightKg}
                    {...packageForm.field('weight')}
                    invalid={reviewWeight}
                    onChange={(event) => setPackageWeightKg(limitWeightDecimals(event.currentTarget.value))}
                  />

                  <div className={cn(styles.totalRow, styles.maxWeightRow)}>
                    <span className={cn(styles.totalLabel, styles.totalLabelWithIcon, styles.smallText)}>
                      <InfoIcon />
                      Peso máximo (tener en cuenta el peso del embalaje)
                    </span>
                    <span className={cn(styles.totalValue, styles.smallText)}>
                      {formatWeightLimitKg(limits.maxWeightKg)}
                    </span>
                  </div>

                  {/* 3.4: orden de Figma 11695:15272: peso del paquete → peso máximo → peso total. */}
                  {!contentInZonos && (
                    <div className={styles.totals}>
                      <div className={styles.totalRow}>
                        <span className={styles.totalLabel}>Peso total de artículos/documentos declarados</span>
                        <span className={styles.totalValue}>{formatWeightKg(totalWeightKg)}</span>
                      </div>
                    </div>
                  )}

                  <ErrorBox errors={packageForm.errors} />
                </div>
              </section>
            )}

            {step === 'ORIGEN' && (
              <section className={styles.section}>
                {/* Dos columnas (Figma 5470:15275): campos a la izquierda, mapa
                    de la sucursal a la derecha, misma altura. `originContainer`
                    mide el ancho real disponible (no el viewport) para decidir
                    cuándo apilar en una sola columna. */}
                <div className={styles.originContainer}>
                  <div className={styles.originLayout}>
                    <div className={styles.fields}>
                      {/* Figma 11695:15625 (decisión del usuario 15/12/2026): el paso se titula «Origen»
                          con el nombre del usuario; «Remitente» queda como subsección aparte (la
                          dirección de devolución), debajo de la sucursal. */}
                      <div className={styles.originSubsection}>
                        <h4 className={styles.originSubsectionTitle}>Origen</h4>
                        <div className={styles.fixedValue}>
                          <span className={styles.fixedValueLabel}>Nombre y apellido / Razón social</span>
                          <span className={styles.fixedValueText}>{userFullName(user)}</span>
                        </div>
                      </div>

                      <div className={styles.originSubsection}>
                        <h4 className={cn(styles.originSubsectionTitle, styles.sectionTitleWithIcon)}>
                          Sucursal de imposición
                          <span className={styles.infoIcon} title="Oficina donde llevar tu envío.">
                            <InfoIcon />
                          </span>
                        </h4>

                        <Select
                          id="origin-province"
                          label="Provincia"
                          className={styles.originField}
                          options={PROVINCE_OPTIONS}
                          value={originProvinceCode}
                          {...originForm.field('province')}
                          onChange={(event) => {
                            setOriginProvinceCode(event.currentTarget.value)
                            setOriginBranchCode('-1')
                          }}
                        />

                        <Select
                          id="origin-branch"
                          label="Sucursal de origen"
                          className={styles.originField}
                          options={originBranchOptions}
                          value={originBranchCode}
                          disabled={originBranchOptions.length === 0}
                          {...originForm.field('branch')}
                          onChange={(event) => setOriginBranchCode(event.currentTarget.value)}
                        />

                        <Checkbox
                          id="origin-save-branch"
                          className={styles.originCheckbox}
                          label="Utilizar esta sucursal para próximos envíos internacionales."
                          checked={saveOriginBranch}
                          onChange={setSaveOriginBranch}
                        />
                      </div>
                    </div>

                    {/* Placeholder: el mapa de la sucursal se resuelve en otra etapa. */}
                    <div className={styles.mapPlaceholder} aria-hidden="true" />
                  </div>

                  {/* «Remitente» (Figma 11695:15625): domicilio remitente/depósito; debajo, «Devolución» (PM-06). */}
                  <div className={styles.originLayout}>
                    <div className={styles.fields}>
                      <div className={styles.originSubsection}>
                        <h4 className={styles.originSubsectionTitle}>Remitente</h4>
                        <p className={styles.originHint}>
                          Si no encuentran al destinatario o no pueden entregar el paquete, lo enviamos a este
                          domicilio.
                        </p>
                        <Select
                          id="origin-remitente"
                          label="Domicilio remitente/depósito"
                          className={styles.originField}
                          options={SAVED_ORIGIN_ADDRESSES}
                          value={originRemitenteId}
                          {...originForm.field('senderAddress')}
                          onChange={(event) => setOriginRemitenteId(event.currentTarget.value)}
                        />
                      </div>
                      {/* PM-06 (17/12/2026): «Devolución», como en Direcciones (MIC-009). */}
                      <div className={styles.originSubsection}>
                        <h4 className={styles.originSubsectionTitle}>Devolución</h4>
                        <p className={styles.originHint}>Para productos ya entregados que el cliente devuelve.</p>
                        <Select
                          id="origin-devolucion"
                          label="Domicilio de devolución"
                          className={styles.originField}
                          options={SAVED_ORIGIN_ADDRESSES}
                          value={originReturnId}
                          {...originForm.field('returnAddress')}
                          onChange={(event) => setOriginReturnId(event.currentTarget.value)}
                        />
                        <ErrorBox errors={originForm.errors} />
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {step === 'DESTINO' && (
              <>
                {/* Destinatario (Figma 5589:10467). Orden de campos: ver comentario
                    en DestinatarioFields. */}
                <section className={cn(styles.section, styles.narrowSection)}>
                  <h4 className={styles.sectionTitle}>Destinatario</h4>
                  <DestinatarioFields
                    values={destinatario}
                    onChange={handleDestinatarioChange}
                    phoneCountryCodeOptions={PHONE_COUNTRY_CODES}
                    validation={destinationForm.field}
                  />
                </section>

                {/* Destino: domicilio de entrega. País precargado desde
                    Declaración, no editable (doc funcional §8.4). */}
                <section className={cn(styles.section, styles.narrowSection)}>
                  <DestinoFields
                    orderNumber={destinationOrderNumber}
                    onOrderNumberChange={setDestinationOrderNumber}
                    destinationCountryLabel={destinationCountryLabel}
                    destinationCountryCode={country}
                    cityOther={destinationCityOther}
                    onCityOtherChange={setDestinationCityOther}
                    province={destinationProvince}
                    onProvinceChange={setDestinationProvince}
                    city={destinationCity}
                    onCityChange={setDestinationCity}
                    postalCode={destinationPostalCode}
                    onPostalCodeChange={setDestinationPostalCode}
                    street={destinationStreet}
                    onStreetChange={setDestinationStreet}
                    streetNumber={destinationStreetNumber}
                    onStreetNumberChange={setDestinationStreetNumber}
                    addressLines={destinationAddressLines}
                    onAddressLineChange={handleAddressLineChange}
                    onAddAddressLine={handleAddAddressLine}
                    onRemoveAddressLine={handleRemoveAddressLine}
                    validation={destinationForm.field}
                  />
                </section>

                {/* Servicio postal: se elige al final de Destino (doc funcional
                    §9.1), nunca en Paquete ni en Origen. */}
                <section className={cn(styles.section, styles.narrowSection)}>
                  <h4 className={styles.sectionTitle}>Servicio postal</h4>
                  <p className={cn(styles.hint, styles.smallText)}>Disponibles según destino y peso declarado</p>
                  <div className={styles.postalServiceList}>
                    {visibleServices.length === 0 && (
                      <p className={cn(styles.hint, styles.smallText)}>
                        No hay servicios postales disponibles para este paquete. Revisá la categoría, el peso y las medidas.
                      </p>
                    )}
                    {visibleServices.map(({ service, disabledReason }) => (
                      <PostalServiceCard
                        key={service}
                        name="postal-service"
                        value={service}
                        label={POSTAL_SERVICE_LABELS[service]}
                        description={`${POSTAL_SERVICE_DELIVERY_TIMES[service]} ${SERVICE_MAX_WEIGHT_TEXT[service]}`}
                        disabled={disabledReason !== null}
                        disabledReason={disabledReason ?? undefined}
                        selected={selectedService === service}
                        onSelect={(value) => setSelectedService(value as InternationalService)}
                      />
                    ))}
                  </div>
                </section>

                <section className={cn(styles.section, styles.narrowSection)}>
                  <TermsAcceptance
                    showCustoms={featureFlags.CUSTOMS_REPRESENTATION}
                    customsAccepted={customsRepresentation}
                    onCustomsChange={setCustomsRepresentation}
                    termsAccepted={termsAccepted}
                    onTermsChange={setTermsAccepted}
                    errors={destinationForm.errors}
                  />
                </section>

                <section className={cn(styles.section, styles.narrowSection)}>
                  {/* El CTA de este paso es «Guardar» del Resumen: la Error Box se desplaza a la vista. */}
                  <ErrorBox errors={destinationForm.errors} scrollIntoView />
                </section>
              </>
            )}
          </div>
        </div>

        {/* Columna derecha: switch de alcance + panel de resumen internacional.
            Un único bloque para los 4 pasos (Declaración/Paquete/Origen/Destino):
            sólo cambia `currentStep` adentro de `InternationalSummary`. */}
        <div className={cn(layout.resumen, styles.resumenSticky)}>
          <div className={layout.resumenCenter}>
            <div className={cn(layout.infoRe, styles.resumenMinWidth)}>
              <ScopeSwitch
                className={cn(layout.scopeSwitch, styles.scopeSwitchDesktopOnly)}
                value="internacional"
                onChange={(scope) => {
                  if (scope === 'nacional') navigate('/')
                }}
              />

              <InternationalSummary
                className={styles.summarySticky}
                currentStep={STEP_LABELS[step]}
                reachedStep={STEP_LABELS[reachedStep]}
                onStepSelect={(label) => {
                  const target = (Object.keys(STEP_LABELS) as InternationalWizardStep[]).find((k) => STEP_LABELS[k] === label)
                  if (target !== undefined) setStep(target)
                }}
                /* El pago se habilita al elegir servicio postal (paso Destino),
                   misma regla que el flujo nacional. */
                onPay={step === 'DESTINO' ? handleGuardar : undefined}
                payLabel={editingRow !== undefined ? 'Guardar cambios' : undefined}
                declarationRows={summaryDeclarationRows}
                packageRows={summaryPackageRows}
                originRows={summaryOriginRows}
                destinationRows={summaryDestinationRows}
              />
            </div>
          </div>
        </div>

        {/* Cancelar / Atrás / Siguiente */}
        <div className={cn(layout.navActions, styles.navActionsMobile)}>
          <div className={layout.navActionsInner}>
            <div className={layout.navActionsStart}>
              <Button variant="tertiary" onClick={() => navigate('/')}>
                Cancelar
              </Button>
            </div>
            <div className={layout.navActionsEnd}>
              {step === 'PAQUETE' && (
                <Button variant="secondary" size="step" onClick={() => setStep('DECLARACION')}>
                  Atrás
                </Button>
              )}
              {step === 'ORIGEN' && (
                <Button variant="secondary" size="step" onClick={() => setStep('PAQUETE')}>
                  Atrás
                </Button>
              )}
              {step === 'DESTINO' && (
                <Button variant="secondary" size="step" onClick={() => setStep('ORIGEN')}>
                  Atrás
                </Button>
              )}
              {step !== 'DESTINO' && (
                <Button
                  variant="primary"
                  size="step"
                  disabled={step === 'DECLARACION' && declarationBlock !== null && !declarationBlock.keepCtaEnabled}
                  onClick={
                    step === 'DECLARACION'
                      ? handleNext
                      : step === 'PAQUETE'
                        ? handleNextFromPackage
                        : step === 'ORIGEN'
                          ? handleNextFromOrigin
                          : () => undefined
                  }
                >
                  Siguiente
                </Button>
              )}
            </div>
          </div>
          {step === 'DECLARACION' && declarationBlock?.actionHint !== undefined && (
            <p className={styles.actionHint}>{declarationBlock.actionHint}</p>
          )}
        </div>
      </div>

      {/* D-27: sin CUIT (consumidor final) → Figma 11695:15656; CUIT sin validar en ARCA → 11695:15657. */}
      <Modal
        isOpen={commercialBlock !== null}
        onClose={() => setCommercialBlock(null)}
        title={commercialBlock?.title}
        size="md"
        centered
        footer={
          <div className={styles.blockModalActions}>
            <Button variant="secondary" fullWidth onClick={() => setCommercialBlock(null)}>
              Cancelar
            </Button>
            <Button variant="primary" fullWidth onClick={() => setCommercialBlock(null)}>
              Entendido
            </Button>
          </div>
        }
      >
        <p className={styles.blockModalText}>{commercialBlock?.text}</p>
      </Modal>

      {/* Figma 11695:15658: cambio de categoría con artículos cargados. */}
      <Modal
        isOpen={pendingCategory !== null}
        onClose={() => setPendingCategory(null)}
        title="¿Querés cambiar la categoría?"
        size="md"
        centered
        footer={
          <div className={styles.blockModalActions}>
            <Button variant="secondary" fullWidth onClick={() => setPendingCategory(null)}>
              Cancelar
            </Button>
            <Button variant="primary" fullWidth onClick={confirmCategoryChange}>
              Cambiar y eliminar
            </Button>
          </div>
        }
      >
        <p className={styles.blockModalText}>
          Recordá que esto es una declaración jurada. Verificá que el cambio de categoría sea el correcto para lo que
          querés enviar.
        </p>
      </Modal>

      {/* D-61: confirmación al guardar un envío modificado (texto de DEV QA, Figma «Editar envío guardado»). */}
      <Modal
        isOpen={confirmChangesOpen}
        onClose={() => setConfirmChangesOpen(false)}
        title="¿Guardás los cambios del envío?"
        size="md"
        centered
        footer={
          <div className={styles.blockModalActions}>
            <Button variant="secondary" fullWidth onClick={() => setConfirmChangesOpen(false)}>
              Seguir editando
            </Button>
            <Button
              variant="primary"
              fullWidth
              onClick={() => {
                setConfirmChangesOpen(false)
                handleSave()
              }}
            >
              Confirmar cambios
            </Button>
          </div>
        }
      >
        <p className={styles.blockModalText}>
          Al guardar los cambios, se cancelará el link de pago anterior y se volverá a cotizar el envío. ¿Deseás
          continuar?
        </p>
      </Modal>

      <InternationalInfoModal isOpen={isInfoModalOpen} onClose={() => setInfoModalOpen(false)} />
      <InternationalInfoModal
        isOpen={isCommercialInfoOpen}
        onClose={() => setCommercialInfoOpen(false)}
        variant="commercial"
      />

      <AddArticleModal
        isOpen={isArticleModalOpen}
        onClose={() => {
          setArticleModalOpen(false)
          setEditingArticle(null)
        }}
        kind={articleKind}
        commercial={commercial}
        maxWeightKg={limits.maxWeightKg}
        editing={editingArticle}
        validateTariffCode={validateTariffCode}
        onSubmit={(input) => {
          if (editingArticle !== null) {
            const id = editingArticle.id
            setArticles((current) => current.map((item) => (item.id === id ? { ...input, id } : item)))
            return
          }
          const article: DeclaredArticle = {
            ...input,
            id: crypto.randomUUID(),
          }
          setArticles((current) => [...current, article])
        }}
      />
    </PageContainer>
  )
}

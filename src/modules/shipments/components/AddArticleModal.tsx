import { useEffect, useRef, useState } from 'react'
import { chooseText, enterText, useFormValidation } from '@/shared/forms/useFormValidation'
import {
  formatUsd,
  formatWeightKg,
  formatWeightLimitKg,
  limitDecimalInput,
  limitWeightDecimals,
} from '@/shared/lib/formatCurrency'
import { EXPORT_DUTY_USD } from '../rules/shipmentCost'
import { Alert, ErrorBox } from '@/shared/ui/Alert'
import { Checkbox } from '@/shared/ui/Checkbox'
import { ARCA_REJECTION_BODY, ARCA_REJECTION_TITLE } from '../rules/arcaTariffRejection'
import {
  THIRD_PARTY_CHECKBOX_LABEL,
  THIRD_PARTY_ERROR,
  THIRD_PARTY_NOTICE_BODY,
  THIRD_PARTY_NOTICE_TITLE,
  requiresThirdPartyAgreement,
} from '../rules/thirdPartyIntervention'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { Modal } from '@/shared/ui/Modal'
import { ARTICLE_KIND_TEXT } from '../types/article.types'
import type { ArticleKind, DeclaredArticle, DeclaredArticleInput } from '../types/article.types'
import { VUCE_DEFAULT_UNIT, VUCE_LATENCY_MS, VUCE_MIN_QUERY, searchVuce } from '../data/vuceMock'
import type { HsNode, VuceSuggestion } from '../data/vuceMock'
import { CountryCombobox } from './CountryCombobox'
import { HsLevelBrowser, InfoTooltip, ModalStepBar, VuceSuggestionList } from './add-article/AddArticleParts'
import { ZONOS_MATCH_TITLE_ID, ZonosMatchPanel } from './add-article/ZonosMatchPanel'
import type { VuceSearchStatus } from './add-article/AddArticleParts'
import { useSimulated } from '@/demo/simulation/SimulationContext'
import styles from './AddArticleModal.module.css'

export interface AddArticleModalProps {
  readonly isOpen: boolean
  readonly onClose: () => void
  /** Devuelve el artículo armado; el padre le asigna el id. */
  readonly onSubmit: (article: DeclaredArticleInput) => void
  /** "Documento" cambia el vocabulario del modal. */
  readonly kind?: ArticleKind
  /**
   * Con fines comerciales: dos pasos con VUCE (posición arancelaria) y «Derecho de exportación».
   * Sin fines comerciales: un solo paso, sin posición arancelaria (DEV).
   */
  readonly commercial?: boolean
  /** Peso máximo del envío (Figma 07). */
  readonly maxWeightKg?: number
  /**
   * Artículo a editar. El modal se abre con los datos cargados,
   * dice «Editar …» y el botón principal es «Guardar». Con fines comerciales abre en el
   * paso 2 y conserva la posición arancelaria, salvo que el usuario elija otra en el paso 1.
   */
  readonly editing?: DeclaredArticle | null
  /**
   * Con fines comerciales: respuesta de ARCA sobre la posición arancelaria elegida en el paso 1
   * (Figma 17307:60780). `true` si la rechaza.
   */
  readonly isTariffCodeRejected?: (harmonizedCode: string) => boolean
  /** Con fines comerciales y destino con Zonos: los artículos se declaran también en Zonos. */
  readonly declaredInZonos?: boolean
  /** El panel de coincidencia con Zonos ya se vio en este envío. */
  readonly zonosMatchSeen?: boolean
  readonly onZonosMatchSeen?: () => void
}

/** Texto de ayuda de «Descripción del artículo» en el paso 2, con el aviso de responsabilidad. */
const DESCRIPTION_HINT =
  'Describí el artículo con detalle (hasta 100 caracteres). Quien envía es responsable de que la descripción coincida con la posición arancelaria.'
const DESCRIPTION_MAX_LENGTH = 100

const RESPONSIBILITY_NOTICE =
  'La clasificación obtenida es únicamente orientativa. El expedidor es responsable de verificar y declarar la posición arancelaria para el correcto tratamiento del envío. Correo Argentino y VUCE no responden por errores en la posición arancelaria declarada.'

/** Texto de ayuda del modal sin fines comerciales, tal como está en DEV (captura 00-01-46). */
const SIMPLE_LEAD: Record<ArticleKind, string | null> = {
  ARTICLE:
    'Describí cada artículo del paquete con detalle (por ejemplo, “remeras de algodón para hombre”). No uses descripciones generales como “ropa” o “regalos”.',
  // Texto propuesto por UX y aprobado por el usuario.
  DOCUMENT:
    'Describí cada documento con detalle (por ejemplo, “contrato de compraventa”). No uses descripciones generales como “papeles”.',
}

/** Posición arancelaria final, 11 dígitos y una letra (0000.00.00.000A). */
const HS_CODE_PATTERN = /^\d{4}\.\d{2}\.\d{2}\.\d{3}[A-Z]$/

/** Solo dígitos, puntos y letras, en mayúscula; hasta el largo del formato. */
const cleanHsInput = (value: string) => value.toUpperCase().replace(/[^0-9A-Z.]/g, '').slice(0, 15)

const toNumber = (value: string) => {
  const n = Number(value.replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : null
}

/**
 * Modal «Agregar artículo».
 *
 * Sin fines comerciales: un solo paso con descripción, cantidad, valor declarado
 * unitario (USD) y peso unitario (kg), más el total. No hay posición arancelaria ni VUCE.
 *
 * Con fines comerciales, en dos pasos — Figma 12795:20185.
 *
 * Paso 1 · Clasificación arancelaria: el usuario escribe la descripción, VUCE
 * sugiere posiciones (marca IA) y, al elegir una, se recorre el árbol de a un
 * nivel por vez hasta una posición final de 11 dígitos + letra (radio, sin
 * preselección). Paso 2 · Datos del artículo: cantidad, precio y peso.
 *
 * VUCE está simulado (`data/vuceMock.ts`).
 */
export function AddArticleModal({
  isOpen,
  onClose,
  onSubmit,
  kind = 'ARTICLE',
  commercial = false,
  maxWeightKg = 20,
  editing = null,
  isTariffCodeRejected,
  declaredInZonos = false,
  zonosMatchSeen = false,
  onZonosMatchSeen,
}: AddArticleModalProps) {
  const text = ARTICLE_KIND_TEXT[kind]
  const simple = !commercial
  const modalTitle = editing !== null ? text.modalTitle.replace('Agregar', 'Editar') : text.modalTitle
  const submitLabel = editing !== null ? 'Guardar' : 'Agregar'
  /** Posición arancelaria del artículo que se edita, mientras no se elija otra. */
  const [keptCode, setKeptCode] = useState<string | null>(null)
  const [step, setStep] = useState<1 | 2>(1)
  const [zonosPanelOpen, setZonosPanelOpen] = useState(false)
  /** Rechazo de ARCA de la posición elegida en el paso 1. */
  const [rejected, setRejected] = useState(false)
  /** Posición para la que se aceptó la declaración de terceros organismos. */
  const [declaredCode, setDeclaredCode] = useState<string | null>(null)
  /** Posición con la que se tocó «Siguiente» sin aceptar la declaración. */
  const [missingCode, setMissingCode] = useState<string | null>(null)
  /**
   * Descripción del artículo: es el nombre que se ve en la tarjeta, el resumen y los envíos.
   * Con fines comerciales se pide en el paso 2, después de la posición arancelaria.
   */
  const [description, setDescription] = useState('')

  // Paso 1
  const [query, setQuery] = useState('')
  const [typedDescription, setTypedDescription] = useState('')
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const [searchStatus, setSearchStatus] = useState<VuceSearchStatus>('loading')
  const [suggestions, setSuggestions] = useState<readonly VuceSuggestion[]>([])
  const [chosen, setChosen] = useState<VuceSuggestion | null>(null)
  /** Camino desde la raíz de la sugerencia hasta el nivel visible. */
  const [path, setPath] = useState<readonly HsNode[]>([])
  const [selectedLeaf, setSelectedLeaf] = useState<HsNode | null>(null)
  const searchTimer = useRef<number | null>(null)
  /** Panel de maqueta «VUCE · respuesta»: normal, sin resultados o error. */
  const vuceResponse = useSimulated<string>('vuceRespuesta')
  /** 02e: posición arancelaria cargada a mano (solo se ofrece ante un error de VUCE). */
  const [manual, setManual] = useState(false)
  const [manualCode, setManualCode] = useState('')

  // Paso 2
  const [quantity, setQuantity] = useState('')
  const [unitPrice, setUnitPrice] = useState('')
  const [unitWeight, setUnitWeight] = useState('')
  /** «Hecho en», código ISO del país de fabricación. Empieza vacío. */
  const [countryOfOrigin, setCountryOfOrigin] = useState('')
  /** Los documentos no llevan «Hecho en». */
  const asksOrigin = kind === 'ARTICLE'
  /** Lo completa `articleForm` más abajo: al cerrar el modal se limpia la validación. */
  const resetValidation = useRef<() => void>(() => undefined)

  const reset = () => {
    setStep(1)
    setZonosPanelOpen(false)
    setRejected(false)
    setDeclaredCode(null)
    setMissingCode(null)
    setDescription('')
    setQuery('')
    setTypedDescription('')
    setSuggestionsOpen(false)
    setSearchStatus('loading')
    setSuggestions([])
    setManual(false)
    setManualCode('')
    setChosen(null)
    setPath([])
    setSelectedLeaf(null)
    setQuantity('')
    setUnitPrice('')
    setUnitWeight('')
    setCountryOfOrigin('')
    setKeptCode(null)
    resetValidation.current()
  }

  useEffect(() => {
    if (!isOpen) reset()
  }, [isOpen])

  // Al editar, el modal se abre con los datos del artículo.
  useEffect(() => {
    if (!isOpen || editing === null) return
    setDescription(editing.description)
    setQuery(editing.description)
    setTypedDescription(editing.description)
    setQuantity(String(editing.quantity))
    setUnitPrice(String(editing.unitPriceUsd))
    setUnitWeight(String(editing.unitWeightKg))
    setCountryOfOrigin(editing.countryOfOrigin)
    if (commercial && editing.harmonizedCode !== '') {
      setKeptCode(editing.harmonizedCode)
      // La declaración ya se aceptó al cargar el artículo.
      setDeclaredCode(editing.harmonizedCode)
      setStep(2)
    }
  }, [isOpen, editing, commercial])

  useEffect(
    () => () => {
      if (searchTimer.current !== null) window.clearTimeout(searchTimer.current)
    },
    [],
  )

  /** Posición elegida en el paso 1: a mano, la del artículo que se edita o la del listado. */
  const currentCode = !commercial
    ? null
    : manual
      ? HS_CODE_PATTERN.test(manualCode)
        ? manualCode
        : null
      : (selectedLeaf?.code ?? keptCode)

  // ARCA valida la posición al elegirla en el paso 1.
  useEffect(() => {
    if (step !== 1) return
    setRejected(currentCode !== null && (isTariffCodeRejected?.(currentCode) ?? false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCode, step])

  const runSearch = (value: string) => {
    if (searchTimer.current !== null) window.clearTimeout(searchTimer.current)
    // 02b: mientras VUCE responde se ve el indicador; la clasificación anterior se mantiene.
    setSuggestionsOpen(true)
    setSearchStatus('loading')
    searchTimer.current = window.setTimeout(() => {
      // 02c sin resultados, 02d error de VUCE (se eligen en el panel de maqueta).
      if (vuceResponse === 'error') {
        setSuggestions([])
        setSearchStatus('error')
      } else if (vuceResponse === 'sin-resultados') {
        setSuggestions([])
        setSearchStatus('empty')
      } else {
        setSuggestions(searchVuce(value))
        setSearchStatus('ok')
      }
    }, VUCE_LATENCY_MS)
  }

  const handleQueryChange = (value: string) => {
    setQuery(value)
    setTypedDescription(value)
    if (manual) return
    if (value.trim().length < VUCE_MIN_QUERY) {
      if (searchTimer.current !== null) window.clearTimeout(searchTimer.current)
      setSuggestionsOpen(false)
      return
    }
    runSearch(value)
  }

  const handleManual = () => {
    setKeptCode(null)
    setManual(true)
    setSuggestionsOpen(false)
    setChosen(null)
    setPath([])
    setSelectedLeaf(null)
  }

  const handleBackToVuce = () => {
    setManual(false)
    setManualCode('')
    manualForm.reset()
    if (query.trim().length >= VUCE_MIN_QUERY) runSearch(query)
  }

  const handleSelectSuggestion = (suggestion: VuceSuggestion) => {
    setKeptCode(null)
    setChosen(suggestion)
    setQuery(suggestion.root.label.replace(/[«».]/g, '').trim())
    setSuggestionsOpen(false)
    setPath([suggestion.root])
    setSelectedLeaf(null)
  }

  const currentNode = path.at(-1)

  const handleClose = () => {
    reset()
    onClose()
  }

  const qty = toNumber(quantity)
  const price = toNumber(unitPrice)
  const weight = toNumber(unitWeight)
  const originOk = !asksOrigin || countryOfOrigin !== ''
  const canAdd =
    description.trim() !== '' && qty !== null && Number.isInteger(qty) && price !== null && weight !== null && originOk
  // Regla de formularios: formulario corto (Figma: «Agregar» deshabilitado hasta completar);
  // al salir de un campo vacío se muestra su texto de soporte.
  const articleForm = useFormValidation({
    // Obligatoria también con fines comerciales.
    description: description.trim() === '' ? enterText(`la ${text.descriptionLabel.toLowerCase()}`) : null,
    quantity: qty === null || !Number.isInteger(qty) ? enterText('la cantidad') : null,
    // También para documentos, el valor declarado tiene que ser mayor a 0.
    unitPrice:
      unitPrice.trim() === ''
        ? enterText('el precio unitario')
        : price === null
          ? 'Ingresá un valor mayor a 0.'
          : null,
    unitWeight: weight === null ? enterText('el peso unitario') : null,
    // Select obligatorio → «Tenés que elegir [dato].»
    countryOfOrigin: originOk ? null : chooseText('el país de fabricación'),
  })
  const manualValid = HS_CODE_PATTERN.test(manualCode)
  // FV: «Ingresá …» si queda vacío; formato inválido con el ejemplo.
  const manualForm = useFormValidation({
    manualCode:
      manualCode === ''
        ? enterText('la posición arancelaria')
        : manualValid
          ? null
          : 'Revisá el formato: 11 dígitos y una letra. Ej.: 6109.10.00.110Y.',
  })
  resetValidation.current = () => {
    articleForm.reset()
    manualForm.reset()
  }

  const canAddSimple = canAdd

  const handleAddSimple = () => {
    if (!canAddSimple) return
    onSubmit({
      description: description.trim(),
      // Sin fines comerciales no se declara posición arancelaria.
      harmonizedCode: '',
      quantity: qty,
      unitPriceUsd: price,
      unitWeightKg: weight,
      countryOfOrigin: asksOrigin ? countryOfOrigin : '',
    })
    handleClose()
  }

  if (simple) {
    const lead = SIMPLE_LEAD[kind]
    return (
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        size="xl"
        labelledById="add-article-title"
        footer={
          <div className={styles.footer}>
            <Button variant="secondary" fullWidth onClick={handleClose}>
              Cancelar
            </Button>
            <Button variant="primary" fullWidth disabled={!canAddSimple} onClick={handleAddSimple}>
              {submitLabel}
            </Button>
          </div>
        }
      >
        <div className={styles.body}>
          <div className={styles.intro}>
            <h2 id="add-article-title" className={styles.title}>
              {modalTitle}
            </h2>
            {lead !== null && <p className={styles.lead}>{lead}</p>}
          </div>

          <div className={styles.fields}>
            <Input
              id="article-description"
              label={text.descriptionLabel}
              placeholder={text.descriptionLabel}
              value={description}
              autoComplete="off"
              {...articleForm.field('description')}
              onChange={(event) => setDescription(event.currentTarget.value)}
            />
            <Input
              id="article-quantity"
              label="Cantidad"
              placeholder="Cantidad"
              inputMode="numeric"
              value={quantity}
              {...articleForm.field('quantity')}
              onChange={(event) => setQuantity(event.currentTarget.value.replace(/[^\d]/g, ''))}
            />
            <Input
              id="article-unit-price"
              label="Valor declarado unitario (USD)"
              placeholder="Valor declarado unitario (USD)"
              inputMode="decimal"
              value={unitPrice}
              {...articleForm.field('unitPrice')}
              onChange={(event) => setUnitPrice(limitDecimalInput(event.currentTarget.value, 2))}
            />
            <Input
              id="article-unit-weight"
              label="Peso unitario (kg)"
              placeholder="Peso unitario (kg)"
              inputMode="decimal"
              hint="Hasta 3 decimales. Ej.: 0.582"
              value={unitWeight}
              {...articleForm.field('unitWeight')}
              onChange={(event) => setUnitWeight(limitWeightDecimals(event.currentTarget.value))}
            />
            {asksOrigin && (
              <CountryCombobox
                id="article-country-of-origin"
                label="Hecho en"
                value={countryOfOrigin}
                onChange={setCountryOfOrigin}
                {...articleForm.field('countryOfOrigin')}
              />
            )}
          </div>

          <p className={styles.simpleTotal}>
            Total: {formatUsd(qty !== null && price !== null ? qty * price : 0)} ·{' '}
            {formatWeightKg(qty !== null && weight !== null ? qty * weight : 0)}
          </p>
        </div>
      </Modal>
    )
  }

  const usingKept = keptCode !== null && !manual && selectedLeaf === null
  const needsDeclaration = currentCode !== null && !rejected && requiresThirdPartyAgreement(currentCode)
  const declared = needsDeclaration && declaredCode === currentCode
  const canGoNext = currentCode !== null && !rejected
  const declarationMissing = needsDeclaration && !declared && missingCode === currentCode

  const handleNext = () => {
    if (needsDeclaration && !declared) {
      setMissingCode(currentCode)
      return
    }
    if (declaredInZonos && !zonosMatchSeen) {
      setZonosPanelOpen(true)
      return
    }
    setStep(2)
  }

  const handleZonosMatchConfirm = () => {
    setZonosPanelOpen(false)
    onZonosMatchSeen?.()
    setStep(2)
  }

  const handleAdd = () => {
    if (!canAdd) return
    if (manual && !manualValid) return
    const harmonizedCode = manual ? manualCode : usingKept ? keptCode : selectedLeaf?.code
    if (harmonizedCode === undefined || harmonizedCode === null) return
    onSubmit({
      description: description.trim(),
      harmonizedCode,
      quantity: qty,
      unitPriceUsd: price,
      unitWeightKg: weight,
      countryOfOrigin: asksOrigin ? countryOfOrigin : '',
    })
    handleClose()
  }

  const footer =
    step === 1 ? (
      <div className={styles.footer}>
        <Button variant="secondary" fullWidth onClick={handleClose}>
          Cancelar
        </Button>
        <Button variant="primary" fullWidth disabled={!canGoNext} onClick={handleNext}>
          Siguiente
        </Button>
      </div>
    ) : (
      <div className={styles.footer}>
        <Button variant="secondary" fullWidth onClick={() => setStep(1)}>
          Atrás
        </Button>
        <Button variant="primary" fullWidth disabled={!canAdd} onClick={handleAdd}>
          {submitLabel}
        </Button>
      </div>
    )

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      size="xl"
      labelledById="add-article-title"
      footer={footer}
      panel={zonosPanelOpen ? <ZonosMatchPanel onConfirm={handleZonosMatchConfirm} /> : undefined}
      panelLabelledById={ZONOS_MATCH_TITLE_ID}
      onPanelClose={() => setZonosPanelOpen(false)}
    >
      <div className={styles.body}>
        {step === 1 ? (
          <>
            <ModalStepBar current={1} label="Clasificación arancelaria" />

            <div className={styles.intro}>
              <h2 id="add-article-title" className={styles.title}>
                {modalTitle}
                <InfoTooltip label="Aviso de responsabilidad" text={RESPONSIBILITY_NOTICE} />
              </h2>
              <p className={styles.lead}>
                Ingresá el nombre del artículo para ver los códigos de posición arancelaria relacionados. Por ejemplo:
                «Remera».
              </p>
            </div>

            <div className={styles.searchField}>
              <Input
                id="article-description"
                label={text.descriptionLabel}
                placeholder="Ej.: Remera"
                hint={chosen !== null || manual ? 'Ej.: Remera' : undefined}
                value={query}
                autoComplete="off"
                aria-controls="vuce-suggestions"
                aria-expanded={suggestionsOpen}
                onChange={(event) => handleQueryChange(event.currentTarget.value)}
                onFocus={() => {
                  if (!manual && query.trim().length >= VUCE_MIN_QUERY && chosen === null) setSuggestionsOpen(true)
                }}
                onBlur={() => setSuggestionsOpen(false)}
              />
              {suggestionsOpen && !manual && (
                <VuceSuggestionList
                  id="vuce-suggestions"
                  status={searchStatus}
                  query={query}
                  suggestions={suggestions}
                  onSelect={handleSelectSuggestion}
                  onRetry={() => runSearch(query)}
                  onManual={handleManual}
                />
              )}
            </div>

            {manual ? (
              /* 02e · Posición arancelaria a mano (Figma 16868:53761) */
              <div className={styles.manualBlock}>
                <Input
                  id="article-manual-code"
                  label="Posición arancelaria"
                  placeholder="0000.00.00.000A"
                  hint="11 dígitos y una letra. Ej.: 6109.10.00.110Y"
                  value={manualCode}
                  autoComplete="off"
                  {...manualForm.field('manualCode')}
                  onChange={(event) => setManualCode(cleanHsInput(event.currentTarget.value))}
                />
                <Button variant="link" className={styles.manualBack} onClick={handleBackToVuce}>
                  Volver a buscar en VUCE
                </Button>
              </div>
            ) : currentNode === undefined && usingKept ? (
              <p className={styles.empty}>
                Posición arancelaria actual: <strong>{keptCode}</strong>. Para cambiarla, buscá el artículo y elegí otra.
              </p>
            ) : currentNode === undefined ? (
              <p className={styles.empty}>Todavía no hay resultados</p>
            ) : (
              <div className={styles.browserBlock}>
                <p className={styles.browserTitle}>Buscá el código de posición arancelaria en este listado</p>
                <HsLevelBrowser
                  node={currentNode}
                  canGoBack={path.length > 1}
                  selectedCode={selectedLeaf?.code ?? null}
                  onBack={() => {
                    setPath((current) => current.slice(0, -1))
                    setSelectedLeaf(null)
                  }}
                  onOpen={(child) => {
                    setPath((current) => [...current, child])
                    setSelectedLeaf(null)
                  }}
                  onSelect={setSelectedLeaf}
                />
              </div>
            )}

            {rejected && (
              <Alert tone="danger" title={ARCA_REJECTION_TITLE}>
                {ARCA_REJECTION_BODY}
              </Alert>
            )}

            {needsDeclaration && (
              <div className={styles.declaration}>
                {!declared && (
                  <Alert tone="warning" title={THIRD_PARTY_NOTICE_TITLE}>
                    {THIRD_PARTY_NOTICE_BODY}
                  </Alert>
                )}
                <Checkbox
                  id="article-third-party-declaration"
                  label={THIRD_PARTY_CHECKBOX_LABEL}
                  checked={declared}
                  invalid={declarationMissing}
                  onChange={(accepted) => {
                    setDeclaredCode(accepted ? currentCode : null)
                    if (accepted) setMissingCode(null)
                  }}
                />
                <ErrorBox errors={declarationMissing ? [THIRD_PARTY_ERROR] : []} scrollIntoView />
              </div>
            )}
          </>
        ) : (
          <>
            <ModalStepBar current={2} label="Datos del artículo" />

            <div>
              <p className={styles.codeLabel}>Código de posición arancelaria</p>
              <p id="add-article-title" className={styles.codeValue}>
                {usingKept ? (
                  <>
                    <strong>{keptCode}</strong>
                    {typedDescription.trim() !== '' && ` - ${typedDescription.trim()}`}
                  </>
                ) : manual ? (
                  // Sin VUCE no hay descripción oficial de la posición; se muestra lo que escribió el usuario.
                  <>
                    <strong>{manualCode}</strong>
                    {typedDescription.trim() !== '' && ` - ${typedDescription.trim()}`}
                  </>
                ) : (
                  <>
                    <strong>{selectedLeaf?.code}</strong> - {chosen?.root.label.replace(/[«».]/g, '').trim()}
                  </>
                )}
              </p>
            </div>

            <p className={styles.sectionTitle}>Datos del artículo</p>

            {declaredInZonos && (
              <Button variant="link" className={styles.zonosLink} onClick={() => setZonosPanelOpen(true)}>
                Ver qué tiene que coincidir con Zonos
              </Button>
            )}

            <div className={styles.fields}>
              {/* Nombre del artículo, obligatorio; el nombre VUCE tiene formatos poco legibles. */}
              <Input
                id="article-name"
                label={text.descriptionLabel}
                placeholder="Ej.: Remera de algodón para hombre, talle M"
                hint={DESCRIPTION_HINT}
                maxLength={DESCRIPTION_MAX_LENGTH}
                value={description}
                autoComplete="off"
                {...articleForm.field('description')}
                onChange={(event) => setDescription(event.currentTarget.value)}
              />
              <Input
                id="article-quantity"
                label="Cantidad"
                placeholder="Cantidad"
                inputMode="numeric"
                value={quantity}
                {...articleForm.field('quantity')}
                onChange={(event) => setQuantity(event.currentTarget.value.replace(/[^\d]/g, ''))}
              />
              <Input
                id="article-unit-price"
                label="Precio unitario en dólares"
                placeholder="Precio unitario en dólares"
                inputMode="decimal"
                value={unitPrice}
                {...articleForm.field('unitPrice')}
                onChange={(event) => setUnitPrice(limitDecimalInput(event.currentTarget.value, 2))}
              />
              <Input
                id="article-unit-weight"
                label="Peso unitario (Kg)"
                placeholder="Peso unitario (Kg)"
                inputMode="decimal"
                hint="Hasta 3 decimales. Ej.: 0.582"
                value={unitWeight}
                {...articleForm.field('unitWeight')}
                onChange={(event) => setUnitWeight(limitWeightDecimals(event.currentTarget.value))}
              />
              {asksOrigin && (
                <CountryCombobox
                  id="article-country-of-origin"
                  label="Hecho en"
                  value={countryOfOrigin}
                  onChange={setCountryOfOrigin}
                  {...articleForm.field('countryOfOrigin')}
                />
              )}
            </div>

            <dl className={styles.totals}>
              <div className={styles.totalRow}>
                <dt>Unidad de medida</dt>
                <dd>{VUCE_DEFAULT_UNIT}</dd>
              </div>
              <div className={styles.totalRow}>
                <dt>Precio total en dólares</dt>
                <dd>{qty !== null && price !== null ? formatUsd(qty * price) : '-'}</dd>
              </div>
              <div className={styles.totalRow}>
                <dt>Peso total</dt>
                <dd>{qty !== null && weight !== null ? formatWeightKg(qty * weight) : '-'}</dd>
              </div>
              {commercial && (
                <div className={styles.totalRow}>
                  {/* USD 0,00 hasta que se defina la regla. */}
                  <dt>Derecho de exportación</dt>
                  <dd>{formatUsd(EXPORT_DUTY_USD)}</dd>
                </div>
              )}
              <div className={styles.totalRow}>
                <dt className={styles.withIcon}>
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <circle cx="10" cy="10" r="8.5" stroke="currentColor" strokeWidth="1.4" />
                    <path d="M10 9v5M10 6v.1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                  Peso máximo (tener en cuenta el peso del embalaje)
                </dt>
                <dd>{formatWeightLimitKg(maxWeightKg)}</dd>
              </div>
            </dl>
          </>
        )}
      </div>
    </Modal>
  )
}

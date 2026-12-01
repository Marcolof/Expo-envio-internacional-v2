import { useEffect, useRef, useState } from 'react'
import { enterText, useFormValidation } from '@/shared/forms/useFormValidation'
import { formatUsd, formatWeightKg } from '@/shared/lib/formatCurrency'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { Modal } from '@/shared/ui/Modal'
import { ARTICLE_KIND_TEXT } from '../types/article.types'
import type { ArticleKind, DeclaredArticleInput } from '../types/article.types'
import { VUCE_DEFAULT_UNIT, VUCE_LATENCY_MS, VUCE_MIN_QUERY, searchVuce } from '../data/vuceMock'
import type { HsNode, VuceSuggestion } from '../data/vuceMock'
import { HsLevelBrowser, InfoTooltip, ModalStepBar, VuceSuggestionList } from './add-article/AddArticleParts'
import styles from './AddArticleModal.module.css'

export interface AddArticleModalProps {
  readonly isOpen: boolean
  readonly onClose: () => void
  /** Devuelve el artículo armado; el padre le asigna el id. */
  readonly onSubmit: (article: DeclaredArticleInput) => void
  /** "Documento" cambia el vocabulario del modal. */
  readonly kind?: ArticleKind
  /** Con fines comerciales, el paso 2 suma «Derecho de exportación». */
  readonly commercial?: boolean
  /** Peso máximo del envío (Figma 07). */
  readonly maxWeightKg?: number
}

const RESPONSIBILITY_NOTICE =
  'La clasificación obtenida es únicamente orientativa. El expedidor es responsable de verificar y declarar la posición arancelaria para el correcto tratamiento del envío. Correo Argentino y VUCE no responden por errores en la posición arancelaria declarada.'

/**
 * D-17 (01/12/2026): los pesos admiten hasta 3 decimales. Deja solo dígitos y un
 * separador decimal (punto o coma) y corta lo que pase del tercer decimal.
 */
const WEIGHT_MAX_DECIMALS = 3
const limitWeightDecimals = (value: string) => {
  const clean = value.replace(/[^\d.,]/g, '')
  const match = /^(\d*)([.,])?(\d*)/.exec(clean)
  if (match === null) return ''
  const [, whole = '', separator, decimals = ''] = match
  return separator === undefined ? whole : `${whole}${separator}${decimals.slice(0, WEIGHT_MAX_DECIMALS)}`
}

const toNumber = (value: string) => {
  const n = Number(value.replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : null
}

/**
 * Modal «Agregar artículo» en dos pasos — Figma 12795:20185.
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
}: AddArticleModalProps) {
  const text = ARTICLE_KIND_TEXT[kind]
  const [step, setStep] = useState<1 | 2>(1)

  // Paso 1
  const [query, setQuery] = useState('')
  const [typedDescription, setTypedDescription] = useState('')
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [suggestions, setSuggestions] = useState<readonly VuceSuggestion[]>([])
  const [chosen, setChosen] = useState<VuceSuggestion | null>(null)
  /** Camino desde la raíz de la sugerencia hasta el nivel visible. */
  const [path, setPath] = useState<readonly HsNode[]>([])
  const [selectedLeaf, setSelectedLeaf] = useState<HsNode | null>(null)
  const searchTimer = useRef<number | null>(null)

  // Paso 2
  const [quantity, setQuantity] = useState('')
  const [unitPrice, setUnitPrice] = useState('')
  const [unitWeight, setUnitWeight] = useState('')
  /** Lo completa `articleForm` más abajo: al cerrar el modal se limpia la validación. */
  const resetValidation = useRef<() => void>(() => undefined)

  const reset = () => {
    setStep(1)
    setQuery('')
    setTypedDescription('')
    setSuggestionsOpen(false)
    setLoading(false)
    setSuggestions([])
    setChosen(null)
    setPath([])
    setSelectedLeaf(null)
    setQuantity('')
    setUnitPrice('')
    setUnitWeight('')
    resetValidation.current()
  }

  useEffect(() => {
    if (!isOpen) reset()
  }, [isOpen])

  useEffect(
    () => () => {
      if (searchTimer.current !== null) window.clearTimeout(searchTimer.current)
    },
    [],
  )

  const handleQueryChange = (value: string) => {
    setQuery(value)
    setTypedDescription(value)
    if (searchTimer.current !== null) window.clearTimeout(searchTimer.current)
    if (value.trim().length < VUCE_MIN_QUERY) {
      setSuggestionsOpen(false)
      setLoading(false)
      return
    }
    // 02b: mientras VUCE responde se ve el indicador; la clasificación anterior se mantiene.
    setSuggestionsOpen(true)
    setLoading(true)
    searchTimer.current = window.setTimeout(() => {
      setSuggestions(searchVuce(value))
      setLoading(false)
    }, VUCE_LATENCY_MS)
  }

  const handleSelectSuggestion = (suggestion: VuceSuggestion) => {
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
  const canAdd = qty !== null && Number.isInteger(qty) && price !== null && weight !== null
  // Regla FV v0.2: formulario corto (Figma: «Agregar» deshabilitado hasta completar, FV-06);
  // al salir de un campo vacío se muestra su texto de soporte.
  const articleForm = useFormValidation({
    quantity: qty === null || !Number.isInteger(qty) ? enterText('la cantidad') : null,
    unitPrice: price === null ? enterText('el precio unitario') : null,
    unitWeight: weight === null ? enterText('el peso unitario') : null,
  })
  resetValidation.current = articleForm.reset

  const handleAdd = () => {
    if (!canAdd || selectedLeaf === null || chosen === null) return
    onSubmit({
      description: typedDescription.trim() !== '' ? typedDescription.trim() : chosen.title,
      harmonizedCode: selectedLeaf.code,
      quantity: qty,
      unitPriceUsd: price,
      unitWeightKg: weight,
    })
    handleClose()
  }

  const footer =
    step === 1 ? (
      <div className={styles.footer}>
        <Button variant="secondary" fullWidth onClick={handleClose}>
          Cancelar
        </Button>
        <Button variant="primary" fullWidth disabled={selectedLeaf === null} onClick={() => setStep(2)}>
          Siguiente
        </Button>
      </div>
    ) : (
      <div className={styles.footer}>
        <Button variant="secondary" fullWidth onClick={() => setStep(1)}>
          Atrás
        </Button>
        <Button variant="primary" fullWidth disabled={!canAdd} onClick={handleAdd}>
          Agregar
        </Button>
      </div>
    )

  return (
    <Modal isOpen={isOpen} onClose={handleClose} size="xl" labelledById="add-article-title" footer={footer}>
      <div className={styles.body}>
        {step === 1 ? (
          <>
            <ModalStepBar current={1} label="Clasificación arancelaria" />

            <div className={styles.intro}>
              <h2 id="add-article-title" className={styles.title}>
                {text.modalTitle}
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
                hint={chosen !== null ? 'Ej.: Remera' : undefined}
                value={query}
                autoComplete="off"
                aria-controls="vuce-suggestions"
                aria-expanded={suggestionsOpen}
                onChange={(event) => handleQueryChange(event.currentTarget.value)}
                onFocus={() => {
                  if (query.trim().length >= VUCE_MIN_QUERY && chosen === null) setSuggestionsOpen(true)
                }}
                onBlur={() => setSuggestionsOpen(false)}
              />
              {suggestionsOpen && (
                <VuceSuggestionList
                  id="vuce-suggestions"
                  loading={loading}
                  suggestions={suggestions}
                  onSelect={handleSelectSuggestion}
                />
              )}
            </div>

            {currentNode === undefined ? (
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
          </>
        ) : (
          <>
            <ModalStepBar current={2} label="Datos del artículo" />

            <div>
              <p className={styles.codeLabel}>Código de posición arancelaria</p>
              <p id="add-article-title" className={styles.codeValue}>
                <strong>{selectedLeaf?.code}</strong> - {chosen?.root.label.replace(/[«».]/g, '').trim()}
              </p>
            </div>

            <p className={styles.sectionTitle}>Datos del artículo</p>

            <div className={styles.fields}>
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
                onChange={(event) => setUnitPrice(event.currentTarget.value.replace(/[^\d.,]/g, ''))}
              />
              <Input
                id="article-unit-weight"
                label="Peso unitario (Kg)"
                placeholder="Peso unitario (Kg)"
                inputMode="decimal"
                hint="Hasta 3 decimales. Ej.: 0,582"
                value={unitWeight}
                {...articleForm.field('unitWeight')}
                onChange={(event) => setUnitWeight(limitWeightDecimals(event.currentTarget.value))}
              />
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
                  {/* Regla de cálculo pendiente (Figma, justificación del modal). */}
                  <dt>Derecho de exportación</dt>
                  <dd>-</dd>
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
                <dd>{formatWeightKg(maxWeightKg)}</dd>
              </div>
            </dl>
          </>
        )}
      </div>
    </Modal>
  )
}

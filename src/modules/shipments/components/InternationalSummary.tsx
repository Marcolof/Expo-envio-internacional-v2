import { useEffect, useState } from 'react'
import { Button } from '@/shared/ui/Button'
import { cn } from '@/shared/lib/cn'
import { InternationalStepper } from './InternationalStepper'
import type { InternationalStep } from './InternationalStepper'
import styles from './InternationalSummary.module.css'

export interface SummaryRow {
  readonly label: string
  readonly value: string
  /**
   * Etiqueta arriba y valor abajo. Basta con marcar una fila: el bloque entero
   * se apila para no mezclar formatos dentro de una sección.
   */
  readonly stacked?: boolean
  /** Valor largo en la misma fila: ocupa el ancho libre, alineado a la derecha y con salto de línea (D-55). */
  readonly wrap?: boolean
}

const EMPTY = '-'

/** Filas de la sección Declaración (valores en "-" para el estado inicial). */
const DECLARACION_ROWS: readonly SummaryRow[] = [
  { label: 'País', value: EMPTY },
  { label: 'Rango geográfico', value: EMPTY },
  { label: 'Categoría de envío', value: EMPTY },
  { label: 'Cantidad de artículos', value: EMPTY },
  { label: 'Valor total declarado', value: EMPTY },
  { label: 'Peso total declarado', value: EMPTY },
]

function Chevron({ open }: { readonly open: boolean }) {
  return (
    // Lucide «chevron-down» (DS chevron-down / chevron-up, Figma 5679:34043): trazo 2, 20 px.
    <svg
      className={cn(styles.chevron, open && styles.chevronOpen)}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

interface SectionProps {
  readonly title: string
  readonly open: boolean
  readonly onToggle: () => void
  readonly rows?: readonly SummaryRow[]
}

function Section({ title, open, onToggle, rows }: SectionProps) {
  // Un formato por bloque: si algún dato del bloque va apilado (texto largo,
  // como nombres o direcciones), todo el bloque va apilado.
  const stackAll = rows?.some((row) => row.stacked) ?? false
  return (
    <button type="button" className={styles.section} onClick={onToggle} aria-expanded={open}>
      <span className={styles.sectionHeader}>
        <span className={styles.sectionTitle}>{title}</span>
        <span className={styles.edit}>
          Editar
          <Chevron open={open} />
        </span>
      </span>

      {open && rows !== undefined && (
        <span className={styles.rows}>
          {rows.map((row) => (
            <span key={row.label} className={cn(styles.row, stackAll && styles.rowStacked)}>
              <span className={styles.rowLabel}>{row.label}</span>
              <span className={cn(styles.rowValue, row.wrap && !stackAll && styles.rowValueWrap)}>{row.value}</span>
            </span>
          ))}
        </span>
      )}
    </button>
  )
}

export interface InternationalSummaryProps {
  /** Paso en curso, para el stepper. */
  readonly currentStep?: InternationalStep
  /** Paso más avanzado alcanzado: hasta ahí el stepper es navegable (D-26). */
  readonly reachedStep?: InternationalStep
  readonly onStepSelect?: (step: InternationalStep) => void
  /** Sin handler, "Guardar" queda deshabilitado (Figma 11695:15224). El pago pasó a Gestionar. */
  readonly onPay?: () => void
  /** D-61: al modificar un envío guardado el botón dice «Guardar cambios». */
  readonly payLabel?: string
  /** Filas de Declaración con los datos cargados (Figma 11695:15088). */
  readonly declarationRows?: readonly SummaryRow[]
  readonly packageRows?: readonly SummaryRow[]
  readonly originRows?: readonly SummaryRow[]
  readonly destinationRows?: readonly SummaryRow[]
  readonly className?: string
}

/**
 * Panel Resumen del flujo internacional (Figma 7323:94782): stepper + secciones
 * colapsables (Declaración / Paquete / Origen / Destino) + botón Pagar.
 * Estado inicial de la maqueta: sólo Declaración abierta, valores en "-".
 */
export function InternationalSummary({
  currentStep = 'Declaración',
  reachedStep,
  onStepSelect,
  onPay,
  payLabel = 'Guardar',
  declarationRows = DECLARACION_ROWS,
  packageRows,
  originRows,
  destinationRows,
  className,
}: InternationalSummaryProps) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set([currentStep]))
  // Mobile (Figma 16440:39029, propiedad Expand): hoja inferior plegada por defecto.
  const [sheetOpen, setSheetOpen] = useState(false)

  // Figma: la sección del paso en curso es la que se ve abierta.
  useEffect(() => {
    setOpen(new Set([currentStep]))
  }, [currentStep])

  const toggle = (id: string) => {
    setOpen((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className={cn(styles.card, sheetOpen && styles.sheetOpen, className)}>
      {/* En mobile el stepper va arriba del formulario (lo pinta la página). */}
      <InternationalStepper
        className={styles.cardStepper}
        current={currentStep}
        reached={reachedStep}
        onSelect={onStepSelect}
      />

      <div className={styles.info}>
        <p className={cn(styles.heading, styles.headingDesktop)}>Resumen</p>
        <button
          type="button"
          className={styles.sheetToggle}
          onClick={() => setSheetOpen((value) => !value)}
          aria-expanded={sheetOpen}
        >
          <span className={styles.heading}>Resumen</span>
          {/* Plegada: flecha hacia arriba (Figma «keyboard_arrow_down» rotada). */}
          <Chevron open={!sheetOpen} />
        </button>

        <div className={styles.sections}>
        <Section
          title="Declaración"
          open={open.has('Declaración')}
          onToggle={() => toggle('Declaración')}
          rows={declarationRows}
        />
        <Section title="Paquete" open={open.has('Paquete')} onToggle={() => toggle('Paquete')} rows={packageRows} />
        <Section title="Origen" open={open.has('Origen')} onToggle={() => toggle('Origen')} rows={originRows} />
        <Section title="Destino" open={open.has('Destino')} onToggle={() => toggle('Destino')} rows={destinationRows} />
        </div>
      </div>

      <Button
        className={styles.saveButton}
        variant="primary"
        shape="square"
        fullWidth
        disabled={onPay === undefined}
        onClick={onPay}
      >
        {payLabel}
      </Button>
    </div>
  )
}

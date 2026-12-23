import { useId, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { RadioDot } from '@/shared/ui/RadioDot'
import type { HsNode, VuceSuggestion } from '../../data/vuceMock'
import styles from './AddArticleParts.module.css'

/* ------------------------------------------------------------------------ */
/* Mini stepper «Paso N de 2 · …» (Figma 14908:4071 / 14908:4100)            */
/* ------------------------------------------------------------------------ */

export interface ModalStepBarProps {
  readonly current: 1 | 2
  readonly label: string
}

export function ModalStepBar({ current, label }: ModalStepBarProps) {
  return (
    <div className={styles.stepBar}>
      <p className={styles.stepLabel}>
        Paso {current} de 2 · {label}
      </p>
      <div className={styles.stepTracks} aria-hidden="true">
        <span className={cn(styles.stepTrack, styles.stepTrackDone)} />
        <span className={cn(styles.stepTrack, current === 2 && styles.stepTrackDone)} />
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------------ */
/* Ícono con aviso al pasar el mouse, enfocar o tocar (Figma 01b)            */
/* ------------------------------------------------------------------------ */

export interface InfoTooltipProps {
  readonly text: string
  readonly label: string
}

export function InfoTooltip({ text, label }: InfoTooltipProps) {
  const [open, setOpen] = useState(false)
  const tipId = useId()

  return (
    <span className={styles.tooltipRoot} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        className={styles.tooltipTrigger}
        aria-label={label}
        aria-describedby={open ? tipId : undefined}
        aria-expanded={open}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || !open) return
          event.stopPropagation()
          setOpen(false)
        }}
      >
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="10" cy="10" r="8.5" stroke="currentColor" strokeWidth="1.6" />
          <path d="M10 5.5v5.5M10 14v.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <span id={tipId} role="tooltip" className={styles.tooltip}>
          {text}
        </span>
      )}
    </span>
  )
}

/* ------------------------------------------------------------------------ */
/* Desplegable de sugerencias de VUCE (Figma 02 / 02b)                      */
/* ------------------------------------------------------------------------ */

/** Respuesta de VUCE a la búsqueda: sin resultados y error. */
export type VuceSearchStatus = 'loading' | 'ok' | 'empty' | 'error'

export interface VuceSuggestionListProps {
  readonly id: string
  readonly status: VuceSearchStatus
  /** Texto buscado, para el mensaje «No hay resultados para «…»». */
  readonly query: string
  readonly suggestions: readonly VuceSuggestion[]
  readonly onSelect: (suggestion: VuceSuggestion) => void
  /** Error de VUCE: repetir la búsqueda. */
  readonly onRetry: () => void
  /** Error de VUCE: pasar a cargar la posición arancelaria a mano (02e). */
  readonly onManual: () => void
}

/** Evita que el campo pierda el foco (y se cierre el desplegable) al tocar una acción. */
const keepFocus = (event: { preventDefault: () => void }) => event.preventDefault()

export function VuceSuggestionList({ id, status, query, suggestions, onSelect, onRetry, onManual }: VuceSuggestionListProps) {
  return (
    <div id={id} className={styles.suggestions} role="listbox" aria-busy={status === 'loading'} aria-label="Sugerencias de VUCE">
      {status === 'loading' && (
        <p className={styles.suggestionsLoading} role="status">
          <span className={styles.spinner} aria-hidden="true" />
          Buscando en VUCE…
        </p>
      )}
      {/* 02c · Figma «Clasificación / Estado de sugerencias» Estado=Sin resultados */}
      {status === 'empty' && (
        <p className={styles.suggestionsMessage} role="status">
          No hay resultados para «{query.trim()}». Revisá lo que escribiste o probá con otra palabra.
        </p>
      )}
      {/* 02d · Estado=Error de VUCE (16868:47944) */}
      {status === 'error' && (
        <div className={styles.suggestionsError} role="alert">
          <p className={styles.suggestionsMessageText}>No pudimos consultar VUCE en este momento.</p>
          <div className={styles.suggestionsActions}>
            <button type="button" className={styles.suggestionsLink} onMouseDown={keepFocus} onClick={onRetry}>
              Reintentar
            </button>
            <button type="button" className={styles.suggestionsLink} onMouseDown={keepFocus} onClick={onManual}>
              Ingresar la posición a mano
            </button>
          </div>
        </div>
      )}
      {status === 'ok' &&
        suggestions.map((suggestion) => (
          <button
            key={suggestion.root.code}
            type="button"
            role="option"
            aria-selected="false"
            className={styles.suggestion}
            onMouseDown={keepFocus}
            onClick={() => onSelect(suggestion)}
          >
            <span className={styles.suggestionGroupRow}>
              <span className={styles.suggestionGroup}>{suggestion.group}</span>
              <span className={styles.iaBadge} title="Sugerencia generada con IA">
                IA
              </span>
            </span>
            <span className={styles.suggestionTitle}>{suggestion.title}</span>
            <span className={styles.suggestionCode}>{suggestion.root.code}</span>
          </button>
        ))}
    </div>
  )
}

/* ------------------------------------------------------------------------ */
/* Navegación por niveles del árbol arancelario (Figma 03 a 06)              */
/* ------------------------------------------------------------------------ */

export interface HsLevelBrowserProps {
  /** Nodo cuyo nivel se muestra (encabezado fijo). */
  readonly node: HsNode
  /** Hay un nivel arriba al que se puede volver. */
  readonly canGoBack: boolean
  readonly selectedCode: string | null
  readonly onBack: () => void
  readonly onOpen: (child: HsNode) => void
  readonly onSelect: (leaf: HsNode) => void
}

export function HsLevelBrowser({ node, canGoBack, selectedCode, onBack, onOpen, onSelect }: HsLevelBrowserProps) {
  const groupName = useId()
  const children = node.children ?? []

  return (
    <div className={styles.browser}>
      <div className={styles.browserHeader}>
        {canGoBack && (
          <button type="button" className={styles.backButton} onClick={onBack} aria-label="Volver al nivel anterior">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M12.5 4.5L7 10l5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
        <span className={styles.nodeText}>
          <span className={styles.nodeLabel}>{node.label}</span>
          <span className={styles.nodeCode}>{node.code}</span>
        </span>
      </div>

      <div className={styles.options} role={children.every((c) => c.children === undefined) ? 'radiogroup' : 'list'}>
        {children.map((child) =>
          child.children === undefined ? (
            <label key={child.code} className={cn(styles.option, selectedCode === child.code && styles.optionSelected)}>
              <input
                type="radio"
                className="visually-hidden"
                name={groupName}
                checked={selectedCode === child.code}
                onChange={() => onSelect(child)}
              />
              <RadioDot selected={selectedCode === child.code} />
              <span className={styles.nodeText}>
                <span className={styles.nodeLabel}>{child.label}</span>
                <span className={styles.nodeCode}>{child.code}</span>
              </span>
            </label>
          ) : (
            <button key={child.code} type="button" className={styles.option} onClick={() => onOpen(child)}>
              <span className={styles.nodeText}>
                <span className={styles.nodeLabel}>{child.label}</span>
                <span className={styles.nodeCode}>{child.code}</span>
              </span>
              <svg className={styles.optionChevron} width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M7.5 4.5L13 10l-5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          ),
        )}
      </div>
    </div>
  )
}

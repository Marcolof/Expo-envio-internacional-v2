import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { Modal } from '@/shared/ui/Modal'
import { useSimulated } from '@/demo/simulation'
import { SHIPMENT_LABELS, labelsReady, saveShipmentLabel } from '../store/internationalShipments'
import type { InternationalShipmentRow, ShipmentLabelId } from '../store/internationalShipments'
import styles from './ShipmentLabelsModal.module.css'

type CardState = 'SIN_CREAR' | 'CREANDO' | 'LISTO' | 'ERROR'

/** Demora de ejemplo. Corta, para que el navegador siga aceptando la pestaña nueva como respuesta al clic. */
const CREATE_MS = 1000

const FAILS: Record<string, readonly ShipmentLabelId[]> = {
  ok: [],
  correo: ['correo'],
  aduana: ['aduana'],
  ambos: ['correo', 'aduana'],
}

const labelUrl = (rowId: string, label: ShipmentLabelId) =>
  `/rotulo/${rowId}${label === 'aduana' ? '?documento=aduana' : ''}`

function DocumentIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
    </svg>
  )
}

function StateIcon({ error = false }: { readonly error?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d={error ? 'M12 8v4M12 16h.01' : 'M9 12l2 2 4-4'} />
    </svg>
  )
}

function LabelCard({
  name,
  state,
  onOpen,
}: {
  readonly name: string
  readonly state: CardState
  readonly onOpen: () => void
}) {
  const cardRef = useRef<HTMLLIElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const previous = useRef(state)

  // El botón desaparece mientras se crea: el foco espera en la tarjeta y vuelve al botón nuevo.
  useEffect(() => {
    const before = previous.current
    previous.current = state
    if (before === state) return
    if (state === 'CREANDO' && (document.activeElement === document.body || document.activeElement === null)) {
      cardRef.current?.focus()
    } else if (before === 'CREANDO' && document.activeElement === cardRef.current) {
      buttonRef.current?.focus()
    }
  }, [state])

  const action = state === 'ERROR' ? 'Reintentar' : 'Ver'
  return (
    <li ref={cardRef} className={styles.card} tabIndex={-1} aria-busy={state === 'CREANDO'}>
      <span className={styles.icon}>
        <DocumentIcon />
      </span>
      <span className={styles.name}>{name}</span>
      <span className={styles.state}>
        <span role="status" className={cn(styles.message, state === 'LISTO' && styles.ready, state === 'ERROR' && styles.error)}>
          {state !== 'SIN_CREAR' && <span className={styles.srOnly}>{name}: </span>}
          {state === 'CREANDO' && (
            <>
              <span className={styles.loader} aria-hidden="true" />
              Creando…
            </>
          )}
          {state === 'LISTO' && (
            <>
              <StateIcon />
              Listo
            </>
          )}
          {state === 'ERROR' && (
            <>
              <StateIcon error />
              No se pudo crear
            </>
          )}
        </span>
        {state !== 'CREANDO' && (
          <button ref={buttonRef} type="button" className={styles.action} aria-label={`${action} ${name}`} onClick={onOpen}>
            {action}
          </button>
        )}
      </span>
    </li>
  )
}

export interface ShipmentLabelsModalProps {
  /** Envío cuyos rótulos se muestran; `null` con el modal cerrado. */
  readonly row: InternationalShipmentRow | null
  readonly onClose: () => void
}

/**
 * Rótulos del envío: cada uno se crea al abrirlo por primera vez y queda guardado.
 * Se monta siempre (con `row` en `null` si está cerrado) para no perder una creación en curso al cerrarlo.
 */
export function ShipmentLabelsModal({ row, onClose }: ShipmentLabelsModalProps) {
  const failing = FAILS[useSimulated<string>('rotulos')] ?? []
  const [transient, setTransient] = useState<Readonly<Record<string, 'CREANDO' | 'ERROR'>>>({})
  const openRowId = useRef<string | null>(null)

  useEffect(() => {
    openRowId.current = row?.id ?? null
    return () => {
      openRowId.current = null
    }
  }, [row?.id])

  // El foco no sale del modal y, al cerrar, vuelve al botón que lo abrió.
  const contentRef = useRef<HTMLDivElement>(null)
  const isOpen = row !== null
  useLayoutEffect(() => {
    if (!isOpen) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const onKeyDown = (event: KeyboardEvent) => {
      const dialog = contentRef.current?.closest<HTMLElement>('[role="dialog"]')
      if (event.key !== 'Tab' || dialog === null || dialog === undefined) return
      const buttons = [...dialog.querySelectorAll('button')]
      const first = buttons[0]
      const last = buttons[buttons.length - 1]
      const active = document.activeElement
      if (event.shiftKey && (active === first || active === dialog || !dialog.contains(active))) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault()
        first?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      opener?.focus()
    }
  }, [isOpen])

  if (row === null) return null

  const keyOf = (label: ShipmentLabelId) => `${row.id}:${label}`
  const stateOf = (label: ShipmentLabelId): CardState =>
    row.labels?.[label] === true ? 'LISTO' : (transient[keyOf(label)] ?? 'SIN_CREAR')

  const setCard = (key: string, value: 'CREANDO' | 'ERROR' | null) =>
    setTransient((current) => {
      const { [key]: _previous, ...rest } = current
      return value === null ? rest : { ...rest, [key]: value }
    })

  const open = (label: ShipmentLabelId) => {
    const state = stateOf(label)
    if (state === 'CREANDO') return
    if (state === 'LISTO') {
      window.open(labelUrl(row.id, label), '_blank')
      return
    }
    const key = keyOf(label)
    // El primer intento puede fallar; «Reintentar» lo crea.
    const fails = state !== 'ERROR' && failing.includes(label)
    setCard(key, 'CREANDO')
    window.setTimeout(() => {
      const stillOpen = openRowId.current === row.id
      if (fails) return setCard(key, stillOpen ? 'ERROR' : null)
      saveShipmentLabel(row.id, label)
      setCard(key, null)
      if (stillOpen) window.open(labelUrl(row.id, label), '_blank')
    }, CREATE_MS)
  }

  const close = () => {
    // El error no se guarda: al volver a abrir, la tarjeta ofrece «Ver».
    setTransient((current) => Object.fromEntries(Object.entries(current).filter(([, value]) => value !== 'ERROR')))
    onClose()
  }

  return (
    <Modal isOpen onClose={close} labelledById="rotulos-titulo" className={styles.dialog}>
      <div ref={contentRef} className={styles.content}>
        <header className={styles.header}>
          <h2 id="rotulos-titulo" className={styles.title}>
            Rótulos del envío
          </h2>
          <p className={styles.text}>
            {labelsReady(row)
              ? 'Los dos rótulos están listos para imprimir. Los podés volver a ver desde Mis envíos.'
              : 'Abrí cada rótulo para crearlo e imprimirlo. Los podés volver a ver desde Mis envíos.'}
          </p>
          <p className={styles.shipment}>
            {[row.tracking, row.destination, row.recipient].filter((value) => value !== null).join(' · ')}
          </p>
        </header>
        <ul className={styles.cards}>
          {SHIPMENT_LABELS.map(({ id, name }) => (
            <LabelCard key={id} name={name} state={stateOf(id)} onOpen={() => open(id)} />
          ))}
        </ul>
        <p className={styles.notice}>
          Los dos rótulos son obligatorios. Tienen que estar impresos y pegados en el paquete antes de ir a la sucursal.
        </p>
      </div>
    </Modal>
  )
}

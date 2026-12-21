import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { PageContainer } from '@/shared/layout/PageContainer'
import { Button } from '@/shared/ui/Button'
import { Modal } from '@/shared/ui/Modal'
import { useToast } from '@/shared/ui/Toast'
import internacionalIcon from '@/assets/icons/internacional.svg'
import { setFlowStep } from '@/demo/flow/flowProgress'
import { ScopeSwitch } from '../components/ScopeSwitch'
import { ShipmentDetailModal } from '../modals/ShipmentDetailModal'
import {
  STATUS_LABELS,
  rowUsesZonos,
  rowMenuOptions,
  updateInternationalShipment,
  rowAction,
  useInternationalShipments,
} from '../store/internationalShipments'
import type { InternationalShipmentRow } from '../store/internationalShipments'
import styles from './InternationalShipmentsListPage.module.css'

function KebabIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <circle cx="10" cy="4.5" r="1.6" />
      <circle cx="10" cy="10" r="1.6" />
      <circle cx="10" cy="15.5" r="1.6" />
    </svg>
  )
}

function CopyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="5" y="5" width="8.5" height="8.5" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
      <path d="M3 10.5V3.5A1 1 0 0 1 4 2.5h6.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

/**
 * Menú de tres puntos. D-59 (21/12/2026, igual al ambiente QA): Ver detalle, Modificar,
 * Imprimir CN23, Arrepentimiento y Cancelar (en rojo). Reglas y tooltips en `rowMenuOptions`.
 * D-29 (03/12/2026): «Arrepentimiento» abre su modal.
 */
function RowMenu({
  row,
  onDetail,
  onModify,
  onPrintCn23,
  onRepent,
  onCancel,
}: {
  readonly row: InternationalShipmentRow
  readonly onDetail: () => void
  readonly onModify: () => void
  readonly onPrintCn23: () => void
  readonly onRepent: () => void
  readonly onCancel: () => void
}) {
  const options = rowMenuOptions(row)
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null)
  const open = position !== null
  const rootRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const setOpen = (value: boolean) => {
    if (!value) return setPosition(null)
    const rect = rootRef.current?.getBoundingClientRect()
    if (rect !== undefined) setPosition({ top: rect.bottom + 4, left: rect.left })
  }

  // El menú va en un portal con posición fija: la tabla tiene scroll interno y lo recortaría.
  useEffect(() => {
    if (!open) return
    const close = () => setPosition(null)
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) close()
    }
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close()
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  const item = (label: string, option: { enabled: boolean; reason?: string }, action: () => void, danger = false) => (
    <button
      type="button"
      role="menuitem"
      className={danger ? `${styles.menuItem} ${styles.menuItemDanger}` : styles.menuItem}
      disabled={!option.enabled}
      title={option.enabled ? undefined : option.reason}
      onClick={() => {
        setOpen(false)
        action()
      }}
    >
      {label}
    </button>
  )

  return (
    <div ref={rootRef} className={styles.menuRoot}>
      <button
        type="button"
        className={styles.kebab}
        aria-label="Más acciones"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <KebabIcon />
      </button>
      {position !== null &&
        createPortal(
          <div ref={menuRef} className={styles.menu} role="menu" style={{ top: position.top, left: position.left }}>
            {item('Ver detalle', { enabled: true }, onDetail)}
            {item('Modificar', options.modify, onModify)}
            {item('Imprimir CN23', options.cn23, onPrintCn23)}
            {item('Arrepentimiento', options.withdraw, onRepent)}
            {item('Cancelar', options.cancel, onCancel, true)}
          </div>,
          document.body,
        )}
    </div>
  )
}

function invoiceCell(row: InternationalShipmentRow) {
  if (!row.commercial) {
    return (
      <>
        No requiere factura
        <span className={styles.subtle}>{row.category}</span>
      </>
    )
  }
  if (row.invoiceE !== undefined) {
    return (
      <>
        {row.invoiceE}
        <span className={styles.subtle}>Factura E cargada</span>
      </>
    )
  }
  return (
    <>
      Pendiente
      <span className={styles.subtle}>Se carga en Gestionar</span>
    </>
  )
}

/**
 * Columna «Declaración Zonos»: el ID o «Pendiente». D-38 (ambiente QA, 15/12/2026): destino sin
 * Zonos → «No aplica». Con Zonos y sin fines comerciales, el contenido se declara en Zonos.
 */
function zonosCell(row: InternationalShipmentRow) {
  if (!rowUsesZonos(row)) return 'No aplica'
  return row.zonosId ?? 'Pendiente'
}

function statusCell(row: InternationalShipmentRow) {
  if (row.status === 'LISTO') {
    return (
      <span className={styles.statusReady}>
        {STATUS_LABELS.LISTO} {row.readyUntil}
      </span>
    )
  }
  if (row.status === 'CADUCADO') return <span className={styles.statusExpired}>{STATUS_LABELS.CADUCADO}</span>
  return STATUS_LABELS[row.status]
}

/**
 * Mis envíos internacional — Figma 15876:37121.
 * D-05: pendientes y pagados en una sola lista. D-07/D-08: «Gestionar» o «Crear rótulo».
 * D-04: «Crear rótulo» abre el rótulo en una pestaña nueva y acá el modal de aviso.
 */
export function InternationalShipmentsListPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const rows = useInternationalShipments()
  const [labelModalOpen, setLabelModalOpen] = useState(false)
  useEffect(() => setFlowStep('MIS_ENVIOS'), [])
  // PM-26 (17/12/2026): «Ver detalle» abre el modal «Detalles del envío internacional».
  const [detailRow, setDetailRow] = useState<InternationalShipmentRow | null>(null)
  const [toRepent, setToRepent] = useState<InternationalShipmentRow | null>(null)
  const [toCancel, setToCancel] = useState<InternationalShipmentRow | null>(null)

  // D-59: en DEV descarga el PDF del CN23; la maqueta solo avisa.
  const printCn23 = (row: InternationalShipmentRow) =>
    showToast(`Descargamos el formulario CN23 del envío ${row.tracking ?? ''}.`.replace(' .', '.'), 'success')

  const createLabel = (row: InternationalShipmentRow) => {
    window.open(`/rotulo/${row.id}`, '_blank', 'noopener')
    setLabelModalOpen(true)
  }

  const copyTracking = async (tracking: string) => {
    try {
      await navigator.clipboard.writeText(tracking)
      showToast('Número de seguimiento copiado.', 'success')
    } catch {
      showToast('No se pudo copiar el número de seguimiento.', 'danger')
    }
  }

  return (
    <PageContainer width="full" className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>Mis envíos</h1>
        <ScopeSwitch
          className={styles.scope}
          value="internacional"
          onChange={(scope) => {
            if (scope === 'nacional') navigate('/')
          }}
        />
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th aria-label="Acciones" />
              <th>Producto</th>
              <th>Fecha</th>
              <th>Sucursal de origen</th>
              <th>Destinatario</th>
              <th>Destino</th>
              <th>Declaración Zonos</th>
              <th>Factura</th>
              <th>Seguimiento</th>
              <th>Estado</th>
              <th aria-label="Acción principal" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <RowMenu
                    row={row}
                    onDetail={() => setDetailRow(row)}
                    onModify={() => navigate(`/internacional?modificar=${row.id}`)}
                    onPrintCn23={() => printCn23(row)}
                    onRepent={() => setToRepent(row)}
                    onCancel={() => setToCancel(row)}
                  />
                </td>
                <td>
                  <img src={internacionalIcon} alt="Envío internacional" className={styles.productIcon} />
                </td>
                <td>{row.date}</td>
                <td>{row.originBranch}</td>
                <td>{row.recipient}</td>
                <td>{row.destination}</td>
                <td>{zonosCell(row)}</td>
                <td className={styles.stacked}>{invoiceCell(row)}</td>
                <td>
                  {row.tracking !== null && (
                    <span className={styles.tracking}>
                      {row.tracking}
                      <button
                        type="button"
                        className={styles.copy}
                        aria-label={`Copiar ${row.tracking}`}
                        onClick={() => void copyTracking(row.tracking ?? '')}
                      >
                        <CopyIcon />
                      </button>
                    </span>
                  )}
                </td>
                <td className={styles.status}>{statusCell(row)}</td>
                <td className={styles.actionCell}>
                  {rowAction(row.status) === 'CREAR_ROTULO' ? (
                    // Figma: Buttons 2.0 · Size=S · Primary (más cuadrado que Buttons v1.0).
                    <button
                      type="button"
                      className={`${styles.rowButton} ${styles.rowPrimary}`}
                      onClick={() => createLabel(row)}
                    >
                      Crear rótulo
                    </button>
                  ) : rowAction(row.status) === 'VER_DETALLE' ? (
                    // PM-27 (opción C): estados en proceso, sin acción del usuario.
                    <button
                      type="button"
                      className={`${styles.rowButton} ${styles.rowSecondary}`}
                      onClick={() => setDetailRow(row)}
                    >
                      Ver detalle
                    </button>
                  ) : (
                    // Figma: Buttons 2.0 · Size=S · Secondary. D-59: deshabilitado si está cancelado (DEV).
                    <button
                      type="button"
                      className={`${styles.rowButton} ${styles.rowSecondary}`}
                      disabled={row.status === 'CANCELADO'}
                      onClick={() => navigate(`/internacional/envios/${row.id}/gestionar`)}
                    >
                      Gestionar
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* D-04 / Figma 16125:38673 */}
      <Modal isOpen={labelModalOpen} onClose={() => setLabelModalOpen(false)} title="Mensaje" size="md" centered
        footer={
          <Button variant="primary" onClick={() => setLabelModalOpen(false)}>
            Aceptar
          </Button>
        }
      >
        <p className={styles.modalText}>Mientras procesamos tus rótulos, podés seguir operando con normalidad</p>
      </Modal>

      <ShipmentDetailModal row={detailRow} onClose={() => setDetailRow(null)} />

      {/* D-59: Cancelar envío, textos del ambiente QA. */}
      <Modal
        isOpen={toCancel !== null}
        onClose={() => setToCancel(null)}
        title="Cancelar envío"
        size="md"
        centered
        footer={
          <div className={styles.modalActions}>
            <Button variant="secondary" fullWidth onClick={() => setToCancel(null)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              fullWidth
              onClick={() => {
                if (toCancel !== null) updateInternationalShipment(toCancel.id, { status: 'CANCELADO' })
                setToCancel(null)
              }}
            >
              Confirmar cancelación
            </Button>
          </div>
        }
      >
        <p className={`${styles.modalText} ${styles.modalTextDanger}`}>¿Querés cancelar este envío? Va a quedar como Cancelado.</p>
      </Modal>

      {/* D-29: Arrepentimiento (imagen de referencia del usuario). «Arrepentirme» va como botón secundario. */}
      <Modal
        isOpen={toRepent !== null}
        onClose={() => setToRepent(null)}
        title="Arrepentimiento"
        size="md"
        centered
        footer={
          <div className={styles.modalActions}>
            <Button variant="primary" fullWidth onClick={() => setToRepent(null)}>
              Cancelar
            </Button>
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                setToRepent(null)
                showToast('Recibimos tu solicitud de arrepentimiento. Te avisaremos cuando procesemos la devolución.', 'success')
              }}
            >
              Arrepentirme
            </Button>
          </div>
        }
      >
        <p className={styles.modalText}>
          Procesaremos tu devolución del envío a {toRepent?.recipient} · {toRepent?.destination}
          {toRepent?.tracking ? ` (N° de seguimiento ${toRepent.tracking})` : ''}.
        </p>
      </Modal>

    </PageContainer>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { FEATURE_FLAG_LABELS } from '@/core/featureFlags/featureFlags'
import type { FeatureFlag } from '@/core/featureFlags/featureFlags'
import { useActiveUser } from '@/core/session/activeUser'
// Diagrama de flujo: carpeta descartable (ver `devtools/flow-diagram/flowData.ts`).
// Si se borra `src/devtools/`, sacar este import y el bloque «Herramientas».
import { FlowDiagramOverlay } from '@/devtools/flow-diagram/FlowDiagramOverlay'
import { cn } from '@/shared/lib/cn'
import { createDemoShipment } from '@/modules/shipments/store/internationalShipments'
import { BO_DEMO_CUIT, BO_DEMO_RANGE, BO_SAMPLE_GROUPS, BO_SAMPLE_ID } from '@/modules/backoffice/data/boShipments'
import {
  ALTA_STEPS,
  DEMO_COMMERCIAL_PARAM,
  DEMO_STEP_PARAM,
  FLOW_STEPS,
  setAutofill,
  setFlowCommercial,
  useFlowOptions,
  useFlowStep,
} from './flow/flowProgress'
import type { FlowStepId } from './flow/flowProgress'
import { ACCOUNT_GROUP_ID, SIMULATION_GROUPS, controlAppliesTo, useSimulated, useSimulation } from './simulation'
import type { SimulationControl, SimulationGroup } from './simulation'
import { DEFAULT_SIMULATION } from './simulation/simulation.config'
import styles from './SimulationPanel.module.css'

/** Reglas del prototipo que se prenden y apagan con feature flags. */
const RULE_FLAGS: readonly FeatureFlag[] = ['HARMONIZED_CODE_REQUIRED', 'CUSTOMS_REPRESENTATION', 'PICKUP_ORIGIN']

/** Tiempo de gracia al sacar el mouse, para poder cruzar el hueco entre el botón y el panel. */
const CLOSE_DELAY_MS = 350

function ChevronIcon({ open }: { readonly open: boolean }) {
  return (
    <svg
      className={cn(styles.chevron, open && styles.chevronOpen)}
      width="18"
      height="18"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 10l5-5 5 5" />
    </svg>
  )
}

function PinIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 17v5M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6z" />
    </svg>
  )
}

function FlowIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="2" y="3" width="8" height="6" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <rect x="14" y="15" width="8" height="6" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M6 9v3a3 3 0 0 0 3 3h9M14 12l3-3-3-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function ControlRow({ control }: { readonly control: SimulationControl }) {
  const { values, setValue } = useSimulation()
  const value = values[control.id]
  const changed = value !== DEFAULT_SIMULATION[control.id]
  const inputId = `sim-${control.id}`

  return (
    <div className={cn(styles.control, changed && styles.controlChanged, !control.ready && styles.controlPending)}>
      {control.type === 'toggle' ? (
        <label className={styles.toggle} htmlFor={inputId}>
          <input
            id={inputId}
            type="checkbox"
            checked={value === true}
            disabled={!control.ready}
            onChange={(event) => setValue(control.id, event.currentTarget.checked)}
          />
          <span>{control.label}</span>
        </label>
      ) : (
        <>
          <label className={styles.label} htmlFor={inputId}>
            {control.label}
          </label>
          <select
            id={inputId}
            className={styles.select}
            value={String(value)}
            disabled={!control.ready}
            onChange={(event) => setValue(control.id, event.currentTarget.value)}
          >
            {control.options?.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </>
      )}
      <p className={styles.hint}>
        {control.ready ? (
          <>
            <strong>Para probar:</strong> {control.howToTest}
          </>
        ) : (
          'La pantalla que lo usa todavía no está en el prototipo.'
        )}
      </p>
    </div>
  )
}

function GroupBlock({ group }: { readonly group: SimulationGroup }) {
  return (
    <section className={styles.group}>
      <h3 className={styles.groupTitle}>{group.title}</h3>
      {group.controls.map((control) => (
        <ControlRow key={control.id} control={control} />
      ))}
    </section>
  )
}

/**
 * Switch «Completar con datos de ejemplo»: prendido completa la pantalla visible,
 * apagado la vacía. También define si los saltos del stepper llegan completos.
 */
function AutofillSwitch() {
  const { autofill } = useFlowOptions()
  return (
    <label className={styles.autofill}>
      <button
        type="button"
        role="switch"
        aria-checked={autofill}
        className={cn(styles.autofillTrack, autofill && styles.autofillTrackOn)}
        onClick={() => setAutofill(!autofill)}
      >
        <span className={styles.autofillThumb} />
      </button>
      <span>
        <strong>Completar con datos de ejemplo</strong>
        <span className={styles.autofillHint}>
          Prendido completa los campos de esta pantalla; apagado los vacía. Los saltos del stepper respetan este
          switch.
        </span>
      </span>
    </label>
  )
}

/**
 * Stepper del flujo: cada paso es clickeable y abre esa pantalla con los datos
 * necesarios para seguir ya cargados. «Con fines comerciales» suma Factura E (D-11).
 */
/**
 * D-27 (03/12/2026): tipo de cuenta, arriba de «Recorrer el flujo». Solo se ve en el alta
 * (Declaración a Destino): después el tipo de cuenta no tiene efecto, porque Mis envíos y
 * Gestionar muestran ejemplos con y sin fines comerciales. El switch de ARCA aparece solo
 * para «Empresa».
 */
function AccountBlock() {
  const current = useFlowStep()
  const { values } = useSimulation()
  const group = SIMULATION_GROUPS.find((g) => g.id === ACCOUNT_GROUP_ID)
  if (group === undefined || current === null || !ALTA_STEPS.includes(current)) return null
  const controls = group.controls.filter((c) => c.id !== 'arcaValidado' || values.tipoCuenta === 'empresa')
  return (
    <section className={styles.group} aria-label="Tipo de cuenta">
      <h3 className={styles.groupTitle}>{group.title}</h3>
      {controls.map((control) => (
        <ControlRow key={control.id} control={control} />
      ))}
    </section>
  )
}

function FlowStepper() {
  const navigate = useNavigate()
  const current = useFlowStep()
  const { commercial, autofill } = useFlowOptions()
  const setCommercial = setFlowCommercial
  // D-38 y PM-19: el caso de ejemplo (España / Estados Unidos) va con Zonos, salvo que el panel fuerce «sin Zonos».
  const zonosDestino = useSimulated<string>('zonosDestino')
  // D-38: sin Zonos, Gestionar no tiene paso Tributos.
  const steps = FLOW_STEPS.filter(
    (step) => (commercial || step.commercialOnly !== true) && (zonosDestino !== 'sin' || step.id !== 'TRIBUTOS'),
  )
  const currentIndex = steps.findIndex((step) => step.id === current)

  const jump = (id: FlowStepId) => {
    if (ALTA_STEPS.includes(id)) {
      navigate(`/internacional?${DEMO_STEP_PARAM}=${id}&${DEMO_COMMERCIAL_PARAM}=${commercial ? '1' : '0'}`)
      return
    }
    if (id === 'MIS_ENVIOS') {
      navigate('/internacional/envios')
      return
    }
    const shipmentId = createDemoShipment(id as 'TRIBUTOS' | 'PAGO' | 'FACTURA_E' | 'EXITO', commercial, zonosDestino !== 'sin')
    navigate(`/internacional/envios/${shipmentId}/gestionar?${DEMO_STEP_PARAM}=${id}`)
  }

  return (
    <section className={styles.flow} aria-label="Recorrer el flujo">
      <div className={styles.flowHeader}>
        <h3 className={styles.flowTitle}>Recorrer el flujo</h3>
        <div className={styles.segmented} role="radiogroup" aria-label="Tipo de envío">
          {[
            { value: false, label: 'Sin fines comerciales' },
            { value: true, label: 'Con fines comerciales' },
          ].map((option) => (
            <button
              key={option.label}
              type="button"
              role="radio"
              aria-checked={commercial === option.value}
              className={cn(styles.segment, commercial === option.value && styles.segmentActive)}
              onClick={() => setCommercial(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <ol className={styles.flowSteps}>
        {steps.map((step, index) => (
          <li key={step.id}>
            <button
              type="button"
              className={cn(
                styles.flowStep,
                index < currentIndex && styles.flowStepDone,
                index === currentIndex && styles.flowStepCurrent,
              )}
              aria-current={index === currentIndex ? 'step' : undefined}
              title={`Ir a ${step.label} con los datos cargados`}
              onClick={() => jump(step.id)}
            >
              <span className={styles.flowDot}>{index + 1}</span>
              <span className={styles.flowLabel}>{step.label}</span>
            </button>
          </li>
        ))}
      </ol>
      <AutofillSwitch />
      <p className={styles.hint}>
        {autofill
          ? 'Tocá un paso: se abre esa pantalla con los datos necesarios para avanzar.'
          : 'Tocá un paso: se abre esa pantalla con los campos vacíos.'}
      </p>
    </section>
  )
}

type PanelApp = 'micorreo' | 'backoffice'

/** Estado del panel que sobrevive al cambio de layout (MiCorreo ↔ Backoffice). */
const panelMemory = { open: false, pinned: false }

/** Pantalla con la que abre cada app al tocar su tab. */
const APP_HOME: Record<PanelApp, string> = {
  micorreo: '/internacional',
  backoffice: '/backoffice/login',
}

/** Pantallas del Backoffice (Figma BO Impo-Expo, sección `572:11918`). */
const BO_STEPS = [
  { id: 'login', label: 'Login', to: '/backoffice/login' },
  { id: 'vacio', label: 'Histórico sin búsqueda', to: '/backoffice/envios' },
  { id: 'cuit', label: 'Búsqueda por CUIT/CUIL', to: `/backoffice/envios?q=${BO_DEMO_CUIT}` },
  {
    id: 'fecha',
    label: 'Búsqueda por fecha',
    to: `/backoffice/envios?tab=fecha&desde=${BO_DEMO_RANGE.from}&hasta=${BO_DEMO_RANGE.to}`,
  },
  { id: 'detalle', label: 'Detalle del envío', to: `/backoffice/envios/${BO_SAMPLE_ID}` },
] as const

function currentBoStep(pathname: string, search: string): string | null {
  if (pathname === '/backoffice/login') return 'login'
  if (pathname.startsWith('/backoffice/envios/')) return 'detalle'
  if (pathname !== '/backoffice/envios') return null
  const params = new URLSearchParams(search)
  if (params.get('tab') === 'fecha') return 'fecha'
  return (params.get('q') ?? '') === '' ? 'vacio' : 'cuit'
}

/** Recorrido del Backoffice: cada paso abre esa pantalla con datos de ejemplo. */
function BackofficeFlow() {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const { autofill } = useFlowOptions()
  const current = currentBoStep(pathname, search)
  const currentIndex = BO_STEPS.findIndex((step) => step.id === current)
  /** Con el switch apagado, las búsquedas se abren vacías. */
  const target = (step: (typeof BO_STEPS)[number]) => {
    if (autofill) return step.to
    if (step.id === 'cuit') return '/backoffice/envios'
    if (step.id === 'fecha') return '/backoffice/envios?tab=fecha&desde=&hasta='
    return step.to
  }

  return (
    <>
      <section className={styles.flow} aria-label="Recorrer el backoffice">
        <div className={styles.flowHeader}>
          <h3 className={styles.flowTitle}>Recorrer el backoffice</h3>
        </div>
        <ol className={styles.flowSteps}>
          {BO_STEPS.map((step, index) => (
            <li key={step.id}>
              <button
                type="button"
                className={cn(
                  styles.flowStep,
                  index < currentIndex && styles.flowStepDone,
                  index === currentIndex && styles.flowStepCurrent,
                )}
                aria-current={index === currentIndex ? 'step' : undefined}
                title={`Ir a ${step.label}`}
                onClick={() => navigate(target(step))}
              >
                <span className={styles.flowDot}>{index + 1}</span>
                <span className={styles.flowLabel}>{step.label}</span>
              </button>
            </li>
          ))}
        </ol>
        <AutofillSwitch />
        <p className={styles.hint}>
          {autofill
            ? 'Tocá un paso: se abre esa pantalla del BO con datos de ejemplo.'
            : 'Tocá un paso: se abre esa pantalla del BO con los campos vacíos.'}
        </p>
      </section>

      <section className={styles.flow} aria-label="Detalle por caso de ejemplo">
        <div className={styles.flowHeader}>
          <h3 className={styles.flowTitle}>Detalle por caso</h3>
        </div>
        {BO_SAMPLE_GROUPS.map((group, g) => (
          <div key={group.title} className={styles.flowGroup}>
            <h4 className={styles.flowGroupTitle}>{group.title}</h4>
            <ol className={styles.flowSteps}>
              {group.cases.map((item, i) => {
                const active = pathname === `/backoffice/envios/${item.id}`
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={cn(styles.flowStep, active && styles.flowStepCurrent)}
                      aria-current={active ? 'page' : undefined}
                      title={`Abrir el detalle: ${group.title.toLowerCase()} · ${item.label}`}
                      onClick={() => navigate(`/backoffice/envios/${item.id}`)}
                    >
                      <span className={styles.flowDot}>{g === 0 ? i + 1 : String.fromCharCode(65 + i)}</span>
                      <span className={styles.flowLabel}>{item.label}</span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </div>
        ))}
        <p className={styles.hint}>
          Son los mismos envíos de Mi Correo › Mis envíos (mismo ID de Zonos, factura E y costos). Sin Zonos,
          Correo declara el contenido; con Zonos y sin fines comerciales, el contenido se declara en Zonos.
        </p>
      </section>

      <section className={styles.group}>
        <h3 className={styles.groupTitle}>Datos de ejemplo</h3>
        <p className={styles.hint}>
          CUIT/CUIL con envíos: {BO_DEMO_CUIT}. Los envíos pagados son de noviembre de 2026. El login entra con
          cualquier usuario.
        </p>
      </section>
    </>
  )
}

/**
 * Panel de la maqueta — esquina inferior izquierda (espejado del `ChatBubble`).
 *
 * NO forma parte del producto. Se abre hacia arriba (drop-up) al pasar el mouse
 * por el botón y se cierra al salir; un clic en el botón lo deja fijo. Muestra
 * primero las simulaciones que tienen efecto en la pantalla actual.
 */
export function SimulationPanel() {
  const { pathname } = useLocation()
  const step = useFlowStep()
  const { changedCount, reset } = useSimulation()
  const { featureFlags, setFeatureFlag } = useActiveUser()
  // MiCorreo y el Backoffice montan cada uno su panel: el estado abierto/fijo se
  // recuerda entre montajes para que el panel siga abierto al cambiar de app.
  const [hoverOpen, setHoverOpen] = useState(() => panelMemory.open)
  const [pinned, setPinned] = useState(() => panelMemory.pinned)
  useEffect(() => {
    panelMemory.pinned = pinned
    panelMemory.open = pinned || hoverOpen
  }, [pinned, hoverOpen])
  const [diagramOpen, setDiagramOpen] = useState(false)
  // Tab superior: sigue a la app de la pantalla actual. Tocar el otro tab abre esa app.
  const navigate = useNavigate()
  const app: PanelApp = pathname.startsWith('/backoffice') ? 'backoffice' : 'micorreo'
  const switchApp = (next: PanelApp) => {
    if (next === app) return
    panelMemory.open = true
    navigate(APP_HOME[next])
  }
  const closeTimer = useRef<number | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  const open = pinned || hoverOpen

  const cancelClose = useCallback(() => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
  }, [])

  const handleEnter = () => {
    cancelClose()
    setHoverOpen(true)
  }

  const handleLeave = () => {
    cancelClose()
    closeTimer.current = window.setTimeout(() => setHoverOpen(false), CLOSE_DELAY_MS)
  }

  useEffect(() => cancelClose, [cancelClose])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPinned(false)
        setHoverOpen(false)
      }
    }
    // Tocar afuera lo baja, aunque esté fijado con el pin.
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current !== null && !rootRef.current.contains(event.target as Node)) {
        cancelClose()
        setPinned(false)
        setHoverOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open, cancelClose])

  // Por pantalla: varias pantallas de Gestionar comparten ruta, así que también cuenta el paso visible.
  const listed = SIMULATION_GROUPS.filter((group) => group.id !== ACCOUNT_GROUP_ID)
  const here = listed.filter((group) => group.controls.some((c) => controlAppliesTo(c, pathname, step)))
  const elsewhere = listed.filter((group) => !here.includes(group))

  return (
    <div
      ref={rootRef}
      className={styles.root}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onFocus={handleEnter}
      onBlur={(event) => {
        if (!pinned && !rootRef.current?.contains(event.relatedTarget as Node | null)) handleLeave()
      }}
    >
      {open && (
        <div className={styles.panel} role="dialog" aria-label="Panel de la maqueta">
          <header className={styles.header}>
            <div className={styles.headerText}>
              <h2 className={styles.title}>Panel de la maqueta</h2>
              <p className={styles.subtitle}>Simulá respuestas de servicios para recorrer cada rama del flujo.</p>
            </div>
            <button
              type="button"
              className={cn(styles.iconButton, pinned && styles.iconButtonActive)}
              aria-pressed={pinned}
              aria-label={pinned ? 'Soltar el panel' : 'Dejar el panel fijo'}
              title={pinned ? 'Soltar el panel' : 'Dejar el panel fijo'}
              onClick={() => setPinned((current) => !current)}
            >
              <PinIcon />
            </button>
          </header>

          <div className={styles.appTabs} role="tablist" aria-label="Aplicación">
            {(
              [
                { id: 'micorreo', label: 'MiCorreo' },
                { id: 'backoffice', label: 'Backoffice' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={app === item.id}
                className={cn(styles.appTab, app === item.id && styles.appTabActive)}
                title={app === item.id ? undefined : `Abrir ${item.label}`}
                onClick={() => switchApp(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {app === 'backoffice' ? (
            <div className={styles.body}>
              <BackofficeFlow />
            </div>
          ) : (
            <>
          {changedCount > 0 && (
            <div className={styles.changedBar}>
              <span>
                {changedCount === 1 ? '1 simulación cambiada' : `${changedCount} simulaciones cambiadas`}
              </span>
              <button type="button" className={styles.linkButton} onClick={reset}>
                Restablecer
              </button>
            </div>
          )}

          <div className={styles.body}>
            <AccountBlock />
            <FlowStepper />

            <p className={styles.sectionLabel}>En esta pantalla</p>
            {here.length > 0 ? (
              here.map((group) => <GroupBlock key={group.id} group={group} />)
            ) : (
              <p className={styles.empty}>No hay simulaciones para esta pantalla.</p>
            )}

            {elsewhere.length > 0 && (
              <details className={styles.details}>
                <summary className={styles.summary}>Otras pantallas ({elsewhere.length})</summary>
                {elsewhere.map((group) => (
                  <GroupBlock key={group.id} group={group} />
                ))}
              </details>
            )}

            <details className={styles.details}>
              <summary className={styles.summary}>Reglas del prototipo</summary>
              <section className={styles.group}>
                {RULE_FLAGS.map((flag) => (
                  <div key={flag} className={styles.control}>
                    <label className={styles.toggle} htmlFor={`flag-${flag}`}>
                      <input
                        id={`flag-${flag}`}
                        type="checkbox"
                        checked={featureFlags[flag]}
                        onChange={(event) => setFeatureFlag(flag, event.currentTarget.checked)}
                      />
                      <span>{FEATURE_FLAG_LABELS[flag]}</span>
                    </label>
                  </div>
                ))}
              </section>
            </details>
          </div>

          <footer className={styles.footer}>
            <button type="button" className={styles.toolButton} onClick={() => setDiagramOpen(true)}>
              <FlowIcon />
              Ver flujo de navegación
            </button>
          </footer>
            </>
          )}
        </div>
      )}

      <button
        type="button"
        className={cn(styles.trigger, pinned && styles.triggerPinned)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Panel de la maqueta"
        onClick={() => {
          // El hover ya lo abre; el clic lo fija o lo suelta.
          setPinned((current) => !current)
          setHoverOpen(false)
        }}
      >
        <ChevronIcon open={open} />
        {changedCount > 0 && <span className={styles.badge}>{changedCount}</span>}
      </button>

      {diagramOpen && <FlowDiagramOverlay onClose={() => setDiagramOpen(false)} />}
    </div>
  )
}

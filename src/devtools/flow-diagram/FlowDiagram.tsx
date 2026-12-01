import { cn } from '@/shared/lib/cn'
import { FLOW_EDGES, FLOW_NODES } from './flowData'
import type { FlowColumn, FlowEdge, FlowNode, FlowNodeKind } from './flowData'
import styles from './FlowDiagram.module.css'

/** Coordenadas en píxeles: centro de cada columna. */
const COLUMN_X: Record<FlowColumn, number> = {
  left: 250,
  center: 520,
  right: 790,
  farRight: 920,
}

const ROW_GAP = 150
const FIRST_ROW_CY = 60

const SIZE_BY_KIND: Record<FlowNodeKind, { readonly width: number; readonly height: number }> = {
  start: { width: 240, height: 56 },
  end: { width: 240, height: 56 },
  step: { width: 280, height: 72 },
  decision: { width: 240, height: 128 },
  note: { width: 240, height: 56 },
}

interface Point {
  readonly x: number
  readonly y: number
}

interface NodeBox {
  readonly node: FlowNode
  readonly cx: number
  readonly cy: number
  readonly width: number
  readonly height: number
  readonly top: number
  readonly bottom: number
  readonly left: number
  readonly right: number
}

function layoutNode(node: FlowNode): NodeBox {
  const size = SIZE_BY_KIND[node.kind]
  const cx = COLUMN_X[node.column]
  const cy = FIRST_ROW_CY + node.row * ROW_GAP
  return {
    node,
    cx,
    cy,
    width: size.width,
    height: size.height,
    top: cy - size.height / 2,
    bottom: cy + size.height / 2,
    left: cx - size.width / 2,
    right: cx + size.width / 2,
  }
}

/** Redondea las esquinas de un recorrido de puntos (waypoints → path SVG). */
function roundedElbowPath(points: readonly Point[], radius: number): string {
  const first = points[0]
  const last = points[points.length - 1]
  if (first === undefined || last === undefined) return ''
  if (points.length === 2) return `M ${first.x} ${first.y} L ${last.x} ${last.y}`

  let d = `M ${first.x} ${first.y} `
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1]
    const curr = points[i]
    const next = points[i + 1]
    if (prev === undefined || curr === undefined || next === undefined) continue

    const toPrevLen = Math.hypot(prev.x - curr.x, prev.y - curr.y)
    const toNextLen = Math.hypot(next.x - curr.x, next.y - curr.y)
    const r = Math.min(radius, toPrevLen / 2, toNextLen / 2)

    const p1 = {
      x: curr.x + ((prev.x - curr.x) / toPrevLen) * r,
      y: curr.y + ((prev.y - curr.y) / toPrevLen) * r,
    }
    const p2 = {
      x: curr.x + ((next.x - curr.x) / toNextLen) * r,
      y: curr.y + ((next.y - curr.y) / toNextLen) * r,
    }

    d += `L ${p1.x} ${p1.y} Q ${curr.x} ${curr.y} ${p2.x} ${p2.y} `
  }
  d += `L ${last.x} ${last.y}`
  return d
}

/**
 * Camino entre dos nodos: horizontal si están en la misma fila, recto si
 * comparten columna, o en "escuadra" (baja, cruza, baja) si no. Las flechas
 * que retroceden (validación que vuelve al paso anterior) salen por afuera,
 * a la izquierda, para no cruzar los nodos del medio.
 */
function routeEdge(from: NodeBox, to: NodeBox): readonly Point[] {
  const sameRow = Math.abs(from.cy - to.cy) < 1
  if (sameRow) {
    return from.cx < to.cx
      ? [{ x: from.right, y: from.cy }, { x: to.left, y: to.cy }]
      : [{ x: from.left, y: from.cy }, { x: to.right, y: to.cy }]
  }

  const isBackward = to.cy < from.cy - 1
  if (isBackward) {
    const viaRight = from.node.column === 'right' || from.node.column === 'farRight'
    if (viaRight) {
      return [
        { x: from.right, y: from.cy },
        { x: BACKWARD_RAIL_RIGHT_X, y: from.cy },
        { x: BACKWARD_RAIL_RIGHT_X, y: to.cy },
        { x: to.right, y: to.cy },
      ]
    }
    return [
      { x: from.left, y: from.cy },
      { x: BACKWARD_RAIL_LEFT_X, y: from.cy },
      { x: BACKWARD_RAIL_LEFT_X, y: to.cy },
      { x: to.left, y: to.cy },
    ]
  }

  if (Math.abs(from.cx - to.cx) < 1) {
    return [{ x: from.cx, y: from.bottom }, { x: to.cx, y: to.top }]
  }

  const midY = (from.bottom + to.top) / 2
  return [
    { x: from.cx, y: from.bottom },
    { x: from.cx, y: midY },
    { x: to.cx, y: midY },
    { x: to.cx, y: to.top },
  ]
}

function midpointOf(points: readonly Point[]): Point {
  const mid = Math.floor((points.length - 1) / 2)
  const a = points[mid] ?? { x: 0, y: 0 }
  const b = points[Math.min(mid + 1, points.length - 1)] ?? a
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

const CANVAS_WIDTH = 1060

/**
 * Carriles verticales fijos para las flechas que retroceden (isBackward en
 * routeEdge): no alcanza con calcularlos a partir de los dos nodos del borde
 * en cuestión, porque un retroceso puede abarcar varias filas y cruzar por
 * detrás de OTRO nodo que quedó en el medio. Por eso se calculan una sola vez
 * a partir del borde real de la columna, con margen. El retroceso sale por el
 * lado más cercano: los nodos de la derecha vuelven por la derecha, el resto
 * por la izquierda.
 */
const BACKWARD_RAIL_LEFT_X = COLUMN_X.left - SIZE_BY_KIND.step.width / 2 - 40
const BACKWARD_RAIL_RIGHT_X = COLUMN_X.right + SIZE_BY_KIND.step.width / 2 + 40

function FlowNodeBox({ box }: { readonly box: NodeBox }) {
  const { node } = box
  return (
    <div
      className={cn(
        styles.node,
        node.kind === 'start' && styles.nodeStart,
        node.kind === 'end' && styles.nodeEnd,
        node.kind === 'step' && styles.nodeStep,
        node.kind === 'decision' && styles.nodeDecision,
      )}
      style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
    >
      {node.kind === 'decision' && <span className={styles.diamond} aria-hidden="true" />}
      <span className={styles.nodeLabel}>{node.label}</span>
      {node.ref !== undefined && <span className={styles.nodeRef}>{node.ref}</span>}
    </div>
  )
}

/**
 * Diagrama de flujo de navegación del alcance de envío internacional
 * (Figma 6775:17331 como referencia funcional, no visual — no hubo acceso al
 * Dev Mode MCP en esta sesión). Arranca en Nuevo envío nacional individual;
 * contempla la rama comercial/no comercial de Declaración y la de Destino
 * (donde la comercial suma Representación ante Aduana), y las validaciones
 * documentadas como rombos Sí/No. Termina en Checkout o en Envíos
 * pendientes (§4, §11, §12).
 */
export function FlowDiagram() {
  const boxes = new Map<string, NodeBox>(FLOW_NODES.map((node) => [node.id, layoutNode(node)]))
  const maxRow = Math.max(...FLOW_NODES.map((node) => node.row))
  const canvasHeight = FIRST_ROW_CY + maxRow * ROW_GAP + SIZE_BY_KIND.step.height / 2 + 60

  return (
    <div className={styles.canvas} style={{ width: CANVAS_WIDTH, height: canvasHeight }}>
      <svg className={styles.edges} width={CANVAS_WIDTH} height={canvasHeight} aria-hidden="true">
        <defs>
          <marker id="flow-arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" className={styles.arrowHead} />
          </marker>
        </defs>

        {FLOW_EDGES.map((edge: FlowEdge) => {
          const from = boxes.get(edge.from)
          const to = boxes.get(edge.to)
          if (from === undefined || to === undefined) return null

          const points = routeEdge(from, to)
          const path = roundedElbowPath(points, 20)
          const label = midpointOf(points)

          return (
            <g key={`${edge.from}->${edge.to}`}>
              <path
                d={path}
                className={cn(styles.edgePath, edge.dashed === true && styles.edgePathDashed)}
                markerEnd="url(#flow-arrow)"
              />
              {edge.label !== undefined && (
                <foreignObject x={label.x - 70} y={label.y - 12} width={140} height={24}>
                  <div className={styles.edgeLabelWrap}>
                    <span className={cn(styles.edgeLabel, edge.dashed === true && styles.edgeLabelMuted)}>
                      {edge.label}
                    </span>
                  </div>
                </foreignObject>
              )}
            </g>
          )
        })}
      </svg>

      {[...boxes.values()].map((box) => (
        <FlowNodeBox key={box.node.id} box={box} />
      ))}
    </div>
  )
}

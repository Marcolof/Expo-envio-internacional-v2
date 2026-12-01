/**
 * Datos del diagrama de flujo de navegación — herramienta interna para
 * explicarle al cliente dónde empieza y dónde termina el alcance de envío
 * internacional. Basado en el documento funcional
 * (`documentation/requeriminto paqueteria internacional.md`, §4 "Flujo
 * general vigente" + secciones 5 a 13).
 *
 * TODO EL FOLDER `src/devtools/` ES DESCARTABLE: no es parte del producto,
 * es una ayuda para la conversación con el cliente. Se puede borrar la
 * carpeta entera y sacar el import de `AppShell.tsx` sin tocar nada más.
 *
 * Sistema de coordenadas: grilla de 3 columnas (izquierda/centro/derecha) ×
 * filas espaciadas parejo. `FlowDiagram.tsx` convierte esto a píxeles.
 */

export type FlowNodeKind = 'start' | 'end' | 'step' | 'decision' | 'note'
export type FlowColumn = 'left' | 'center' | 'right' | 'farRight'

export interface FlowNode {
  readonly id: string
  readonly kind: FlowNodeKind
  readonly column: FlowColumn
  readonly row: number
  readonly label: string
  /** Referencia al documento funcional, mostrada chica debajo del label. */
  readonly ref?: string
}

export interface FlowEdge {
  readonly from: string
  readonly to: string
  /** Texto sobre la línea — típicamente "Sí" / "No" en los rombos. */
  readonly label?: string
  /** Líneas de excepción/retorno (ej. "corregir y volver a intentar"). */
  readonly dashed?: boolean
}

export const FLOW_NODES: readonly FlowNode[] = [
  { id: 'start', kind: 'start', column: 'center', row: 0, label: 'Nuevo envío · Nacional · Individual' },

  { id: 'q-internacional', kind: 'decision', column: 'center', row: 1, label: '¿Envío internacional?' },
  { id: 'end-nacional', kind: 'end', column: 'farRight', row: 1, label: 'Sigue el flujo nacional', ref: 'fuera de alcance' },

  { id: 'declaracion-pais', kind: 'step', column: 'center', row: 2, label: 'Declaración · País de destino', ref: '§5.2' },

  { id: 'q-comercial', kind: 'decision', column: 'center', row: 3, label: '¿Envío con fines comerciales?', ref: '§5.5' },

  { id: 'categoria-comercial', kind: 'step', column: 'left', row: 4, label: 'Categoría: Envío de mercadería · CUIT habilitado en ARCA', ref: '§5.5 / §5.9' },
  { id: 'categoria-no-comercial', kind: 'step', column: 'right', row: 4, label: 'Categoría: Regalo, Documento, Muestra comercial o Ayuda familiar', ref: '§5.5' },

  { id: 'q-factura-e', kind: 'decision', column: 'left', row: 5, label: '¿Factura E validada con ARCA?', ref: '§5.9' },

  { id: 'articulos', kind: 'step', column: 'center', row: 6, label: 'Artículos o documentos + código armonizado', ref: '§5.6' },

  { id: 'q-declaracion-jurada', kind: 'decision', column: 'center', row: 7, label: '¿Declaración jurada confirmada?', ref: '§5.10' },

  { id: 'paquete', kind: 'step', column: 'center', row: 8, label: 'Paquete · medidas y peso del contenido', ref: '§6' },

  { id: 'q-medidas-peso', kind: 'decision', column: 'center', row: 9, label: '¿Medidas y peso dentro de los límites?', ref: '§6.2–§6.4' },

  { id: 'q-peso-2kg', kind: 'decision', column: 'center', row: 10, label: '¿Peso declarado hasta 2 kg?', ref: '§7.2' },

  { id: 'origen-propia', kind: 'step', column: 'left', row: 11, label: 'Origen · sucursal propia habilitada', ref: '§7.2' },
  { id: 'origen-aduanera', kind: 'step', column: 'right', row: 11, label: 'Origen · sólo sucursal con asiento aduanero', ref: '§7.2' },

  { id: 'q-comercial-2', kind: 'decision', column: 'center', row: 12, label: '¿El envío es comercial?', ref: '§10.1' },

  { id: 'destino-comercial', kind: 'step', column: 'left', row: 13, label: 'Destino · destinatario, domicilio y servicio postal + Representación ante Aduana', ref: '§8 / §9 / §10.2' },
  { id: 'destino', kind: 'step', column: 'right', row: 13, label: 'Destino · destinatario, domicilio y servicio postal', ref: '§8 / §9' },

  { id: 'q-guardar-envio', kind: 'decision', column: 'left', row: 14, label: '¿Guardar envío?', ref: '§11.1' },
  { id: 'q-pagar-envio', kind: 'decision', column: 'right', row: 14, label: '¿Pagar envío?', ref: '§11.2' },

  { id: 'end-pendientes', kind: 'end', column: 'left', row: 15, label: 'Envíos pendientes', ref: '§11' },
  { id: 'end-checkout', kind: 'end', column: 'right', row: 15, label: 'Checkout', ref: '§12' },
]

export const FLOW_EDGES: readonly FlowEdge[] = [
  { from: 'start', to: 'q-internacional' },
  { from: 'q-internacional', to: 'end-nacional', label: 'No' },
  { from: 'q-internacional', to: 'declaracion-pais', label: 'Sí' },

  { from: 'declaracion-pais', to: 'q-comercial' },
  { from: 'q-comercial', to: 'categoria-comercial', label: 'Sí' },
  { from: 'q-comercial', to: 'categoria-no-comercial', label: 'No' },

  { from: 'categoria-comercial', to: 'q-factura-e' },
  { from: 'q-factura-e', to: 'categoria-comercial', label: 'No', dashed: true },
  { from: 'q-factura-e', to: 'articulos', label: 'Sí' },
  { from: 'categoria-no-comercial', to: 'articulos' },

  { from: 'articulos', to: 'q-declaracion-jurada' },
  { from: 'q-declaracion-jurada', to: 'articulos', label: 'No', dashed: true },
  { from: 'q-declaracion-jurada', to: 'paquete', label: 'Sí' },

  { from: 'paquete', to: 'q-medidas-peso' },
  { from: 'q-medidas-peso', to: 'paquete', label: 'No', dashed: true },
  { from: 'q-medidas-peso', to: 'q-peso-2kg', label: 'Sí' },

  { from: 'q-peso-2kg', to: 'origen-propia', label: 'Sí' },
  { from: 'q-peso-2kg', to: 'origen-aduanera', label: 'No' },
  { from: 'origen-propia', to: 'q-comercial-2' },
  { from: 'origen-aduanera', to: 'q-comercial-2' },

  { from: 'q-comercial-2', to: 'destino-comercial', label: 'Sí' },
  { from: 'q-comercial-2', to: 'destino', label: 'No' },

  { from: 'destino-comercial', to: 'q-guardar-envio' },
  { from: 'destino', to: 'q-guardar-envio' },

  { from: 'q-guardar-envio', to: 'end-pendientes', label: 'Sí' },
  { from: 'q-guardar-envio', to: 'q-pagar-envio', label: 'No' },
  { from: 'q-pagar-envio', to: 'end-checkout', label: 'Sí' },
  { from: 'q-pagar-envio', to: 'destino', label: 'No', dashed: true },
]

/**
 * Posición arancelaria rechazada por ARCA (22/12/2026, Figma 17307:60780). Solo con fines comerciales,
 * con y sin Zonos. ARCA valida al agregar o guardar un artículo: si rechaza la posición, el modal queda
 * abierto con la Error Box al pie y el artículo no se agrega.
 *
 * - `no-enviable` (50160 y 50162): requiere intervención de otros organismos y no se puede enviar.
 * - `invalida` (50135): hay que volver atrás y elegir otra posición.
 * - 50161 no bloquea: el artículo se agrega, con aviso y aceptación (`thirdPartyIntervention.ts`).
 *
 * Maqueta: la respuesta se elige en el panel. Textos a confirmar con desarrollo.
 */
export type ArcaRejection = 'no-enviable' | 'invalida'

export const isArcaRejection = (value: string): value is ArcaRejection => value === 'no-enviable' || value === 'invalida'

export const ARCA_REJECTION_ERROR: Record<ArcaRejection, string> = {
  'no-enviable':
    'No se puede agregar este artículo: su posición arancelaria requiere la intervención de otros organismos y no se puede enviar por este medio.',
  invalida: 'No se puede agregar este artículo: su posición arancelaria no es válida. Volvé atrás y elegí otra posición.',
}
